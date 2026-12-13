import mongoose from 'mongoose';

export const FERTILIZER_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const orderItemSchema = new mongoose.Schema(
  {
    fertilizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Fertilizer',
      required: true,
    },
    name: { type: String, required: true },
    unit: { type: String, required: true },
    pricePerUnit: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const fertilizerOrderSchema = new mongoose.Schema(
  {
    orderId: {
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
    userPhone: {
      type: String,
      default: '',
      trim: true,
    },
    items: {
      type: [orderItemSchema],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Order must contain at least one product'],
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryAddress: {
      type: String,
      required: [true, 'Delivery address is required'],
      trim: true,
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: ['Cash on Delivery', 'UPI on Delivery', 'EcoGas Wallet'],
      default: 'Cash on Delivery',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Refunded'],
      default: 'Pending',
    },
    status: {
      type: String,
      enum: FERTILIZER_ORDER_STATUSES,
      default: 'Pending',
    },
    stockRestored: {
      type: Boolean,
      default: false,
    },
    adminNotes: {
      type: String,
      default: '',
      trim: true,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
);

fertilizerOrderSchema.index({ user: 1, createdAt: -1 });
fertilizerOrderSchema.index({ status: 1, createdAt: -1 });

export const FertilizerOrder = mongoose.model('FertilizerOrder', fertilizerOrderSchema);
export default FertilizerOrder;
