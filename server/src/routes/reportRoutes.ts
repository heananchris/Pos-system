import { Router } from 'express';
import {
  getSalesReport,
  getStockReport,
  getStockStats,
  getDashboardSummary,
  getDailyReport,
  getSalesSummaryReport,
  getTopProductsReport,
  getProfitReport,
  getPaymentMethodsReport,
  getHourlyReport,
  getCashiersReport,
  getCustomerReport,
} from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, getDashboardSummary);
router.get('/daily', authenticate, getDailyReport);
router.get('/sales', authenticate, getSalesReport);
router.get('/stock', authenticate, getStockReport);
router.get('/stock-stats', authenticate, getStockStats);
router.get('/sales-summary', authenticate, getSalesSummaryReport);
router.get('/top-products', authenticate, getTopProductsReport);
router.get('/profit', authenticate, getProfitReport);
router.get('/payment-methods', authenticate, getPaymentMethodsReport);
router.get('/hourly', authenticate, getHourlyReport);
router.get('/cashiers', authenticate, getCashiersReport);
router.get('/customers', authenticate, getCustomerReport);

export default router;