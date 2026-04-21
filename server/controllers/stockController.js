import Product from '../models/Product.js';
import Inventory from '../models/Inventory.js';
import StockIn from '../models/StockIn.js';
import StockOut from '../models/StockOut.js';

export const stockIn = async (req, res) => {
  try {
    const { productId, quantity, cost, supplier, reference, notes } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    let inventory = await Inventory.findOne({ product: productId });
    
    if (!inventory) {
      inventory = await Inventory.create({
        product: productId,
        quantity: 0
      });
    }

    inventory.quantity += quantity;
    inventory.lastUpdated = Date.now();
    await inventory.save();

    const stockInRecord = await StockIn.create({
      product: productId,
      quantity,
      cost: cost || product.cost,
      supplier,
      reference,
      notes,
      user: req.user.id
    });

    await stockInRecord.populate('product', 'name');
    await stockInRecord.populate('user', 'name');

    res.status(201).json({
      success: true,
      stockIn: stockInRecord,
      newQuantity: inventory.quantity
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const stockOut = async (req, res) => {
  try {
    const { productId, quantity, reason, notes } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const inventory = await Inventory.findOne({ product: productId });
    
    if (!inventory || inventory.quantity < quantity) {
      return res.status(400).json({ message: 'Insufficient stock' });
    }

    inventory.quantity -= quantity;
    inventory.lastUpdated = Date.now();
    await inventory.save();

    const stockOutRecord = await StockOut.create({
      product: productId,
      quantity,
      reason,
      notes,
      user: req.user.id
    });

    await stockOutRecord.populate('product', 'name');
    await stockOutRecord.populate('user', 'name');

    res.status(201).json({
      success: true,
      stockOut: stockOutRecord,
      newQuantity: inventory.quantity
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStockInHistory = async (req, res) => {
  try {
    const { productId, startDate, endDate, limit = 50 } = req.query;

    let query = {};

    if (productId) {
      query.product = productId;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const stockInHistory = await StockIn.find(query)
      .populate('product', 'name sku')
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      history: stockInHistory
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStockOutHistory = async (req, res) => {
  try {
    const { productId, startDate, endDate, limit = 50 } = req.query;

    let query = {};

    if (productId) {
      query.product = productId;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const stockOutHistory = await StockOut.find(query)
      .populate('product', 'name sku')
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      history: stockOutHistory
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
