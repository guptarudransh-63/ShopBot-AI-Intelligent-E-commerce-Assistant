import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('shopbot_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error?.message ||
      error.message ||
      'Something went wrong. Please try again.';
    const wrapped = new Error(message);
    wrapped.status = error.response?.status;
    wrapped.code = error.response?.data?.error?.code;
    wrapped.details = error.response?.data?.error?.details;
    return Promise.reject(wrapped);
  }
);

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data.data),
  addAddress: (payload) => api.post('/auth/addresses', payload).then((r) => r.data.data),
  deleteAddress: (id) => api.delete(`/auth/addresses/${id}`).then((r) => r.data.data),
};

export const productApi = {
  list: (params) => api.get('/products', { params }).then((r) => r.data.data),
  highlights: () => api.get('/products/highlights').then((r) => r.data.data),
  recommendations: (params) => api.get('/products/recommendations', { params }).then((r) => r.data.data),
  get: (idOrSlug) => api.get(`/products/${idOrSlug}`).then((r) => r.data.data),
  compare: (ids) => api.get('/products/compare', { params: { ids: ids.join(',') } }).then((r) => r.data.data),
  addReview: (id, payload) => api.post(`/products/${id}/reviews`, payload).then((r) => r.data.data),
  categories: () => api.get('/categories').then((r) => r.data.data),
  create: (payload) => api.post('/products', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/products/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/products/${id}`).then((r) => r.data.data),
  uploadImages: (formData) =>
    api.post('/products/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data.data),
  createCategory: (payload) => api.post('/categories', payload).then((r) => r.data.data),
};

export const cartApi = {
  get: () => api.get('/cart').then((r) => r.data.data.cart),
  addItem: (productId, quantity = 1) => api.post('/cart/items', { productId, quantity }).then((r) => r.data.data.cart),
  updateItem: (itemId, quantity) => api.put(`/cart/items/${itemId}`, { quantity }).then((r) => r.data.data.cart),
  removeItem: (itemId) => api.delete(`/cart/items/${itemId}`).then((r) => r.data.data.cart),
  applyCoupon: (code) => api.post('/cart/coupon', { code }).then((r) => r.data.data.cart),
  removeCoupon: () => api.delete('/cart/coupon').then((r) => r.data.data.cart),
  coupons: () => api.get('/cart/coupons').then((r) => r.data.data.coupons),
};

export const orderApi = {
  createDraft: (payload) => api.post('/orders/drafts', payload).then((r) => r.data.data.draftOrder),
  myDrafts: () => api.get('/orders/drafts/mine').then((r) => r.data.data.drafts),
  cancelDraft: (id) => api.delete(`/orders/drafts/${id}`).then((r) => r.data.data.draftOrder),
  confirm: (payload) => api.post('/orders/confirm', payload).then((r) => r.data.data),
  mine: () => api.get('/orders/mine').then((r) => r.data.data.orders),
  get: (id) => api.get(`/orders/${id}`).then((r) => r.data.data.order),
  requestRefund: (id, reason) => api.post(`/orders/${id}/refund-request`, { reason }).then((r) => r.data.data.order),
  listAll: (params) => api.get('/orders/all', { params }).then((r) => r.data.data),
  updateStatus: (id, payload) => api.put(`/orders/${id}/status`, payload).then((r) => r.data.data.order),
  reviewRefund: (id, payload) => api.post(`/orders/${id}/refund-review`, payload).then((r) => r.data.data.order),
};

export const chatApi = {
  status: () => api.get('/chat/status').then((r) => r.data.data),
  conversations: () => api.get('/chat/conversations').then((r) => r.data.data.conversations),
  active: () => api.get('/chat/active').then((r) => r.data.data),
  newConversation: (title) => api.post('/chat/conversations', { title }).then((r) => r.data.data),
  sendMessage: (payload) => api.post('/chat/message', payload).then((r) => r.data.data),
};

export const supportApi = {
  requestHandoff: (payload) => api.post('/support/handoff', payload).then((r) => r.data.data),
  messages: (id) => api.get(`/support/conversations/${id}/messages`).then((r) => r.data.data),
  conversations: (params) => api.get('/support/conversations', { params }).then((r) => r.data.data.conversations),
  assign: (id, agentId) => api.post(`/support/conversations/${id}/assign`, { agentId }).then((r) => r.data.data),
  reply: (id, content) => api.post(`/support/conversations/${id}/reply`, { content }).then((r) => r.data.data),
  close: (id, reason) => api.post(`/support/conversations/${id}/close`, { reason }).then((r) => r.data.data),
  agents: () => api.get('/support/agents').then((r) => r.data.data.agents),
  createTicket: (payload) => api.post('/support/tickets', payload).then((r) => r.data.data.ticket),
  myTickets: () => api.get('/support/tickets/mine').then((r) => r.data.data.tickets),
  allTickets: (params) => api.get('/support/tickets', { params }).then((r) => r.data.data.tickets),
  updateTicket: (id, payload) => api.put(`/support/tickets/${id}`, payload).then((r) => r.data.data.ticket),
};

export const adminApi = {
  dashboard: (days = 30) => api.get('/admin/dashboard', { params: { days } }).then((r) => r.data.data),
  customers: (params) => api.get('/admin/customers', { params }).then((r) => r.data.data.users),
  updateUser: (id, payload) => api.put(`/admin/users/${id}`, payload).then((r) => r.data.data.user),
  coupons: () => api.get('/admin/coupons').then((r) => r.data.data.coupons),
  createCoupon: (payload) => api.post('/admin/coupons', payload).then((r) => r.data.data.coupon),
  toggleCoupon: (id) => api.patch(`/admin/coupons/${id}/toggle`).then((r) => r.data.data.coupon),
  reservations: () => api.get('/admin/reservations').then((r) => r.data.data.reservations),
  sweepReservations: () => api.post('/admin/reservations/sweep').then((r) => r.data.data),
  auditLogs: () => api.get('/admin/audit-logs').then((r) => r.data.data.logs),
};
