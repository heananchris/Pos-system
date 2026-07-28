import mongoose, { Schema, Document } from 'mongoose';

export interface IReturn extends Document {
  transaction: mongoose.Types.ObjectId;
  items: {
    product: mongoose.Types.ObjectId;
    productName: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }[];
  reason: string;
  refundAmount: number;
  refundMethod: 'cash' | 'card' | 'bank_transfer';
  status: 'pending' | 'approved' | 'rejected';
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const returnSchema = new Schema<IReturn>({
  transaction: { type: Schema.Types.ObjectId, ref: 'Transaction', required: true },
  items: [{
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true },
    total: { type: Number, required: true },
  }],
  reason: { type: String, required: true },
  refundAmount: { type: Number, required: true },
  refundMethod: { 
    type: String, 
    enum: ['cash', 'card', 'bank_transfer'], 
    default: 'cash' 
  },
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' 
  },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

export const Return = mongoose.model<IReturn>('Return', returnSchema);