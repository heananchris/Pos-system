import mongoose, { Schema, Document } from 'mongoose';

export interface IProduct extends Document {
  name: string;
  sku: string;
  barcode?: string;
  category: mongoose.Types.ObjectId;
  description?: string;
  image?: string;
  costPrice: number;
  sellPrice: number;
  quantity: number;
  unit?: string;
  size?: string;
  minStock: number;
  isActive: boolean;
  isApproved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>({
  name: { type: String, required: true },
  sku: { type: String, required: true, unique: true },
  barcode: { type: String },
  category: { type: Schema.Types.ObjectId, ref: 'Category' },
  description: { type: String },
  image: { type: String },
  costPrice: { type: Number, required: true, default: 0 },
  sellPrice: { type: Number, required: true, default: 0 },
  quantity: { type: Number, required: true, default: 0 },
  unit: { type: String },
  size: { type: String },
  minStock: { type: Number, default: 10 },
  isActive: { type: Boolean, default: true },
  isApproved: { type: Boolean, default: false },
}, { timestamps: true, toJSON: { virtuals: true } });

productSchema.virtual('price').get(function (this: IProduct) {
  return this.sellPrice;
});

productSchema.virtual('cost').get(function (this: IProduct) {
  return this.costPrice;
});

productSchema.virtual('stock').get(function (this: IProduct) {
  return this.quantity;
});

productSchema.index({ name: 'text' });
productSchema.index({ sku: 1 });
productSchema.index({ barcode: 1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);