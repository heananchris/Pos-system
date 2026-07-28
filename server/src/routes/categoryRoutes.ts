import { Router } from 'express';
import {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', getCategories);
router.get('/:id', getCategory);
router.post('/', authenticate, authorize('admin', 'staff'), createCategory);
router.put('/:id', authenticate, authorize('admin', 'staff'), updateCategory);
router.delete('/:id', authenticate, authorize('admin'), deleteCategory);

export default router;