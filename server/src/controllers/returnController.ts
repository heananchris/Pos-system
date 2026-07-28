import { Request, Response } from 'express';
import { Return, Transaction, Product } from '../models/index.js';
import type { AuthRequest } from '../middleware/auth.js';

export const getReturns = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    
    const query: Record<string, unknown> = {};
    if (status) query.status = status;
    
    const skip = (Number(page) - 1) * Number(limit);
    
    const [returns, total] = await Promise.all([
      Return.find(query)
        .populate('transaction', 'invoiceNumber')
        .populate('createdBy', 'username')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Return.countDocuments(query),
    ]);
    
    res.json({
      returns,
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

export const createReturn = async (req: Request, res: Response): Promise<void> => {
  try {
    const { transaction: transactionId, items, reason, refundAmount, refundMethod } = req.body;
    
    const transaction = await Transaction.findById(transactionId);
    if (!transaction) {
      res.status(404).json({ message: 'Transaction not found' });
      return;
    }
    
    const returnItems = [];
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) continue;
      

      returnItems.push({
        product: product._id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: item.quantity * item.unitPrice,
      });
      
      product.quantity += item.quantity;
      await product.save();
    }
    
    const returnRecord = new Return({
      transaction: transactionId,
      items: returnItems,
      reason,
      refundAmount,
      refundMethod: refundMethod || 'cash',
      status: 'pending',
      createdBy: (req as AuthRequest).user?.id,
    });
    
    await returnRecord.save();
    
    res.status(201).json(returnRecord);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const updateReturnStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status } = req.body;
    
    const returnRecord = await Return.findById(req.params.id);
    if (!returnRecord) {
      res.status(404).json({ message: 'Return not found' });
      return;
    }
    
    if (returnRecord.status !== 'pending') {
      res.status(400).json({ message: 'Return already processed' });
      return;
    }
    
    returnRecord.status = status;
    await returnRecord.save();
    
    if (status === 'approved') {
      for (const item of returnRecord.items) {
        const product = await Product.findById(item.product);
        if (product) {
          product.quantity += item.quantity;
          await product.save();
        }
      }
      
      const transaction = await Transaction.findById(returnRecord.transaction);
      if (transaction) {
        transaction.status = 'refunded';
        await transaction.save();
      }
    }
    
    res.json(returnRecord);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};