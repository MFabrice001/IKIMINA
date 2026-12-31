import axios from 'axios';

const API_BASE_URL = 'http://localhost:8080/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ikimina_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  getDemoUsers: () => api.get('/demo/users'),
  switchDemoUser: (email) => api.post(`/demo/switch?email=${encodeURIComponent(email)}`),
};

export const memberAPI = {
  getProfile: () => api.get('/members/me'),
  updatePreferences: (data) => api.put('/members/preferences', data),
  getContributions: () => api.get('/members/contributions'),
  submitContribution: (data) => api.post('/members/contributions', data),
  getLoans: () => api.get('/members/loans'),
  getLoanEligibility: () => api.get('/members/loan-eligibility'),
  getMyRepayments: () => api.get('/members/repayments'),
  applyForLoan: (data) => api.post('/members/loans', data),
  getRepayments: (loanId) => api.get(`/members/loans/${loanId}/repayments`),
  submitRepayment: (loanId, amount, paymentMethod, reference) =>
    api.post(
      `/members/loans/${loanId}/repayments?amount=${amount}&paymentMethod=${paymentMethod}&reference=${encodeURIComponent(reference)}`
    ),
};

export const accountantAPI = {
  getLedgerSummary: () => api.get('/accountant/summary'),
  getPolicy: () => api.get('/accountant/policy'),
  getContributions: () => api.get('/accountant/contributions'),
  getPendingContributions: () => api.get('/accountant/contributions/pending'),
  recordDirectShare: (data) => api.post('/accountant/shares', data),
  verifyContribution: (id, approved, note) =>
    api.post(`/accountant/contributions/${id}/verify`, { approved, note }),
  getLoans: () => api.get('/accountant/loans'),
  getPendingLoans: () => api.get('/accountant/loans/pending'),
  getRepayments: () => api.get('/accountant/repayments'),
  reviewLoan: (id, status, reviewNote) =>
    api.post(`/accountant/loans/${id}/review`, { status, reviewNote }),
  getMembers: () => api.get('/accountant/members'),
};

export const adminAPI = {
  getMembers: () => api.get('/admin/members'),
  createMember: (data) => api.post('/admin/members', data),
  updateMemberRole: (id, role) =>
    api.put(`/admin/members/${id}/role?role=${encodeURIComponent(role)}`),
  toggleMemberStatus: (id, active) =>
    api.post(`/admin/members/${id}/status?active=${active}`),
  updateKyc: (id, kycStatus) =>
    api.post(`/admin/members/${id}/kyc?kycStatus=${kycStatus}`),
  getContributions: () => api.get('/admin/contributions'),
  getLoans: () => api.get('/admin/loans'),
  getRepayments: () => api.get('/admin/repayments'),
  getPolicy: () => api.get('/admin/policy'),
  updatePolicy: (data) => api.put('/admin/policy', data),
};

export const auditAPI = {
  getLogs: () => api.get('/audit/logs'),
  getHealth: () => api.get('/audit/public/health'),
  getExportCsvUrl: () => `${API_BASE_URL}/audit/export/csv`,
};

export const notificationsAPI = {
  getStatus: () => api.get('/notifications/status'),
  sendTest: () => api.post('/notifications/test'),
};

export const aiAPI = {
  getStatus: () => api.get('/ai/status'),
  chat: (message) => api.post('/ai/chat', { message }),
};

export const sandboxAPI = auditAPI;

export default api;
