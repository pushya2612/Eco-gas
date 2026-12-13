import Booking from '../models/Booking.js';
import Collection from '../models/Collection.js';
import Inventory from '../models/Inventory.js';
import Notification from '../models/Notification.js';
import PointsTransaction from '../models/PointsTransaction.js';
import Setting, { DEFAULT_TIME_SLOTS, DEFAULT_WASTE_RATES } from '../models/Setting.js';
import SupportConversation from '../models/SupportConversation.js';
import User from '../models/User.js';
import { sanitizeUser } from './authController.js';
import { createNotification } from './notificationController.js';

export const formatDate = (d) => {
  return new Date(d || Date.now()).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const buildMonthlySeries = (collections = [], onlyVerified = false) => {
  const now = new Date();
  const buckets = [];
  const bucketMap = new Map();

  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${dt.getFullYear()}-${dt.getMonth()}`;
    const label = dt.toLocaleDateString('en-US', { month: 'short' });
    const entry = { month: label, waste: 0, biogas: 0, fertilizer: 0 };
    buckets.push(entry);
    bucketMap.set(key, entry);
  }

  for (const item of collections) {
    if (item.status === 'Rejected' || item.collectionStatus === 'Cancelled' || item.collectionStatus === 'Rejected') {
      continue;
    }
    if (item.wasteType === 'Contaminated Waste') continue;
    if (onlyVerified && !item.rewardCredited && item.status !== 'Approved' && item.status !== 'Collected') {
      continue;
    }

    const dt = new Date(item.collectionDate || item.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${dt.getMonth()}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;

    const qty = onlyVerified
      ? Number(item.actualQuantity ?? 0)
      : Number(item.actualQuantity ?? item.quantity ?? 0);
    const biogas = Number(item.biogasYieldEstimated ?? 0);
    const fert = Number(item.fertilizerYieldEstimated ?? +(qty * 0.45).toFixed(2));
    bucket.waste = +(bucket.waste + qty).toFixed(1);
    bucket.biogas = +(bucket.biogas + biogas).toFixed(1);
    bucket.fertilizer = +(bucket.fertilizer + fert).toFixed(1);
  }

  return buckets;
};

export const buildDailySeries = (collections = []) => {
  const now = new Date();
  const buckets = [];
  const bucketMap = new Map();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    const entry = { date: key, label, waste: 0, biogas: 0, fertilizer: 0 };
    buckets.push(entry);
    bucketMap.set(key, entry);
  }

  for (const item of collections) {
    if (item.wasteType === 'Contaminated Waste') continue;
    if (!item.rewardCredited && item.status !== 'Approved' && item.status !== 'Collected') continue;
    const qty = Number(item.actualQuantity ?? 0);
    if (qty <= 0) continue;

    const dt = new Date(item.verifiedAt || item.collectionDate || item.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;

    bucket.waste = +(bucket.waste + qty).toFixed(1);
    bucket.biogas = +(bucket.biogas + Number(item.biogasYieldEstimated ?? 0)).toFixed(1);
    bucket.fertilizer = +(bucket.fertilizer + Number(item.fertilizerYieldEstimated ?? 0)).toFixed(1);
  }

  return buckets;
};

const extractWasteRates = (settings) => {
  const base = { ...DEFAULT_WASTE_RATES };
  if (settings?.wasteRates && typeof settings.wasteRates === 'object') {
    for (const [k, v] of Object.entries(settings.wasteRates)) {
      base[k] = Number(v);
    }
  }
  return base;
};

// @desc    Get authenticated user's dashboard data
// @route   GET /api/users/dashboard
// @access  Private
export const getUserDashboard = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }

    const [
      collections,
      allRecentCollections,
      transactionsList,
      bookings,
      settings,
      unreadNotifications,
      supportConversations,
    ] = await Promise.all([
      Collection.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
      Collection.find({ user: user._id }).sort({ createdAt: -1 }).limit(200).lean(),
      PointsTransaction.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
      Booking.find({ user: user._id }).sort({ createdAt: -1 }).limit(20),
      Setting.findOne({ key: 'global_settings' }).lean(),
      Notification.countDocuments({ audience: 'user', user: user._id, read: false }),
      SupportConversation.find({ user: user._id }).select('unreadByUser').lean(),
    ]);

    const unreadSupport = supportConversations.reduce((sum, c) => sum + (c.unreadByUser || 0), 0);

    const timeline = collections.map((c) => ({
      id: c._id.toString(),
      submissionCode: c.submissionCode || c._id.toString().slice(-6).toUpperCase(),
      date: formatDate(c.collectionDate || c.createdAt),
      type: c.wasteType,
      action: 'Waste Submitted',
      quantity: c.actualQuantity ?? c.quantity,
      estimatedQuantity: c.quantity,
      actualQuantity: c.actualQuantity,
      status: c.status,
      collectionStatus: c.collectionStatus || 'Pending Confirmation',
      cashRewardAmount: c.cashRewardAmount || 0,
    }));

    const transactions = transactionsList.map((t) => ({
      id: t.transactionId,
      date: t.date || formatDate(t.createdAt),
      description: t.description,
      points: t.points,
      type: t.type,
      category: t.category || 'points',
      currencyAmount: t.currencyAmount || 0,
    }));

    const orders = bookings.map((b) => ({
      id: b.bookingId,
      user: b.userName || user.firstName || user.name,
      item: `${b.quantity} kg Biogas Cylinder`,
      quantity: b.quantity,
      amount: b.amount,
      date: formatDate(b.createdAt),
      status: b.status,
      timeline: b.timeline && b.timeline.length
        ? b.timeline
        : [
            { step: 'Order Placed', done: true, time: 'Just now' },
            { step: 'Processing', done: false, time: 'Pending' },
            { step: 'Dispatched', done: false, time: 'Pending' },
            { step: 'Out for Delivery', done: false, time: 'Pending' },
            { step: 'Delivered', done: false, time: 'Pending' },
          ],
    }));

    const scheduleCfg = settings?.collectionScheduleConfig || {};

    return res.status(200).json({
      success: true,
      user: sanitizeUser(user),
      unreadNotifications,
      unreadSupport,
      settings: {
        rewardRate: settings?.rewardRate ?? 150,
        pointsPerRupee: settings?.pointsPerRupee ?? 100,
        pricePerKg: settings?.pricePerKg ?? 80,
        biogasYieldFactor: settings?.biogasYieldFactor ?? 0.3,
        fertilizerYieldFactor: settings?.fertilizerYieldFactor ?? 0.45,
        deliveryCharge: settings?.deliveryCharge ?? 40,
        wasteRates: extractWasteRates(settings),
        collectionScheduleConfig: {
          availableDays: scheduleCfg.availableDays?.length ? scheduleCfg.availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          dailyCapacity: scheduleCfg.dailyCapacity ?? 20,
          maxPerSlot: scheduleCfg.maxPerSlot ?? 5,
          timeSlots: scheduleCfg.timeSlots?.length ? scheduleCfg.timeSlots : [...DEFAULT_TIME_SLOTS],
          unavailableDates: scheduleCfg.unavailableDates || [],
          sameDayCutoffHour: scheduleCfg.sameDayCutoffHour ?? 10,
        },
      },
      monthlyData: buildMonthlySeries(allRecentCollections, true),
      timeline,
      transactions,
      orders,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Add gas booking / order for authenticated user
// @route   POST /api/users/orders
// @access  Private
export const addOrder = async (req, res, next) => {
  try {
    const { quantity, cylinderType, address, phone } = req.body;

    const qty = parseFloat(quantity);
    if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
      return res.status(400).json({
        success: false,
        message: 'Order quantity must be between 1 kg and 50 kg.',
        detail: 'Order quantity must be between 1 kg and 50 kg.',
      });
    }

    const [user, settings] = await Promise.all([
      User.findById(req.user._id),
      Setting.findOne({ key: 'global_settings' }).lean(),
    ]);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }

    const pricePerKg = settings?.pricePerKg ?? 80;
    const orderAmount = Math.round(qty * pricePerKg);

    const existingInventory = await Inventory.findOne({ itemType: 'Biogas Cylinder' }).lean();
    const cylindersRequested = Math.ceil(qty / 5);

    if (existingInventory) {
      const updatedInventory = await Inventory.findOneAndUpdate(
        {
          itemType: 'Biogas Cylinder',
          availableCylinders: { $gte: cylindersRequested },
        },
        {
          $inc: {
            availableCylinders: -cylindersRequested,
            reservedCylinders: cylindersRequested,
          },
        },
        { new: true },
      );

      if (!updatedInventory) {
        return res.status(400).json({
          success: false,
          message: `Insufficient inventory: Only ${existingInventory.availableCylinders} cylinders currently in stock.`,
          detail: `Insufficient inventory: Only ${existingInventory.availableCylinders} cylinders currently in stock.`,
        });
      }
    }

    const bookingId = `ECO-${Math.floor(1000 + Math.random() * 9000)}`;
    const displayName = user.firstName || user.name;

    const newBooking = await Booking.create({
      bookingId,
      user: user._id,
      userName: displayName,
      quantity: qty,
      amount: orderAmount,
      cylinderType: cylinderType || 'Smart Composite (100% Rust-free)',
      deliveryAddress: String(address || user.location || 'Coimbatore').trim(),
      contactPhone: String(phone || user.phone).trim(),
      status: 'Order Placed',
      timeline: [
        { step: 'Order Placed', done: true, time: 'Just now' },
        { step: 'Processing', done: false, time: 'Pending' },
        { step: 'Dispatched', done: false, time: 'Pending' },
        { step: 'Out for Delivery', done: false, time: 'Pending' },
        { step: 'Delivered', done: false, time: 'Pending' },
      ],
    });

    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      { $inc: { purchases: 1 } },
      { new: true },
    );

    await createNotification({
      user: user._id,
      audience: 'user',
      title: 'Biogas Cylinder Booked!',
      message: `Order #${bookingId} confirmed: ${qty} kg clean bio-CNG cylinder booked for ₹${orderAmount}.`,
      type: 'booking',
    });

    return res.status(201).json({
      success: true,
      message: 'Booking placed successfully.',
      totalPurchases: updatedUser.purchases,
      order: {
        id: newBooking.bookingId,
        user: newBooking.userName,
        item: `${newBooking.quantity} kg Biogas Cylinder`,
        quantity: newBooking.quantity,
        amount: newBooking.amount,
        date: formatDate(newBooking.createdAt),
        status: newBooking.status,
        timeline: newBooking.timeline,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Redeem green reward points atomically for authenticated user
// @route   POST /api/users/rewards/redeem
// @access  Private
export const redeemPoints = async (req, res, next) => {
  try {
    const requested = Number(req.body?.points);
    const cost = Number.isFinite(requested) && requested >= 500 ? Math.round(requested) : 500;

    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, points: { $gte: cost } },
      { $inc: { points: -cost } },
      { new: true },
    );

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: `Minimum ${cost} points required to redeem rewards.`,
        detail: `Minimum ${cost} points required to redeem rewards.`,
      });
    }

    const txId = `TX-${Math.floor(100000 + Math.random() * 900000)}`;
    const transaction = await PointsTransaction.create({
      transactionId: txId,
      user: updatedUser._id,
      type: 'debit',
      category: 'points',
      amount: cost,
      points: `-${cost.toLocaleString()}`,
      description: 'Biogas Refill Discount Redemption',
      date: formatDate(Date.now()),
      balanceAfter: updatedUser.points,
      status: 'Completed',
    });

    return res.status(200).json({
      success: true,
      message: `${cost} points redeemed successfully.`,
      newPointsBalance: updatedUser.points,
      transaction: {
        id: transaction.transactionId,
        date: transaction.date,
        description: transaction.description,
        points: transaction.points,
        type: transaction.type,
      },
    });
  } catch (error) {
    return next(error);
  }
};
