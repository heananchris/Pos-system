import mongoose from 'mongoose';

const returnSchema = new mongoose.Schema({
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
    enum: ['defective', 'wrong_item', 'customer_return', 'other'],
    default: 'customer_return'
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
  },
  refundAmount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

returnSchema.index({ createdAt: -1 });

export default mongoose.model('Return', returnSchema);
