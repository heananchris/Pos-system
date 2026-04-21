import express from 'express';
import { 
  createSale, 
  getTransactions, 
  getTransaction,
  getTransactionByInvoice
} from '../controllers/salesController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/', protect, createSale);
router.get('/', protect, getTransactions);
router.get('/:id', protect, getTransaction);
router.get('/invoice/:invoiceNumber', protect, getTransactionByInvoice);

export default router;
