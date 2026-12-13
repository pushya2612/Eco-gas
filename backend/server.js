import 'dotenv/config';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { connectDB, closeDB, isDbConnected } from './config/database.js';
import {
  ensureAdminAccount,
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  logoutUser,
} from './controllers/authController.js';
import {
  addOrder,
  buildDailySeries,
  buildMonthlySeries,
  formatDate,
  getUserDashboard,
  redeemPoints,
} from './controllers/userController.js';
import {
  cancelCollection,
  decideReschedule,
  getAdminCollections,
  getAvailability,
  getMyCollections,
  normalizeScheduleConfig,
  normalizeWasteRates,
  requestReschedule,
  submitBiowaste,
  updateAdminConfig,
  verifyAndManageCollection,
} from './controllers/wasteController.js';
import {
  getAdminWithdrawals,
  getWalletSummary,
  processWithdrawal,
  requestWithdrawal,
} from './controllers/walletController.js';
import {
  addProductReview,
  adminCreateProduct,
  adminGetOrders,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  cancelFertilizerOrder,
  createFertilizerOrder,
  ensureInitialFertilizers,
  getMyFertilizerOrders,
  getProducts,
} from './controllers/storeController.js';
import {
  adminGetConversations,
  adminUpdateConversationStatus,
  createConversation,
  getMyConversations,
  markConversationRead,
  replyToConversation,
} from './controllers/supportController.js';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './controllers/notificationController.js';
import User from './models/User.js';
import Collection from './models/Collection.js';
import Booking from './models/Booking.js';
import Setting from './models/Setting.js';
import WithdrawalRequest from './models/WithdrawalRequest.js';
import FertilizerOrder from './models/FertilizerOrder.js';
import SupportConversation from './models/SupportConversation.js';
import Notification from './models/Notification.js';
import { protect } from './middleware/authMiddleware.js';
import { requireAdmin, requireUser } from './middleware/roleMiddleware.js';
import { uploadFertilizerImage, uploadWasteImage } from './middleware/uploadMiddleware.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

const app = express();
const port = Number(process.env.PORT) || 8000;

const allowedOrigins = Array.from(
  new Set([
    process.env.CLIENT_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ].filter(Boolean)),
);

const isLocalOrigin = (origin) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

app.use(cors({
  origin: (origin, callback) => {
    if (
      !origin ||
      allowedOrigins.includes(origin) ||
      (process.env.NODE_ENV !== 'production' && isLocalOrigin(origin))
    ) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
}));
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
}));

// Static serving for uploaded waste & product images
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'EcoGas API is running successfully!',
  });
});

app.get('/api/health', (req, res) => {
  const connected = isDbConnected();
  res.status(connected ? 200 : 503).json({
    success: connected,
    service: 'EcoGas API',
    status: connected ? 'ok' : 'database unavailable',
  });
});

// Public Auth Routes (Sign Up & Sign In only)
app.post('/api/auth/register', registerUser);
app.post('/api/auth/login', loginUser);
app.post('/api/auth/logout', logoutUser);

// Protected Auth Routes
app.get('/api/auth/me', protect, getMe);
app.patch('/api/auth/profile', protect, updateProfile);

// Notifications (User & Admin isolated inside controller)
app.get('/api/notifications', protect, getNotifications);
app.patch('/api/notifications/read-all', protect, markAllNotificationsRead);
app.patch('/api/notifications/:id/read', protect, markNotificationRead);

// Collection Scheduling Availability
app.get('/api/collections/availability', protect, getAvailability);

// User-Only Biowaste Submission, Collection Scheduling & Wallet Routes
app.get('/api/users/dashboard', protect, getUserDashboard);
app.post('/api/users/contributions', protect, requireUser, uploadWasteImage, submitBiowaste);
app.get('/api/users/collections', protect, requireUser, getMyCollections);
app.patch('/api/users/collections/:id/reschedule', protect, requireUser, requestReschedule);
app.patch('/api/users/collections/:id/cancel', protect, requireUser, cancelCollection);
app.get('/api/users/wallet', protect, requireUser, getWalletSummary);
app.post('/api/users/withdrawals', protect, requireUser, requestWithdrawal);
app.post('/api/users/orders', protect, requireUser, addOrder);
app.post('/api/users/rewards/redeem', protect, requireUser, redeemPoints);

// EcoGas Organic Fertilizer Store Routes
app.get('/api/store/products', protect, getProducts);
app.post('/api/store/products/:id/reviews', protect, requireUser, addProductReview);
app.post('/api/store/orders', protect, requireUser, createFertilizerOrder);
app.get('/api/store/orders', protect, requireUser, getMyFertilizerOrders);
app.patch('/api/store/orders/:id/cancel', protect, requireUser, cancelFertilizerOrder);

