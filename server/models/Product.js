import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true
  },
  sku: {
    type: String,
    trim: true,
    unique: true
  },
  barcode: {
    type: String,
    trim: true
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Category is required']
  },
  unit: {
    type: String,
    enum: ['支', '片', '张', '个', '对', '套', ''],
    default: ''
  },
  size: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: 0
  },
  cost: {
    type: Number,
    default: 0,
    min: 0
  },
  image: {
    type: String
  },
  images: [{
    type: String
  }],
  description: {
    type: String,
    trim: true
  },
  specifications: {
    type: String,
    trim: true
  },
  minStock: {
    type: Number,
    default: 300
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isApproved: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

productSchema.index({ name: 'text' });
productSchema.index({ barcode: 1 });

export default mongoose.model('Product', productSchema);
