import express from 'express';
import { 
  getInventory, 
  getLowStock, 
  getProductStock,
  adjustStock 
} from '../controllers/inventoryController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getInventory);
router.get('/low-stock', getLowStock);
router.get('/:productId', getProductStock);
router.put('/adjust', protect, adjustStock);

export default router;
