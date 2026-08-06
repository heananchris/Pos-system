import { Request, Response } from 'express';
import { Product, Category } from '../models/index.js';

export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, category, isActive, page = 1, limit = 20 } = req.query;
    
    const query: Record<string, unknown> = {};
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } },
      ];
    }
    
    if (category) {
      query.category = category;
    }
    
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }
    
    const skip = (Number(page) - 1) * Number(limit);
    
    const [products, total] = await Promise.all([
      Product.find(query)
        .populate('category', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Product.countDocuments(query),
    ]);
    
    res.json({
      products,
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

export const getProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name');
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const createProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, sku, barcode, category, description, image, costPrice, sellPrice, price, cost, quantity, unit, size, minStock, isActive, isApproved } = req.body;
    
    const existingProduct = await Product.findOne({ sku });
    if (existingProduct) {
      res.status(400).json({ message: 'SKU already exists' });
      return;
    }
    
    const product = new Product({
      name,
      sku,
      barcode,
      category: category || undefined,
      description,
      image,
      costPrice: costPrice || cost || 0,
      sellPrice: sellPrice || price || 0,
      quantity: quantity || 0,
      unit,
      size,
      minStock: minStock || 10,
      isActive: isActive ?? true,
      isApproved: isApproved ?? false,
    });
    
    await product.save();
    await product.populate('category', 'name');
    
    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const updateData = { ...req.body };
    if (updateData.category === '') {
      updateData.category = null;
    }
    if (updateData.price !== undefined) {
      updateData.sellPrice = updateData.price;
      delete updateData.price;
    }
    if (updateData.cost !== undefined) {
      updateData.costPrice = updateData.cost;
      delete updateData.cost;
    }
    
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('category', 'name');
    
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getProductsForPOS = async (_req: Request, res: Response): Promise<void> => {
  try {
    const products = await Product.find({ isActive: true, quantity: { $gt: 0 } })
      .populate('category', 'name')
      .select('name sku barcode sellPrice quantity image')
      .sort({ name: 1 });
    
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: (error as Error).message });
  }
};

export const getPublicProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, search, page = 1, limit = 20 } = req.query;
    
    const query: Record<string, unknown> = { isActive: true };
    
    if (category) {
      query.category = category;
    }
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
      ];
    }
    
    const skip = (Number(page) - 1) * Number(limit);
    
    const [products, total] = await Promise.all([
      Product.find(query)
        .populate('category', 'name')
        .select('name sku barcode sellPrice quantity image description category')
        .sort({ name: 1 })
        .skip(skip)
        .limit(Number(limit)),
      Product.countDocuments(query),
    ]);
    
    res.json({
      products,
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