import mongoose, { Schema, Document } from 'mongoose';

export interface IInventory extends Document {
  type: 'in' | 'out';
  product: mongoose.Types.ObjectId;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reason?: string;
  reference?: string;
  notes?: string;
  invoiceNumber?: string;
  returnInvoice?: string;
  customer?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const inventorySchema = new Schema<IInventory>({
  type: { type: String, enum: ['in', 'out'], required: true },
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true },
  unitCost: { type: Number, default: 0 },
  totalCost: { type: Number, default: 0 },
  reason: { type: String, enum: ['sold', 'damaged', 'expired', 'returned', 'other'] },
  reference: { type: String },
  notes: { type: String },
  invoiceNumber: { type: String, index: true },
  returnInvoice: { type: String, index: true },
  customer: { type: Schema.Types.ObjectId, ref: 'Customer' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

export const Inventory = mongoose.model<IInventory>('Inventory', inventorySchema);