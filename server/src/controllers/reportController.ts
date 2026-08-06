import { Request, Response } from 'express';
import { Transaction, Inventory, Product } from '../models/index.js';

export const getSalesReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, groupBy = 'day' } = req.query;
    
    const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(1));
    const end = endDate ? new Date(endDate as string) : new Date();
    
    const matchStage = {
      createdAt: { $gte: start, $lte: end },
      status: 'completed',
    };
    
    const groupFormat = groupBy === 'month' 
      ? { $dateToString: { format: '%Y-%m', date: '$createdAt' } }
      : { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
    
    const pipeline = [
      { $match: matchStage },
      { $group: {
        _id: groupFormat,
        totalSales: { $sum: '$total' },
        totalTransactions: { $sum: 1 },
        totalDiscount: { $sum: '$discount' },
      }},
      { $sort: { _id: 1 } },
    ];
    
    // @ts-expect-error - MongoDB aggregation
    const salesData = await Transaction.aggregate(pipeline);
    
    const summary = await Transaction.aggregate([
      { $match: matchStage },
      { $group: {
        _id: null,
        totalRevenue: { $sum: '$total' },
        totalTransactions: { $sum: 1 },
        totalDiscount: { $sum: '$discount' },
        avgTransaction: { $avg: '$total' },
      }},
    ]);
    
    res.json({
      startDate: start,
      endDate: end,
      salesData,
      summary: summary[0] || { totalRevenue: 0, totalTransactions: 0, totalDiscount: 0, avgTransaction: 0 },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getStockReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, productId, userId } = req.query;
    
    const matchStage: Record<string, unknown> = {};
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }
    if (productId) matchStage.product = productId;
    if (userId) matchStage.createdBy = userId;

    const [stockIn, stockOut, inventoryReturns] = await Promise.all([
      Inventory.find({ ...matchStage, type: 'in', reason: { $ne: 'returned' } })
        .populate('product', 'name sku')
        .populate('createdBy', 'username')
        .sort({ createdAt: -1 })
        .limit(500),
      Inventory.find({ ...matchStage, type: 'out' })
        .populate('product', 'name sku')
        .populate('customer', 'name phone')
        .populate('createdBy', 'username')
        .sort({ createdAt: -1 })
        .limit(500),
      Inventory.find({ ...matchStage, type: 'in', reason: 'returned' })
        .populate('product', 'name sku')
        .populate('createdBy', 'username')
        .sort({ createdAt: -1 })
        .limit(500),
    ]);

    const totalStockIn = stockIn.reduce((sum, item) => sum + item.quantity, 0);
    const totalStockOut = stockOut.reduce((sum, item) => sum + item.quantity, 0);
    const totalReturns = inventoryReturns.reduce((sum, item) => sum + item.quantity, 0);

    res.json({
      stockIn,
      stockOut,
      returns: inventoryReturns,
      summary: {
        totalStockIn,
        totalStockOut,
        totalReturns,
        countStockIn: stockIn.length,
        countStockOut: stockOut.length,
        countReturns: inventoryReturns.length,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getDashboardSummary = async (_req: Request, res: Response): Promise<void> => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const [
      todayTransactions,
      todaySales,
      totalProducts,
      lowStockProducts,
      recentTransactions,
      lowStockItems,
    ] = await Promise.all([
      Transaction.countDocuments({
        createdAt: { $gte: today, $lt: tomorrow },
        status: 'completed',
      }),
      Transaction.aggregate([
        { $match: { createdAt: { $gte: today, $lt: tomorrow }, status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Product.countDocuments({ isActive: true }),
      Product.countDocuments({ $expr: { $lte: ['$quantity', '$minStock'] } }),
      Transaction.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('invoiceNumber total paymentMethod createdAt'),
      Product.find({ $expr: { $lte: ['$quantity', '$minStock'] } })
        .populate('category', 'name')
        .select('name sku quantity minStock')
        .limit(10),
    ]);
    
    res.json({
      stats: {
        todaySales: todaySales[0]?.total || 0,
        todayTransactions,
        totalProducts,
        lowStockCount: lowStockProducts,
        recentTransactions,
        lowStockItems,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getDailyReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    let start, end;

    if (startDate && endDate) {
      start = new Date(startDate as string);
      end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);
    } else {
      const days = parseInt(req.query.days as string) || 7;
      start = new Date();
      start.setDate(start.getDate() - days);
      start.setHours(0, 0, 0, 0);
      end = new Date();
      end.setHours(23, 59, 59, 999);
    }

    const pipeline = [
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: 'completed',
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          totalSales: { $sum: '$total' },
          totalTransactions: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ];
    
    // @ts-expect-error - MongoDB aggregation
    const dailySummary = await Transaction.aggregate(pipeline);
    
    res.json({ dailySummary });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getSalesSummaryReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed' };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const summary = await Transaction.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$total' },
          transactionCount: { $sum: 1 },
          averageSale: { $avg: '$total' },
        },
      },
    ]);

    res.json({
      summary: summary[0] || { totalSales: 0, transactionCount: 0, averageSale: 0 },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getTopProductsReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, limit = 10 } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed' };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const topProducts = await Transaction.aggregate([
      { $match: matchStage },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.productName' },
          totalQuantity: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.total' },
        },
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: parseInt(limit as string) },
    ]);

    res.json({ topProducts });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getProfitReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed' };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const profitData = await Transaction.aggregate([
      { $match: matchStage },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'productInfo',
        },
      },
      { $unwind: { path: '$productInfo', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$items.total' },
          totalCost: { $sum: { $multiply: ['$items.quantity', { $ifNull: ['$productInfo.costPrice', 0] }] } },
        },
      },
    ]);

    const totalRevenue = profitData[0]?.totalRevenue || 0;
    const totalCost = profitData[0]?.totalCost || 0;
    const profit = totalRevenue - totalCost;
    const margin = totalRevenue > 0 ? ((profit / totalRevenue) * 100).toFixed(1) : 0;

    res.json({ profit: { profit, margin: Number(margin) } });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getPaymentMethodsReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed' };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const paymentMethods = await Transaction.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$paymentMethod',
          total: { $sum: '$total' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    res.json({ paymentMethods });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getHourlyReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed' };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const hourlyData = await Transaction.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { $hour: '$createdAt' },
          total: { $sum: '$total' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const labels = Array.from({ length: 24 }, (_, i) => ({
      _id: i,
      label: `${i.toString().padStart(2, '0')}:00`,
      total: 0,
      count: 0,
    }));

    for (const h of hourlyData) {
      const idx = labels.findIndex(l => l._id === h._id);
      if (idx !== -1) {
        labels[idx].total = h.total;
        labels[idx].count = h.count;
      }
    }

    res.json({ hourlyData: labels });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getCashiersReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed' };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const cashierData = await Transaction.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'users',
          localField: 'createdBy',
          foreignField: '_id',
          as: 'cashier',
        },
      },
      { $unwind: { path: '$cashier', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$createdBy',
          cashierName: { $first: { $ifNull: ['$cashier.username', 'Unknown'] } },
          cashierRole: { $first: { $ifNull: ['$cashier.role', ''] } },
          total: { $sum: '$total' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    res.json({ cashierData });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getCustomerReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage: Record<string, unknown> = { status: 'completed', customer: { $exists: true, $ne: null } };
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      matchStage.createdAt = createdAtFilter;
    }

    const customerData = await Transaction.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'customers',
          localField: 'customer',
          foreignField: '_id',
          as: 'customerInfo',
        },
      },
      { $unwind: { path: '$customerInfo', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$customer',
          customerId: { $first: '$customer' },
          customerName: { $first: { $ifNull: ['$customerInfo.name', 'Unknown'] } },
          customerPhone: { $first: { $ifNull: ['$customerInfo.phone', ''] } },
          count: { $sum: 1 },
          total: { $sum: '$total' },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 20 },
    ]);

    res.json({ customerData });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};