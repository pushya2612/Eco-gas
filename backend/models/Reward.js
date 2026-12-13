import mongoose from 'mongoose';

const rewardSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    pointsCost: {
      type: Number,
      required: true,
      min: 1,
    },
    discountAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    category: {
      type: String,
      default: 'Refill Voucher',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Reward = mongoose.model('Reward', rewardSchema);
export default Reward;
