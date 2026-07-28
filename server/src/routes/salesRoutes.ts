import { Router } from 'express';
import {
  createTransaction,
  getTransactions,
  getTransaction,
  getByInvoice,
  getDailySales,
} from '../controllers/salesController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/', authenticate, authorize('admin', 'staff'), createTransaction);
router.get('/', authenticate, getTransactions);
router.get('/daily', authenticate, getDailySales);
router.get('/invoice/:invoiceNumber', authenticate, getByInvoice);
router.get('/:id', authenticate, getTransaction);

export default router;