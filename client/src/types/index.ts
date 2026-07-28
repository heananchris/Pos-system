export interface User {
  _id: string;
  username: string;
  email: string;
  role: 'admin' | 'staff';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Category {
  _id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  _id: string;
  name: string;
  sku: string;
  barcode?: string;
  category: Category | string;
  description?: string;
  image?: string;
  costPrice: number;
  sellPrice: number;
  quantity: number;
  minStock: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductFormData {
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  description?: string;
  image?: string;
  costPrice: number;
  sellPrice: number;
  quantity?: number;
  minStock?: number;
  isActive?: boolean;
}

export interface TransactionItem {
  product: string | Product;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Transaction {
  _id: string;
  invoiceNumber: string;
  items: TransactionItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: 'cash' | 'card' | 'bank_transfer' | 'both';
  amountPaid: number;
  change: number;
  customer?: string | Customer;
  status: 'completed' | 'pending' | 'refunded';
  createdBy: string | User;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  points: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerFormData {
  name: string;
  phone: string;
  email?: string;
  address?: string;
}

export interface Inventory {
  _id: string;
  type: 'in' | 'out';
  product: Product | string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reference?: string;
  notes?: string;
  createdBy: string | User;
  createdAt: string;
}

export interface ReturnItem {
  product: string | Product;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ReturnRecord {
  _id: string;
  transaction: string | Transaction;
  items: ReturnItem[];
  reason: string;
  refundAmount: number;
  refundMethod: 'cash' | 'card' | 'bank_transfer';
  status: 'pending' | 'approved' | 'rejected';
  createdBy: string | User;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  todaySales: number;
  todayTransactions: number;
  totalProducts: number;
  lowStockProducts: number;
}

export interface SalesReport {
  startDate: string;
  endDate: string;
  salesData: Array<{
    _id: string;
    totalSales: number;
    totalTransactions: number;
    totalDiscount: number;
  }>;
  summary: {
    totalRevenue: number;
    totalTransactions: number;
    totalDiscount: number;
    avgTransaction: number;
  };
}

export interface StockReport {
  products: Array<{
    name: string;
    sku: string;
    quantity: number;
    costPrice: number;
    sellPrice: number;
    value: number;
    status: string;
  }>;
  summary: {
    totalProducts: number;
    totalQuantity: number;
    totalInventoryValue: number;
    totalRetailValue: number;
    stockIn: { totalQuantity: number; totalCost: number };
    stockOut: { totalQuantity: number; totalCost: number };
    lowStockCount: number;
  };
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}