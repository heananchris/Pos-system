import { Request, Response } from 'express';
import { Transaction, Product } from '../models/index.js';
import type { AuthRequest } from '../middleware/auth.js';

const generateInvoiceNumber = (): string => {
  const date = new Date();
  const prefix = 'INV';
  const timestamp = date.getTime().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}${date.getDate().toString().padStart(2, '0')}${timestamp}${random}`;
};

export const createTransaction = async (req: Request, res: Response): Promise<void> => {
  try {
    const { items, discount = 0, paymentMethod, amountPaid, customer: customerId } = req.body;
    
    if (!items || items.length === 0) {
      res.status(400).json({ message: 'No items in cart' });
      return;
    }
    
    let subtotal = 0;
    const transactionItems = [];
    
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        res.status(404).json({ message: `Product not found: ${item.product}` });
        return;
      }
      
      if (product.quantity < item.quantity) {
        res.status(400).json({ 
          message: `Insufficient stock for ${product.name}. Available: ${product.quantity}` 
        });
        return;
      }
      
      const total = product.sellPrice * item.quantity;
      subtotal += total;
      
      transactionItems.push({
        product: product._id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.sellPrice,
        total,
      });
      
      product.quantity -= item.quantity;
      await product.save();
    }
    
    const tax = 0;
    const total = subtotal - discount + tax;
    const change = amountPaid - total;
    
    if (change < 0) {
      res.status(400).json({ message: 'Insufficient payment' });
      return;
    }
    
    const transaction = new Transaction({
      invoiceNumber: generateInvoiceNumber(),
      items: transactionItems,
      subtotal,
      tax,
      discount,
      total,
      paymentMethod: paymentMethod || 'cash',
      amountPaid,
      change,
      customer: customerId,
      status: 'completed',
      createdBy: (req as AuthRequest).user?.id,
    });
    
    await transaction.save();
    await transaction.populate('customer', 'name phone');
    await transaction.populate('createdBy', 'username');
    
    res.status(201).json(transaction);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, status, customer, page = 1, limit = 20 } = req.query;
    
    const query: Record<string, unknown> = {};
    
    if (startDate || endDate) {
      const createdAtFilter: Record<string, unknown> = {};
      if (startDate) createdAtFilter.$gte = new Date(startDate as string);
      if (endDate) createdAtFilter.$lte = new Date(endDate as string);
      query.createdAt = createdAtFilter;
    }
    if (status) query.status = status;
    if (customer) query.customer = customer;
    
    const skip = (Number(page) - 1) * Number(limit);
    
    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .populate('customer', 'name phone')
        .populate('createdBy', 'username')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Transaction.countDocuments(query),
    ]);
    
    res.json({
      transactions,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getTransaction = async (req: Request, res: Response): Promise<void> => {
  try {
    const transaction = await Transaction.findById(req.params.id)
      .populate('customer', 'name phone email')
      .populate('createdBy', 'username')
      .populate('items.product', 'name sku');
    
    if (!transaction) {
      res.status(404).json({ message: 'Transaction not found' });
      return;
    }
    
    res.json(transaction);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getByInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { invoiceNumber } = req.params;
    const transaction = await Transaction.findOne({ invoiceNumber })
      .populate('customer', 'name phone')
      .populate('createdBy', 'username')
      .populate('items.product', 'name sku sellPrice');
    
    if (!transaction) {
      res.status(404).json({ message: 'Transaction not found' });
      return;
    }
    
    res.json({ transaction });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getDailySales = async (req: Request, res: Response): Promise<void> => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
    
    const transactions = await Transaction.find({
      createdAt: { $gte: startOfDay, $lte: endOfDay },
      status: 'completed',
    }).populate('createdBy', 'username');
    
    const totalSales = transactions.reduce((sum, t) => sum + t.total, 0);
    const totalTransactions = transactions.length;
    
    res.json({
      date: startOfDay,
      totalSales,
      totalTransactions,
      transactions,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};