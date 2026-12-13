import mongoose from 'mongoose';

const productionSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      required: true,
      unique: true,
    },
    wasteProcessed: {
      type: Number,
      required: [true, 'Please provide waste processed in kg'],
      min: 0,
    },
    biogasProduced: {
      type: Number,
      required: [true, 'Please provide biogas produced in kg'],
      min: 0,
    },
    bioFertilizer: {
      type: Number,
      default: 0,
      min: 0,
    },
    digesterTemperature: {
      type: Number,
      default: 55, // °C
    },
    methanePurity: {
      type: Number,
      default: 96.5, // %
    },
    status: {
      type: String,
      enum: ['Processing', 'Completed', 'Maintenance'],
      default: 'Completed',
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    completionDate: {
      type: Date,
      default: Date.now,
    },
    month: {
      type: String, // e.g. "Jan", "Feb", "Mar", etc.
      required: true,
    },
    year: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    notes: {
      type: String,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

export const Production = mongoose.model('Production', productionSchema);
export default Production;
