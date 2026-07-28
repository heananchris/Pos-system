import axios from 'axios';

const API = axios.create({
  baseURL: '/api/client',
  responseType: 'json',
});

export const clientAPI = {
  getProducts: (params) => API.get('/products', { params }),
  getProduct: (id) => API.get(`/products/${id}`),
  getFeaturedProducts: () => API.get('/products/featured'),
  getProductCount: () => API.get('/products/count'),
  getCategories: () => API.get('/categories'),
  submitInquiry: (data) => API.post('/inquiry', data),
};

export default API;