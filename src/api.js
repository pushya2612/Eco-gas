const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `API request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  getUserDashboard: (email) => apiRequest(`/users/${encodeURIComponent(email)}/dashboard`),
  addContribution: (email, contribution) => apiRequest(`/users/${encodeURIComponent(email)}/contributions`, {
    method: 'POST', body: JSON.stringify(contribution),
  }),
  addOrder: (email, order) => apiRequest(`/users/${encodeURIComponent(email)}/orders`, {
    method: 'POST', body: JSON.stringify(order),
  }),
  getAdminDashboard: () => apiRequest('/admin/dashboard'),
  updateSettings: (settings) => apiRequest('/admin/settings', {
    method: 'PATCH', body: JSON.stringify({ reward_rate: settings.rewardRate, points_per_rupee: settings.pointsPerRupee }),
  }),
  updateContribution: (id, status) => apiRequest(`/admin/contributions/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ status }),
  }),
  updateDelivery: (id, status) => apiRequest(`/admin/deliveries/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ status }),
  }),
  updateUser: (id, status) => apiRequest(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ status }),
  }),
};
