import Customer from '../models/Customer.js';

export const getCustomers = async (req, res) => {
  try {
    const { search } = req.query;
    
    let query = {};
    
    if (req.user.role === 'sale') {
      const User = (await import('../models/User.js')).default;
      const admins = await User.find({ role: 'admin' }, '_id');
      const adminIds = admins.map(a => a._id);
      query.createdBy = { $in: [req.user.id, ...adminIds] };
    } else if (req.user.role === 'warehouse') {
      query.createdBy = req.user.id;
    }
    
    if (search) {
      query.$and = [
        { $or: [
          { name: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } }
        ]}
      ];
      if (query.createdBy) {
        if (typeof query.createdBy === 'object' && query.createdBy.$in) {
          query.$and.push({ createdBy: { $in: query.createdBy.$in } });
        } else {
          query.$and.push({ createdBy: query.createdBy });
        }
        delete query.createdBy;
      }
    }

    const customers = await Customer.find(query)
      .populate('createdBy', 'name role')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      customers,
      isFiltered: req.user.role === 'warehouse'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCustomerByPhone = async (req, res) => {
  try {
    let query = { phone: req.params.phone };
    
    if (!['admin', 'manager'].includes(req.user.role)) {
      query.createdBy = req.user.id;
    }
    
    const customer = await Customer.findOne(query)
      .populate('createdBy', 'name');

    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    res.json({
      success: true,
      customer
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createCustomer = async (req, res) => {
  try {
    const { name, phone } = req.body;

    const existingCustomer = await Customer.findOne({ phone });
    if (existingCustomer) {
      return res.status(400).json({ message: 'Customer with this phone already exists' });
    }

    const customer = await Customer.create({
      name,
      phone,
      createdBy: req.user.id
    });

    res.status(201).json({
      success: true,
      customer
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const findOrCreateCustomer = async (req, res) => {
  try {
    const { name, phone } = req.body;

    let customer = await Customer.findOne({ phone });
    
    if (customer) {
      return res.json({
        success: true,
        customer,
        isNew: false
      });
    }

    customer = await Customer.create({
      name,
      phone,
      createdBy: req.user.id
    });

    res.status(201).json({
      success: true,
      customer,
      isNew: true
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateCustomerSpent = async (customerId, amount) => {
  try {
    await Customer.findByIdAndUpdate(customerId, {
      $inc: { totalSpent: amount, totalTransactions: 1 },
      lastVisit: new Date()
    });
  } catch (error) {
    console.error('Failed to update customer spent:', error);
  }
};
