import mongoose, { Schema, Document } from 'mongoose';

export interface ITransaction extends Document {
  invoiceNumber: string;
  items: {
    product: mongoose.Types.ObjectId;
    productName: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: 'cash' | 'card' | 'bank_transfer' | 'both';
  amountPaid: number;
  change: number;
  customer?: mongoose.Types.ObjectId;
  status: 'completed' | 'pending' | 'refunded';
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>({
  invoiceNumber: { type: String, required: true, unique: true },
  items: [{
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true },
    total: { type: Number, required: true },
  }],
  subtotal: { type: Number, required: true },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, required: true },
  paymentMethod: { 
    type: String, 
    enum: ['cash', 'card', 'bank_transfer', 'both'], 
    default: 'cash' 
  },
  amountPaid: { type: Number, required: true },
  change: { type: Number, required: true },
  customer: { type: Schema.Types.ObjectId, ref: 'Customer' },
  status: { 
    type: String, 
    enum: ['completed', 'pending', 'refunded'], 
    default: 'completed' 
  },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

export const Transaction = mongoose.model<ITransaction>('Transaction', transactionSchema);