const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const API_BASE = configuredApiUrl
  ? (/\/api$/i.test(configuredApiUrl) ? configuredApiUrl : `${configuredApiUrl}/api`)
  : (import.meta.env.DEV ? 'http://localhost:8000/api' : '');
export const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

const TOKEN_KEY = 'ecoGasToken';
const USER_KEY = 'ecoGasUser';

export function resolveImageUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${BACKEND_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    if (!API_BASE) {
      throw new Error('VITE_API_URL must be configured with the deployed EcoGas backend URL.');
    }
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch (error) {
    const err = new Error(error.message || `Unable to connect to the EcoGas backend at ${API_BASE}.`);
    err.status = 0;
    throw err;
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    if (response.status === 401 && token) {
      clearAuthSession();
      window.dispatchEvent(new Event('ecogas:session-expired'));
    }
    if (response.status === 403 && path.startsWith('/admin')) {
      window.dispatchEvent(new Event('ecogas:admin-forbidden'));
    }
    const err = new Error(error.detail || error.message || `API request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return response.status === 204 ? null : response.json();
}

export const api = {
  // Auth
  register: (payload) =>
    apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => apiRequest('/auth/me'),
  updateProfile: (payload) =>
    apiRequest('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),

  // Notifications
  getNotifications: () => apiRequest('/notifications'),
  markNotificationRead: (id) =>
    apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    apiRequest('/notifications/read-all', { method: 'PATCH' }),

  // User Dashboard & Biogas Cylinder Orders
  getUserDashboard: () => apiRequest('/users/dashboard'),
  addOrder: (order) =>
    apiRequest('/users/orders', { method: 'POST', body: JSON.stringify(order) }),
  redeemPoints: (points = 500) =>
    apiRequest('/users/rewards/redeem', { method: 'POST', body: JSON.stringify({ points }) }),

  // Biowaste Submission & Collection Scheduling
  getCollectionAvailability: (date) =>
    apiRequest(`/collections/availability?date=${encodeURIComponent(date)}`),
  submitBiowaste: (formData) =>
    apiRequest('/users/contributions', { method: 'POST', body: formData }),
  getMyCollections: () => apiRequest('/users/collections'),
  requestReschedule: (id, payload) =>
    apiRequest(`/users/collections/${encodeURIComponent(id)}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  cancelCollection: (id) =>
    apiRequest(`/users/collections/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' }),

  // EcoGas Cash Wallet & UPI Withdrawals
  getWallet: () => apiRequest('/users/wallet'),
  requestWithdrawal: (payload) =>
    apiRequest('/users/withdrawals', { method: 'POST', body: JSON.stringify(payload) }),

  // EcoGas Organic Fertilizer Store
  getStoreProducts: (all = false) =>
    apiRequest(`/store/products${all ? '?all=true' : ''}`),
  addProductReview: (productId, payload) =>
    apiRequest(`/store/products/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createFertilizerOrder: (payload) =>
    apiRequest('/store/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getMyFertilizerOrders: () => apiRequest('/store/orders'),
  cancelFertilizerOrder: (id) =>
    apiRequest(`/store/orders/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' }),

  // Customer Care Support
  getMySupportConversations: () => apiRequest('/support/conversations'),
  createSupportConversation: (payload) =>
    apiRequest('/support/conversations', { method: 'POST', body: JSON.stringify(payload) }),
  replySupportConversation: (id, message) =>
    apiRequest(`/support/conversations/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  markSupportRead: (id) =>
    apiRequest(`/support/conversations/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),

  // Admin APIs
  getAdminDashboard: () => apiRequest('/admin/dashboard'),
  updateSettings: (settings) =>
    apiRequest('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        reward_rate: settings.rewardRate,
        points_per_rupee: settings.pointsPerRupee,
      }),
    }),
  updateAdminConfig: (payload) =>
    apiRequest('/admin/schedule-config', { method: 'PATCH', body: JSON.stringify(payload) }),
  getAdminCollections: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    ).toString();
    return apiRequest(`/admin/collections${query ? `?${query}` : ''}`);
  },
  verifyCollection: (id, payload) =>
    apiRequest(`/admin/collections/${encodeURIComponent(id)}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  decideReschedule: (id, payload) =>
    apiRequest(`/admin/collections/${encodeURIComponent(id)}/reschedule-decision`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAdminWithdrawals: () => apiRequest('/admin/withdrawals'),
  processWithdrawal: (id, payload) =>
    apiRequest(`/admin/withdrawals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminCreateProduct: (formData) =>
    apiRequest('/admin/store/products', { method: 'POST', body: formData }),
  adminUpdateProduct: (id, formData) =>
    apiRequest(`/admin/store/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: formData,
    }),
  adminGetFertilizerOrders: () => apiRequest('/admin/store/orders'),
  adminUpdateFertilizerOrderStatus: (id, payload) =>
    apiRequest(`/admin/store/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminGetSupportConversations: () => apiRequest('/admin/support/conversations'),
  adminUpdateSupportStatus: (id, status) =>
    apiRequest(`/admin/support/conversations/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateDelivery: (id, status) =>
    apiRequest(`/admin/deliveries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateUser: (id, status) =>
    apiRequest(`/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
