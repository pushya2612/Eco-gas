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
  buildDailySeries,
  buildMonthlySeries,
  getUserDashboard,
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
  adminTrackOrder,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  cancelMyOrder,
  createOrder,
  ensureInitialFertilizers,
  getMyOrders,
  getProducts,
  serializeOrder,
  trackMyOrder,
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
import Order from './models/Order.js';
import Setting from './models/Setting.js';
import WithdrawalRequest from './models/WithdrawalRequest.js';
import SupportConversation from './models/SupportConversation.js';
import Notification from './models/Notification.js';
import { protect } from './middleware/authMiddleware.js';
import { requireAdmin, requireUser } from './middleware/roleMiddleware.js';
import { uploadFertilizerImage, uploadWasteImage } from './middleware/uploadMiddleware.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

const app = express();
const port = Number(process.env.PORT) || 8000;

const PRODUCTION_ORIGIN = 'https://eco-gas-1.onrender.com';
const normalizeOrigin = (value) => String(value || '').trim().replace(/\/+$/, '');

const isLocalOrigin = (origin) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

const corsOptions = {
  origin: (origin, callback) => {
    const cleanOrigin = normalizeOrigin(origin);
    if (
      !cleanOrigin ||
      cleanOrigin === PRODUCTION_ORIGIN ||
      (process.env.NODE_ENV !== 'production' && isLocalOrigin(cleanOrigin))
    ) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 800,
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

// Customer-Only Biowaste Submission, Collection Scheduling & Wallet Routes
app.get('/api/users/dashboard', protect, requireUser, getUserDashboard);
app.post('/api/users/contributions', protect, requireUser, uploadWasteImage, submitBiowaste);
app.get('/api/users/collections', protect, requireUser, getMyCollections);
app.patch('/api/users/collections/:id/reschedule', protect, requireUser, requestReschedule);
app.patch('/api/users/collections/:id/cancel', protect, requireUser, cancelCollection);
app.get('/api/users/wallet', protect, requireUser, getWalletSummary);
app.post('/api/users/withdrawals', protect, requireUser, requestWithdrawal);

// EcoGas Biogas & Fertilizer Store + Unified Order Routes
app.get('/api/store/products', protect, getProducts);
app.post('/api/store/products/:id/reviews', protect, requireUser, addProductReview);
app.post('/api/store/orders', protect, requireUser, createOrder);
app.get('/api/store/orders', protect, requireUser, getMyOrders);
app.get('/api/store/orders/track/:orderId', protect, requireUser, trackMyOrder);
app.patch('/api/store/orders/:id/cancel', protect, requireUser, cancelMyOrder);

// Customer Care Support Messaging Routes
app.get('/api/support/conversations', protect, requireUser, getMyConversations);
app.post('/api/support/conversations', protect, requireUser, createConversation);
app.post('/api/support/conversations/:id/messages', protect, replyToConversation);
app.patch('/api/support/conversations/:id/read', protect, markConversationRead);

const asCustomerRow = (user, pointsPerRupee = 100) => ({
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
  reservedPoints: user.reservedPoints ?? 0,
  equivalentRupees: +(Number(user.points || 0) / pointsPerRupee).toFixed(2),
  totalPointsEarned: user.totalPointsEarned ?? 0,
  totalPointsRedeemed: user.totalPointsRedeemed ?? 0,
  totalPaidAmount: +(user.totalPaidAmount ?? 0).toFixed(2),
  status: user.status,
  createdAt: user.createdAt,
});

// Protected Admin Routes (JWT + role === 'admin' enforced server-side)
// Strictly excludes administrator accounts from all customer lists, counts, and stats.
app.get('/api/admin/dashboard', protect, requireAdmin, async (req, res, next) => {
  try {
    const [
      customers,
      contributions,
      orders,
      setting,
      withdrawals,
      supportConversations,
      unreadNotifications,
    ] = await Promise.all([
      User.find({ role: 'user' }).sort({ createdAt: -1 }).lean(),
      Collection.find().sort({ createdAt: -1 }).limit(300).lean(),
      Order.find().sort({ createdAt: -1 }).limit(200).lean(),
      Setting.findOneAndUpdate(
        { key: 'global_settings' },
        { $setOnInsert: { key: 'global_settings' } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).lean(),
      WithdrawalRequest.find().lean(),
      SupportConversation.find().select('status unreadByAdmin').lean(),
      Notification.countDocuments({ audience: 'admin', read: false }),
    ]);

    const pointsPerRupee = Math.max(1, Number(setting?.pointsPerRupee || 100));
    const minWithdrawalRupees = Math.max(50, Number(setting?.minWithdrawalRupees || 50));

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
    const totalOutstandingRewardValue = +customers
      .reduce((sum, u) => sum + Number(u.points || 0) / pointsPerRupee, 0)
      .toFixed(2);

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

    const biogasOrders = orders.filter(
      (o) => o.orderCategory === 'Biogas' || o.items?.some((i) => i.productType === 'biogas'),
    );
    const fertilizerOrders = orders.filter(
      (o) => o.orderCategory === 'Fertilizer' || o.items?.some((i) => i.productType === 'fertilizer'),
    );
    const pendingDeliveries = orders.filter(
      (item) => !['Delivered', 'Cancelled'].includes(item.deliveryStatus),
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
        totalUsers: customers.length,
        totalWasteSubmitted: Number(totalWasteSubmitted.toFixed(1)),
        totalWasteCollected: Number(totalVerifiedWaste.toFixed(1)),
        biogasProduced: Number(biogasProduced.toFixed(1)),
        fertilizerProduced: Number(fertilizerProduced.toFixed(1)),
        pointsDistributed: Math.round(pointsDistributed),
        totalOutstandingRewardValue,
        totalWithdrawalsRequested: Number(totalWithdrawalsRequested.toFixed(2)),
        totalPaymentsCompleted: Number(totalPaymentsCompleted.toFixed(2)),
        totalOrders: orders.length,
        totalBiogasOrders: biogasOrders.length,
        totalFertilizerOrders: fertilizerOrders.length,
        pendingDeliveries,
        totalSupportQueries,
        pendingSupportQueries,
        totalScheduledCollections,
        pendingCollections,
        completedCollections,
        missedCollections,
        pendingContributions: contributions.filter((item) => item.status === 'Pending').length,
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
        pointsPerRupee,
        minWithdrawalRupees,
        biogasYieldFactor: setting?.biogasYieldFactor ?? 0.3,
        fertilizerYieldFactor: setting?.fertilizerYieldFactor ?? 0.45,
        pricePerKg: setting?.pricePerKg ?? 80,
        deliveryCharge: setting?.deliveryCharge ?? 40,
        wasteRates: normalizeWasteRates(setting),
        collectionScheduleConfig: normalizeScheduleConfig(setting),
      },
      deliveries: biogasOrders.slice(0, 50).map(serializeOrder),
      users: customers.map((u) => asCustomerRow(u, pointsPerRupee)),
    });
  } catch (error) {
    return next(error);
  }
});

// Admin Waste & Collection Scheduling Management (Combined Single Page APIs)
app.get('/api/admin/collections', protect, requireAdmin, getAdminCollections);
app.patch('/api/admin/collections/:id/verify', protect, requireAdmin, verifyAndManageCollection);
app.patch('/api/admin/collections/:id/reschedule-decision', protect, requireAdmin, decideReschedule);
app.patch('/api/admin/schedule-config', protect, requireAdmin, updateAdminConfig);

// Admin Finance & Wallet Management
app.get('/api/admin/withdrawals', protect, requireAdmin, getAdminWithdrawals);
app.patch('/api/admin/withdrawals/:id', protect, requireAdmin, processWithdrawal);

// Admin Unified Order & Store Catalog Management
app.get('/api/admin/orders', protect, requireAdmin, adminGetOrders);
app.get('/api/admin/orders/track/:orderId', protect, requireAdmin, adminTrackOrder);
app.patch('/api/admin/orders/:id/status', protect, requireAdmin, adminUpdateOrderStatus);
app.post('/api/admin/store/products', protect, requireAdmin, uploadFertilizerImage, adminCreateProduct);
app.patch('/api/admin/store/products/:id', protect, requireAdmin, uploadFertilizerImage, adminUpdateProduct);

// Admin Customer Care Support Management
app.get('/api/admin/support/conversations', protect, requireAdmin, adminGetConversations);
app.patch('/api/admin/support/conversations/:id/status', protect, requireAdmin, adminUpdateConversationStatus);

// Admin Customer Management (Strictly Customers: role === 'user')
const USER_STATUSES = ['Active', 'Suspended', 'Deactivated'];

app.get('/api/admin/users', protect, requireAdmin, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const setting = await Setting.findOne({ key: 'global_settings' }).lean();
    const pointsPerRupee = Math.max(1, Number(setting?.pointsPerRupee || 100));

    const filter = {
      role: 'user',
      ...(status && status !== 'All' ? { status } : {}),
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

    const customers = await User.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({
      success: true,
      users: customers.map((u) => asCustomerRow(u, pointsPerRupee)),
    });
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
        message: 'Invalid customer status.',
        detail: 'Invalid customer status.',
      });
    }

    const customer = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'user' },
      { $set: { status: nextStatus } },
      { new: true, runValidators: true },
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
        detail: 'Customer account not found.',
      });
    }

    const setting = await Setting.findOne({ key: 'global_settings' }).lean();
    const pointsPerRupee = Math.max(1, Number(setting?.pointsPerRupee || 100));
    return res.json({ success: true, user: asCustomerRow(customer, pointsPerRupee) });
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
  server = app.listen(port, '0.0.0.0', () => {
    console.log(`[Server] EcoGas API listening on http://0.0.0.0:${port}`);
  });
  server.on('error', async (err) => {
    if (err?.code === 'EADDRINUSE') {
      console.error(
        `[Server] Port ${port} is already in use. Another backend instance is already running on http://localhost:${port}. Stop it or change PORT in .env.`,
      );
    } else {
      console.error(`[Server] HTTP server error (${err?.name}: ${err?.message}).`);
    }
    await closeDB();
    process.exit(1);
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
