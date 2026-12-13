import mongoose from 'mongoose';

export const ORDER_TIMELINE_STEPS = [
  'Order Placed',
  'Order Confirmed',
  'Processing',
  'Dispatched',
  'Out for Delivery',
  'Delivered',
];

export const ORDER_STATUSES = [
  ...ORDER_TIMELINE_STEPS,
  'Cancelled',
];

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Fertilizer',
      required: true,
    },
    name: { type: String, required: true },
    productType: { type: String, enum: ['biogas', 'fertilizer'], required: true },
    productCategory: { type: String, default: '' },
    unit: { type: String, required: true },
    pricePerUnit: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    step: { type: String, required: true },
    done: { type: Boolean, default: false },
    timestamp: { type: Date, default: null },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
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
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerUsername: {
      type: String,
      default: '',
      trim: true,
    },
    customerPhone: {
      type: String,
      default: '',
      trim: true,
    },
    orderCategory: {
      type: String,
      enum: ['Biogas', 'Fertilizer', 'Mixed'],
      required: true,
    },
    items: {
      type: [orderItemSchema],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'Order must contain at least one item'],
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
      enum: ['Cash on Delivery', 'UPI on Delivery'],
      default: 'Cash on Delivery',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Refunded'],
      default: 'Pending',
    },
    deliveryStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Order Placed',
    },
    timeline: {
      type: [timelineEntrySchema],
      default: () =>
        ORDER_TIMELINE_STEPS.map((step, idx) => ({
          step,
          done: idx === 0,
          timestamp: idx === 0 ? new Date() : null,
          note: idx === 0 ? 'Order received' : '',
        })),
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
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderCategory: 1, deliveryStatus: 1, createdAt: -1 });
orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

export const Order = mongoose.model('Order', orderSchema);
export default Order;
