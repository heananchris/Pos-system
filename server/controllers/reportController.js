import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import Inventory from '../models/Inventory.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import StockIn from '../models/StockIn.js';
import StockOut from '../models/StockOut.js';
import Return from '../models/Return.js';

const canViewAllReports = (role) => ['admin', 'manager', 'accounting', 'sale'].includes(role);

export const getSalesSummary = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateFilter = {};
    if (startDate) {
      dateFilter.$gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    let matchFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$total' },
          totalTax: { $sum: '$tax' },
          totalDiscount: { $sum: '$discount' },
          totalSubtotal: { $sum: '$subtotal' },
          transactionCount: { $sum: 1 }
        }
      }
    ]);

    const summary = result[0] || {
      totalSales: 0,
      totalTax: 0,
      totalDiscount: 0,
      totalSubtotal: 0,
      transactionCount: 0
    };

    res.json({
      success: true,
      summary: {
        ...summary,
        averageSale: summary.transactionCount > 0 
          ? summary.totalSales / summary.transactionCount 
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTopProducts = async (req, res) => {
  try {
    const { startDate, endDate, limit = 10 } = req.query;

    let dateFilter = {};
    if (startDate) {
      dateFilter.$gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    let matchFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          totalQuantity: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.total' },
          totalCost: { $sum: { $multiply: ['$items.cost', '$items.quantity'] } }
        }
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'productInfo'
        }
      },
      {
        $addFields: {
          sku: { $arrayElemAt: ['$productInfo.sku', 0] }
        }
      },
      {
        $project: {
          product: '$_id',
          name: 1,
          sku: 1,
          totalQuantity: 1,
          totalRevenue: 1,
          totalCost: 1,
          profit: { $subtract: ['$totalRevenue', '$totalCost'] }
        }
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: parseInt(limit) }
    ]);

    res.json({
      success: true,
      topProducts: result
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProfit = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let dateFilter = {};
    if (startDate) {
      dateFilter.$gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    let matchFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      { $unwind: '$items' },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$items.total' },
          totalCost: { $sum: { $multiply: ['$items.cost', '$items.quantity'] } }
        }
      }
    ]);

    const data = result[0] || { totalRevenue: 0, totalCost: 0 };

    res.json({
      success: true,
      profit: {
        revenue: data.totalRevenue,
        cost: data.totalCost,
        profit: data.totalRevenue - data.totalCost,
        margin: data.totalRevenue > 0 
          ? ((data.totalRevenue - data.totalCost) / data.totalRevenue * 100).toFixed(2)
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getDailySummary = async (req, res) => {
  try {
    const { startDate, endDate, days = 30 } = req.query;

    let matchFilter = {};
    
    if (startDate && endDate) {
      matchFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate + 'T23:59:59.999Z')
      };
    } else {
      const start = new Date();
      start.setDate(start.getDate() - parseInt(days));
      matchFilter.createdAt = { $gte: start };
    }
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          totalSales: { $sum: '$total' },
          transactionCount: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      success: true,
      dailySummary: result
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPaymentMethodReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let matchFilter = {};
    if (startDate && endDate) {
      matchFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate + 'T23:59:59.999Z')
      };
    }
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          total: { $sum: '$total' }
        }
      },
      { $sort: { total: -1 } }
    ]);

    res.json({
      success: true,
      paymentMethods: result
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getHourlyReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let matchFilter = {};
    if (startDate && endDate) {
      matchFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate + 'T23:59:59.999Z')
      };
    }
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: { $hour: '$createdAt' },
          count: { $sum: 1 },
          total: { $sum: '$total' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const hourlyData = [];
    for (let i = 0; i < 24; i++) {
      const found = result.find(r => r._id === i);
      hourlyData.push({
        hour: i,
        label: `${i}:00`,
        count: found?.count || 0,
        total: found?.total || 0
      });
    }

    res.json({
      success: true,
      hourlyData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCashierReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let matchFilter = {};
    if (startDate && endDate) {
      matchFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate + 'T23:59:59.999Z')
      };
    }
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$cashier',
          count: { $sum: 1 },
          total: { $sum: '$total' }
        }
      },
      { $sort: { total: -1 } }
    ]);

    const cashierIds = result.map(r => r._id).filter(id => id);
    const users = await User.find({ _id: { $in: cashierIds } }, 'name role');
    const userMap = {};
    users.forEach(u => { userMap[u._id.toString()] = u; });

    res.json({
      success: true,
      cashierData: result.map(r => {
        const user = userMap[r._id?.toString()];
        return {
          cashierId: r._id,
          cashierName: user?.name || 'Unknown',
          cashierRole: user?.role || '',
          count: r.count,
          total: r.total
        };
      })
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCustomerReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let matchFilter = {};
    if (startDate && endDate) {
      matchFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate + 'T23:59:59.999Z')
      };
    }
    
    if (!canViewAllReports(req.user.role)) {
      matchFilter.cashier = req.user.id;
    }

    const result = await Transaction.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$customer',
          customerName: { $first: '$customerName' },
          customerPhone: { $first: '$customerPhone' },
          count: { $sum: 1 },
          total: { $sum: '$total' }
        }
      },
      { $match: { _id: { $ne: null } } },
      { $sort: { total: -1 } },
      { $limit: 20 }
    ]);

    res.json({
      success: true,
      customerData: result.map(r => ({
        customerId: r._id,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        count: r.count,
        total: r.total
      }))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const cambodiaOffset = 7 * 60;
    const localOffset = now.getTimezoneOffset();
    const diff = localOffset + cambodiaOffset;
    const cambodiaNow = new Date(now.getTime() + diff * 60000);
    
    const startOfToday = new Date(Date.UTC(
      cambodiaNow.getUTCFullYear(),
      cambodiaNow.getUTCMonth(),
      cambodiaNow.getUTCDate(),
      0, 0, 0, 0
    ));
    const endOfToday = new Date(startOfToday);
    endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);

    const isViewAll = ['admin', 'manager', 'accounting'].includes(req.user.role);
    const isSaleUser = req.user.role === 'sale';
    const userObjId = new mongoose.Types.ObjectId(req.user.id);
    
    let transactionMatch = { createdAt: { $gte: startOfToday, $lt: endOfToday } };
    let recentQuery = {};
    
    if (!isViewAll) {
      if (isSaleUser) {
        transactionMatch.cashier = userObjId;
        recentQuery.cashier = userObjId;
      } else {
        transactionMatch.cashier = userObjId;
        recentQuery.cashier = userObjId;
      }
    }

    const todaySales = await Transaction.aggregate([
      { $match: transactionMatch },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$total' },
          transactionCount: { $sum: 1 }
        }
      }
    ]);

    const allInventory = await Inventory.find().populate('product', 'name sku minStock');
    
    const lowStockInventory = allInventory.filter(inv => {
      const minStock = inv.minStock || inv.product?.minStock || 300;
      return inv.quantity < minStock;
    });
    
    const lowStockCount = lowStockInventory.length;
    
    const lowStockItems = lowStockInventory
      .sort((a, b) => a.quantity - b.quantity)
      .slice(0, 10)
      .map(item => ({
        _id: item._id,
        product: item.product,
        sku: item.product?.sku || 'N/A',
        quantity: item.quantity,
        minStock: item.minStock || item.product?.minStock || 300
      }));

    const recentTransactions = await Transaction.find(recentQuery)
      .populate('cashier', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    const totalProducts = await Product.countDocuments({ isActive: true });

    res.json({
      success: true,
      stats: {
        todaySales: todaySales[0]?.totalSales || 0,
        todayTransactions: todaySales[0]?.transactionCount || 0,
        lowStockCount,
        lowStockItems,
        recentTransactions,
        totalProducts
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStockReport = async (req, res) => {
  try {
    const { startDate, endDate, productId, userId, format } = req.query;

    let dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    }

    if (productId) {
      try {
        dateFilter.product = new mongoose.Types.ObjectId(productId);
      } catch (e) {
        dateFilter.product = productId;
      }
    }

    if (userId) {
      try {
        dateFilter.user = new mongoose.Types.ObjectId(userId);
      } catch (e) {
        dateFilter.user = userId;
      }
    }

    const [stockInHistory, stockOutHistory, returnsHistory] = await Promise.all([
      StockIn.find(dateFilter)
        .populate('product', 'name sku')
        .populate('user', 'name')
        .sort({ createdAt: -1 })
        .limit(500),
      StockOut.find(dateFilter)
        .populate('product', 'name sku')
        .populate('user', 'name')
        .populate('transaction', 'customerName customerPhone invoiceNumber')
        .sort({ createdAt: -1 })
        .limit(500),
      Return.find(dateFilter)
        .populate('product', 'name sku')
        .populate('user', 'name')
        .sort({ createdAt: -1 })
        .limit(500)
    ]);

    const stockInTotal = stockInHistory.reduce((sum, item) => sum + item.quantity, 0);
    const stockOutTotal = stockOutHistory.reduce((sum, item) => sum + item.quantity, 0);
    const returnsTotal = returnsHistory.reduce((sum, item) => sum + item.quantity, 0);
    const refundTotal = returnsHistory.reduce((sum, item) => sum + (item.refundAmount || 0), 0);

    if (format === 'excel') {
      const XLSX = await import('xlsx');
      
      const stockOutData = stockOutHistory.map((item, idx) => ({
        'No': idx + 1,
        'Date': new Date(item.createdAt).toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh' }),
        'Product': item.product?.name || 'Unknown',
        'SKU': item.product?.sku || '',
        'Quantity': item.quantity,
        'Reason': item.reason || '',
        'Invoice': item.invoiceNumber || item.transaction?.invoiceNumber || '',
        'Customer': item.customerName || item.transaction?.customerName || '',
        'Phone': item.customerPhone || item.transaction?.customerPhone || '',
        'User': item.user?.name || 'Unknown',
      }));

      const stockInData = stockInHistory.map((item, idx) => ({
        'No': idx + 1,
        'Date': new Date(item.createdAt).toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh' }),
        'Product': item.product?.name || 'Unknown',
        'SKU': item.product?.sku || '',
        'Quantity': item.quantity,
        'Supplier': item.supplier || '',
        'Reference': item.reference || '',
        'Cost': item.cost || 0,
        'Notes': item.notes || '',
        'User': item.user?.name || 'Unknown',
      }));

      const returnsData = returnsHistory.map((item, idx) => ({
        'No': idx + 1,
        'Date': new Date(item.createdAt).toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh' }),
        'Product': item.product?.name || 'Unknown',
        'SKU': item.product?.sku || '',
        'Quantity': item.quantity,
        'Reason': item.reason || '',
        'Invoice': item.invoiceNumber || '',
        'Customer': item.customerName || '',
        'Phone': item.customerPhone || '',
        'Refund': item.refundAmount || 0,
        'Notes': item.notes || '',
        'User': item.user?.name || 'Unknown',
      }));

      const wb = XLSX.utils.book_new();
      
      const wsStockOut = XLSX.utils.json_to_sheet(stockOutData);
      const wsStockIn = XLSX.utils.json_to_sheet(stockInData);
      const wsReturns = XLSX.utils.json_to_sheet(returnsData);
      
      XLSX.utils.book_append_sheet(wb, wsStockOut, 'Stock Out');
      XLSX.utils.book_append_sheet(wb, wsStockIn, 'Stock In');
      XLSX.utils.book_append_sheet(wb, wsReturns, 'Returns');
      
      const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=stock-report.xlsx');
      return res.send(buffer);
    }

    res.json({
      success: true,
      stockIn: stockInHistory,
      stockOut: stockOutHistory,
      returns: returnsHistory,
      summary: {
        totalStockIn: stockInTotal,
        totalStockOut: stockOutTotal,
        totalReturns: returnsTotal,
        totalRefund: refundTotal,
        countStockIn: stockInHistory.length,
        countStockOut: stockOutHistory.length,
        countReturns: returnsHistory.length
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
