import { Router } from 'express';
import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductsForPOS,
} from '../controllers/productController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/pos', getProductsForPOS);
router.get('/', getProducts);
router.get('/:id', getProduct);
router.post('/', authenticate, authorize('admin', 'staff'), createProduct);
router.put('/:id', authenticate, authorize('admin', 'staff'), updateProduct);
router.delete('/:id', authenticate, authorize('admin'), deleteProduct);

export default router;