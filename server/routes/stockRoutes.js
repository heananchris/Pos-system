import express from 'express';
import { 
  stockIn, 
  stockOut, 
  getStockInHistory, 
  getStockOutHistory 
} from '../controllers/stockController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/in', protect, stockIn);
router.post('/out', protect, stockOut);
router.get('/in-history', protect, getStockInHistory);
router.get('/out-history', protect, getStockOutHistory);

export default router;
