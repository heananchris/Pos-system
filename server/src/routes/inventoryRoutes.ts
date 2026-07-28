import { Router } from 'express';
import {
  getInventory,
  getLowStock,
  createStockIn,
  createStockOut,
  getInventorySummary,
} from '../controllers/inventoryController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getInventory);
router.get('/low-stock', authenticate, getLowStock);
router.get('/summary', authenticate, getInventorySummary);
router.post('/stock-in', authenticate, authorize('admin', 'staff'), createStockIn);
router.post('/stock-out', authenticate, authorize('admin', 'staff'), createStockOut);

export default router;