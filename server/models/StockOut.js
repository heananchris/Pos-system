import mongoose from 'mongoose';

const stockOutSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  reason: {
    type: String,
    enum: ['sold', 'damaged', 'expired', 'other'],
    default: 'sold'
  },
  notes: {
    type: String,
    trim: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  transaction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction'
  },
  customerName: {
    type: String
  },
  customerPhone: {
    type: String
  },
  invoiceNumber: {
    type: String
  }
}, {
  timestamps: true
});

stockOutSchema.index({ createdAt: -1 });

export default mongoose.model('StockOut', stockOutSchema);
