// EcoGas Shared Domain Constants & Initial Empty State

export const WASTE_CATEGORIES = [
  'Vegetable and Fruit Waste',
  'Cooked Food Waste',
  'Non-Vegetarian Waste (Meat, Fish, Eggs)',
  'Garden and Plant Waste',
  'Agricultural Waste',
  'Other Organic Waste',
];

export const DEFAULT_WASTE_RATES = {
  'Vegetable and Fruit Waste': 2,
  'Cooked Food Waste': 1.5,
  'Non-Vegetarian Waste (Meat, Fish, Eggs)': 0.5,
  'Garden and Plant Waste': 1,
  'Agricultural Waste': 1.5,
  'Other Organic Waste': 1,
  'Contaminated Waste': 0,
};

export const SUPPORT_CATEGORIES = [
  'Waste Collection',
  'Reward and UPI Payment',
  'Wallet Issues',
  'Fertilizer Orders',
  'Account Problems',
  'Technical Issues',
  'Other Queries',
];

export const initialUserData = {
  firstName: '',
  name: '',
  username: '',
  phone: '',
  organization: 'EcoGas Household',
  location: 'Coimbatore, Tamil Nadu',
  wasteAdded: 0,
  verifiedWasteKg: 0,
  biogasGenerated: 0,
  points: 0,
  purchases: 0,
  walletBalance: 0,
  totalEarnedAmount: 0,
  totalPaidAmount: 0,
  pendingWithdrawalAmount: 0,
};

export const initialAdminStats = {
  totalUsers: 0,
  totalAccounts: 0,
  totalWasteSubmitted: 0,
  totalWasteCollected: 0,
  biogasProduced: 0,
  fertilizerProduced: 0,
  pointsDistributed: 0,
  totalRewardsEarned: 0,
  totalWithdrawalsRequested: 0,
  totalPaymentsCompleted: 0,
  totalFertilizerOrders: 0,
  totalSupportQueries: 0,
  pendingSupportQueries: 0,
  totalScheduledCollections: 0,
  pendingCollections: 0,
  completedCollections: 0,
  missedCollections: 0,
  totalOrders: 0,
  pendingDeliveries: 0,
};

export const initialProductionMetrics = {
  wasteProcessed: 0,
  biogasProduced: 0,
  bioFertilizer: 0,
};

export const productionMonthlyData = [
  { month: 'Jan', waste: 0, biogas: 0, fertilizer: 0 },
  { month: 'Feb', waste: 0, biogas: 0, fertilizer: 0 },
  { month: 'Mar', waste: 0, biogas: 0, fertilizer: 0 },
  { month: 'Apr', waste: 0, biogas: 0, fertilizer: 0 },
  { month: 'May', waste: 0, biogas: 0, fertilizer: 0 },
  { month: 'Jun', waste: 0, biogas: 0, fertilizer: 0 },
];
