import express from 'express';
import { 
  getSalesSummary,
  getTopProducts,
  getProfit,
  getDailySummary,
  getDashboardStats,
  getPaymentMethodReport,
  getHourlyReport,
  getCashierReport,
  getCustomerReport,
  getStockReport,
  getStockStats
} from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/sales-summary', protect, getSalesSummary);
router.get('/top-products', protect, getTopProducts);
router.get('/profit', protect, getProfit);
router.get('/daily', protect, getDailySummary);
router.get('/dashboard', protect, getDashboardStats);
router.get('/payment-methods', protect, getPaymentMethodReport);
router.get('/hourly', protect, getHourlyReport);
router.get('/cashiers', protect, getCashierReport);
router.get('/customers', protect, getCustomerReport);
router.get('/stock', protect, getStockReport);
router.get('/stock-stats', protect, getStockStats);

export default router;
