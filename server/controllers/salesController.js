import Transaction from '../models/Transaction.js';
import Inventory from '../models/Inventory.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import StockOut from '../models/StockOut.js';
import { generateInvoiceNumber, calculateTax } from '../utils/helpers.js';

export const createSale = async (req, res) => {
  try {
    const { items, discount = 0, paymentMethod, amountPaid, cardType, customer, saleId } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'No items in cart' });
    }

    if (!paymentMethod || !amountPaid) {
      return res.status(400).json({ message: 'Payment method and amount paid are required' });
    }

    const invoiceNumber = await generateInvoiceNumber();

    let subtotal = 0;
    const transactionItems = [];

    for (const item of items) {
      const product = await Product.findById(item.product);
      
      if (!product) {
        return res.status(404).json({ message: `Product not found: ${item.name}` });
      }

      const inventory = await Inventory.findOne({ product: item.product });
      
      if (!inventory || inventory.quantity < item.quantity) {
        return res.status(400).json({ 
          message: `Insufficient stock for ${product.name}. Available: ${inventory?.quantity || 0}` 
        });
      }

      const itemTotal = product.price * item.quantity;
      subtotal += itemTotal;

      transactionItems.push({
        product: product._id,
        name: product.name,
        sku: product.sku,
        unit: product.unit || '',
        size: product.size || '',
        quantity: item.quantity,
        price: product.price,
        cost: product.cost,
        total: itemTotal
      });

      inventory.quantity -= item.quantity;
      inventory.lastUpdated = Date.now();
      await inventory.save();
    }

    const tax = calculateTax(subtotal - discount);
    const total = subtotal - discount + tax;
    const change = amountPaid - total;

    if (amountPaid < total && paymentMethod === 'cash') {
      return res.status(400).json({ message: 'Insufficient payment' });
    }

    let customerData = null;
    if (customer && customer.phone) {
      customerData = await Customer.findOne({ phone: customer.phone });
      if (!customerData) {
        customerData = await Customer.create({
          name: customer.name,
          phone: customer.phone,
          createdBy: req.user?.id
        });
      }
      customerData.totalSpent += total;
      customerData.totalTransactions += 1;
      customerData.lastVisit = new Date();
      await customerData.save();
    }

    const transaction = await Transaction.create({
      invoiceNumber,
      items: transactionItems,
      subtotal,
      tax,
      discount,
      total,
      paymentMethod,
      cardType: ['acelida', 'aba', 'wing'].includes(paymentMethod) ? paymentMethod : cardType,
      amountPaid,
      change,
      cashier: saleId || req.user.id,
      customer: customerData?._id || null,
      customerName: customerData?.name || customer?.name || null,
      customerPhone: customerData?.phone || customer?.phone || null
    });

    await transaction.populate('cashier', 'name');
    if (customerData) {
      await transaction.populate('customer', 'name phone');
    }

    for (const item of transactionItems) {
      await StockOut.create({
        product: item.product,
        quantity: item.quantity,
        reason: 'sold',
        user: saleId || req.user.id,
        transaction: transaction._id,
        customerName: customerData?.name || customer?.name || null,
        customerPhone: customerData?.phone || customer?.phone || null,
        invoiceNumber: invoiceNumber
      });
    }

    res.status(201).json({
      success: true,
      transaction,
      change
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTransactions = async (req, res) => {
  try {
    const { startDate, endDate, paymentMethod, search, limit = 50, page = 1, customerId, cashierId } = req.query;

    let query = {};

    if (!['admin', 'manager'].includes(req.user.role)) {
      query.cashier = req.user.id;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    if (paymentMethod) {
      query.paymentMethod = paymentMethod;
    }

    if (search) {
      query.invoiceNumber = { $regex: search, $options: 'i' };
    }

    if (customerId) {
      query.customer = customerId;
    }

    if (cashierId) {
      query.cashier = cashierId;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const transactions = await Transaction.find(query)
      .populate('cashier', 'name')
      .populate('customer', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Transaction.countDocuments(query);

    res.json({
      success: true,
      transactions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
      .populate('cashier', 'name');

    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.json({
      success: true,
      transaction
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTransactionByInvoice = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ invoiceNumber: req.params.invoiceNumber })
      .populate('cashier', 'name');

    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.json({
      success: true,
      transaction
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
