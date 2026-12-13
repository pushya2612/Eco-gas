import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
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
    },
    userEmail: {
      type: String,
      default: '',
      lowercase: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    cylinderType: {
      type: String,
      default: 'Smart Composite (100% Rust-free)',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryAddress: {
      type: String,
      required: true,
      trim: true,
    },
    contactPhone: {
      type: String,
      default: '+91 98421 77320',
    },
    status: {
      type: String,
      enum: ['Order Placed', 'Processing', 'Dispatched', 'Out for Delivery', 'Delivered', 'Cancelled'],
      default: 'Order Placed',
    },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Pending', 'Discounted'],
      default: 'Paid',
    },
    appliedPoints: {
      type: Number,
      default: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
    distributor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    distributorName: {
      type: String,
      default: 'Coimbatore Green Energy Hub',
    },
    timeline: [
      {
        step: { type: String, required: true },
        done: { type: Boolean, default: false },
        time: { type: String, default: 'Pending' },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
