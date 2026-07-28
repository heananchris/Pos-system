import { Router } from 'express';
import { getPublicProducts } from '../controllers/productController.js';

const router = Router();

router.get('/products', getPublicProducts);

export default router;