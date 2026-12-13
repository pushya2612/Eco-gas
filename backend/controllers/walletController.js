import PointsTransaction from '../models/PointsTransaction.js';
import Setting from '../models/Setting.js';
import User from '../models/User.js';
import WithdrawalRequest from '../models/WithdrawalRequest.js';
import { runWithOptionalTransaction } from '../utils/dbTransaction.js';
import { createNotification } from './notificationController.js';
import { formatDate } from './userController.js';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

const serializeWithdrawal = (w, includeUpi = true) => ({
  id: w._id.toString(),
  requestId: w.requestId,
  userId: w.user?._id ? w.user._id.toString() : w.user?.toString?.() || '',
  userName: w.userName || w.user?.firstName || w.user?.name || 'Customer',
  userUsername: w.userUsername || w.user?.username || '',
  userPhone: w.user?.phone || '',
  upiId: includeUpi ? w.upiId : undefined,
  amount: w.amount,
  pointsRedeemed: w.pointsRedeemed || 0,
  conversionRateUsed: w.conversionRateUsed || 100,
  status: w.status,
  adminRemarks: w.adminRemarks || '',
  transactionRef: w.transactionRef || '',
  rejectionReason: w.rejectionReason || '',
  auditLog: w.auditLog || [],
  createdAt: w.createdAt,
  processedAt: w.processedAt || null,
  paymentCompletedAt: w.paymentCompletedAt || null,
});

