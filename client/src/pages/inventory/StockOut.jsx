import { useState, useEffect, useMemo } from 'react';
import { productAPI, stockAPI } from '../../services/api';
import toast from 'react-hot-toast';
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ArrowUpFromLine, Check, Trash2, Package, Search, FileSpreadsheet, FileText } from 'lucide-react';
import { formatDateTime } from '../../utils/helpers';

const exportToExcel = (data, filename) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "StockOut");
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

const exportToPDF = (data, filename, title) => {
  const doc = new jsPDF();
  doc.text(title, 14, 15);
  autoTable(doc, {
    head: [Object.keys(data[0] || {})],
    body: data.map(row => Object.values(row)),
    startY: 25,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [239, 68, 68] },
  });
  doc.save(`${filename}.pdf`);
};

export default function StockOut() {
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState('single');
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [skuFilter, setSkuFilter] = useState('');
  const [formData, setFormData] = useState({
    productId: '', quantity: '', reason: 'other', notes: ''
  });

  useEffect(() => {
    fetchProducts();
    fetchHistory();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await productAPI.getAll({ active: true });
      setProducts(res.data.products || []);
    } catch (error) {
      toast.error('Failed to fetch products');
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await stockAPI.getOutHistory({ limit: 100 });
      setHistory(res.data.history || []);
    } catch (error) {
      toast.error('Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!skuFilter) return products;
    return products.filter(p => 
      p.sku?.toLowerCase().includes(skuFilter.toLowerCase()) ||
      p.name?.toLowerCase().includes(skuFilter.toLowerCase()) ||
      p.barcode?.toLowerCase().includes(skuFilter.toLowerCase())
    );
  }, [products, skuFilter]);

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.productId || !formData.quantity) {
      toast.error('Please fill in required fields');
      return;
    }

    const selectedProduct = products.find(p => p._id === formData.productId);
    if (parseInt(formData.quantity) > selectedProduct.stock) {
      toast.error('Quantity exceeds available stock');
      return;
    }

    setSubmitting(true);
    try {
      await stockAPI.stockOut({
        productId: formData.productId,
        quantity: parseInt(formData.quantity),
        reason: formData.reason,
        notes: formData.notes
      });
      
      toast.success('Stock removed successfully');
      setFormData({ productId: '', quantity: '', reason: 'other', notes: '' });
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove stock');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleProductSelection = (product) => {
    setSelectedProducts(prev => {
      const exists = prev.find(p => p.productId === product._id);
      if (exists) {
        return prev.filter(p => p.productId !== product._id);
      }
      return [...prev, { productId: product._id, name: product.name, sku: product.sku, stock: product.stock, quantity: 1 }];
    });
  };

  const updateSelectedQuantity = (productId, quantity) => {
    setSelectedProducts(prev =>
      prev.map(p => p.productId === productId ? { ...p, quantity: parseInt(quantity) || 0 } : p)
    );
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (selectedProducts.length === 0) {
      toast.error('Please select at least one product');
      return;
    }

    const invalidItems = selectedProducts.filter(p => p.quantity <= 0 || p.quantity > p.stock);
    if (invalidItems.length > 0) {
      toast.error(`Invalid quantity for: ${invalidItems.map(p => p.sku || p.name).join(', ')}`);
      return;
    }

    setSubmitting(true);
    try {
      for (const item of selectedProducts) {
        await stockAPI.stockOut({
          productId: item.productId,
          quantity: item.quantity,
          reason: formData.reason,
          notes: formData.notes
        });
      }
      
      toast.success(`${selectedProducts.length} products stock removed successfully!`);
      setSelectedProducts([]);
      setSkuFilter('');
      setFormData({ ...formData, notes: '' });
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove stock');
    } finally {
      setSubmitting(false);
    }
  };

  const reasonLabels = {
    sold: 'Sold',
    damaged: 'Damaged',
    expired: 'Expired',
    other: 'Other'
  };

  const totalDeduct = selectedProducts.reduce((sum, p) => sum + (parseInt(p.quantity) || 0), 0);

  const prepareStockOutExport = () => {
    return history.map((item, index) => ({
      '#': index + 1,
      'Date': formatDateTime(item.createdAt),
      'SKU': item.product?.sku || '-',
      'Product': item.product?.name || '-',
      'Quantity': `-${item.quantity}`,
      'Reason': reasonLabels[item.reason] || item.reason,
      'Notes': item.notes || '-',
      'By': item.user?.name || '-',
    }));
  };

  const handleExportStockOutExcel = () => {
    const data = prepareStockOutExport();
    exportToExcel(data, `stock_out_${new Date().toISOString().split('T')[0]}`);
    toast.success('Exported to Excel successfully');
  };

  const handleExportStockOutPDF = () => {
    const data = prepareStockOutExport();
    exportToPDF(data, `stock_out_${new Date().toISOString().split('T')[0]}`, 'Stock Out Report');
    toast.success('Exported to PDF successfully');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Stock Out</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setMode('single')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              mode === 'single' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Single
          </button>
          <button
            onClick={() => setMode('bulk')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              mode === 'bulk' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Bulk ({selectedProducts.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {mode === 'single' ? (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowUpFromLine size={20} className="text-red-600" />
              Remove Stock (Single)
            </h2>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  value={skuFilter}
                  onChange={(e) => setSkuFilter(e.target.value)}
                  placeholder="Search by SKU, Name, or Barcode..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>
            <form onSubmit={handleSingleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product *</label>
                <select
                  value={formData.productId}
                  onChange={(e) => setFormData({...formData, productId: e.target.value, quantity: ''})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                >
                  <option value="">Select product</option>
                  {filteredProducts.map(p => (
                    <option key={p._id} value={p._id}>
                      {p.sku ? `[${p.sku}] ` : ''}{p.name} (Stock: {p.stock})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({...formData, quantity: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                  <select
                    value={formData.reason}
                    onChange={(e) => setFormData({...formData, reason: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="sold">Sold</option>
                    <option value="damaged">Damaged</option>
                    <option value="expired">Expired</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  rows={2}
                  placeholder="Reason for removal..."
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {submitting ? 'Processing...' : 'Remove Stock'}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowUpFromLine size={20} className="text-red-600" />
              Remove Stock (Bulk)
            </h2>
            
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  value={skuFilter}
                  onChange={(e) => setSkuFilter(e.target.value)}
                  placeholder="Search by SKU, Name, or Barcode..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Search to filter products before selecting</p>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Products ({filteredProducts.length} available):</label>
              <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                {filteredProducts.filter(p => p.stock > 0).map(product => {
                  const selected = selectedProducts.find(p => p.productId === product._id);
                  return (
                    <div
                      key={product._id}
                      onClick={() => toggleProductSelection(product)}
                      className={`flex items-center justify-between p-3 border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${
                        selected ? 'bg-red-50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                          selected ? 'bg-red-500 border-red-500' : 'border-gray-300'
                        }`}>
                          {selected && <Check size={14} className="text-white" />}
                        </div>
                        <div className="flex items-center gap-2">
                          {product.image ? (
                            <img src={product.image} alt="" className="w-8 h-8 object-cover rounded" />
                          ) : (
                            <Package className="text-gray-400" size={20} />
                          )}
                          <div>
                            <p className="font-medium text-gray-800 text-sm">{product.name}</p>
                            <p className="text-xs text-gray-500 font-mono">
                              SKU: {product.sku || '-'} {product.barcode && `| Barcode: ${product.barcode}`}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`text-sm font-medium ${product.stock <= product.minStock ? 'text-red-500' : 'text-gray-600'}`}>
                          Stock: {product.stock}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {filteredProducts.filter(p => p.stock > 0).length === 0 && (
                  <div className="p-4 text-center text-gray-500">
                    {skuFilter ? 'No products match your search' : 'No products with stock'}
                  </div>
                )}
              </div>
            </div>

            {selectedProducts.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity for each product:</label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedProducts.map(item => (
                    <div key={item.productId} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                      <span className="flex-1 text-sm">
                        <span className="font-mono text-xs text-gray-500">{item.sku || '-'}</span>
                        <span className="font-medium ml-2">{item.name}</span>
                      </span>
                      <input
                        type="number"
                        min="1"
                        max={item.stock}
                        value={item.quantity}
                        onChange={(e) => updateSelectedQuantity(item.productId, e.target.value)}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-center"
                      />
                      <span className="text-xs text-gray-500 w-16 text-right">Max: {item.stock}</span>
                      <button
                        onClick={() => setSelectedProducts(prev => prev.filter(p => p.productId !== item.productId))}
                        className="p-1 text-red-500 hover:bg-red-100 rounded"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <select
                  value={formData.reason}
                  onChange={(e) => setFormData({...formData, reason: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="sold">Sold</option>
                  <option value="damaged">Damaged</option>
                  <option value="expired">Expired</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Common notes..."
                />
              </div>
            </div>

            <div className="bg-red-50 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm">
                <span>Selected Products:</span>
                <span className="font-medium">{selectedProducts.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Total Items to Remove:</span>
                <span className="font-medium">{totalDeduct}</span>
              </div>
            </div>

            <button
              onClick={handleBulkSubmit}
              disabled={submitting || selectedProducts.length === 0}
              className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? 'Processing...' : `Remove Stock (${selectedProducts.length} products)`}
            </button>
          </div>
        )}

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">Stock Out History</h2>
            <div className="flex gap-2">
              <button
                onClick={handleExportStockOutExcel}
                className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
              >
                <FileSpreadsheet size={16} /> Excel
              </button>
              <button
                onClick={handleExportStockOutPDF}
                className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
              >
                <FileText size={16} /> PDF
              </button>
            </div>
          </div>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : history.length > 0 ? (
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {history.map(item => (
                <div key={item._id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div>
                    <p className="font-medium text-gray-800">{item.product?.name}</p>
                    <p className="text-xs text-gray-500 font-mono">
                      {item.product?.sku && `SKU: ${item.product.sku}`}
                    </p>
                    <p className="text-sm text-gray-500">
                      {reasonLabels[item.reason]} • {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-red-600">-{item.quantity}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No stock out history</p>
          )}
        </div>
      </div>
    </div>
  );
}
