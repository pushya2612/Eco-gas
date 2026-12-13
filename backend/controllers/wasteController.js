import Collection, {
  COLLECTION_STATUSES,
  SUBMISSION_STATUSES,
  WASTE_CATEGORIES,
} from '../models/Collection.js';
import PointsTransaction from '../models/PointsTransaction.js';
import Setting, { DEFAULT_TIME_SLOTS, DEFAULT_WASTE_RATES } from '../models/Setting.js';
import User from '../models/User.js';
import { createNotification } from './notificationController.js';
import { formatDate } from './userController.js';

const INACTIVE_COLLECTION_STATUSES = ['Cancelled', 'Rejected'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getLocalDateStr = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseDateStr = (str) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return null;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
};

const getOrCreateSettings = async () => {
  return Setting.findOneAndUpdate(
    { key: 'global_settings' },
    { $setOnInsert: { key: 'global_settings' } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
};

const normalizeWasteRates = (settingsDoc) => {
  const raw = settingsDoc?.wasteRates;
  const base = { ...DEFAULT_WASTE_RATES };
  if (raw instanceof Map) {
    for (const [k, v] of raw.entries()) {
      base[k] = Number(v);
    }
  } else if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      base[k] = Number(v);
    }
  }
  return base;
};

const normalizeScheduleConfig = (settingsDoc) => {
  const cfg = settingsDoc?.collectionScheduleConfig || {};
  return {
    availableDays: Array.isArray(cfg.availableDays) && cfg.availableDays.length
      ? cfg.availableDays
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dailyCapacity: Number(cfg.dailyCapacity) || 20,
    maxPerSlot: Number(cfg.maxPerSlot) || 5,
    timeSlots: Array.isArray(cfg.timeSlots) && cfg.timeSlots.length
      ? cfg.timeSlots
      : [...DEFAULT_TIME_SLOTS],
    unavailableDates: Array.isArray(cfg.unavailableDates) ? cfg.unavailableDates : [],
    sameDayCutoffHour: Number.isFinite(Number(cfg.sameDayCutoffHour))
      ? Number(cfg.sameDayCutoffHour)
      : 10,
  };
};

const validateSlotAvailability = async (dateStr, timeSlot, excludeCollectionId = null) => {
  const settings = await getOrCreateSettings();
  const cfg = normalizeScheduleConfig(settings);

  const targetDate = parseDateStr(dateStr);
  if (!targetDate) {
    return { ok: false, status: 400, message: 'Please select a valid collection date (YYYY-MM-DD).' };
  }

  const now = new Date();
  const todayStr = getLocalDateStr(now);
  if (dateStr < todayStr) {
    return { ok: false, status: 400, message: 'Collection date cannot be in the past.' };
  }

  const dayName = DAY_NAMES[targetDate.getDay()];
  if (!cfg.availableDays.includes(dayName)) {
    return { ok: false, status: 400, message: `Collections are not available on ${dayName}.` };
  }

  if (cfg.unavailableDates.includes(dateStr)) {
    return { ok: false, status: 400, message: `Selected date (${dateStr}) is marked unavailable.` };
  }

  if (dateStr === todayStr && now.getHours() >= cfg.sameDayCutoffHour) {
    return {
      ok: false,
      status: 400,
      message: `Same-day collection cutoff (${cfg.sameDayCutoffHour}:00) has passed. Please pick a future date.`,
    };
  }

  if (!cfg.timeSlots.includes(timeSlot)) {
    return { ok: false, status: 400, message: 'Selected time slot is not available.' };
  }

  const baseFilter = {
    scheduledDateStr: dateStr,
    collectionStatus: { $nin: INACTIVE_COLLECTION_STATUSES },
    ...(excludeCollectionId ? { _id: { $ne: excludeCollectionId } } : {}),
  };

  const [dayCount, slotCount] = await Promise.all([
    Collection.countDocuments(baseFilter),
    Collection.countDocuments({ ...baseFilter, timeSlot }),
  ]);

  if (dayCount >= cfg.dailyCapacity) {
    return { ok: false, status: 409, message: `Daily collection capacity reached for ${dateStr}. Please choose another date.` };
  }

  if (slotCount >= cfg.maxPerSlot) {
    return { ok: false, status: 409, message: `Time slot "${timeSlot}" on ${dateStr} is full. Please choose another slot.` };
  }

  return { ok: true, targetDate, settings, cfg };
};

