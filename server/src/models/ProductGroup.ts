import mongoose, { Schema, Document } from 'mongoose';

export interface IProductGroup extends Document {
  name: string;
  description?: string;
  categories: mongoose.Types.ObjectId[];
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const productGroupSchema = new Schema<IProductGroup>({
  name: { type: String, required: true, unique: true },
  description: { type: String },
  categories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
  order: { type: Number, default: 0 },
}, { timestamps: true });

export const ProductGroup = mongoose.model<IProductGroup>('ProductGroup', productGroupSchema);
