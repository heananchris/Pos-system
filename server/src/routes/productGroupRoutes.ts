import { Router } from 'express';
import {
  getProductGroups,
  createProductGroup,
  updateProductGroup,
  deleteProductGroup,
} from '../controllers/productGroupController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', getProductGroups);
router.post('/', authenticate, authorize('admin', 'staff'), createProductGroup);
router.put('/:id', authenticate, authorize('admin', 'staff'), updateProductGroup);
router.delete('/:id', authenticate, authorize('admin'), deleteProductGroup);

export default router;