const serializeCollection = (c) => ({
  id: c._id.toString(),
  submissionCode: c.submissionCode || c._id.toString().slice(-6).toUpperCase(),
  userId: c.user?._id ? c.user._id.toString() : c.user?.toString?.() || '',
  userName: c.userName || c.user?.firstName || c.user?.name || 'Member',
  userPhone: c.user?.phone || '',
  wasteType: c.wasteType,
  quantity: c.quantity,
  actualQuantity: c.actualQuantity,
  location: c.location,
  submissionDate: c.submissionDate || c.createdAt,
  collectionDate: c.collectionDate,
  scheduledDateStr: c.scheduledDateStr || (c.collectionDate ? getLocalDateStr(new Date(c.collectionDate)) : ''),
  timeSlot: c.timeSlot || '8:00 AM - 10:00 AM',
  imageUrl: c.imageUrl || '',
  description: c.description || '',
  status: c.status,
  collectionStatus: c.collectionStatus || 'Pending Confirmation',
  rescheduleRequest: c.rescheduleRequest || null,
  assignedStaff: c.assignedStaff || '',
  adminRemarks: c.adminRemarks || '',
  ratePerKgApplied: c.ratePerKgApplied || 0,
  cashRewardAmount: c.cashRewardAmount || 0,
  pointsEarned: c.pointsEarned || 0,
  rewardCredited: Boolean(c.rewardCredited),
  biogasYieldEstimated: c.biogasYieldEstimated || 0,
  fertilizerYieldEstimated: c.fertilizerYieldEstimated || 0,
  statusHistory: c.statusHistory || [],
  createdAt: c.createdAt,
});

