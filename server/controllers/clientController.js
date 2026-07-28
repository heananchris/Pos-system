import Product from '../models/Product.js';
import Category from '../models/Category.js';

export const getApprovedProducts = async (req, res) => {
  try {
    const { category, search, page = 1, limit = 12 } = req.query;
    
    const query = { isApproved: true, isActive: true };
    
    if (category) {
      query.category = category;
    }
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    const skip = (page - 1) * limit;
    
    const products = await Product.find(query)
      .populate('category', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Product.countDocuments(query);
    
    res.json({
      success: true,
      products,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalProducts: total,
        hasMore: skip + products.length < total
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductById = async (req, res) => {
  try {
    const product = await Product.findOne({ 
      _id: req.params.id, 
      isApproved: true,
      isActive: true 
    }).populate('category', 'name');
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getFeaturedProducts = async (req, res) => {
  try {
    const products = await Product.find({ 
      isApproved: true, 
      isActive: true 
    })
    .populate('category', 'name')
    .sort({ createdAt: -1 })
    .limit(8);
    
    res.json({ success: true, products });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const submitInquiry = async (req, res) => {
  try {
    const { name, phone, email, message, products } = req.body;
    
    if (!name || !phone || !message) {
      return res.status(400).json({ message: 'Please fill in required fields' });
    }
    
    const inquiry = {
      name,
      phone,
      email: email || '',
      message,
      products: products || [],
      status: 'pending',
      createdAt: new Date()
    };
    
    res.status(201).json({
      success: true,
      message: 'Inquiry submitted successfully! We will contact you soon.',
      inquiry
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductCount = async (req, res) => {
  try {
    const count = await Product.countDocuments({ isApproved: true, isActive: true });
    res.json({ success: true, count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};