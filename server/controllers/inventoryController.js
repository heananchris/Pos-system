import Product from '../models/Product.js';
import Inventory from '../models/Inventory.js';

export const getInventory = async (req, res) => {
  try {
    const { category } = req.query;

    let query = {};
    if (category) {
      query.category = category;
    }

    const products = await Product.find(query).populate('category', 'name');

    const inventoryData = await Promise.all(
      products.map(async (product) => {
        const inventory = await Inventory.findOne({ product: product._id });
        return {
          product: product._id,
          name: product.name,
          category: product.category,
          sku: product.sku,
          price: product.price,
          cost: product.cost,
          minStock: inventory?.minStock || product.minStock || 300,
          quantity: inventory ? inventory.quantity : 0,
          lastUpdated: inventory ? inventory.lastUpdated : null,
          image: product.image || ''
        };
      })
    );

    res.json({
      success: true,
      inventory: inventoryData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getLowStock = async (req, res) => {
  try {
    const inventories = await Inventory.find().populate({
      path: 'product',
      populate: { path: 'category', select: 'name' }
    });

    const lowStockItems = inventories
      .filter(inv => inv.product && inv.quantity < (inv.minStock || inv.product.minStock || 300))
      .map(inv => ({
        product: inv.product._id,
        name: inv.product.name,
        category: inv.product.category,
        sku: inv.product.sku,
        price: inv.product.price,
        minStock: inv.minStock || inv.product.minStock || 300,
        quantity: inv.quantity,
        lastUpdated: inv.lastUpdated,
        image: inv.product.image || ''
      }));

    res.json({
      success: true,
      lowStockItems
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductStock = async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId);
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const inventory = await Inventory.findOne({ product: req.params.productId });

    res.json({
      success: true,
      product: {
        name: product.name,
        sku: product.sku,
        price: product.price,
        minStock: product.minStock
      },
      quantity: inventory ? inventory.quantity : 0,
      lastUpdated: inventory ? inventory.lastUpdated : null
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const adjustStock = async (req, res) => {
  try {
    const { productId, quantity, type } = req.body;

    const inventory = await Inventory.findOne({ product: productId });

    if (!inventory) {
      return res.status(404).json({ message: 'Inventory not found for this product' });
    }

    if (type === 'add') {
      inventory.quantity += quantity;
    } else if (type === 'subtract') {
      if (inventory.quantity < quantity) {
        return res.status(400).json({ message: 'Insufficient stock' });
      }
      inventory.quantity -= quantity;
    }

    inventory.lastUpdated = Date.now();
    await inventory.save();

    res.json({
      success: true,
      quantity: inventory.quantity,
      lastUpdated: inventory.lastUpdated
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
