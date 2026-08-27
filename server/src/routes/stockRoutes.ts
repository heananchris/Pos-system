import { Router } from 'express';
import {
  createStockIn,
  createStockOut,
  getStockInHistory,
  getStockOutHistory,
  getReturnsHistory,
  getStockInByInvoice,
  getStockOutByInvoice,
  createReturnStock,
} from '../controllers/inventoryController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/in', authenticate, authorize('admin', 'staff'), createStockIn);
router.post('/out', authenticate, authorize('admin', 'staff'), createStockOut);
router.post('/return', authenticate, authorize('admin', 'staff'), createReturnStock);
router.get('/in-history', authenticate, getStockInHistory);
router.get('/out-history', authenticate, getStockOutHistory);
router.get('/returns-history', authenticate, getReturnsHistory);
router.get('/in/invoice/:invoiceNumber', authenticate, getStockInByInvoice);
router.get('/out/invoice/:invoiceNumber', authenticate, getStockOutByInvoice);

export default router;
