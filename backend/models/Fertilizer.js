import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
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
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

const fertilizerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    productType: {
      type: String,
      enum: ['fertilizer', 'biogas'],
      default: 'fertilizer',
    },
    category: {
      type: String,
      default: 'Organic Compost',
      trim: true,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
    },
    benefits: {
      type: [String],
      default: [],
    },
    applications: {
      type: [String],
      default: [],
    },
    unit: {
      type: String,
      enum: ['kg', 'litre', 'cylinder', 'unit'],
      default: 'kg',
    },
    weightKg: {
      type: Number,
      default: 1,
      min: 0.1,
    },
    pricePerUnit: {
      type: Number,
      required: [true, 'Price per unit is required'],
      min: [1, 'Price must be at least ₹1'],
    },
    stock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    reviews: [reviewSchema],
  },
  {
    timestamps: true,
  }
);

fertilizerSchema.index({ productType: 1, isActive: 1, createdAt: 1 });

export const Fertilizer = mongoose.model('Fertilizer', fertilizerSchema);
export default Fertilizer;
