import mongoose from 'mongoose';

export const WITHDRAWAL_STATUSES = [
  'Pending',
  'Approved',
  'Processing',
  'Paid',
  'Rejected',
];

const withdrawalRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    userUsername: {
      type: String,
      default: '',
      trim: true,
    },
    upiId: {
      type: String,
      required: [true, 'UPI ID is required'],
      trim: true,
      lowercase: true,
      match: [/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, 'Invalid UPI ID format'],
    },
    amount: {
      type: Number,
      required: [true, 'Withdrawal amount is required'],
      min: [50, 'Minimum withdrawal amount is ₹50'],
    },
    pointsRedeemed: {
      type: Number,
      required: true,
      min: 1,
    },
    conversionRateUsed: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: WITHDRAWAL_STATUSES,
      default: 'Pending',
    },
    adminRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    transactionRef: {
      type: String,
      default: '',
      trim: true,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    processedAt: {
      type: Date,
    },
    paymentCompletedAt: {
      type: Date,
    },
    auditLog: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        actor: { type: String, default: 'system' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

withdrawalRequestSchema.index({ user: 1, createdAt: -1 });
withdrawalRequestSchema.index({ status: 1, createdAt: -1 });
withdrawalRequestSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

export const WithdrawalRequest = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);
export default WithdrawalRequest;
