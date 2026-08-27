import { Request, Response } from 'express';
import { Inventory, Product, Customer } from '../models/index.js';
import type { AuthRequest } from '../middleware/auth.js';

export const getInventory = async (req: Request, res: Response): Promise<void> => {
  try {
    const products = await Product.find()
      .populate('category', 'name')
      .select('name sku category quantity sellPrice costPrice minStock image');

    res.json({ inventory: products });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getLowStock = async (_req: Request, res: Response): Promise<void> => {
  try {
    const products = await Product.find({
      $expr: { $lte: ['$quantity', '$minStock'] },
    }).select('name sku quantity minStock');

    res.json({ lowStockItems: products });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const createStockIn = async (req: Request, res: Response): Promise<void> => {
  try {
    const { product: productId, quantity, unitCost, reference, notes, invoiceNumber, reason, returnInvoice } = req.body;
    
    const product = await Product.findById(productId);
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    
    const totalCost = quantity * (unitCost || product.costPrice);
    
    const inventory = new Inventory({
      type: 'in',
      product: productId,
      quantity,
      unitCost: unitCost || product.costPrice,
      totalCost,
      reference,
      notes,
      invoiceNumber,
      reason: reason || 'other',
      returnInvoice,
      createdBy: (req as AuthRequest).user?.id,
    });
    
    await inventory.save();
    
    product.quantity += quantity;
    if (unitCost && unitCost !== product.costPrice) {
      product.costPrice = unitCost;
    }
    await product.save();
    
    await inventory.populate('product', 'name sku');
    await inventory.populate('createdBy', 'username');
    
    res.status(201).json(inventory);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const createStockOut = async (req: Request, res: Response): Promise<void> => {
  try {
    const { product: productId, quantity, reason, notes, invoiceNumber, customer: customerData, reference, returnInvoice } = req.body;
    
    const product = await Product.findById(productId);
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    
    if (product.quantity < quantity) {
      res.status(400).json({ message: 'Insufficient stock' });
      return;
    }

    let customerId: string | undefined;
    if (customerData?.phone) {
      let customer = await Customer.findOne({ phone: customerData.phone });
      if (!customer) {
        customer = await Customer.create({
          name: customerData.name || customerData.phone,
          phone: customerData.phone,
        });
      }
      customerId = customer._id.toString();
    }
    
    const inventory = new Inventory({
      type: 'out',
      product: productId,
      quantity,
      unitCost: product.costPrice,
      totalCost: quantity * product.costPrice,
      reason: reason || 'other',
      notes,
      reference,
      invoiceNumber,
      returnInvoice,
      customer: customerId,
      createdBy: (req as AuthRequest).user?.id,
    });
    
    await inventory.save();
    
    product.quantity -= quantity;
    await product.save();
    
    await inventory.populate('product', 'name sku');
    await inventory.populate('createdBy', 'username');
    if (customerId) {
      await inventory.populate('customer', 'name phone');
    }
    
    res.status(201).json(inventory);
  } catch (error) {
    console.error('createStockOut error:', error);
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getStockInHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { product: productId, startDate, endDate, limit = 50 } = req.query;

    const query: Record<string, unknown> = { type: 'in' };
    if (productId) query.product = productId;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) (query.createdAt as Record<string, Date>).$gte = new Date(startDate as string);
      if (endDate) (query.createdAt as Record<string, Date>).$lte = new Date(endDate as string);
    }

    const history = await Inventory.find(query)
      .populate('product', 'name sku')
      .populate('createdBy', 'username')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit as string));

    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getStockOutHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { product: productId, startDate, endDate, limit = 200 } = req.query;

    const query: Record<string, unknown> = { type: 'out' };
    if (productId) query.product = productId;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) (query.createdAt as Record<string, Date>).$gte = new Date(startDate as string);
      if (endDate) (query.createdAt as Record<string, Date>).$lte = new Date(endDate as string);
    }

    const history = await Inventory.find(query)
      .populate('product', 'name sku')
      .populate('createdBy', 'username')
      .populate('customer', 'name phone')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit as string));

    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getReturnsHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, limit = 200 } = req.query;

    const query: Record<string, unknown> = { type: 'in', reason: 'returned' };
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) (query.createdAt as Record<string, Date>).$gte = new Date(startDate as string);
      if (endDate) (query.createdAt as Record<string, Date>).$lte = new Date(endDate as string);
    }

    const history = await Inventory.find(query)
      .populate('product', 'name sku')
      .populate('createdBy', 'username')
      .populate('customer', 'name phone')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit as string));

    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getStockInByInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { invoiceNumber } = req.params;
    const items = await Inventory.find({ type: 'in', invoiceNumber })
      .populate('product', 'name sku')
      .populate('createdBy', 'username')
      .sort({ createdAt: -1 });

    if (items.length === 0) {
      res.status(404).json({ message: 'Invoice not found' });
      return;
    }

    res.json({ success: true, invoice: items });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getStockOutByInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { invoiceNumber } = req.params;
    const items = await Inventory.find({ type: 'out', invoiceNumber })
      .populate('product', 'name sku sellPrice')
      .populate('createdBy', 'username')
      .populate('customer', 'name phone')
      .sort({ createdAt: -1 });

    if (items.length === 0) {
      res.status(404).json({ message: 'Invoice not found' });
      return;
    }

    res.json({ success: true, invoice: items });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const createReturnStock = async (req: Request, res: Response): Promise<void> => {
  try {
    const { items, notes, returnInvoice, reference } = req.body;

    if (!items || items.length === 0) {
      res.status(400).json({ message: 'No items to return' });
      return;
    }

    let sourceByProduct: Record<string, number> = {};
    if (returnInvoice) {
      const source = await Inventory.find({ type: 'out', invoiceNumber: returnInvoice });
      for (const s of source) {
        const pid = s.product?.toString();
        if (!pid) continue;
        sourceByProduct[pid] = (sourceByProduct[pid] || 0) + s.quantity;
      }
    }

    const lastRet = await Inventory.findOne({ invoiceNumber: /^RET-D/ }).sort({ createdAt: -1 });
    let next = 1;
    if (lastRet?.invoiceNumber) {
      const parsed = parseInt(lastRet.invoiceNumber.replace('RET-D', ''), 10);
      if (!Number.isNaN(parsed)) next = parsed + 1;
    }
    const invNum = `RET-D${next.toString().padStart(4, '0')}`;

    const validated: { product: any; quantity: number }[] = [];
    for (const item of items) {
      const quantity = Math.floor(Number(item?.quantity)) || 0;
      if (quantity < 1) {
        res.status(400).json({ message: 'Return quantity must be at least 1' });
        return;
      }
      const product = await Product.findById(item?.product);
      if (!product) {
        res.status(400).json({ message: `Product not found: ${item?.product}` });
        return;
      }
      const pid = product._id.toString();
      const sold = sourceByProduct[pid];
      if (sold !== undefined && quantity > sold) {
        res.status(400).json({ message: `Return quantity for ${product.name} (${quantity}) exceeds sold quantity (${sold})` });
        return;
      }
      validated.push({ product, quantity });
    }

    const created = [];
    for (const { product, quantity } of validated) {
      product.quantity += quantity;
      await product.save();

      const record = await Inventory.create({
        type: 'in',
        product: product._id,
        quantity,
        unitCost: product.costPrice,
        totalCost: quantity * product.costPrice,
        reason: 'returned',
        notes,
        reference,
        invoiceNumber: invNum,
        returnInvoice,
        createdBy: (req as AuthRequest).user?.id,
      });
      created.push(record);
    }

    res.status(201).json({ success: true, invoiceNumber: invNum, items: created });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getInventorySummary = async (_req: Request, res: Response): Promise<void> => {
  try {
    const products = await Product.find().select('name quantity costPrice sellPrice minStock');
    
    const summary = products.map(p => ({
      product: p.name,
      currentStock: p.quantity,
      costValue: p.quantity * p.costPrice,
      sellValue: p.quantity * p.sellPrice,
      minStock: p.minStock,
      status: p.quantity <= p.minStock ? 'Low Stock' : 'In Stock',
    }));
    
    res.json(summary);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};