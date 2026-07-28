import { Router } from 'express';
import { getReturns, createReturn, updateReturnStatus } from '../controllers/returnController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getReturns);
router.post('/', authenticate, authorize('admin', 'staff'), createReturn);
router.put('/:id', authenticate, authorize('admin'), updateReturnStatus);

export default router;