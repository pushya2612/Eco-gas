import mongoose from 'mongoose';

export const DEFAULT_WASTE_RATES = {
  'Vegetable and Fruit Waste': 2,
  'Cooked Food Waste': 1.5,
  'Non-Vegetarian Waste (Meat, Fish, Eggs)': 0.5,
  'Garden and Plant Waste': 1,
  'Agricultural Waste': 1.5,
  'Other Organic Waste': 1,
  'Contaminated Waste': 0,
};

export const DEFAULT_TIME_SLOTS = [
  '8:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 2:00 PM',
  '2:00 PM - 4:00 PM',
  '4:00 PM - 6:00 PM',
];

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global_settings',
      unique: true,
    },
    rewardRate: {
      type: Number,
      default: 150, // 150 points per kg base rate
      min: 1,
    },
    pointsPerRupee: {
      type: Number,
      default: 100, // 100 points = ₹1 (configurable by Admin)
      min: 1,
    },
    minWithdrawalRupees: {
      type: Number,
      default: 50, // Minimum ₹50 withdrawal
      min: 1,
    },
    biogasYieldFactor: {
      type: Number,
      default: 0.3, // Estimated kg biogas per kg verified suitable waste
      min: 0,
    },
    fertilizerYieldFactor: {
      type: Number,
      default: 0.45, // Estimated kg organic fertilizer per kg verified suitable waste
      min: 0,
    },
    pricePerKg: {
      type: Number,
      default: 80, // ₹80 per kg biogas cylinder
      min: 1,
    },
    deliveryCharge: {
      type: Number,
      default: 40, // ₹40 flat delivery charge for fertilizer orders
      min: 0,
    },
    wasteRates: {
      type: Map,
      of: Number,
      default: () => ({ ...DEFAULT_WASTE_RATES }),
    },
    collectionScheduleConfig: {
      availableDays: {
        type: [String],
        default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      },
      dailyCapacity: {
        type: Number,
        default: 20,
        min: 1,
      },
      maxPerSlot: {
        type: Number,
        default: 5,
        min: 1,
      },
      timeSlots: {
        type: [String],
        default: () => [...DEFAULT_TIME_SLOTS],
      },
      unavailableDates: {
        type: [String],
        default: [],
      },
      sameDayCutoffHour: {
        type: Number,
        default: 10,
        min: 0,
        max: 23,
      },
    },
  },
  {
    timestamps: true,
  }
);

export const Setting = mongoose.model('Setting', settingSchema);
export default Setting;