const getConversionSettings = async () => {
  const settings = await Setting.findOneAndUpdate(
    { key: 'global_settings' },
    { $setOnInsert: { key: 'global_settings' } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  const pointsPerRupee = Math.max(1, Number(settings?.pointsPerRupee || 100));
  const minWithdrawalRupees = Math.max(50, Number(settings?.minWithdrawalRupees || 50));
  return { pointsPerRupee, minWithdrawalRupees };
};

// @desc    Get authenticated customer's EcoGas Wallet, dynamic conversion, transactions & withdrawals
// @route   GET /api/users/wallet
// @access  Private (role === 'user')
export const getWalletSummary = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const [{ pointsPerRupee, minWithdrawalRupees }, user, withdrawals, transactions] = await Promise.all([
      getConversionSettings(),
      User.findById(req.user._id).lean(),
      WithdrawalRequest.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean(),
      PointsTransaction.find({
        user: req.user._id,
        ...(search
          ? {
              $or: [
                { transactionId: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { category: { $regex: search, $options: 'i' } },
                { status: { $regex: search, $options: 'i' } },
              ],
            }
          : {}),
      })
        .sort({ createdAt: -1 })
        .limit(150)
        .lean(),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }

    const availablePoints = Math.max(0, Number(user.points || 0));
    const reservedPoints = Math.max(0, Number(user.reservedPoints || 0));
    const equivalentRupees = +(availablePoints / pointsPerRupee).toFixed(2);
    const pendingWithdrawalAmount = +withdrawals
      .filter((w) => ['Pending', 'Approved', 'Processing'].includes(w.status))
      .reduce((sum, w) => sum + Number(w.amount || 0), 0)
      .toFixed(2);
    const totalSuccessfulWithdrawals = +withdrawals
      .filter((w) => w.status === 'Paid')
      .reduce((sum, w) => sum + Number(w.amount || 0), 0)
      .toFixed(2);

    return res.status(200).json({
      success: true,
      wallet: {
        availablePoints,
        reservedPoints,
        equivalentRupees,
        pointsPerRupee,
        minWithdrawalRupees,
        totalPointsEarned: Number(user.totalPointsEarned || availablePoints),
        totalPointsRedeemed: Number(user.totalPointsRedeemed || 0),
        pendingWithdrawalAmount,
        totalSuccessfulWithdrawals,
        verifiedWasteKg: +(user.verifiedWasteKg || 0).toFixed(1),
        savedUpiId: user.savedUpiId || '',
      },
      transactions: transactions.map((t) => ({
        id: t._id.toString(),
        transactionId: t.transactionId,
        date: t.date || formatDate(t.createdAt),
        description: t.description,
        category: t.category,
        type: t.type,
        pointsDelta: t.pointsDelta ?? (t.type === 'credit' ? t.amount : -t.amount),
        points: t.points,
        rupeeEquivalent: t.currencyAmount ?? +(Number(t.amount || 0) / Number(t.conversionRateUsed || pointsPerRupee)).toFixed(2),
        conversionRateUsed: t.conversionRateUsed || pointsPerRupee,
        status: t.status,
        createdAt: t.createdAt,
      })),
      withdrawals: withdrawals.map((w) => serializeWithdrawal(w, true)),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Request UPI points withdrawal (Customer only, min ₹50, atomic point reservation)
// @route   POST /api/users/withdrawals
// @access  Private (role === 'user')
export const requestWithdrawal = async (req, res, next) => {
  try {
    const cleanUpi = String(req.body?.upiId || '').trim().toLowerCase();
    const amount = +(Number(req.body?.amount) || 0).toFixed(2);
    const idempotencyKey = req.body?.idempotencyKey ? String(req.body.idempotencyKey).trim() : '';

    if (!UPI_REGEX.test(cleanUpi)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid UPI ID (e.g. name@upi or mobile@okicici).',
        detail: 'Please enter a valid UPI ID (e.g. name@upi or mobile@okicici).',
      });
    }

    const { pointsPerRupee, minWithdrawalRupees } = await getConversionSettings();

    if (!Number.isFinite(amount) || amount < minWithdrawalRupees) {
      return res.status(400).json({
        success: false,
        message: `Minimum withdrawal amount is ₹${minWithdrawalRupees}.`,
        detail: `Minimum withdrawal amount is ₹${minWithdrawalRupees}.`,
      });
    }

    if (idempotencyKey) {
      const existing = await WithdrawalRequest.findOne({
        user: req.user._id,
        idempotencyKey,
      }).lean();
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Withdrawal request already submitted.',
          withdrawal: serializeWithdrawal(existing, true),
        });
      }
    }

    // Perform all point calculations strictly on the backend
    const pointsToReserve = Math.round(amount * pointsPerRupee);
    if (!Number.isFinite(pointsToReserve) || pointsToReserve < 1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid withdrawal point calculation.',
        detail: 'Invalid withdrawal point calculation.',
      });
    }

    const result = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const debitedUser = await User.findOneAndUpdate(
        { _id: req.user._id, role: 'user', points: { $gte: pointsToReserve } },
        {
          $inc: {
            points: -pointsToReserve,
            reservedPoints: pointsToReserve,
            pendingWithdrawalAmount: amount,
          },
          $set: { savedUpiId: cleanUpi },
        },
        { new: true, ...sessionOpt },
      );

      if (!debitedUser) {
        const err = new Error(
          `Insufficient available reward points. You need ${pointsToReserve.toLocaleString()} points (at ${pointsPerRupee} pts = ₹1) to withdraw ₹${amount}.`,
        );
        err.statusCode = 400;
        throw err;
      }

      debitedUser.pendingWithdrawalAmount = +debitedUser.pendingWithdrawalAmount.toFixed(2);
      await debitedUser.save(sessionOpt);

      const requestId = `WD-${Math.floor(100000 + Math.random() * 900000)}`;
      const displayName = debitedUser.firstName || debitedUser.name;

      const [withdrawal] = await WithdrawalRequest.create(
        [
          {
            requestId,
            user: debitedUser._id,
            userName: displayName,
            userUsername: debitedUser.username,
            upiId: cleanUpi,
            amount,
            pointsRedeemed: pointsToReserve,
            conversionRateUsed: pointsPerRupee,
            status: 'Pending',
            idempotencyKey: idempotencyKey || undefined,
            auditLog: [
              {
                status: 'Pending',
                note: `Customer requested ₹${amount} (${pointsToReserve.toLocaleString()} pts reserved @ ${pointsPerRupee} pts/₹1) to ${cleanUpi}`,
                actor: displayName,
                timestamp: new Date(),
              },
            ],
          },
        ],
        sessionOpt,
      );

      await PointsTransaction.create(
        [
          {
            transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
            user: debitedUser._id,
            type: 'debit',
            category: 'withdrawal_reserved',
            amount: pointsToReserve,
            pointsDelta: -pointsToReserve,
            points: `-${pointsToReserve.toLocaleString()}`,
            currencyAmount: amount,
            conversionRateUsed: pointsPerRupee,
            description: `Points reserved for withdrawal #${requestId} (₹${amount} to ${cleanUpi})`,
            date: formatDate(Date.now()),
            relatedWithdrawal: withdrawal._id,
            balanceAfter: debitedUser.points,
            status: 'Pending',
          },
        ],
        sessionOpt,
      );

      return { debitedUser, withdrawal };
    });

    await Promise.all([
      createNotification({
        user: result.debitedUser._id,
        audience: 'user',
        title: 'Withdrawal Request Submitted',
        message: `Withdrawal #${result.withdrawal.requestId} for ₹${amount} (${pointsToReserve.toLocaleString()} points reserved) is pending Admin review.`,
        type: 'withdrawal',
      }),
      createNotification({
        audience: 'admin',
        title: 'New Withdrawal Request',
        message: `${result.withdrawal.userName} requested ₹${amount} (${pointsToReserve.toLocaleString()} pts) to ${cleanUpi}.`,
        type: 'withdrawal',
      }),
    ]);

    return res.status(201).json({
      success: true,
      message: `Withdrawal request #${result.withdrawal.requestId} submitted!`,
      withdrawal: serializeWithdrawal(result.withdrawal, true),
      wallet: {
        availablePoints: result.debitedUser.points,
        reservedPoints: result.debitedUser.reservedPoints,
        equivalentRupees: +(result.debitedUser.points / pointsPerRupee).toFixed(2),
        pendingWithdrawalAmount: result.debitedUser.pendingWithdrawalAmount,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin Wallet & Payout Management Overview (Excludes Admin accounts!)
// @route   GET /api/admin/withdrawals
// @access  Private (Admin)
export const getAdminWithdrawals = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const statusFilter = String(req.query.status || '').trim();

    const userFilter = {
      role: 'user',
      ...(search
        ? {
            $or: [
              { firstName: { $regex: search, $options: 'i' } },
              { name: { $regex: search, $options: 'i' } },
              { username: { $regex: search, $options: 'i' } },
              { phone: { $regex: search, $options: 'i' } },
            ],
          }
        : {}),
    };

    const withdrawalFilter = statusFilter && statusFilter !== 'All' ? { status: statusFilter } : {};

    const [{ pointsPerRupee, minWithdrawalRupees }, allWithdrawals, filteredWithdrawals, customerUsers] =
      await Promise.all([
        getConversionSettings(),
        WithdrawalRequest.find().select('status amount pointsRedeemed').lean(),
        WithdrawalRequest.find(withdrawalFilter)
          .populate('user', 'firstName name username phone points reservedPoints')
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
        User.find(userFilter)
          .select('firstName name username phone verifiedWasteKg points reservedPoints totalPointsEarned totalPointsRedeemed pendingWithdrawalAmount totalPaidAmount status')
          .sort({ points: -1 })
          .lean(),
      ]);

    const allCustomerAgg = await User.find({ role: 'user' })
      .select('points totalPointsEarned')
      .lean();

    const totalPointsIssued = allCustomerAgg.reduce(
      (sum, u) => sum + Number(u.totalPointsEarned || 0),
      0,
    );
    const totalAvailablePoints = allCustomerAgg.reduce(
      (sum, u) => sum + Number(u.points || 0),
      0,
    );
    const totalOutstandingRewardValue = +(totalAvailablePoints / pointsPerRupee).toFixed(2);

    const sumByStatus = (statuses) => {
      const matched = allWithdrawals.filter((w) => statuses.includes(w.status));
      return {
        count: matched.length,
        amount: +matched.reduce((s, w) => s + Number(w.amount || 0), 0).toFixed(2),
        points: matched.reduce((s, w) => s + Number(w.pointsRedeemed || 0), 0),
      };
    };

    return res.status(200).json({
      success: true,
      conversion: { pointsPerRupee, minWithdrawalRupees },
      stats: {
        totalPointsIssued,
        totalAvailablePoints,
        totalOutstandingRewardValue,
        pendingWithdrawals: sumByStatus(['Pending']),
        approvedWithdrawals: sumByStatus(['Approved', 'Processing']),
        completedPayouts: sumByStatus(['Paid']),
        rejectedWithdrawals: sumByStatus(['Rejected']),
      },
      withdrawals: filteredWithdrawals.map((w) => serializeWithdrawal(w, true)),
      userWallets: customerUsers.map((u) => ({
        id: u._id.toString(),
        name: u.firstName || u.name,
        username: u.username,
        phone: u.phone,
        verifiedWasteKg: u.verifiedWasteKg || 0,
        availablePoints: u.points || 0,
        reservedPoints: u.reservedPoints || 0,
        equivalentRupees: +((u.points || 0) / pointsPerRupee).toFixed(2),
        totalPointsEarned: u.totalPointsEarned || 0,
        totalPointsRedeemed: u.totalPointsRedeemed || 0,
        pendingWithdrawalAmount: +(u.pendingWithdrawalAmount || 0).toFixed(2),
        totalPaidAmount: +(u.totalPaidAmount || 0).toFixed(2),
        status: u.status,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin approves, moves to processing, rejects (refunds points), or marks Paid
// @route   PATCH /api/admin/withdrawals/:id
// @access  Private (Admin)
export const processWithdrawal = async (req, res, next) => {
  try {
    const { action, transactionRef, rejectionReason, adminRemarks } = req.body;
    const validActions = ['approve', 'processing', 'reject', 'mark_paid'];

    if (!validActions.includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be "approve", "processing", "reject", or "mark_paid".',
        detail: 'Action must be "approve", "processing", "reject", or "mark_paid".',
      });
    }

    const adminActor = req.user.firstName || req.user.username || 'Admin';
    const remarks = String(adminRemarks || '').trim();

    if (action === 'approve' || action === 'processing') {
      const targetStatus = action === 'approve' ? 'Approved' : 'Processing';
      const allowedFrom = action === 'approve' ? ['Pending'] : ['Pending', 'Approved'];

      const updated = await runWithOptionalTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};
        const wd = await WithdrawalRequest.findOneAndUpdate(
          { _id: req.params.id, status: { $in: allowedFrom } },
          {
            $set: {
              status: targetStatus,
              ...(remarks ? { adminRemarks: remarks } : {}),
              processedBy: req.user._id,
            },
            $push: {
              auditLog: {
                status: targetStatus,
                note: remarks || `Withdrawal marked as ${targetStatus} by Admin.`,
                actor: adminActor,
                timestamp: new Date(),
              },
            },
          },
          { new: true, ...sessionOpt },
        );

        if (!wd) {
          const err = new Error('Withdrawal request not found or invalid state transition.');
          err.statusCode = 400;
          throw err;
        }

        const cust = await User.findById(wd.user).select('points').lean();
        await PointsTransaction.create(
          [
            {
              transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
              user: wd.user,
              type: 'debit',
              category: 'withdrawal_approved',
              amount: 0,
              pointsDelta: 0,
              points: `${wd.pointsRedeemed.toLocaleString()} pts reserved`,
              currencyAmount: wd.amount,
              conversionRateUsed: wd.conversionRateUsed,
              description: `Withdrawal #${wd.requestId} ${targetStatus} (₹${wd.amount})${remarks ? ` – ${remarks}` : ''}`,
              date: formatDate(Date.now()),
              relatedWithdrawal: wd._id,
              balanceAfter: cust?.points || 0,
              status: targetStatus,
            },
          ],
          sessionOpt,
        );

        return wd;
      });

      await createNotification({
        user: updated.user,
        audience: 'user',
        title: `Withdrawal ${targetStatus}`,
        message: `Withdrawal #${updated.requestId} (₹${updated.amount}) is now ${targetStatus}.`,
        type: 'withdrawal',
      });

      return res.status(200).json({
        success: true,
        message: `Withdrawal #${updated.requestId} updated to ${targetStatus}.`,
        withdrawal: serializeWithdrawal(updated, true),
      });
    }

    if (action === 'reject') {
      const reason = String(rejectionReason || remarks || '').trim();
      if (!reason) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a rejection reason or remark.',
          detail: 'Please provide a rejection reason or remark.',
        });
      }

      const { rejected, refundedUser } = await runWithOptionalTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};
        const wd = await WithdrawalRequest.findOneAndUpdate(
          {
            _id: req.params.id,
            status: { $in: ['Pending', 'Approved', 'Processing'] },
          },
          {
            $set: {
              status: 'Rejected',
              rejectionReason: reason,
              adminRemarks: remarks || reason,
              processedBy: req.user._id,
              processedAt: new Date(),
            },
            $push: {
              auditLog: {
                status: 'Rejected',
                note: `Rejected by Admin: ${reason}`,
                actor: adminActor,
                timestamp: new Date(),
              },
            },
          },
          { new: true, ...sessionOpt },
        );

        if (!wd) {
          const err = new Error('Withdrawal request cannot be rejected in its current state.');
          err.statusCode = 400;
          throw err;
        }

        const userDoc = await User.findByIdAndUpdate(
          wd.user,
          {
            $inc: {
              points: wd.pointsRedeemed,
              reservedPoints: -wd.pointsRedeemed,
              pendingWithdrawalAmount: -wd.amount,
            },
          },
          { new: true, ...sessionOpt },
        );

        if (userDoc) {
          userDoc.reservedPoints = Math.max(0, userDoc.reservedPoints);
          userDoc.pendingWithdrawalAmount = +Math.max(0, userDoc.pendingWithdrawalAmount).toFixed(2);
          await userDoc.save(sessionOpt);

          await PointsTransaction.create(
            [
              {
                transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
                user: userDoc._id,
                type: 'credit',
                category: 'points_refunded',
                amount: wd.pointsRedeemed,
                pointsDelta: wd.pointsRedeemed,
                points: `+${wd.pointsRedeemed.toLocaleString()}`,
                currencyAmount: wd.amount,
                conversionRateUsed: wd.conversionRateUsed,
                description: `Withdrawal #${wd.requestId} rejected – ${wd.pointsRedeemed.toLocaleString()} pts refunded (${reason})`,
                date: formatDate(Date.now()),
                relatedWithdrawal: wd._id,
                balanceAfter: userDoc.points,
                status: 'Rejected',
              },
            ],
            sessionOpt,
          );
        }

        return { rejected: wd, refundedUser: userDoc };
      });

      await createNotification({
        user: rejected.user,
        audience: 'user',
        title: 'Withdrawal Request Rejected – Points Refunded',
        message: `Withdrawal #${rejected.requestId} (₹${rejected.amount}) was rejected: ${reason}. ${rejected.pointsRedeemed.toLocaleString()} points refunded to your wallet.`,
        type: 'withdrawal',
      });

      return res.status(200).json({
        success: true,
        message: 'Withdrawal rejected and reserved points refunded to customer wallet.',
        withdrawal: serializeWithdrawal(rejected, true),
        availablePoints: refundedUser?.points ?? 0,
      });
    }

    // action === 'mark_paid'
    const ref = String(transactionRef || '').trim();
    if (!ref) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the verified UPI payment reference / UTR ID.',
        detail: 'Please enter the verified UPI payment reference / UTR ID.',
      });
    }

    const paid = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const wd = await WithdrawalRequest.findOneAndUpdate(
        {
          _id: req.params.id,
          status: { $in: ['Pending', 'Approved', 'Processing'] },
        },
        {
          $set: {
            status: 'Paid',
            transactionRef: ref,
            ...(remarks ? { adminRemarks: remarks } : {}),
            processedBy: req.user._id,
            processedAt: new Date(),
            paymentCompletedAt: new Date(),
          },
          $push: {
            auditLog: {
              status: 'Paid',
              note: `Manual UPI transfer verified & marked Paid. Ref: ${ref}${remarks ? ` (${remarks})` : ''}`,
              actor: adminActor,
              timestamp: new Date(),
            },
          },
        },
        { new: true, ...sessionOpt },
      );

      if (!wd) {
        const err = new Error('Withdrawal request already paid, rejected, or not found.');
        err.statusCode = 400;
        throw err;
      }

      const paidUser = await User.findByIdAndUpdate(
        wd.user,
        {
          $inc: {
            reservedPoints: -wd.pointsRedeemed,
            totalPointsRedeemed: wd.pointsRedeemed,
            pendingWithdrawalAmount: -wd.amount,
            totalPaidAmount: wd.amount,
          },
        },
        { new: true, ...sessionOpt },
      );

      if (paidUser) {
        paidUser.reservedPoints = Math.max(0, paidUser.reservedPoints);
        paidUser.pendingWithdrawalAmount = +Math.max(0, paidUser.pendingWithdrawalAmount).toFixed(2);
        paidUser.totalPaidAmount = +paidUser.totalPaidAmount.toFixed(2);
        await paidUser.save(sessionOpt);

        await PointsTransaction.create(
          [
            {
              transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
              user: paidUser._id,
              type: 'debit',
              category: 'withdrawal_completed',
              amount: wd.pointsRedeemed,
              pointsDelta: 0,
              points: `Settled ${wd.pointsRedeemed.toLocaleString()} pts`,
              currencyAmount: wd.amount,
              conversionRateUsed: wd.conversionRateUsed,
              description: `Withdrawal completed (#${wd.requestId}, ₹${wd.amount} via UPI, Ref: ${ref})`,
              date: formatDate(Date.now()),
              relatedWithdrawal: wd._id,
              balanceAfter: paidUser.points,
              status: 'Paid',
            },
          ],
          sessionOpt,
        );
      }

      return wd;
    });

    await createNotification({
      user: paid.user,
      audience: 'user',
      title: 'UPI Payout Completed!',
      message: `₹${paid.amount} has been transferred to ${paid.upiId}. Payment Ref: ${ref}.`,
      type: 'withdrawal',
    });

    return res.status(200).json({
      success: true,
      message: `Withdrawal #${paid.requestId} marked as Paid.`,
      withdrawal: serializeWithdrawal(paid, true),
    });
  } catch (error) {
    return next(error);
  }
};
