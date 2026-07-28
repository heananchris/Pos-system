import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  pin?: string;
  role: 'admin' | 'manager' | 'accounting' | 'purchase' | 'warehouse' | 'sale';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  pin: { type: String, default: null },
  role: { type: String, enum: ['admin', 'manager', 'accounting', 'purchase', 'warehouse', 'sale'], default: 'sale' },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export const User = mongoose.model<IUser>('User', userSchema);