// Customer Care Support Messaging Routes
app.get('/api/support/conversations', protect, requireUser, getMyConversations);
app.post('/api/support/conversations', protect, requireUser, createConversation);
app.post('/api/support/conversations/:id/messages', protect, replyToConversation);
app.patch('/api/support/conversations/:id/read', protect, markConversationRead);

const asAdminUser = (user) => ({
  id: user._id.toString(),
  firstName: user.firstName || user.name,
  name: user.firstName || user.name,
  username: user.username,
  phone: user.phone,
  role: user.role,
  organization: user.organization,
  location: user.location,
  waste: user.wasteAdded ?? 0,
  verifiedWasteKg: user.verifiedWasteKg ?? 0,
  points: user.points ?? 0,
  walletBalance: +(user.walletBalance ?? 0).toFixed(2),
  totalEarnedAmount: +(user.totalEarnedAmount ?? 0).toFixed(2),
  totalPaidAmount: +(user.totalPaidAmount ?? 0).toFixed(2),
  status: user.status,
});

// Protected Admin Routes (JWT + role === 'admin' enforced server-side)
app.get('/api/admin/dashboard', protect, requireAdmin, async (req, res, next) => {
  try {
    const [
      users,
      contributions,
      deliveries,
      setting,
      withdrawals,
      fertilizerOrders,
      supportConversations,
      unreadNotifications,
    ] = await Promise.all([
      User.find().sort({ createdAt: -1 }).lean(),
      Collection.find().sort({ createdAt: -1 }).limit(300).lean(),
      Booking.find().sort({ createdAt: -1 }).limit(100).lean(),
      Setting.findOneAndUpdate(
        { key: 'global_settings' },
        { $setOnInsert: { key: 'global_settings' } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).lean(),
      WithdrawalRequest.find().lean(),
      FertilizerOrder.find().lean(),
      SupportConversation.find().select('status unreadByAdmin').lean(),
      Notification.countDocuments({ audience: 'admin', read: false }),
    ]);

    const nonCancelledContributions = contributions.filter(
      (item) => item.collectionStatus !== 'Cancelled',
    );
    const totalWasteSubmitted = nonCancelledContributions.reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0,
    );

    const verifiedSuitable = contributions.filter(
      (item) =>
        (item.rewardCredited || item.status === 'Approved' || item.status === 'Collected') &&
        item.status !== 'Rejected' &&
        item.wasteType !== 'Contaminated Waste',
    );

    const totalVerifiedWaste = verifiedSuitable.reduce(
      (sum, item) => sum + Number(item.actualQuantity ?? 0),
      0,
    );
    const biogasProduced = verifiedSuitable.reduce(
      (sum, item) => sum + Number(item.biogasYieldEstimated ?? 0),
      0,
    );
    const fertilizerProduced = verifiedSuitable.reduce(
      (sum, item) => sum + Number(item.fertilizerYieldEstimated ?? 0),
      0,
    );
    const pointsDistributed = verifiedSuitable.reduce(
      (sum, item) => sum + Number(item.pointsEarned ?? 0),
      0,
    );
    const totalRewardsEarned = contributions.reduce(
      (sum, item) => sum + Number(item.cashRewardAmount ?? 0),
      0,
    );

    // Waste collected by category (both submitted & verified)
    const categoryTotals = {};
    for (const item of nonCancelledContributions) {
      const cat = item.wasteType || 'Other Organic Waste';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = { category: cat, submittedKg: 0, verifiedKg: 0, count: 0 };
      }
      categoryTotals[cat].submittedKg = +(categoryTotals[cat].submittedKg + Number(item.quantity || 0)).toFixed(1);
      if (item.rewardCredited || item.status === 'Approved' || item.status === 'Collected') {
        categoryTotals[cat].verifiedKg = +(categoryTotals[cat].verifiedKg + Number(item.actualQuantity ?? 0)).toFixed(1);
      }
      categoryTotals[cat].count += 1;
    }

    const totalWithdrawalsRequested = withdrawals.reduce((s, w) => s + Number(w.amount || 0), 0);
    const totalPaymentsCompleted = withdrawals
      .filter((w) => w.status === 'Paid')
      .reduce((s, w) => s + Number(w.amount || 0), 0);

    const pendingDeliveries = deliveries.filter(
      (item) => !['Delivered', 'Cancelled'].includes(item.status),
    ).length;

    const totalScheduledCollections = contributions.filter(
      (c) => c.collectionStatus !== 'Cancelled',
    ).length;
    const pendingCollections = contributions.filter((c) =>
      ['Pending Confirmation', 'Scheduled', 'Confirmed', 'Reschedule Requested', 'Rescheduled', 'Collection In Progress'].includes(c.collectionStatus),
    ).length;
    const completedCollections = contributions.filter(
      (c) => c.collectionStatus === 'Collected' || c.status === 'Collected',
    ).length;
    const missedCollections = contributions.filter((c) => c.collectionStatus === 'Missed').length;

    const totalSupportQueries = supportConversations.length;
    const pendingSupportQueries = supportConversations.filter((c) => c.status !== 'Resolved').length;
    const unreadSupport = supportConversations.reduce((s, c) => s + (c.unreadByAdmin || 0), 0);

    return res.json({
      success: true,
      unreadNotifications,
      unreadSupport,
      stats: {
        totalUsers: users.filter((u) => u.role === 'user').length,
        totalAccounts: users.length,
        totalWasteSubmitted: Number(totalWasteSubmitted.toFixed(1)),
        totalWasteCollected: Number(totalVerifiedWaste.toFixed(1)),
        biogasProduced: Number(biogasProduced.toFixed(1)),
        fertilizerProduced: Number(fertilizerProduced.toFixed(1)),
        pointsDistributed: Math.round(pointsDistributed),
        totalRewardsEarned: Number(totalRewardsEarned.toFixed(2)),
        totalWithdrawalsRequested: Number(totalWithdrawalsRequested.toFixed(2)),
        totalPaymentsCompleted: Number(totalPaymentsCompleted.toFixed(2)),
        totalFertilizerOrders: fertilizerOrders.length,
        totalSupportQueries,
        pendingSupportQueries,
        totalScheduledCollections,
        pendingCollections,
        completedCollections,
        missedCollections,
        totalOrders: deliveries.length,
        pendingDeliveries,
        pendingContributions: contributions.filter((item) => item.status === 'Pending').length,
        activeDeliveries: pendingDeliveries,
      },
      wasteByCategory: Object.values(categoryTotals),
      productionMetrics: {
        wasteProcessed: Number(totalVerifiedWaste.toFixed(1)),
        biogasProduced: Number(biogasProduced.toFixed(1)),
        bioFertilizer: Number(fertilizerProduced.toFixed(1)),
      },
      dailyProduction: buildDailySeries(contributions),
      monthlyProduction: buildMonthlySeries(contributions, true),
      settings: {
        rewardRate: setting?.rewardRate ?? 150,
        pointsPerRupee: setting?.pointsPerRupee ?? 100,
        biogasYieldFactor: setting?.biogasYieldFactor ?? 0.3,
        fertilizerYieldFactor: setting?.fertilizerYieldFactor ?? 0.45,
        pricePerKg: setting?.pricePerKg ?? 80,
        deliveryCharge: setting?.deliveryCharge ?? 40,
        wasteRates: normalizeWasteRates(setting),
        collectionScheduleConfig: normalizeScheduleConfig(setting),
      },
      contributions: contributions.slice(0, 100).map((item) => ({
        id: item._id.toString(),
        submissionCode: item.submissionCode || item._id.toString().slice(-6).toUpperCase(),
        user: item.userName || 'Member',
        waste: item.wasteType,
        quantity: item.quantity,
        actualQuantity: item.actualQuantity,
        date: item.collectionDate,
        scheduledDateStr: item.scheduledDateStr,
        timeSlot: item.timeSlot,
        location: item.location,
        status: item.status,
        collectionStatus: item.collectionStatus || 'Pending Confirmation',
        points: item.pointsEarned || 0,
        cashRewardAmount: item.cashRewardAmount || 0,
        rewardCredited: Boolean(item.rewardCredited),
        imageUrl: item.imageUrl || '',
        description: item.description || '',
        adminRemarks: item.adminRemarks || '',
      })),
      deliveries: deliveries.map((item) => ({
        id: item.bookingId,
        user: item.userName || 'Member',
        quantity: item.quantity,
        amount: item.amount,
        destination: item.deliveryAddress,
        date: item.createdAt,
        status: item.status,
      })),
      users: users.map(asAdminUser),
    });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/admin/settings', protect, requireAdmin, async (req, res, next) => {
  try {
    const rewardRate = Number(req.body.reward_rate ?? req.body.rewardRate);
    const pointsPerRupee = Number(req.body.points_per_rupee ?? req.body.pointsPerRupee);

    if (!Number.isFinite(rewardRate) || rewardRate <= 0 ||
        !Number.isFinite(pointsPerRupee) || pointsPerRupee <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Reward rate and points per rupee must be positive numbers.',
        detail: 'Reward rate and points per rupee must be positive numbers.',
      });
    }

    const settings = await Setting.findOneAndUpdate(
      { key: 'global_settings' },
      { $set: { rewardRate, pointsPerRupee } },
      { upsert: true, new: true, runValidators: true },
    );
    return res.json({ success: true, settings });
  } catch (error) {
    return next(error);
  }
});

