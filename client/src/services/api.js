import axios from 'axios';

const API = axios.create({
  baseURL: '/api',
  responseType: 'json',
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

API.interceptors.response.use(
  (response) => {
    if (response.config.responseType === 'blob') {
      return response;
    }
    return response;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => API.post('/auth/login', data),
  pinLogin: (pin) => API.post('/auth/pin-login', { pin }),
  register: (data) => API.post('/auth/register', data),
  getMe: () => API.get('/auth/me'),
  getUsers: () => API.get('/auth/users'),
  updateUser: (id, data) => API.put(`/auth/users/${id}`, data),
  deleteUser: (id) => API.delete(`/auth/users/${id}`),
};

export const categoryAPI = {
  getAll: () => API.get('/categories'),
  getById: (id) => API.get(`/categories/${id}`),
  create: (data) => API.post('/categories', data),
  update: (id, data) => API.put(`/categories/${id}`, data),
  delete: (id) => API.delete(`/categories/${id}`),
};

export const productAPI = {
  getAll: (params) => API.get('/products', { params }),
  getById: (id) => API.get(`/products/${id}`),
  getByBarcode: (code) => API.get(`/products/barcode/${code}`),
  create: (data) => API.post('/products', data),
  update: (id, data) => API.put(`/products/${id}`, data),
  delete: (id) => API.delete(`/products/${id}`),
};

export const inventoryAPI = {
  getAll: (params) => API.get('/inventory', { params }),
  getLowStock: () => API.get('/inventory/low-stock'),
  getByProduct: (productId) => API.get(`/inventory/${productId}`),
  adjust: (data) => API.put('/inventory/adjust', data),
};

export const stockAPI = {
  stockIn: (data) => API.post('/stock/in', data),
  stockOut: (data) => API.post('/stock/out', data),
  returnStock: (data) => API.post('/stock/return', data),
  getInHistory: (params) => API.get('/stock/in-history', { params }),
  getOutHistory: (params) => API.get('/stock/out-history', { params }),
  getReturnsHistory: (params) => API.get('/stock/returns-history', { params }),
  getOutByInvoice: (invoiceNumber) => API.get(`/stock/out/invoice/${invoiceNumber}`),
  getInByInvoice: (invoiceNumber) => API.get(`/stock/in/invoice/${invoiceNumber}`),
};

export const salesAPI = {
  create: (data) => API.post('/sales', data),
  getAll: (params) => API.get('/sales', { params }),
  getById: (id) => API.get(`/sales/${id}`),
  getByInvoice: (invoiceNumber) => API.get(`/sales/invoice/${invoiceNumber}`),
};

export const reportAPI = {
  getSalesSummary: (params) => API.get('/reports/sales-summary', { params }),
  getTopProducts: (params) => API.get('/reports/top-products', { params }),
  getProfit: (params) => API.get('/reports/profit', { params }),
  getDaily: (params) => API.get('/reports/daily', { params }),
  getDashboard: () => API.get('/reports/dashboard'),
  getPaymentMethods: (params) => API.get('/reports/payment-methods', { params }),
  getHourly: (params) => API.get('/reports/hourly', { params }),
  getCashiers: (params) => API.get('/reports/cashiers', { params }),
  getCustomerReport: (params) => API.get('/reports/customers', { params }),
  getStockReport: (params) => API.get('/reports/stock', { params }),
  getStockStats: (params) => API.get('/reports/stock-stats', { params }),
};

export const customerAPI = {
  getAll: (params) => API.get('/customers', { params }),
  getById: (id) => API.get(`/customers/${id}`),
  getByPhone: (phone) => API.get(`/customers/phone/${phone}`),
  create: (data) => API.post('/customers', data),
  update: (id, data) => API.put(`/customers/${id}`, data),
  delete: (id) => API.delete(`/customers/${id}`),
  findOrCreate: (data) => API.post('/customers/find-or-create', data),
};

export const returnAPI = {
  create: (data) => API.post('/returns', data),
  getAll: (params) => API.get('/returns', { params }),
};

export const productGroupAPI = {
  getAll: () => API.get('/product-groups'),
  create: (data) => API.post('/product-groups', data),
  update: (id, data) => API.put(`/product-groups/${id}`, data),
  delete: (id) => API.delete(`/product-groups/${id}`),
};

export default API;
