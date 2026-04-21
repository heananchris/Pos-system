import mongoose from 'mongoose';
import Return from '../models/Return.js';
import Inventory from '../models/Inventory.js';

export const createReturn = async (req, res) => {
  try {
    const { productId, quantity, reason, notes, transactionId, customerName, customerPhone, invoiceNumber, refundAmount } = req.body;

    const inventory = await Inventory.findOne({ product: productId });
    
    if (!inventory) {
      return res.status(404).json({ message: 'Inventory not found for this product' });
    }

    inventory.quantity += quantity;
    inventory.lastUpdated = Date.now();
    await inventory.save();

    const returnRecord = await Return.create({
      product: productId,
      quantity,
      reason,
      notes,
      user: req.user.id,
      transaction: transactionId,
      customerName,
      customerPhone,
      invoiceNumber,
      refundAmount
    });

    await returnRecord.populate('product', 'name sku');
    await returnRecord.populate('user', 'name');

    res.status(201).json({
      success: true,
      return: returnRecord,
      newQuantity: inventory.quantity
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getReturns = async (req, res) => {
  try {
    const { startDate, endDate, productId, userId } = req.query;

    let query = {};

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    if (productId) {
      try {
        query.product = new mongoose.Types.ObjectId(productId);
      } catch (e) {
        query.product = productId;
      }
    }

    if (userId) {
      try {
        query.user = new mongoose.Types.ObjectId(userId);
      } catch (e) {
        query.user = userId;
      }
    }

    const returns = await Return.find(query)
      .populate('product', 'name sku')
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(500);

    res.json({
      success: true,
      returns
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