// Admin Waste & Collection Scheduling Management
app.get('/api/admin/collections', protect, requireAdmin, getAdminCollections);
app.patch('/api/admin/collections/:id/verify', protect, requireAdmin, verifyAndManageCollection);
app.patch('/api/admin/collections/:id/reschedule-decision', protect, requireAdmin, decideReschedule);
app.patch('/api/admin/schedule-config', protect, requireAdmin, updateAdminConfig);
app.patch('/api/admin/contributions/:id', protect, requireAdmin, verifyAndManageCollection);

// Admin UPI Withdrawal Management
app.get('/api/admin/withdrawals', protect, requireAdmin, getAdminWithdrawals);
app.patch('/api/admin/withdrawals/:id', protect, requireAdmin, processWithdrawal);

// Admin Fertilizer Store & Order Management
app.post('/api/admin/store/products', protect, requireAdmin, uploadFertilizerImage, adminCreateProduct);
app.patch('/api/admin/store/products/:id', protect, requireAdmin, uploadFertilizerImage, adminUpdateProduct);
app.get('/api/admin/store/orders', protect, requireAdmin, adminGetOrders);
app.patch('/api/admin/store/orders/:id/status', protect, requireAdmin, adminUpdateOrderStatus);

// Admin Customer Care Support Management
app.get('/api/admin/support/conversations', protect, requireAdmin, adminGetConversations);
app.patch('/api/admin/support/conversations/:id/status', protect, requireAdmin, adminUpdateConversationStatus);

