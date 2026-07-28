import express from 'express';
import {
  getApprovedProducts,
  getProductById,
  getCategories,
  getFeaturedProducts,
  submitInquiry,
  getProductCount
} from '../controllers/clientController.js';

const router = express.Router();

router.get('/products', getApprovedProducts);
router.get('/products/featured', getFeaturedProducts);
router.get('/products/count', getProductCount);
router.get('/products/:id', getProductById);
router.get('/categories', getCategories);
router.post('/inquiry', submitInquiry);

export default router;