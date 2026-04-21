import { useState, useEffect } from 'react';
import { salesAPI, productAPI, inventoryAPI } from '../services/api';
import toast from 'react-hot-toast';
import { Search, Package, ArrowLeft, X } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../utils/helpers';

export default function Returns() {
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [transaction, setTransaction] = useState(null);
  const [selectedItems, setSelectedItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);

  const searchTransaction = async () => {
    if (!invoiceNumber.trim()) {
      toast.error('Please enter invoice number');
      return;
    }

    setLoading(true);
    try {
      const res = await salesAPI.getByInvoice(invoiceNumber);
      if (res.data.transaction) {
        setTransaction(res.data.transaction);
        setSelectedItems([]);
      } else {
        toast.error('Transaction not found');
        setTransaction(null);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Transaction not found');
      setTransaction(null);
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = (item) => {
    const exists = selectedItems.find(i => i.product === item.product);
    if (exists) {
      setSelectedItems(selectedItems.filter(i => i.product !== item.product));
    } else {
      setSelectedItems([...selectedItems, { ...item, returnQty: 1 }]);
    }
  };

  const updateReturnQty = (productId, qty) => {
    if (qty < 1) return;
    setSelectedItems(selectedItems.map(i => 
      i.product === productId ? { ...i, returnQty: qty } : i
    ));
  };

  const handleReturn = async () => {
    if (selectedItems.length === 0) {
      toast.error('Please select items to return');
      return;
    }

    setProcessing(true);
    try {
      for (const item of selectedItems) {
        await inventoryAPI.adjust({
          productId: item.product,
          quantity: item.returnQty,
          type: 'add'
        });
      }
      toast.success('Return processed successfully!');
      setTransaction(null);
      setSelectedItems([]);
      setInvoiceNumber('');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to process return');
    } finally {
      setProcessing(false);
    }
  };

  const clearTransaction = () => {
    setTransaction(null);
    setSelectedItems([]);
    setInvoiceNumber('');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Product Returns</h1>
      </div>

      <div className="bg-white rounded-xl shadow p-6 mb-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Find Transaction</h3>
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && searchTransaction()}
              placeholder="Enter Invoice Number (e.g., INV-D0001)"
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <button
            onClick={searchTransaction}
            disabled={loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {transaction && (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-800">{transaction.invoiceNumber}</h3>
              <p className="text-sm text-gray-500">{formatDateTime(transaction.createdAt)}</p>
            </div>
            <button
              onClick={clearTransaction}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-6">
            <h4 className="font-semibold text-gray-700 mb-3">Select Items to Return</h4>
            <div className="space-y-3">
              {transaction.items.map((item) => {
                const isSelected = selectedItems.find(i => i.product === item.product);
                return (
                  <div
                    key={item.product}
                    onClick={() => toggleItem(item)}
                    className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
                      }`}>
                        {isSelected && (
                          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{item.name}</p>
                        <p className="text-sm text-gray-500">SKU: {item.sku || 'N/A'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-800">{formatCurrency(item.price)}</p>
                      <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedItems.length > 0 && (
              <div className="mt-6 border-t border-gray-200 pt-6">
                <h4 className="font-semibold text-gray-700 mb-3">Return Quantity</h4>
                <div className="space-y-3">
                  {selectedItems.map((item) => (
                    <div key={item.product} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="font-medium text-gray-800">{item.name}</p>
                        <p className="text-sm text-gray-500">Max: {item.quantity}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateReturnQty(item.product, item.returnQty - 1)}
                          className="w-8 h-8 bg-gray-200 rounded-lg flex items-center justify-center hover:bg-gray-300"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={item.quantity}
                          value={item.returnQty}
                          onChange={(e) => updateReturnQty(item.product, parseInt(e.target.value) || 1)}
                          className="w-16 text-center px-2 py-1 border border-gray-300 rounded-lg"
                        />
                        <button
                          onClick={() => updateReturnQty(item.product, item.returnQty + 1)}
                          className="w-8 h-8 bg-gray-200 rounded-lg flex items-center justify-center hover:bg-gray-300"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleReturn}
                  disabled={processing}
                  className="w-full mt-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <ArrowLeft size={20} />
                  {processing ? 'Processing...' : 'Process Return'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {!transaction && (
        <div className="bg-white rounded-xl shadow p-12 text-center">
          <Package size={48} className="mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500">Enter an invoice number to process a return</p>
        </div>
      )}
    </div>
  );
}
