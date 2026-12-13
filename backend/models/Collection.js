import mongoose from 'mongoose';

export const WASTE_CATEGORIES = [
  'Vegetable and Fruit Waste',
  'Cooked Food Waste',
  'Non-Vegetarian Waste (Meat, Fish, Eggs)',
  'Garden and Plant Waste',
  'Agricultural Waste',
  'Other Organic Waste',
];

export const ALL_WASTE_TYPES = [
  ...WASTE_CATEGORIES,
  'Contaminated Waste',
  // Legacy values preserved for existing records
  'Food Waste',
  'Vegetable Waste',
  'Canteen Scraps',
  'Agri-Biomass',
  'Brewery / Spent Grain',
];

export const SUBMISSION_STATUSES = [
  'Pending',
  'Under Review',
  'Approved',
  'Rejected',
  'Collected',
];

export const COLLECTION_STATUSES = [
  'Scheduled',
  'Pending Confirmation',
  'Confirmed',
  'Reschedule Requested',
  'Rescheduled',
  'Collection In Progress',
  'Collected',
  'Missed',
  'Cancelled',
  'Rejected',
];

const collectionSchema = new mongoose.Schema(
  {
    submissionCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      default: '',
    },
    userEmail: {
      type: String,
      default: '',
      lowercase: true,
    },
    wasteType: {
      type: String,
      required: [true, 'Please select waste category'],
      enum: ALL_WASTE_TYPES,
      default: 'Vegetable and Fruit Waste',
    },
    quantity: {
      type: Number,
      required: [true, 'Please provide estimated quantity in kg'],
      min: [0.1, 'Quantity must be at least 0.1 kg'],
    },
    actualQuantity: {
      type: Number,
      min: 0,
      default: null,
    },
    pointsEarned: {
      type: Number,
      default: 0,
    },
    ratePerKgApplied: {
      type: Number,
      default: 0,
    },
    cashRewardAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    rewardCredited: {
      type: Boolean,
      default: false,
    },
    biogasYieldEstimated: {
      type: Number,
      default: 0,
    },
    fertilizerYieldEstimated: {
      type: Number,
      default: 0,
    },
    location: {
      type: String,
      required: [true, 'Please provide collection location'],
      trim: true,
    },
    submissionDate: {
      type: Date,
      default: Date.now,
    },
    collectionDate: {
      type: Date,
      required: [true, 'Please select collection date'],
    },
    scheduledDateStr: {
      type: String,
      default: '',
      index: true,
    },
    timeSlot: {
      type: String,
      default: '8:00 AM - 10:00 AM',
      trim: true,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: SUBMISSION_STATUSES,
      default: 'Pending',
    },
    collectionStatus: {
      type: String,
      enum: COLLECTION_STATUSES,
      default: 'Pending Confirmation',
    },
    rescheduleRequest: {
      requestedDate: { type: String, default: '' },
      requestedTimeSlot: { type: String, default: '' },
      reason: { type: String, default: '' },
      requestedAt: { type: Date },
    },
    assignedStaff: {
      type: String,
      default: '',
      trim: true,
    },
    adminRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    statusHistory: [
      {
        status: { type: String, default: '' },
        collectionStatus: { type: String, default: '' },
        note: { type: String, default: '' },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    idempotencyKey: {
      type: String,
      sparse: true,
    },
    collector: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    collectorName: {
      type: String,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

collectionSchema.index({ user: 1, createdAt: -1 });
collectionSchema.index({ scheduledDateStr: 1, timeSlot: 1, collectionStatus: 1 });

export const Collection = mongoose.model('Collection', collectionSchema);
export default Collection;
