import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      default: 'Biogas Cylinder',
      unique: true,
    },
    cylinderSizeKg: {
      type: Number,
      default: 5,
    },
    totalCylinders: {
      type: Number,
      default: 120,
      min: 0,
    },
    availableCylinders: {
      type: Number,
      default: 95,
      min: 0,
    },
    reservedCylinders: {
      type: Number,
      default: 25,
      min: 0,
    },
    biogasBulkStorageKg: {
      type: Number,
      default: 2450,
      min: 0,
    },
    pricePerKg: {
      type: Number,
      default: 80,
    },
    lastRestockedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

export const Inventory = mongoose.model('Inventory', inventorySchema);
export default Inventory;
