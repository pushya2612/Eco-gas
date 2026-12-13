import mongoose from 'mongoose';

export const WITHDRAWAL_STATUSES = [
  'Not Requested',
  'Withdrawal Requested',
  'Payment Pending',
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
      min: [1, 'Withdrawal amount must be at least ₹1'],
    },
    status: {
      type: String,
      enum: WITHDRAWAL_STATUSES,
      default: 'Withdrawal Requested',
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
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    processedAt: {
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

export const WithdrawalRequest = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);
export default WithdrawalRequest;