// Admin Biogas Cylinder Deliveries & Users
const DELIVERY_STATUSES = ['Order Placed', 'Processing', 'Dispatched', 'Out for Delivery', 'Delivered', 'Cancelled'];
const USER_STATUSES = ['Active', 'Suspended', 'Deactivated'];

const buildTimelineForStatus = (status) => {
  const steps = ['Order Placed', 'Processing', 'Dispatched', 'Out for Delivery', 'Delivered'];
  const targetIdx = steps.indexOf(status);
  const nowLabel = formatDate(Date.now());
  return steps.map((step, idx) => ({
    step,
    done: targetIdx >= 0 && idx <= targetIdx,
    time: targetIdx >= 0 && idx <= targetIdx ? (idx === targetIdx ? 'Updated' : nowLabel) : 'Pending',
  }));
};

app.patch('/api/admin/deliveries/:id', protect, requireAdmin, async (req, res, next) => {
  try {
    const nextStatus = req.body?.status;
    if (!DELIVERY_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid delivery status.',
        detail: 'Invalid delivery status.',
      });
    }

    const booking = await Booking.findOneAndUpdate(
      { bookingId: req.params.id },
      { $set: { status: nextStatus, timeline: buildTimelineForStatus(nextStatus) } },
      { new: true, runValidators: true },
    );
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Delivery not found.',
        detail: 'Delivery not found.',
      });
    }
    return res.json({ success: true, delivery: booking });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/admin/users/:id', protect, requireAdmin, async (req, res, next) => {
  try {
    const nextStatus = req.body?.status;
    if (!USER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user status.',
        detail: 'Invalid user status.',
      });
    }

    if (req.params.id === req.user._id.toString() && nextStatus !== 'Active') {
      return res.status(400).json({
        success: false,
        message: 'You cannot suspend or deactivate your own administrator account.',
        detail: 'You cannot suspend or deactivate your own administrator account.',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { status: nextStatus } },
      { new: true, runValidators: true },
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }
    return res.json({ success: true, user: asAdminUser(user) });
  } catch (error) {
    return next(error);
  }
});

app.use(notFound);
app.use(errorHandler);

let server;
const start = async () => {
  await connectDB();
  await ensureAdminAccount();
  await ensureInitialFertilizers();
  server = app.listen(port, () => {
    console.log(`[Server] EcoGas API listening on http://localhost:${port}`);
  });
};

const shutdown = async (signal) => {
  console.log(`[Server] Received ${signal}; shutting down.`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closeDB();
  process.exit(0);
};

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

start().catch((error) => {
  console.error(`[Server] Failed to start (${error.name}: ${error.message}).`);
  process.exitCode = 1;
});

export { app };
