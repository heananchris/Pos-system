import Transaction from '../models/Transaction.js';

export const generateInvoiceNumber = async () => {
  const lastTransaction = await Transaction.findOne().sort({ createdAt: -1 });
  
  let nextNumber = 1;
  if (lastTransaction && lastTransaction.invoiceNumber) {
    const lastNumber = parseInt(lastTransaction.invoiceNumber.replace('INV-D', ''));
    nextNumber = lastNumber + 1;
  }
  
  return `INV-D${nextNumber.toString().padStart(4, '0')}`;
};

export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
};

export const calculateTax = (subtotal, taxRate = parseFloat(process.env.TAX_RATE) || 10) => {
  return subtotal * (taxRate / 100);
};
