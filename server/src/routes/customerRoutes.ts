import { Router } from 'express';
import {
  getCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from '../controllers/customerController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', getCustomers);
router.get('/:id', getCustomer);
router.post('/', authenticate, authorize('admin', 'sale', 'manager'), createCustomer);
router.put('/:id', authenticate, authorize('admin', 'sale', 'manager'), updateCustomer);
router.delete('/:id', authenticate, authorize('admin'), deleteCustomer);

export default router;