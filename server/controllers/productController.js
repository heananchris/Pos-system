import Product from '../models/Product.js';
import Inventory from '../models/Inventory.js';

export const getProducts = async (req, res) => {
  try {
    const { search, category, active } = req.query;
    
    let query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } }
      ];
    }

    if (category) {
      query.category = category;
    }

    if (active !== undefined) {
      query.isActive = active === 'true';
    }

    const products = await Product.find(query)
      .populate('category', 'name')
      .sort({ name: 1 });

    const productsWithStock = await Promise.all(
      products.map(async (product) => {
        const inventory = await Inventory.findOne({ product: product._id });
        return {
          _id: product._id,
          name: product.name,
          sku: product.sku,
          barcode: product.barcode,
          category: product.category,
          unit: product.unit,
          size: product.size,
          price: product.price,
          cost: product.cost,
          image: product.image,
          minStock: product.minStock,
          isActive: product.isActive,
          stock: inventory ? inventory.quantity : 0
        };
      })
    );

    res.json({
      success: true,
      products: productsWithStock
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name');

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const inventory = await Inventory.findOne({ product: product._id });

    res.json({
      success: true,
      product: {
        ...product.toObject(),
        stock: inventory ? inventory.quantity : 0
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductByBarcode = async (req, res) => {
  try {
    const product = await Product.findOne({ barcode: req.params.code, isActive: true })
      .populate('category', 'name');

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const inventory = await Inventory.findOne({ product: product._id });

    res.json({
      success: true,
      product: {
        ...product.toObject(),
        stock: inventory ? inventory.quantity : 0
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createProduct = async (req, res) => {
  try {
    const { name, sku, barcode, category, unit, size, price, cost, image, minStock } = req.body;

    const productData = {
      name,
      sku: sku || undefined,
      barcode: barcode || undefined,
      unit: unit || '',
      size: size || undefined,
      price: parseFloat(price) || 0,
      cost: parseFloat(cost) || 0,
      image: image || undefined,
      minStock: parseInt(minStock) || 300
    };

    if (category && category.trim() !== '') {
      productData.category = category;
    }

    const product = await Product.create(productData);

    await Inventory.create({
      product: product._id,
      quantity: 0
    });

    await product.populate('category', 'name');

    res.status(201).json({
      success: true,
      product: {
        ...product.toObject(),
        stock: 0
      }
    });
  } catch (error) {
    console.error('Create product error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(error.errors).map(e => e.message).join(', ') });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid category ID format' });
    }
    res.status(500).json({ message: error.message });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { name, sku, barcode, category, unit, size, price, cost, image, minStock, isActive } = req.body;

    const updateData = {
      name,
      price: parseFloat(price) || 0,
      cost: parseFloat(cost) || 0,
      minStock: parseInt(minStock) || 300,
      isActive
    };

    if (sku !== undefined) updateData.sku = sku;
    if (barcode !== undefined) updateData.barcode = barcode;
    if (unit !== undefined) updateData.unit = unit;
    if (size !== undefined) updateData.size = size;
    if (image !== undefined) updateData.image = image;
    if (category && category.trim() !== '') {
      updateData.category = category;
    } else {
      updateData.category = null;
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('category', 'name');

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const inventory = await Inventory.findOne({ product: product._id });

    res.json({
      success: true,
      product: {
        ...product.toObject(),
        stock: inventory ? inventory.quantity : 0
      }
    });
  } catch (error) {
    console.error('Update product error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(error.errors).map(e => e.message).join(', ') });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid category ID format' });
    }
    res.status(500).json({ message: error.message });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await Inventory.findOneAndDelete({ product: req.params.id });

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
