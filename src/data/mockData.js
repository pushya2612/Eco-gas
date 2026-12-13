// EcoGas Clean Data Constants & Initial Empty State

export const initialUserData = {
  name: "New Member",
  email: "",
  organization: "EcoGas Household",
  location: "Coimbatore, Tamil Nadu",
  wasteAdded: 0,
  biogasGenerated: 0,
  points: 0,
  purchases: 0,
};

export const initialActivityTimeline = [];

export const initialTransactions = [];

export const initialOrders = [];

export const initialAdminStats = {
  totalUsers: 0,
  totalWasteCollected: 0,
  biogasProduced: 0,
  pointsDistributed: 0,
  totalOrders: 0,
  pendingDeliveries: 0,
};

export const initialAdminWasteContributions = [];

export const initialProductionMetrics = {
  wasteProcessed: 0,
  biogasProduced: 0,
  bioFertilizer: 0,
};

export const productionMonthlyData = [
  { month: "Jan", waste: 0, biogas: 0, fertilizer: 0 },
  { month: "Feb", waste: 0, biogas: 0, fertilizer: 0 },
  { month: "Mar", waste: 0, biogas: 0, fertilizer: 0 },
  { month: "Apr", waste: 0, biogas: 0, fertilizer: 0 },
  { month: "May", waste: 0, biogas: 0, fertilizer: 0 },
  { month: "Jun", waste: 0, biogas: 0, fertilizer: 0 },
];

export const initialDeliveries = [];

export const initialAdminUsers = [];

export const WASTE_CATEGORIES = [
  "Food Waste",
  "Vegetable Waste",
  "Canteen Scraps",
  "Agri-Biomass",
  "Brewery / Spent Grain",
];
