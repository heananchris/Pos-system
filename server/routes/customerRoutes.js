import express from 'express';
import { 
  getCustomers, 
  getCustomerByPhone, 
  createCustomer,
  findOrCreateCustomer
} from '../controllers/customerController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', protect, getCustomers);
router.get('/phone/:phone', getCustomerByPhone);
router.post('/', protect, createCustomer);
router.post('/find-or-create', protect, findOrCreateCustomer);

export default router;
