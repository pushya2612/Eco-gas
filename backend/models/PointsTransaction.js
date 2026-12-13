import mongoose from 'mongoose';

const pointsTransactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userEmail: {
      type: String,
      default: '',
      lowercase: true,
    },
    type: {
      type: String,
      enum: ['credit', 'debit'],
      required: true,
    },
    category: {
      type: String,
      enum: [
        'waste_reward',
        'points_credited',
        'withdrawal_reserved',
        'withdrawal_approved',
        'withdrawal_completed',
        'withdrawal_rejected',
        'points_refunded',
        'points_redeemed',
        'points',
        'cash_reward',
        'withdrawal',
        'refund',
      ],
      default: 'points_credited',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    pointsDelta: {
      type: Number,
      default: 0,
    },
    points: {
      type: String,
      required: true,
    },
    currencyAmount: {
      type: Number,
      default: 0,
    },
    conversionRateUsed: {
      type: Number,
      default: 100,
    },
    description: {
      type: String,
      required: true,
    },
    date: {
      type: String,
      required: true,
    },
    relatedCollection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Collection',
    },
    relatedWithdrawal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WithdrawalRequest',
    },
    relatedOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
    },
    balanceAfter: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Completed', 'Pending', 'Approved', 'Processing', 'Paid', 'Rejected', 'Failed'],
      default: 'Completed',
    },
  },
  {
    timestamps: true,
  }
);

pointsTransactionSchema.index({ user: 1, createdAt: -1 });

export const PointsTransaction = mongoose.model('PointsTransaction', pointsTransactionSchema);
export default PointsTransaction;
