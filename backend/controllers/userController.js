import Collection from '../models/Collection.js';
import Notification from '../models/Notification.js';
import Order from '../models/Order.js';
import PointsTransaction from '../models/PointsTransaction.js';
import Setting, { DEFAULT_TIME_SLOTS, DEFAULT_WASTE_RATES } from '../models/Setting.js';
import SupportConversation from '../models/SupportConversation.js';
import User from '../models/User.js';
import { sanitizeUser } from './authController.js';
import { serializeOrder } from './storeController.js';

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

// @desc    Get authenticated customer's dashboard data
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
      ordersList,
      settings,
      unreadNotifications,
      supportConversations,
    ] = await Promise.all([
      Collection.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
      Collection.find({ user: user._id }).sort({ createdAt: -1 }).limit(200).lean(),
      PointsTransaction.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
      Order.find({ user: user._id }).sort({ createdAt: -1 }).limit(25).lean(),
      Setting.findOne({ key: 'global_settings' }).lean(),
      Notification.countDocuments({ audience: 'user', user: user._id, read: false }),
      SupportConversation.find({ user: user._id }).select('unreadByUser').lean(),
    ]);

    const unreadSupport = supportConversations.reduce((sum, c) => sum + (c.unreadByUser || 0), 0);
    const pointsPerRupee = Math.max(1, Number(settings?.pointsPerRupee || 100));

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
      pointsEarned: c.pointsEarned || 0,
    }));

    const transactions = transactionsList.map((t) => ({
      id: t.transactionId,
      date: t.date || formatDate(t.createdAt),
      description: t.description,
      points: t.points,
      type: t.type,
      category: t.category || 'points_credited',
      rupeeEquivalent: t.currencyAmount ?? +(Number(t.amount || 0) / pointsPerRupee).toFixed(2),
      status: t.status,
    }));

    const scheduleCfg = settings?.collectionScheduleConfig || {};

    return res.status(200).json({
      success: true,
      user: {
        ...sanitizeUser(user),
        equivalentRupees: +(Number(user.points || 0) / pointsPerRupee).toFixed(2),
      },
      unreadNotifications,
      unreadSupport,
      settings: {
        rewardRate: settings?.rewardRate ?? 150,
        pointsPerRupee,
        minWithdrawalRupees: settings?.minWithdrawalRupees ?? 50,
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
      orders: ordersList.map(serializeOrder),
    });
  } catch (error) {
    return next(error);
  }
};
