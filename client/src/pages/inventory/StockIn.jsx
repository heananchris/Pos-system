import { useState, useEffect, useMemo } from 'react';
import { productAPI, stockAPI } from '../../services/api';
import toast from 'react-hot-toast';
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ArrowDownToLine, Check, Trash2, Package, Search, Copy, List, FileSpreadsheet, FileText } from 'lucide-react';
import { formatDateTime } from '../../utils/helpers';

const exportToExcel = (data, filename) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "StockIn");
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
    headStyles: { fillColor: [34, 197, 94] },
  });
  doc.save(`${filename}.pdf`);
};

export default function StockIn() {
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState('single');
  const [bulkMode, setBulkMode] = useState('select');
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [skuFilter, setSkuFilter] = useState('');
  const [bulkSkuInput, setBulkSkuInput] = useState('');
  const [bulkSkus, setBulkSkus] = useState([]);
  const [bulkQuantities, setBulkQuantities] = useState({});
  const [formData, setFormData] = useState({
    productId: '', quantity: '', cost: '', supplier: '', reference: '', notes: ''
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
      const res = await stockAPI.getInHistory({ limit: 100 });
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

    setSubmitting(true);
    try {
      await stockAPI.stockIn({
        productId: formData.productId,
        quantity: parseInt(formData.quantity),
        cost: parseFloat(formData.cost) || 0,
        supplier: formData.supplier,
        reference: formData.reference,
        notes: formData.notes
      });
      
      toast.success('Stock added successfully');
      setFormData({ productId: '', quantity: '', cost: '', supplier: '', reference: '', notes: '' });
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add stock');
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
      return [...prev, { productId: product._id, name: product.name, sku: product.sku, cost: product.cost || 0, quantity: 1 }];
    });
  };

  const updateSelectedQuantity = (productId, quantity) => {
    setSelectedProducts(prev =>
      prev.map(p => p.productId === productId ? { ...p, quantity: parseInt(quantity) || 0 } : p)
    );
  };

  const updateSelectedCost = (productId, cost) => {
    setSelectedProducts(prev =>
      prev.map(p => p.productId === productId ? { ...p, cost: parseFloat(cost) || 0 } : p)
    );
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (selectedProducts.length === 0) {
      toast.error('Please select at least one product');
      return;
    }

    const invalidItems = selectedProducts.filter(p => p.quantity <= 0);
    if (invalidItems.length > 0) {
      toast.error(`Invalid quantity for: ${invalidItems.map(p => p.sku || p.name).join(', ')}`);
      return;
    }

    setSubmitting(true);
    try {
      for (const item of selectedProducts) {
        await stockAPI.stockIn({
          productId: item.productId,
          quantity: item.quantity,
          cost: item.cost,
          supplier: formData.supplier,
          reference: formData.reference,
          notes: formData.notes
        });
      }
      
      toast.success(`${selectedProducts.length} products stock added successfully!`);
      setSelectedProducts([]);
      setSkuFilter('');
      setFormData({ ...formData, supplier: '', reference: '', notes: '' });
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add stock');
    } finally {
      setSubmitting(false);
    }
  };

  const totalAdd = selectedProducts.reduce((sum, p) => sum + (parseInt(p.quantity) || 0), 0);

  const prepareStockInExport = () => {
    return history.map((item, index) => ({
      '#': index + 1,
      'Date': formatDateTime(item.createdAt),
      'SKU': item.product?.sku || '-',
      'Product': item.product?.name || '-',
      'Quantity': `+${item.quantity}`,
      'Cost': item.cost ? `$${item.cost}` : '-',
      'Supplier': item.supplier || '-',
      'Reference': item.reference || '-',
      'Notes': item.notes || '-',
      'By': item.user?.name || '-',
    }));
  };

  const handleExportStockInExcel = () => {
    const data = prepareStockInExport();
    exportToExcel(data, `stock_in_${new Date().toISOString().split('T')[0]}`);
    toast.success('Exported to Excel successfully');
  };

  const handleExportStockInPDF = () => {
    const data = prepareStockInExport();
    exportToPDF(data, `stock_in_${new Date().toISOString().split('T')[0]}`, 'Stock In Report');
    toast.success('Exported to PDF successfully');
  };

  const parseBulkSkus = () => {
    const lines = bulkSkuInput.trim().split('\n').filter(line => line.trim());
    const results = [];
    const errors = [];

    lines.forEach((line, index) => {
      const parts = line.trim().split(/[,\s]+/);
      const skuOrBarcode = parts[0].trim();
      const qty = parts.length > 1 ? parseInt(parts[1]) || 1 : 1;

      const product = products.find(p => 
        (p.sku && p.sku.toLowerCase() === skuOrBarcode.toLowerCase()) ||
        (p.barcode && p.barcode.toLowerCase() === skuOrBarcode.toLowerCase())
      );

      if (product) {
        results.push({ ...product, quantity: qty });
        setBulkQuantities(prev => ({ ...prev, [product._id]: qty }));
      } else {
        errors.push(skuOrBarcode);
      }
    });

    if (errors.length > 0) {
      toast.error(`SKUs not found: ${errors.join(', ')}`);
    }

    setBulkSkus(results);
    return results;
  };

  const addBulkSkuProduct = (product) => {
    if (!bulkSkus.find(p => p._id === product._id)) {
      setBulkSkus(prev => [...prev, { ...product, quantity: bulkQuantities[product._id] || 1 }]);
      setBulkQuantities(prev => ({ ...prev, [product._id]: prev[product._id] || 1 }));
    }
  };

  const removeBulkSkuProduct = (productId) => {
    setBulkSkus(prev => prev.filter(p => p._id !== productId));
    setBulkQuantities(prev => {
      const newQty = { ...prev };
      delete newQty[productId];
      return newQty;
    });
  };

  const updateBulkQuantity = (productId, qty) => {
    setBulkQuantities(prev => ({ ...prev, [productId]: parseInt(qty) || 1 }));
    setBulkSkus(prev => prev.map(p => p._id === productId ? { ...p, quantity: parseInt(qty) || 1 } : p));
  };

  const handleBulkSkuSubmit = async () => {
    if (bulkSkus.length === 0) {
      toast.error('Please add products to stock in');
      return;
    }

    const invalidItems = bulkSkus.filter(p => !p.quantity || p.quantity <= 0);
    if (invalidItems.length > 0) {
      toast.error('All quantities must be greater than 0');
      return;
    }

    setSubmitting(true);
    try {
      for (const item of bulkSkus) {
        await stockAPI.stockIn({
          productId: item._id,
          quantity: item.quantity,
          cost: item.cost || 0,
          supplier: formData.supplier,
          reference: formData.reference,
          notes: formData.notes
        });
      }
      
      toast.success(`${bulkSkus.length} products stock added successfully!`);
      setBulkSkus([]);
      setBulkSkuInput('');
      setBulkQuantities({});
      setFormData({ ...formData, supplier: '', reference: '', notes: '' });
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add stock');
    } finally {
      setSubmitting(false);
    }
  };

  const clearBulkSkus = () => {
    setBulkSkus([]);
    setBulkSkuInput('');
    setBulkQuantities({});
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Stock In</h1>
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
            onClick={() => { setMode('bulk'); setBulkMode('select'); }}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              mode === 'bulk' && bulkMode === 'select' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Bulk Select ({selectedProducts.length})
          </button>
          <button
            onClick={() => { setMode('bulk'); setBulkMode('sku'); }}
            className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-1 ${
              mode === 'bulk' && bulkMode === 'sku' ? 'bg-blue-600 text-white' : 'bg-green-100 text-green-700 hover:bg-green-200'
            }`}
          >
            <Copy size={16} /> Bulk SKU
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {mode === 'single' ? (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowDownToLine size={20} className="text-green-600" />
              Add Stock (Single)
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
                  onChange={(e) => {
                    const product = products.find(p => p._id === e.target.value);
                    setFormData({...formData, productId: e.target.value, cost: product?.cost || ''});
                  }}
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cost per unit</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.cost}
                    onChange={(e) => setFormData({...formData, cost: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
                  <input
                    type="text"
                    value={formData.supplier}
                    onChange={(e) => setFormData({...formData, supplier: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reference (PO#)</label>
                  <input
                    type="text"
                    value={formData.reference}
                    onChange={(e) => setFormData({...formData, reference: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  rows={2}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
              >
                {submitting ? 'Processing...' : 'Add Stock'}
              </button>
            </form>
          </div>
        ) : bulkMode === 'select' ? (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowDownToLine size={20} className="text-green-600" />
              Add Stock (Bulk Select)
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
                {filteredProducts.map(product => {
                  const selected = selectedProducts.find(p => p.productId === product._id);
                  return (
                    <div
                      key={product._id}
                      onClick={() => toggleProductSelection(product)}
                      className={`flex items-center justify-between p-3 border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${
                        selected ? 'bg-green-50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                          selected ? 'bg-green-500 border-green-500' : 'border-gray-300'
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
                        <span className="text-sm text-gray-600">Stock: {product.stock}</span>
                      </div>
                    </div>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <div className="p-4 text-center text-gray-500">
                    {skuFilter ? 'No products match your search' : 'No products available'}
                  </div>
                )}
              </div>
            </div>

            {selectedProducts.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity & Cost for each product:</label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedProducts.map(item => (
                    <div key={item.productId} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                      <span className="flex-1 text-sm">
                        <span className="font-mono text-xs text-gray-500">{item.sku || '-'}</span>
                        <span className="font-medium ml-2">{item.name}</span>
                      </span>
                      <input
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={item.quantity}
                        onChange={(e) => updateSelectedQuantity(item.productId, e.target.value)}
                        className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Cost"
                        value={item.cost || ''}
                        onChange={(e) => updateSelectedCost(item.productId, e.target.value)}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-center"
                      />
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
                <input
                  type="text"
                  value={formData.supplier}
                  onChange={(e) => setFormData({...formData, supplier: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Common supplier..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference (PO#)</label>
                <input
                  type="text"
                  value={formData.reference}
                  onChange={(e) => setFormData({...formData, reference: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="bg-green-50 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm">
                <span>Selected Products:</span>
                <span className="font-medium">{selectedProducts.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Total Items:</span>
                <span className="font-medium">{totalAdd}</span>
              </div>
            </div>

            <button
              onClick={handleBulkSubmit}
              disabled={submitting || selectedProducts.length === 0}
              className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
            >
              {submitting ? 'Processing...' : `Add Stock (${selectedProducts.length} products)`}
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Copy size={20} className="text-green-600" />
              Add Stock (Bulk by SKU)
            </h2>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Enter SKUs (one per line)</label>
              <textarea
                value={bulkSkuInput}
                onChange={(e) => setBulkSkuInput(e.target.value)}
                placeholder={"SKU001, 10\nSKU002, 5\nSKU003\n"}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm"
                rows={6}
              />
              <p className="text-xs text-gray-500 mt-1">Format: SKU, quantity (default qty is 1)</p>
            </div>

            <button
              onClick={parseBulkSkus}
              className="w-full py-2 mb-4 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700"
            >
              <span className="flex items-center justify-center gap-2">
                <List size={16} /> Parse SKUs
              </span>
            </button>

            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  value={skuFilter}
                  onChange={(e) => setSkuFilter(e.target.value)}
                  placeholder="Search product to add..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="mb-4 max-h-32 overflow-y-auto border border-gray-200 rounded-lg">
              {filteredProducts.filter(p => !bulkSkus.find(b => b._id === p._id)).map(product => (
                <div
                  key={product._id}
                  onClick={() => addBulkSkuProduct(product)}
                  className="flex items-center justify-between p-2 border-b border-gray-100 cursor-pointer hover:bg-gray-50 last:border-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-gray-500">{product.sku || '-'}</span>
                    <span className="text-sm">{product.name}</span>
                  </div>
                  <span className="text-xs text-gray-400">+ Add</span>
                </div>
              ))}
            </div>

            {bulkSkus.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">Products to Stock In ({bulkSkus.length}):</label>
                  <button
                    onClick={clearBulkSkus}
                    className="text-xs text-red-500 hover:text-red-600"
                  >
                    Clear All
                  </button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {bulkSkus.map(item => (
                    <div key={item._id} className="flex items-center gap-2 p-2 bg-green-50 rounded-lg">
                      <span className="flex-1 text-sm">
                        <span className="font-mono text-xs text-gray-500">{item.sku || '-'}</span>
                        <span className="font-medium ml-2">{item.name}</span>
                      </span>
                      <input
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={bulkQuantities[item._id] || 1}
                        onChange={(e) => updateBulkQuantity(item._id, e.target.value)}
                        className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
                      />
                      <button
                        onClick={() => removeBulkSkuProduct(item._id)}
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
                <input
                  type="text"
                  value={formData.supplier}
                  onChange={(e) => setFormData({...formData, supplier: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Common supplier..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference (PO#)</label>
                <input
                  type="text"
                  value={formData.reference}
                  onChange={(e) => setFormData({...formData, reference: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="bg-green-50 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm">
                <span>Products:</span>
                <span className="font-medium">{bulkSkus.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Total Items:</span>
                <span className="font-medium">{bulkSkus.reduce((sum, p) => sum + (bulkQuantities[p._id] || 1), 0)}</span>
              </div>
            </div>

            <button
              onClick={handleBulkSkuSubmit}
              disabled={submitting || bulkSkus.length === 0}
              className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
            >
              {submitting ? 'Processing...' : `Add Stock (${bulkSkus.length} products)`}
            </button>
          </div>
        )}

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">Stock In History</h2>
            <div className="flex gap-2">
              <button
                onClick={handleExportStockInExcel}
                className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
              >
                <FileSpreadsheet size={16} /> Excel
              </button>
              <button
                onClick={handleExportStockInPDF}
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
                      {item.supplier && `${item.supplier} • `}
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-green-600">+{item.quantity}</p>
                    {item.cost > 0 && <p className="text-xs text-gray-500">${item.cost}/unit</p>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No stock in history</p>
          )}
        </div>
      </div>
    </div>
  );
}
