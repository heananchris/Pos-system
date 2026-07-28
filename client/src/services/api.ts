import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (email: string, password: string) => 
    api.post('/auth/login', { email, password }),
  register: (data: { username: string; email: string; password: string; role?: string }) => 
    api.post('/auth/register', data),
  getProfile: () => api.get('/auth/profile'),
};

export const productAPI = {
  getProducts: (params?: { search?: string; category?: string; isActive?: boolean; page?: number; limit?: number }) => 
    api.get('/products', { params }),
  getProduct: (id: string) => api.get(`/products/${id}`),
  createProduct: (data: unknown) => api.post('/products', data),
  updateProduct: (id: string, data: unknown) => api.put(`/products/${id}`, data),
  deleteProduct: (id: string) => api.delete(`/products/${id}`),
  getProductsForPOS: () => api.get('/products/pos'),
};

export const publicAPI = {
  getProducts: (params?: { category?: string; search?: string; page?: number; limit?: number }) => 
    api.get('/public/products', { params }),
  getProduct: (id: string) => api.get(`/public/products/${id}`),
};

export const categoryAPI = {
  getCategories: () => api.get('/categories'),
  getCategory: (id: string) => api.get(`/categories/${id}`),
  createCategory: (data: unknown) => api.post('/categories', data),
  updateCategory: (id: string, data: unknown) => api.put(`/categories/${id}`, data),
  deleteCategory: (id: string) => api.delete(`/categories/${id}`),
};

export const inventoryAPI = {
  getInventory: (params?: { type?: string; product?: string; startDate?: string; endDate?: string; page?: number; limit?: number }) => 
    api.get('/inventory', { params }),
  getSummary: () => api.get('/inventory/summary'),
  createStockIn: (data: unknown) => api.post('/inventory/stock-in', data),
  createStockOut: (data: unknown) => api.post('/inventory/stock-out', data),
};

export const transactionAPI = {
  createTransaction: (data: unknown) => api.post('/transactions', data),
  getTransactions: (params?: { startDate?: string; endDate?: string; status?: string; page?: number; limit?: number }) => 
    api.get('/transactions', { params }),
  getTransaction: (id: string) => api.get(`/transactions/${id}`),
  getDailySales: (date?: string) => api.get('/transactions/daily', { params: { date } }),
};

export const customerAPI = {
  getCustomers: (params?: { search?: string; page?: number; limit?: number }) => 
    api.get('/customers', { params }),
  getCustomer: (id: string) => api.get(`/customers/${id}`),
  createCustomer: (data: unknown) => api.post('/customers', data),
  updateCustomer: (id: string, data: unknown) => api.put(`/customers/${id}`, data),
  deleteCustomer: (id: string) => api.delete(`/customers/${id}`),
};

export const returnAPI = {
  getReturns: (params?: { status?: string; page?: number; limit?: number }) => 
    api.get('/returns', { params }),
  createReturn: (data: unknown) => api.post('/returns', data),
  updateReturnStatus: (id: string, status: string) => api.put(`/returns/${id}`, { status }),
};

export const reportAPI = {
  getDashboard: () => api.get('/reports/dashboard'),
  getSalesReport: (params?: { startDate?: string; endDate?: string; groupBy?: string }) => 
    api.get('/reports/sales', { params }),
  getStockReport: (params?: { startDate?: string; endDate?: string }) => 
    api.get('/reports/stock', { params }),
};

export default api;