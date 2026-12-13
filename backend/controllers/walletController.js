import PointsTransaction from '../models/PointsTransaction.js';
import User from '../models/User.js';
import WithdrawalRequest from '../models/WithdrawalRequest.js';
import { createNotification } from './notificationController.js';
import { formatDate } from './userController.js';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

const serializeWithdrawal = (w, includeUpi = true) => ({
  id: w._id.toString(),
  requestId: w.requestId,
  userId: w.user?._id ? w.user._id.toString() : w.user?.toString?.() || '',
  userName: w.userName || w.user?.firstName || w.user?.name || 'Member',
  userUsername: w.user?.username || '',
  upiId: includeUpi ? w.upiId : undefined,
  amount: w.amount,
  status: w.status,
  transactionRef: w.transactionRef || '',
  rejectionReason: w.rejectionReason || '',
  auditLog: w.auditLog || [],
  createdAt: w.createdAt,
  processedAt: w.processedAt || null,
});

// @desc    Get authenticated user's EcoGas cash wallet, payment & withdrawal history
// @route   GET /api/users/wallet
// @access  Private (role === 'user')
export const getWalletSummary = async (req, res, next) => {
  try {
    const [user, withdrawals, cashTransactions] = await Promise.all([
      User.findById(req.user._id).lean(),
      WithdrawalRequest.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
      PointsTransaction.find({
        user: req.user._id,
        category: { $in: ['cash_reward', 'withdrawal', 'refund'] },
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }

    const latestWithdrawal = withdrawals[0];
    const currentPaymentStatus = latestWithdrawal ? latestWithdrawal.status : 'Not Requested';

    return res.status(200).json({
      success: true,
      wallet: {
        verifiedWasteKg: +(user.verifiedWasteKg || 0).toFixed(1),
        totalEarnedAmount: +(user.totalEarnedAmount || 0).toFixed(2),
        pendingWithdrawalAmount: +(user.pendingWithdrawalAmount || 0).toFixed(2),
        totalPaidAmount: +(user.totalPaidAmount || 0).toFixed(2),
        availableBalance: +(user.walletBalance || 0).toFixed(2),
        savedUpiId: user.savedUpiId || '',
        currentPaymentStatus,
      },
      paymentHistory: cashTransactions.map((t) => ({
        id: t.transactionId,
        date: t.date || formatDate(t.createdAt),
        description: t.description,
        category: t.category,
        currencyAmount: t.currencyAmount || 0,
        status: t.status,
        createdAt: t.createdAt,
      })),
      withdrawals: withdrawals.map((w) => serializeWithdrawal(w, true)),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Request UPI cash withdrawal (User only)
// @route   POST /api/users/withdrawals
// @access  Private (role === 'user')
export const requestWithdrawal = async (req, res, next) => {
  try {
    const cleanUpi = String(req.body?.upiId || '').trim().toLowerCase();
    const amount = +(Number(req.body?.amount) || 0).toFixed(2);

    if (!UPI_REGEX.test(cleanUpi)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid UPI ID (e.g. name@upi or mobile@okicici).',
        detail: 'Please enter a valid UPI ID (e.g. name@upi or mobile@okicici).',
      });
    }

    if (!Number.isFinite(amount) || amount < 10) {
      return res.status(400).json({
        success: false,
        message: 'Minimum withdrawal amount is ₹10.',
        detail: 'Minimum withdrawal amount is ₹10.',
      });
    }

    // Atomic balance lock so user cannot double-withdraw concurrently
    const debitedUser = await User.findOneAndUpdate(
      { _id: req.user._id, walletBalance: { $gte: amount } },
      {
        $inc: {
          walletBalance: -amount,
          pendingWithdrawalAmount: amount,
        },
        $set: { savedUpiId: cleanUpi },
      },
      { new: true },
    );

    if (!debitedUser) {
      return res.status(400).json({
        success: false,
        message: 'Requested withdrawal amount exceeds your available wallet balance.',
        detail: 'Requested withdrawal amount exceeds your available wallet balance.',
      });
    }

    debitedUser.walletBalance = +debitedUser.walletBalance.toFixed(2);
    debitedUser.pendingWithdrawalAmount = +debitedUser.pendingWithdrawalAmount.toFixed(2);
    await debitedUser.save();

    const requestId = `WD-${Math.floor(100000 + Math.random() * 900000)}`;
    const displayName = debitedUser.firstName || debitedUser.name;

    let withdrawal;
    try {
      withdrawal = await WithdrawalRequest.create({
        requestId,
        user: debitedUser._id,
        userName: displayName,
        upiId: cleanUpi,
        amount,
        status: 'Withdrawal Requested',
        auditLog: [
          {
            status: 'Withdrawal Requested',
            note: `User requested ₹${amount} to UPI ${cleanUpi}`,
            actor: displayName,
            timestamp: new Date(),
          },
        ],
      });
    } catch (createErr) {
      // Roll back balance deduction if WithdrawalRequest creation fails
      await User.findByIdAndUpdate(debitedUser._id, {
        $inc: {
          walletBalance: amount,
          pendingWithdrawalAmount: -amount,
        },
      });
      throw createErr;
    }

    await Promise.all([
      createNotification({
        user: debitedUser._id,
        audience: 'user',
        title: 'UPI Withdrawal Requested',
        message: `Withdrawal request #${requestId} for ₹${amount} to ${cleanUpi} is awaiting Admin verification.`,
        type: 'withdrawal',
      }),
      createNotification({
        audience: 'admin',
        title: 'New UPI Withdrawal Request',
        message: `${displayName} requested ₹${amount} withdrawal to ${cleanUpi}.`,
        type: 'withdrawal',
      }),
    ]);

    return res.status(201).json({
      success: true,
      message: `Withdrawal request #${requestId} submitted! Admin will verify and process your UPI transfer.`,
      withdrawal: serializeWithdrawal(withdrawal, true),
      wallet: {
        availableBalance: debitedUser.walletBalance,
        pendingWithdrawalAmount: debitedUser.pendingWithdrawalAmount,
        totalPaidAmount: debitedUser.totalPaidAmount,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin lists all withdrawal requests & user wallet balances
// @route   GET /api/admin/withdrawals
// @access  Private (Admin)
export const getAdminWithdrawals = async (req, res, next) => {
  try {
    const [withdrawals, users] = await Promise.all([
      WithdrawalRequest.find()
        .populate('user', 'firstName name username phone walletBalance')
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      User.find({ role: 'user' })
        .select('firstName name username phone verifiedWasteKg totalEarnedAmount pendingWithdrawalAmount totalPaidAmount walletBalance')
        .sort({ walletBalance: -1 })
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      withdrawals: withdrawals.map((w) => serializeWithdrawal(w, true)),
      userWallets: users.map((u) => ({
        id: u._id.toString(),
        name: u.firstName || u.name,
        username: u.username,
        phone: u.phone,
        verifiedWasteKg: u.verifiedWasteKg || 0,
        totalEarnedAmount: +(u.totalEarnedAmount || 0).toFixed(2),
        pendingWithdrawalAmount: +(u.pendingWithdrawalAmount || 0).toFixed(2),
        totalPaidAmount: +(u.totalPaidAmount || 0).toFixed(2),
        availableBalance: +(u.walletBalance || 0).toFixed(2),
      })),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin approves, rejects, or marks a UPI withdrawal request as Paid
// @route   PATCH /api/admin/withdrawals/:id
// @access  Private (Admin)
export const processWithdrawal = async (req, res, next) => {
  try {
    const { action, transactionRef, rejectionReason } = req.body;
    const validActions = ['approve', 'reject', 'mark_paid'];

    if (!validActions.includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be "approve", "reject", or "mark_paid".',
        detail: 'Action must be "approve", "reject", or "mark_paid".',
      });
    }

    const adminActor = req.user.firstName || req.user.username || 'Admin';

    if (action === 'approve') {
      const updated = await WithdrawalRequest.findOneAndUpdate(
        { _id: req.params.id, status: 'Withdrawal Requested' },
        {
          $set: {
            status: 'Payment Pending',
            processedBy: req.user._id,
          },
          $push: {
            auditLog: {
              status: 'Payment Pending',
              note: 'Withdrawal approved by Admin; awaiting manual UPI transfer verification.',
              actor: adminActor,
              timestamp: new Date(),
            },
          },
        },
        { new: true },
      );

      if (!updated) {
        return res.status(400).json({
          success: false,
          message: 'Withdrawal request not found or already processed.',
          detail: 'Withdrawal request not found or already processed.',
        });
      }

      await createNotification({
        user: updated.user,
        audience: 'user',
        title: 'Withdrawal Approved – Payment Pending',
        message: `Withdrawal #${updated.requestId} (₹${updated.amount}) is approved and queued for UPI payout.`,
        type: 'withdrawal',
      });

      return res.status(200).json({
        success: true,
        message: 'Withdrawal approved. Status is now Payment Pending.',
        withdrawal: serializeWithdrawal(updated, true),
      });
    }

    if (action === 'reject') {
      const reason = String(rejectionReason || '').trim();
      if (!reason) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a rejection reason.',
          detail: 'Please provide a rejection reason.',
        });
      }

      // Atomic transition prevents double-refunding
      const rejected = await WithdrawalRequest.findOneAndUpdate(
        {
          _id: req.params.id,
          status: { $in: ['Withdrawal Requested', 'Payment Pending'] },
        },
        {
          $set: {
            status: 'Rejected',
            rejectionReason: reason,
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
        { new: true },
      );

      if (!rejected) {
        return res.status(400).json({
          success: false,
          message: 'Withdrawal request cannot be rejected in its current state.',
          detail: 'Withdrawal request cannot be rejected in its current state.',
        });
      }

      const refundedUser = await User.findByIdAndUpdate(
        rejected.user,
        {
          $inc: {
            walletBalance: rejected.amount,
            pendingWithdrawalAmount: -rejected.amount,
          },
        },
        { new: true },
      );

      if (refundedUser) {
        refundedUser.walletBalance = +Math.max(0, refundedUser.walletBalance).toFixed(2);
        refundedUser.pendingWithdrawalAmount = +Math.max(0, refundedUser.pendingWithdrawalAmount).toFixed(2);
        await refundedUser.save();

        await PointsTransaction.create({
          transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
          user: refundedUser._id,
          type: 'credit',
          category: 'refund',
          amount: 0,
          currencyAmount: rejected.amount,
          points: `₹${rejected.amount}`,
          description: `Withdrawal #${rejected.requestId} Rejected – Refunded to Wallet (${reason})`,
          date: formatDate(Date.now()),
          balanceAfter: refundedUser.points,
          status: 'Completed',
        });
      }

      await createNotification({
        user: rejected.user,
        audience: 'user',
        title: 'Withdrawal Request Rejected',
        message: `Withdrawal #${rejected.requestId} (₹${rejected.amount}) was rejected: ${reason}. Amount refunded to your EcoGas Wallet.`,
        type: 'withdrawal',
      });

      return res.status(200).json({
        success: true,
        message: 'Withdrawal rejected and balance refunded to user wallet.',
        withdrawal: serializeWithdrawal(rejected, true),
      });
    }

    // action === 'mark_paid'
    const ref = String(transactionRef || '').trim();
    if (!ref) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the UPI payment reference / transaction ID.',
        detail: 'Please enter the UPI payment reference / transaction ID.',
      });
    }

    // Atomic state lock prevents duplicate payment processing
    const paid = await WithdrawalRequest.findOneAndUpdate(
      {
        _id: req.params.id,
        status: { $in: ['Withdrawal Requested', 'Payment Pending'] },
      },
      {
        $set: {
          status: 'Paid',
          transactionRef: ref,
          processedBy: req.user._id,
          processedAt: new Date(),
        },
        $push: {
          auditLog: {
            status: 'Paid',
            note: `UPI transfer verified and marked Paid. Ref: ${ref}`,
            actor: adminActor,
            timestamp: new Date(),
          },
        },
      },
      { new: true },
    );

    if (!paid) {
      return res.status(400).json({
        success: false,
        message: 'Withdrawal request already paid, rejected, or not found.',
        detail: 'Withdrawal request already paid, rejected, or not found.',
      });
    }

    const paidUser = await User.findByIdAndUpdate(
      paid.user,
      {
        $inc: {
          pendingWithdrawalAmount: -paid.amount,
          totalPaidAmount: paid.amount,
        },
      },
      { new: true },
    );

    if (paidUser) {
      paidUser.pendingWithdrawalAmount = +Math.max(0, paidUser.pendingWithdrawalAmount).toFixed(2);
      paidUser.totalPaidAmount = +paidUser.totalPaidAmount.toFixed(2);
      await paidUser.save();

      await PointsTransaction.create({
        transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
        user: paidUser._id,
        type: 'debit',
        category: 'withdrawal',
        amount: 0,
        currencyAmount: paid.amount,
        points: `-₹${paid.amount}`,
        description: `UPI Payout Completed (#${paid.requestId}, Ref: ${ref})`,
        date: formatDate(Date.now()),
        balanceAfter: paidUser.points,
        status: 'Completed',
      });
    }

    await createNotification({
      user: paid.user,
      audience: 'user',
      title: 'UPI Payment Completed!',
      message: `₹${paid.amount} has been paid to your UPI (${paid.upiId}). Transaction Ref: ${ref}.`,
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