// @desc    Get available dates & time slots for collection scheduling
// @route   GET /api/collections/availability
// @access  Private
export const getAvailability = async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    const cfg = normalizeScheduleConfig(settings);
    const now = new Date();
    const todayStr = getLocalDateStr(now);
    const dateStr = req.query.date || todayStr;

    const targetDate = parseDateStr(dateStr);
    let dateValid = Boolean(targetDate && dateStr >= todayStr);
    let reason = '';

    if (!targetDate) {
      reason = 'Invalid date format.';
    } else if (dateStr < todayStr) {
      reason = 'Past dates cannot be scheduled.';
    } else if (!cfg.availableDays.includes(DAY_NAMES[targetDate.getDay()])) {
      dateValid = false;
      reason = `No collections on ${DAY_NAMES[targetDate.getDay()]}.`;
    } else if (cfg.unavailableDates.includes(dateStr)) {
      dateValid = false;
      reason = 'Date marked unavailable by administrator.';
    } else if (dateStr === todayStr && now.getHours() >= cfg.sameDayCutoffHour) {
      dateValid = false;
      reason = `Same-day cutoff (${cfg.sameDayCutoffHour}:00) passed.`;
    }

    const activeOnDate = await Collection.find({
      scheduledDateStr: dateStr,
      collectionStatus: { $nin: INACTIVE_COLLECTION_STATUSES },
    })
      .select('timeSlot')
      .lean();

    const dayBooked = activeOnDate.length;
    const slotCounts = activeOnDate.reduce((acc, item) => {
      acc[item.timeSlot] = (acc[item.timeSlot] || 0) + 1;
      return acc;
    }, {});

    const slots = cfg.timeSlots.map((slot) => {
      const booked = slotCounts[slot] || 0;
      const remaining = Math.max(0, cfg.maxPerSlot - booked);
      const dayRemaining = Math.max(0, cfg.dailyCapacity - dayBooked);
      return {
        slot,
        booked,
        maxPerSlot: cfg.maxPerSlot,
        remaining: Math.min(remaining, dayRemaining),
        available: dateValid && dayRemaining > 0 && remaining > 0,
      };
    });

    return res.status(200).json({
      success: true,
      date: dateStr,
      dateAvailable: dateValid && dayBooked < cfg.dailyCapacity,
      reason,
      dailyCapacity: cfg.dailyCapacity,
      dailyBooked: dayBooked,
      config: cfg,
      slots,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    User-only biowaste submission + collection scheduling
// @route   POST /api/users/contributions
// @access  Private (role === 'user' ONLY)
export const submitBiowaste = async (req, res, next) => {
  try {
    const {
      waste,
      wasteType,
      quantity,
      location,
      collection_date,
      collectionDate,
      timeSlot,
      description,
      idempotencyKey,
    } = req.body;

    const chosenCategory = wasteType || waste;
    if (!WASTE_CATEGORIES.includes(chosenCategory)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid biowaste category.',
        detail: 'Please select a valid biowaste category.',
      });
    }

    const qty = parseFloat(quantity);
    if (!Number.isFinite(qty) || qty < 0.1 || qty > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Estimated quantity must be between 0.1 kg and 5000 kg.',
        detail: 'Estimated quantity must be between 0.1 kg and 5000 kg.',
      });
    }

    const cleanLocation = String(location || '').trim();
    if (!cleanLocation) {
      return res.status(400).json({
        success: false,
        message: 'Collection location/address is required.',
        detail: 'Collection location/address is required.',
      });
    }

    const dateStr = String(collectionDate || collection_date || '').trim();
    const chosenSlot = String(timeSlot || '').trim();

    if (idempotencyKey) {
      const duplicate = await Collection.findOne({
        user: req.user._id,
        idempotencyKey: String(idempotencyKey),
      });
      if (duplicate) {
        return res.status(200).json({
          success: true,
          message: 'Biowaste submission already recorded.',
          collection: serializeCollection(duplicate),
        });
      }
    }

    const availability = await validateSlotAvailability(dateStr, chosenSlot);
    if (!availability.ok) {
      return res.status(availability.status).json({
        success: false,
        message: availability.message,
        detail: availability.message,
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
        detail: 'User account not found.',
      });
    }

    const imageUrl = req.file ? `/uploads/waste/${req.file.filename}` : '';
    const submissionCode = `ECO-W${Math.floor(10000 + Math.random() * 90000)}`;
    const displayName = user.firstName || user.name;

    const newCollection = await Collection.create({
      submissionCode,
      user: user._id,
      userName: displayName,
      wasteType: chosenCategory,
      quantity: qty,
      actualQuantity: null,
      pointsEarned: 0,
      cashRewardAmount: 0,
      rewardCredited: false,
      biogasYieldEstimated: 0,
      fertilizerYieldEstimated: 0,
      location: cleanLocation,
      submissionDate: new Date(),
      collectionDate: availability.targetDate,
      scheduledDateStr: dateStr,
      timeSlot: chosenSlot,
      imageUrl,
      description: String(description || '').trim(),
      status: 'Pending',
      collectionStatus: 'Pending Confirmation',
      idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      statusHistory: [
        {
          status: 'Pending',
          collectionStatus: 'Pending Confirmation',
          note: `Submitted (${qty} kg ${chosenCategory}) for ${dateStr} (${chosenSlot})`,
          changedBy: user._id,
          timestamp: new Date(),
        },
      ],
    });

    await Promise.all([
      createNotification({
        user: user._id,
        audience: 'user',
        title: 'Biowaste Submission Received',
        message: `Submission #${submissionCode} (${qty} kg ${chosenCategory}) scheduled for ${dateStr} (${chosenSlot}) is awaiting Admin confirmation.`,
        type: 'collection',
      }),
      createNotification({
        audience: 'admin',
        title: 'New Biowaste & Collection Request',
        message: `${displayName} submitted ${qty} kg of ${chosenCategory} for ${dateStr} (${chosenSlot}).`,
        type: 'collection',
      }),
    ]);

    return res.status(201).json({
      success: true,
      message: 'Biowaste submission and collection schedule saved! Pending Admin verification.',
      collection: serializeCollection(newCollection),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get authenticated user's submissions and collection schedules
// @route   GET /api/users/collections
// @access  Private (role === 'user')
export const getMyCollections = async (req, res, next) => {
  try {
    const collections = await Collection.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      collections: collections.map(serializeCollection),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    User requests collection rescheduling (cannot directly alter confirmed schedule)
// @route   PATCH /api/users/collections/:id/reschedule
// @access  Private (role === 'user', owner only)
export const requestReschedule = async (req, res, next) => {
  try {
    const { requestedDate, requestedTimeSlot, reason } = req.body;
    const collection = await Collection.findOne({ _id: req.params.id, user: req.user._id });

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found.',
        detail: 'Collection request not found.',
      });
    }

    const nonReschedulable = ['Collected', 'Cancelled', 'Rejected', 'Collection In Progress'];
    if (nonReschedulable.includes(collection.collectionStatus)) {
      return res.status(400).json({
        success: false,
        message: `Cannot reschedule a collection that is "${collection.collectionStatus}".`,
        detail: `Cannot reschedule a collection that is "${collection.collectionStatus}".`,
      });
    }

    const dateStr = String(requestedDate || '').trim();
    const slot = String(requestedTimeSlot || '').trim();
    const availability = await validateSlotAvailability(dateStr, slot, collection._id);
    if (!availability.ok) {
      return res.status(availability.status).json({
        success: false,
        message: availability.message,
        detail: availability.message,
      });
    }

    collection.collectionStatus = 'Reschedule Requested';
    collection.rescheduleRequest = {
      requestedDate: dateStr,
      requestedTimeSlot: slot,
      reason: String(reason || '').trim(),
      requestedAt: new Date(),
    };
    collection.statusHistory.push({
      status: collection.status,
      collectionStatus: 'Reschedule Requested',
      note: `User requested reschedule to ${dateStr} (${slot})`,
      changedBy: req.user._id,
      timestamp: new Date(),
    });
    await collection.save();

    await Promise.all([
      createNotification({
        user: req.user._id,
        audience: 'user',
        title: 'Reschedule Request Sent',
        message: `Your reschedule request for #${collection.submissionCode} to ${dateStr} (${slot}) is pending Admin confirmation.`,
        type: 'schedule',
      }),
      createNotification({
        audience: 'admin',
        title: 'Collection Reschedule Requested',
        message: `${collection.userName} requested rescheduling #${collection.submissionCode} to ${dateStr} (${slot}).`,
        type: 'schedule',
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Reschedule request submitted for Admin approval.',
      collection: serializeCollection(collection),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    User cancels an eligible collection request
// @route   PATCH /api/users/collections/:id/cancel
// @access  Private (role === 'user', owner only)
export const cancelCollection = async (req, res, next) => {
  try {
    const collection = await Collection.findOne({ _id: req.params.id, user: req.user._id });
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found.',
        detail: 'Collection request not found.',
      });
    }

    const nonCancellable = ['Collected', 'Collection In Progress', 'Cancelled', 'Rejected'];
    if (nonCancellable.includes(collection.collectionStatus) || collection.rewardCredited) {
      return res.status(400).json({
        success: false,
        message: `Collection in status "${collection.collectionStatus}" cannot be cancelled.`,
        detail: `Collection in status "${collection.collectionStatus}" cannot be cancelled.`,
      });
    }

    collection.collectionStatus = 'Cancelled';
    collection.statusHistory.push({
      status: collection.status,
      collectionStatus: 'Cancelled',
      note: 'Cancelled by user',
      changedBy: req.user._id,
      timestamp: new Date(),
    });
    await collection.save();

    await Promise.all([
      createNotification({
        user: req.user._id,
        audience: 'user',
        title: 'Collection Cancelled',
        message: `Collection #${collection.submissionCode} has been cancelled.`,
        type: 'schedule',
      }),
      createNotification({
        audience: 'admin',
        title: 'Collection Cancelled by User',
        message: `${collection.userName} cancelled collection #${collection.submissionCode}.`,
        type: 'schedule',
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Collection request cancelled.',
      collection: serializeCollection(collection),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin lists all waste submissions & collection requests with filters
// @route   GET /api/admin/collections
// @access  Private (Admin)
export const getAdminCollections = async (req, res, next) => {
  try {
    const { date, status, collectionStatus, category } = req.query;
    const filter = {};
    if (date) filter.scheduledDateStr = String(date).trim();
    if (status) filter.status = String(status).trim();
    if (collectionStatus) filter.collectionStatus = String(collectionStatus).trim();
    if (category) filter.wasteType = String(category).trim();

    const collections = await Collection.find(filter)
      .populate('user', 'firstName name username phone')
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();

    return res.status(200).json({
      success: true,
      collections: collections.map(serializeCollection),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin verifies weight, updates submission/collection status, and credits rewards once
// @route   PATCH /api/admin/collections/:id/verify
// @access  Private (Admin)
export const verifyAndManageCollection = async (req, res, next) => {
  try {
    const {
      status,
      collectionStatus,
      actualQuantity,
      wasteType,
      assignedStaff,
      adminRemarks,
    } = req.body;

    const existing = await Collection.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Waste submission not found.',
        detail: 'Waste submission not found.',
      });
    }

    if (status && !SUBMISSION_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid submission status.',
        detail: 'Invalid submission status.',
      });
    }

    if (collectionStatus && !COLLECTION_STATUSES.includes(collectionStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid collection status.',
        detail: 'Invalid collection status.',
      });
    }

    let verifiedWeight = existing.actualQuantity;
    if (actualQuantity !== undefined && actualQuantity !== null && actualQuantity !== '') {
      const parsedWeight = parseFloat(actualQuantity);
      if (!Number.isFinite(parsedWeight) || parsedWeight < 0) {
        return res.status(400).json({
          success: false,
          message: 'Actual collected weight must be 0 or greater.',
          detail: 'Actual collected weight must be 0 or greater.',
        });
      }
      verifiedWeight = parsedWeight;
    }

    const nextSubmissionStatus = status || existing.status;
    let nextCollectionStatus = collectionStatus || existing.collectionStatus;

    if (nextSubmissionStatus === 'Rejected' && !collectionStatus) {
      nextCollectionStatus = 'Rejected';
    } else if (nextSubmissionStatus === 'Collected' && !collectionStatus) {
      nextCollectionStatus = 'Collected';
    } else if (nextSubmissionStatus === 'Approved' && existing.collectionStatus === 'Pending Confirmation' && !collectionStatus) {
      nextCollectionStatus = 'Confirmed';
    }

    if (wasteType && [...WASTE_CATEGORIES, 'Contaminated Waste'].includes(wasteType)) {
      existing.wasteType = wasteType;
    }
    if (assignedStaff !== undefined) existing.assignedStaff = String(assignedStaff).trim();
    if (adminRemarks !== undefined) existing.adminRemarks = String(adminRemarks).trim();
    if (verifiedWeight !== null) existing.actualQuantity = verifiedWeight;

    existing.status = nextSubmissionStatus;
    existing.collectionStatus = nextCollectionStatus;
    existing.verifiedBy = req.user._id;
    existing.verifiedAt = new Date();
    existing.statusHistory.push({
      status: nextSubmissionStatus,
      collectionStatus: nextCollectionStatus,
      note: existing.adminRemarks || `Updated by Admin (${nextSubmissionStatus} / ${nextCollectionStatus})`,
      changedBy: req.user._id,
      timestamp: new Date(),
    });
    await existing.save();

    // Credit rewards ONLY when verified & approved/collected, using actualQuantity, at most ONCE
    const isRewardEligibleStatus =
      (nextSubmissionStatus === 'Approved' || nextSubmissionStatus === 'Collected' || nextCollectionStatus === 'Collected') &&
      nextSubmissionStatus !== 'Rejected' &&
      nextCollectionStatus !== 'Rejected' &&
      nextCollectionStatus !== 'Cancelled' &&
      nextCollectionStatus !== 'Missed';

    if (isRewardEligibleStatus && verifiedWeight !== null && verifiedWeight > 0 && !existing.rewardCredited) {
      const settings = await getOrCreateSettings();
      const wasteRates = normalizeWasteRates(settings);
      const pointsPerRupee = Math.max(1, Number(settings.pointsPerRupee || 100));
      const isContaminated = existing.wasteType === 'Contaminated Waste';
      const ratePerKg = isContaminated ? 0 : (wasteRates[existing.wasteType] ?? 1);
      const cashReward = +(verifiedWeight * ratePerKg).toFixed(2);
      const pointsEarned = isContaminated ? 0 : Math.round(verifiedWeight * ratePerKg * pointsPerRupee);
      const biogasEst = isContaminated ? 0 : +(verifiedWeight * (settings.biogasYieldFactor || 0.3)).toFixed(2);
      const fertEst = isContaminated ? 0 : +(verifiedWeight * (settings.fertilizerYieldFactor || 0.45)).toFixed(2);

      // Atomic guard against duplicate reward credits
      const locked = await Collection.findOneAndUpdate(
        { _id: existing._id, rewardCredited: false },
        {
          $set: {
            rewardCredited: true,
            ratePerKgApplied: ratePerKg,
            cashRewardAmount: cashReward,
            pointsEarned,
            biogasYieldEstimated: biogasEst,
            fertilizerYieldEstimated: fertEst,
          },
        },
        { new: true },
      );

      if (locked) {
        const updatedUser = await User.findByIdAndUpdate(
          existing.user,
          {
            $inc: {
              verifiedWasteKg: verifiedWeight,
              wasteAdded: isContaminated ? 0 : verifiedWeight,
              biogasGenerated: biogasEst,
              points: pointsEarned,
              totalPointsEarned: pointsEarned,
              totalEarnedAmount: cashReward,
            },
          },
          { new: true },
        );

        if (updatedUser) {
          updatedUser.verifiedWasteKg = +updatedUser.verifiedWasteKg.toFixed(1);
          updatedUser.wasteAdded = +updatedUser.wasteAdded.toFixed(1);
          updatedUser.biogasGenerated = +updatedUser.biogasGenerated.toFixed(1);
          updatedUser.totalEarnedAmount = +updatedUser.totalEarnedAmount.toFixed(2);
          await updatedUser.save();

          if (pointsEarned > 0) {
            await PointsTransaction.create({
              transactionId: `TX-${Math.floor(100000 + Math.random() * 900000)}`,
              user: updatedUser._id,
              type: 'credit',
              category: 'waste_reward',
              amount: pointsEarned,
              pointsDelta: pointsEarned,
              currencyAmount: cashReward,
              conversionRateUsed: pointsPerRupee,
              points: `+${pointsEarned.toLocaleString()}`,
              description: `Waste submission reward: ${existing.wasteType} (${verifiedWeight} kg verified @ ₹${ratePerKg}/kg)`,
              date: formatDate(Date.now()),
              relatedCollection: existing._id,
              balanceAfter: updatedUser.points,
              status: 'Completed',
            });
          }

          await createNotification({
            user: updatedUser._id,
            audience: 'user',
            title: 'Reward Points Credited to Your Wallet',
            message: `${verifiedWeight} kg of ${existing.wasteType} verified! +${pointsEarned.toLocaleString()} points (₹${+(pointsEarned / pointsPerRupee).toFixed(2)} value) credited.`,
            type: 'wallet',
          });
        }

        Object.assign(existing, locked.toObject());
      }
    }

    // Status notifications to user
    const statusMessages = {
      Confirmed: `Collection #${existing.submissionCode} confirmed for ${existing.scheduledDateStr} (${existing.timeSlot}).`,
      'Collection In Progress': `Collection team is en route for #${existing.submissionCode}.`,
      Collected: `Waste for #${existing.submissionCode} has been collected (${verifiedWeight ?? existing.quantity} kg).`,
      Missed: `Collection #${existing.submissionCode} was marked as Missed. Please reschedule.`,
      Rejected: `Submission #${existing.submissionCode} was rejected.${existing.adminRemarks ? ` Reason: ${existing.adminRemarks}` : ''}`,
    };

    const notifText = statusMessages[nextCollectionStatus] || (nextSubmissionStatus === 'Approved'
      ? `Submission #${existing.submissionCode} has been approved.`
      : '');

    if (notifText) {
      await createNotification({
        user: existing.user,
        audience: 'user',
        title: `Collection Status: ${nextCollectionStatus}`,
        message: notifText,
        type: 'schedule',
      });
    }

    const populated = await Collection.findById(existing._id)
      .populate('user', 'firstName name username phone')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Collection updated successfully.',
      collection: serializeCollection(populated),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin approves or rejects a user's reschedule request
// @route   PATCH /api/admin/collections/:id/reschedule-decision
// @access  Private (Admin)
export const decideReschedule = async (req, res, next) => {
  try {
    const { decision, adminRemarks } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be "approve" or "reject".',
        detail: 'Decision must be "approve" or "reject".',
      });
    }

    const collection = await Collection.findById(req.params.id);
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection request not found.',
        detail: 'Collection request not found.',
      });
    }

    if (collection.collectionStatus !== 'Reschedule Requested' || !collection.rescheduleRequest?.requestedDate) {
      return res.status(400).json({
        success: false,
        message: 'No pending reschedule request found on this collection.',
        detail: 'No pending reschedule request found on this collection.',
      });
    }

    if (decision === 'approve') {
      const { requestedDate, requestedTimeSlot } = collection.rescheduleRequest;
      const availability = await validateSlotAvailability(requestedDate, requestedTimeSlot, collection._id);
      if (!availability.ok) {
        return res.status(availability.status).json({
          success: false,
          message: availability.message,
          detail: availability.message,
        });
      }

      collection.scheduledDateStr = requestedDate;
      collection.collectionDate = availability.targetDate;
      collection.timeSlot = requestedTimeSlot;
      collection.collectionStatus = 'Rescheduled';
      collection.adminRemarks = String(adminRemarks || 'Reschedule confirmed').trim();
      collection.rescheduleRequest = { requestedDate: '', requestedTimeSlot: '', reason: '' };
      collection.statusHistory.push({
        status: collection.status,
        collectionStatus: 'Rescheduled',
        note: `Reschedule approved for ${requestedDate} (${requestedTimeSlot})`,
        changedBy: req.user._id,
        timestamp: new Date(),
      });
      await collection.save();

      await createNotification({
        user: collection.user,
        audience: 'user',
        title: 'New Collection Date Confirmed',
        message: `Reschedule approved! #${collection.submissionCode} is now scheduled for ${requestedDate} (${requestedTimeSlot}).`,
        type: 'schedule',
      });
    } else {
      collection.collectionStatus = 'Confirmed';
      collection.adminRemarks = String(adminRemarks || 'Reschedule request declined').trim();
      collection.rescheduleRequest = { requestedDate: '', requestedTimeSlot: '', reason: '' };
      collection.statusHistory.push({
        status: collection.status,
        collectionStatus: 'Confirmed',
        note: `Reschedule rejected: ${collection.adminRemarks}`,
        changedBy: req.user._id,
        timestamp: new Date(),
      });
      await collection.save();

      await createNotification({
        user: collection.user,
        audience: 'user',
        title: 'Reschedule Request Declined',
        message: `Reschedule for #${collection.submissionCode} was declined. Original slot ${collection.scheduledDateStr} (${collection.timeSlot}) remains active.`,
        type: 'schedule',
      });
    }

    return res.status(200).json({
      success: true,
      message: `Reschedule request ${decision}d.`,
      collection: serializeCollection(collection),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin updates collection schedule config, waste cash rates, and yield assumptions
// @route   PATCH /api/admin/schedule-config
// @access  Private (Admin)
export const updateAdminConfig = async (req, res, next) => {
  try {
    const {
      collectionScheduleConfig,
      wasteRates,
      biogasYieldFactor,
      fertilizerYieldFactor,
      deliveryCharge,
      pricePerKg,
      pointsPerRupee,
      minWithdrawalRupees,
      rewardRate,
    } = req.body;

    const settings = await getOrCreateSettings();

    if (collectionScheduleConfig && typeof collectionScheduleConfig === 'object') {
      const current = normalizeScheduleConfig(settings);
      const nextDays = Array.isArray(collectionScheduleConfig.availableDays)
        ? collectionScheduleConfig.availableDays.filter((d) => DAY_NAMES.includes(d))
        : current.availableDays;
      const nextSlots = Array.isArray(collectionScheduleConfig.timeSlots)
        ? collectionScheduleConfig.timeSlots.map((s) => String(s).trim()).filter(Boolean)
        : current.timeSlots;
      const nextUnavailable = Array.isArray(collectionScheduleConfig.unavailableDates)
        ? collectionScheduleConfig.unavailableDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        : current.unavailableDates;

      const dailyCapacity = Number(collectionScheduleConfig.dailyCapacity ?? current.dailyCapacity);
      const maxPerSlot = Number(collectionScheduleConfig.maxPerSlot ?? current.maxPerSlot);
      const sameDayCutoffHour = Number(collectionScheduleConfig.sameDayCutoffHour ?? current.sameDayCutoffHour);

      if (!nextDays.length || !nextSlots.length || dailyCapacity < 1 || maxPerSlot < 1) {
        return res.status(400).json({
          success: false,
          message: 'Please provide valid available days, time slots, and positive capacities.',
          detail: 'Please provide valid available days, time slots, and positive capacities.',
        });
      }

      settings.collectionScheduleConfig = {
        availableDays: nextDays,
        dailyCapacity,
        maxPerSlot,
        timeSlots: nextSlots,
        unavailableDates: nextUnavailable,
        sameDayCutoffHour: Math.min(23, Math.max(0, sameDayCutoffHour)),
      };
    }

    if (wasteRates && typeof wasteRates === 'object') {
      const updatedRates = normalizeWasteRates(settings);
      for (const [k, v] of Object.entries(wasteRates)) {
        const num = Number(v);
        if (!Number.isFinite(num) || num < 0) {
          return res.status(400).json({
            success: false,
            message: `Invalid rate for "${k}". Rate must be 0 or greater.`,
            detail: `Invalid rate for "${k}". Rate must be 0 or greater.`,
          });
        }
        updatedRates[k] = num;
      }
      settings.wasteRates = updatedRates;
    }

    if (biogasYieldFactor !== undefined) {
      const val = Number(biogasYieldFactor);
      if (!Number.isFinite(val) || val < 0 || val > 2) {
        return res.status(400).json({ success: false, message: 'Invalid biogas yield factor.', detail: 'Invalid biogas yield factor.' });
      }
      settings.biogasYieldFactor = val;
    }

    if (fertilizerYieldFactor !== undefined) {
      const val = Number(fertilizerYieldFactor);
      if (!Number.isFinite(val) || val < 0 || val > 2) {
        return res.status(400).json({ success: false, message: 'Invalid fertilizer yield factor.', detail: 'Invalid fertilizer yield factor.' });
      }
      settings.fertilizerYieldFactor = val;
    }

    if (deliveryCharge !== undefined) {
      const val = Number(deliveryCharge);
      if (!Number.isFinite(val) || val < 0) {
        return res.status(400).json({ success: false, message: 'Invalid delivery charge.', detail: 'Invalid delivery charge.' });
      }
      settings.deliveryCharge = val;
    }

    if (pricePerKg !== undefined) {
      const val = Number(pricePerKg);
      if (!Number.isFinite(val) || val < 1) {
        return res.status(400).json({ success: false, message: 'Invalid biogas price per kg.', detail: 'Invalid biogas price per kg.' });
      }
      settings.pricePerKg = val;
    }

    if (pointsPerRupee !== undefined) {
      const val = Number(pointsPerRupee);
      if (!Number.isFinite(val) || val < 1) {
        return res.status(400).json({ success: false, message: 'Points per ₹1 must be at least 1.', detail: 'Points per ₹1 must be at least 1.' });
      }
      settings.pointsPerRupee = val;
    }

    if (minWithdrawalRupees !== undefined) {
      const val = Number(minWithdrawalRupees);
      if (!Number.isFinite(val) || val < 50) {
        return res.status(400).json({ success: false, message: 'Minimum withdrawal must be at least ₹50.', detail: 'Minimum withdrawal must be at least ₹50.' });
      }
      settings.minWithdrawalRupees = val;
    }

    if (rewardRate !== undefined) {
      const val = Number(rewardRate);
      if (!Number.isFinite(val) || val < 1) {
        return res.status(400).json({ success: false, message: 'Reward rate must be at least 1.', detail: 'Reward rate must be at least 1.' });
      }
      settings.rewardRate = val;
    }

    await settings.save();

    return res.status(200).json({
      success: true,
      message: 'Configuration updated successfully.',
      wasteRates: normalizeWasteRates(settings),
      collectionScheduleConfig: normalizeScheduleConfig(settings),
      biogasYieldFactor: settings.biogasYieldFactor,
      fertilizerYieldFactor: settings.fertilizerYieldFactor,
      deliveryCharge: settings.deliveryCharge,
      pricePerKg: settings.pricePerKg,
      pointsPerRupee: settings.pointsPerRupee,
      minWithdrawalRupees: settings.minWithdrawalRupees,
      rewardRate: settings.rewardRate,
    });
  } catch (error) {
    return next(error);
  }
};

export { getOrCreateSettings, normalizeScheduleConfig, normalizeWasteRates, serializeCollection };
