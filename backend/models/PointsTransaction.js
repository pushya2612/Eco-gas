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
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    points: {
      type: String, // e.g. "+1,500" or "-500"
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    date: {
      type: String, // formatted e.g. "06 Sep 2026" or "Just now"
      required: true,
    },
    relatedCollection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Collection',
    },
    relatedBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
    },
    balanceAfter: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Completed', 'Pending', 'Failed'],
      default: 'Completed',
    },
    category: {
      type: String,
      enum: ['points', 'cash_reward', 'withdrawal', 'refund'],
      default: 'points',
    },
    currencyAmount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const PointsTransaction = mongoose.model('PointsTransaction', pointsTransactionSchema);
export default PointsTransaction;
