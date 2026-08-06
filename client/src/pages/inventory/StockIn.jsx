import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { productAPI, stockAPI } from '../../services/api';
import toast from 'react-hot-toast';
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ArrowDownToLine, Check, Trash2, Package, Search, ClipboardPaste, AlertTriangle, X, Printer, ChevronDown, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react';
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

const generateInvoiceNumber = () => {
  const prefix = 'SI-D';
  const last = parseInt(localStorage.getItem('siInvoiceLast') || '0', 10);
  const next = last + 1;
  localStorage.setItem('siInvoiceLast', next.toString());
  return `${prefix}${next.toString().padStart(4, '0')}`;
};

export default function StockIn() {
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState('single');
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [skuFilter, setSkuFilter] = useState('');
  const [formData, setFormData] = useState({
    productId: '', quantity: '', unitCost: '', supplier: '', reference: '', notes: ''
  });
  const [pasteText, setPasteText] = useState('');
  const [pasteRows, setPasteRows] = useState([]);
  const [pasteSupplier, setPasteSupplier] = useState('');
  const [pasteReference, setPasteReference] = useState('');
  const [pasteNotes, setPasteNotes] = useState('');
  const [invoiceModal, setInvoiceModal] = useState(null);
  const [expandedInvoices, setExpandedInvoices] = useState({});

  useEffect(() => {
    fetchProducts();
    fetchHistory();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await productAPI.getAll({ isActive: true, limit: 100000 });
      setProducts(res.data.products || []);
    } catch (error) {
      toast.error('Failed to fetch products');
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await stockAPI.getInHistory({ limit: 200 });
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

  const showInvoiceModal = (invoiceNumber, items) => {
    setInvoiceModal({
      invoiceNumber,
      items,
      date: new Date().toISOString(),
    });
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.productId || !formData.quantity) {
      toast.error('Please fill in required fields');
      return;
    }

    const invNum = generateInvoiceNumber();
    setSubmitting(true);
    try {
      await stockAPI.stockIn({
        product: formData.productId,
        quantity: parseInt(formData.quantity),
        unitCost: parseFloat(formData.unitCost) || 0,
        supplier: formData.supplier,
        reference: formData.reference,
        notes: formData.notes,
        invoiceNumber: invNum,
      });

      const p = products.find(pr => pr._id === formData.productId);
      toast.success('Stock added successfully');
      showInvoiceModal(invNum, [{ productName: p?.name, productSku: p?.sku, quantity: parseInt(formData.quantity), unitCost: parseFloat(formData.unitCost) || 0 }]);
      setFormData({ productId: '', quantity: '', unitCost: '', supplier: '', reference: '', notes: '' });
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
      if (exists) return prev.filter(p => p.productId !== product._id);
      return [...prev, { productId: product._id, name: product.name, sku: product.sku, stock: product.stock, quantity: 1, unitCost: product.cost || 0 }];
    });
  };

  const updateSelectedQuantity = (productId, quantity) => {
    setSelectedProducts(prev =>
      prev.map(p => p.productId === productId ? { ...p, quantity: parseInt(quantity) || 0 } : p)
    );
  };

  const updateSelectedCost = (productId, unitCost) => {
    setSelectedProducts(prev =>
      prev.map(p => p.productId === productId ? { ...p, unitCost: parseFloat(unitCost) || 0 } : p)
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

    const invNum = generateInvoiceNumber();
    setSubmitting(true);
    try {
      for (const item of selectedProducts) {
        await stockAPI.stockIn({
          product: item.productId,
          quantity: item.quantity,
          unitCost: item.unitCost,
          supplier: formData.supplier,
          reference: formData.reference,
          notes: formData.notes,
          invoiceNumber: invNum,
        });
      }

      toast.success(`${selectedProducts.length} products stock added!`);
      showInvoiceModal(invNum, selectedProducts.map(p => ({ productName: p.name, productSku: p.sku, quantity: p.quantity, unitCost: p.unitCost })));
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

  const parsePastedData = (text) => {
    if (!text.trim()) { setPasteRows([]); return; }
    const lines = text.trim().split('\n').filter(l => l.trim());
    const productMap = new Map(products.map(p => [p.sku?.toUpperCase(), p]));
    const seenSkus = new Set();
    const rows = [];
    for (const line of lines) {
      const cols = line.split('\t');
      const rawSku = (cols[0] || '').trim().replace(/["']/g, '');
      if (!rawSku) continue;
      let parsedQty = 0;
      for (let i = 1; i < cols.length; i++) {
        const val = parseInt((cols[i] || '').trim().replace(/["']/g, ''), 10);
        if (val > 0) { parsedQty = val; break; }
      }
      const upperSku = rawSku.toUpperCase();
      const product = productMap.get(upperSku);
      if (product && !seenSkus.has(upperSku)) {
        seenSkus.add(upperSku);
        rows.push({ sku: product.sku, productId: product._id, name: product.name, stock: product.stock, quantity: parsedQty, unitCost: product.cost || 0, status: 'found' });
      } else if (!product) {
        seenSkus.add(upperSku);
        rows.push({ sku: rawSku, productId: null, name: null, stock: 0, quantity: parsedQty, unitCost: 0, status: 'not_found' });
      }
    }
    setPasteRows(rows);
  };

  const handlePasteTextChange = (e) => { setPasteText(e.target.value); parsePastedData(e.target.value); };
  const updatePasteRowQuantity = (sku, qty) => { setPasteRows(prev => prev.map(r => r.sku === sku ? { ...r, quantity: parseInt(qty) || 0 } : r)); };
  const updatePasteRowCost = (sku, cost) => { setPasteRows(prev => prev.map(r => r.sku === sku ? { ...r, unitCost: parseFloat(cost) || 0 } : r)); };
  const removePasteRow = (sku) => { setPasteRows(prev => prev.filter(r => r.sku !== sku)); };

  const handlePasteSubmit = async (e) => {
    e.preventDefault();
    const validRows = pasteRows.filter(r => r.status === 'found' && r.quantity > 0);
    if (validRows.length === 0) { toast.error('No valid rows with quantity to add'); return; }

    const invNum = generateInvoiceNumber();
    setSubmitting(true);
    try {
      for (const row of validRows) {
        await stockAPI.stockIn({
          product: row.productId,
          quantity: row.quantity,
          unitCost: row.unitCost,
          supplier: pasteSupplier,
          reference: pasteReference,
          notes: pasteNotes,
          invoiceNumber: invNum,
        });
      }
      toast.success(`${validRows.length} products stock added!`);
      showInvoiceModal(invNum, validRows.map(r => ({ productName: r.name, productSku: r.sku, quantity: r.quantity, unitCost: r.unitCost })));
      setPasteRows([]);
      setPasteText('');
      setPasteSupplier('');
      setPasteReference('');
      setPasteNotes('');
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add stock');
    } finally {
      setSubmitting(false);
    }
  };

  const groupedHistory = useMemo(() => {
    const groups = {};
    for (const item of history) {
      const key = item.invoiceNumber || item._id;
      if (!groups[key]) {
        groups[key] = {
          invoiceNumber: item.invoiceNumber,
          reason: item.reason,
          createdBy: item.createdBy,
          date: item.createdAt,
          items: [],
        };
      }
      groups[key].items.push(item);
    }
    return Object.values(groups).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [history]);

  const toggleInvoice = (key) => {
    setExpandedInvoices(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const totalAdd = selectedProducts.reduce((sum, p) => sum + (parseInt(p.quantity) || 0), 0);

  const prepareStockInExport = () => {
    return history.map((item, index) => ({
      '#': index + 1,
      'Date': formatDateTime(item.createdAt),
      'Invoice': item.invoiceNumber || '-',
      'SKU': item.product?.sku || '-',
      'Product': item.product?.name || '-',
      'Quantity': `+${item.quantity}`,
      'Cost': item.unitCost ? `$${item.unitCost}` : '-',
      'Reason': item.reason === 'returned' ? 'Return' : '-',
      'Return Ref': item.returnInvoice || '-',
      'Reference': item.reference || '-',
      'Notes': item.notes || '-',
      'By': item.createdBy?.username || '-',
    }));
  };

  const handleExportStockInExcel = () => {
    exportToExcel(prepareStockInExport(), `stock_in_${new Date().toISOString().split('T')[0]}`);
    toast.success('Exported to Excel');
  };

  const handleExportStockInPDF = () => {
    exportToPDF(prepareStockInExport(), `stock_in_${new Date().toISOString().split('T')[0]}`, 'Stock In Report');
    toast.success('Exported to PDF');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Stock In</h1>
        <div className="flex gap-2">
          <button onClick={() => setMode('single')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'single' ? 'bg-green-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>Single</button>
          <button onClick={() => setMode('bulk')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'bulk' ? 'bg-green-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>Bulk ({selectedProducts.length})</button>
          <button onClick={() => setMode('paste')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'paste' ? 'bg-green-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}><ClipboardPaste size={16} className="inline mr-1" />Paste SKU</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {mode === 'single' && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
              <ArrowDownToLine size={20} className="text-green-600" />Add Stock (Single)
            </h2>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input type="text" value={skuFilter} onChange={(e) => setSkuFilter(e.target.value)} placeholder="Search by SKU, Name, or Barcode..." className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
              </div>
            </div>
            <form onSubmit={handleSingleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Product *</label>
                <select value={formData.productId} onChange={(e) => { const p = products.find(pr => pr._id === e.target.value); setFormData({...formData, productId: e.target.value, unitCost: p?.cost || ''}); }} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" required>
                  <option value="">Select product</option>
                  {filteredProducts.map(p => (<option key={p._id} value={p._id}>{p.sku ? `[${p.sku}] ` : ''}{p.name} (Stock: {p.stock})</option>))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Quantity *</label>
                  <input type="number" min="1" value={formData.quantity} onChange={(e) => setFormData({...formData, quantity: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Cost per unit</label>
                  <input type="number" step="0.01" value={formData.unitCost} onChange={(e) => setFormData({...formData, unitCost: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Supplier</label>
                  <input type="text" value={formData.supplier} onChange={(e) => setFormData({...formData, supplier: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reference (PO#)</label>
                  <input type="text" value={formData.reference} onChange={(e) => setFormData({...formData, reference: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
                <textarea value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" rows={2} placeholder="Additional notes..." />
              </div>
              <button type="submit" disabled={submitting} className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">{submitting ? 'Processing...' : 'Add Stock'}</button>
            </form>
          </div>
        )}

        {mode === 'bulk' && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
              <ArrowDownToLine size={20} className="text-green-600" />Add Stock (Bulk)
            </h2>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input type="text" value={skuFilter} onChange={(e) => setSkuFilter(e.target.value)} placeholder="Search by SKU, Name, or Barcode..." className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Select Products ({filteredProducts.length} available):</label>
              <div className="max-h-64 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg">
                {filteredProducts.map(product => {
                  const selected = selectedProducts.find(p => p.productId === product._id);
                  return (
                    <div key={product._id} onClick={() => toggleProductSelection(product)} className={`flex items-center justify-between p-3 border-b border-gray-100 dark:border-gray-600 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 ${selected ? 'bg-green-50 dark:bg-green-900/30' : ''}`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${selected ? 'bg-green-500 border-green-500' : 'border-gray-300 dark:border-gray-500'}`}>
                          {selected && <Check size={14} className="text-white" />}
                        </div>
                        <div className="flex items-center gap-2">
                          {product.image ? <img src={product.image} alt="" className="w-8 h-8 object-cover rounded" /> : <Package className="text-gray-400" size={20} />}
                          <div>
                            <p className="font-medium text-gray-800 dark:text-gray-200 text-sm">{product.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">SKU: {product.sku || '-'}</p>
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Stock: {product.stock}</span>
                    </div>
                  );
                })}
                {filteredProducts.length === 0 && (<div className="p-4 text-center text-gray-500 dark:text-gray-400">{skuFilter ? 'No products match your search' : 'No products available'}</div>)}
              </div>
            </div>
            {selectedProducts.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Quantity & Cost for each product:</label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedProducts.map(item => (
                    <div key={item.productId} className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                      <span className="flex-1 text-sm"><span className="font-mono text-xs text-gray-500">{item.sku || '-'}</span><span className="font-medium ml-2 text-gray-800 dark:text-gray-200">{item.name}</span></span>
                      <input type="number" min="1" placeholder="Qty" value={item.quantity} onChange={(e) => updateSelectedQuantity(item.productId, e.target.value)} className="w-16 px-2 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded text-center text-sm" />
                      <input type="number" step="0.01" placeholder="Cost" value={item.unitCost || ''} onChange={(e) => updateSelectedCost(item.productId, e.target.value)} className="w-20 px-2 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded text-center text-sm" />
                      <button onClick={() => setSelectedProducts(prev => prev.filter(p => p.productId !== item.productId))} className="p-1 text-red-500 hover:bg-red-100 rounded"><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Supplier</label>
                <input type="text" value={formData.supplier} onChange={(e) => setFormData({...formData, supplier: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" placeholder="Common supplier..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reference (PO#)</label>
                <input type="text" value={formData.reference} onChange={(e) => setFormData({...formData, reference: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <input type="text" value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" placeholder="Common notes..." />
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm"><span className="text-gray-700 dark:text-gray-300">Selected Products:</span><span className="font-medium text-gray-800 dark:text-gray-200">{selectedProducts.length}</span></div>
              <div className="flex justify-between text-sm"><span className="text-gray-700 dark:text-gray-300">Total Items to Add:</span><span className="font-medium text-gray-800 dark:text-gray-200">{totalAdd}</span></div>
            </div>
            <button onClick={handleBulkSubmit} disabled={submitting || selectedProducts.length === 0} className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">{submitting ? 'Processing...' : `Add Stock (${selectedProducts.length} products)`}</button>
          </div>
        )}

        {mode === 'paste' && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
              <ClipboardPaste size={20} className="text-green-600" />Add Stock (Paste SKU)
            </h2>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Paste SKU data from Excel (tab-separated)</label>
              <textarea value={pasteText} onChange={handlePasteTextChange} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none font-mono text-sm" rows={6} placeholder={"Paste from Excel — each line: SKU\\tName\\tQuantity\nExample:\n85008\\tPlain panel mouldings\\t10\n85009\\tCeiling panel\\t5"} />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Copy SKU column from Excel (tab-separated). SKU must be in the first column.</p>
            </div>
            {pasteRows.length > 0 && (
              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Matched {pasteRows.filter(r => r.status === 'found').length} of {pasteRows.length} SKUs</label>
                  {pasteRows.some(r => r.status === 'not_found') && (<span className="text-xs text-amber-600 flex items-center gap-1"><AlertTriangle size={14} />{pasteRows.filter(r => r.status === 'not_found').length} not found</span>)}
                </div>
                <div className="max-h-72 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium text-gray-600 dark:text-gray-300">SKU</th>
                        <th className="text-left px-3 py-2 font-medium text-gray-600 dark:text-gray-300">Product</th>
                        <th className="text-right px-3 py-2 font-medium text-gray-600 dark:text-gray-300">Stock</th>
                        <th className="text-center px-3 py-2 font-medium text-gray-600 dark:text-gray-300 w-20">Qty</th>
                        <th className="text-center px-3 py-2 font-medium text-gray-600 dark:text-gray-300 w-20">Cost</th>
                        <th className="text-center px-3 py-2 font-medium text-gray-600 dark:text-gray-300 w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {pasteRows.map(row => (
                        <tr key={row.sku} className={`border-t border-gray-100 dark:border-gray-600 ${row.status === 'not_found' ? 'bg-red-50 dark:bg-red-900/20' : ''}`}>
                          <td className="px-3 py-2 font-mono text-xs text-gray-800 dark:text-gray-200">{row.sku}</td>
                          <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{row.status === 'found' ? <span>{row.name}</span> : <span className="text-red-500 italic">Not found</span>}</td>
                          <td className="px-3 py-2 text-right">{row.status === 'found' ? <span className="text-gray-600 dark:text-gray-400">{row.stock}</span> : <span className="text-gray-400">-</span>}</td>
                          <td className="px-3 py-2 text-center">
                            {row.status === 'found' ? <input type="number" min="1" value={row.quantity || ''} onChange={(e) => updatePasteRowQuantity(row.sku, e.target.value)} className="w-16 px-1 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded text-center text-sm" placeholder="0" /> : <span className="text-gray-400">-</span>}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {row.status === 'found' ? <input type="number" step="0.01" min="0" value={row.unitCost || ''} onChange={(e) => updatePasteRowCost(row.sku, e.target.value)} className="w-20 px-1 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-600 text-gray-800 dark:text-gray-200 rounded text-center text-sm" placeholder="0" /> : <span className="text-gray-400">-</span>}
                          </td>
                          <td className="px-3 py-2 text-center"><button onClick={() => removePasteRow(row.sku)} className="p-1 text-red-500 hover:bg-red-100 rounded"><Trash2 size={14} /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Supplier</label>
                <input type="text" value={pasteSupplier} onChange={(e) => setPasteSupplier(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" placeholder="Common supplier..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reference (PO#)</label>
                <input type="text" value={pasteReference} onChange={(e) => setPasteReference(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" />
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <input type="text" value={pasteNotes} onChange={(e) => setPasteNotes(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none" placeholder="Common notes..." />
            </div>
            {pasteRows.filter(r => r.status === 'found').length > 0 && (
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3 mb-4">
                <div className="flex justify-between text-sm"><span className="text-gray-700 dark:text-gray-300">Valid Products:</span><span className="font-medium text-gray-800 dark:text-gray-200">{pasteRows.filter(r => r.status === 'found').length}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-700 dark:text-gray-300">Total to Add:</span><span className="font-medium text-gray-800 dark:text-gray-200">{pasteRows.reduce((sum, r) => sum + (r.quantity || 0), 0)}</span></div>
              </div>
            )}
            <button onClick={handlePasteSubmit} disabled={submitting || pasteRows.filter(r => r.status === 'found' && r.quantity > 0).length === 0} className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">
              {submitting ? 'Processing...' : `Add Stock (${pasteRows.filter(r => r.status === 'found' && r.quantity > 0).length} products)`}
            </button>
          </div>
        )}

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Stock In History</h2>
            <div className="flex gap-2">
              <button onClick={handleExportStockInExcel} className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"><FileSpreadsheet size={16} /> Excel</button>
              <button onClick={handleExportStockInPDF} className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"><FileText size={16} /> PDF</button>
            </div>
          </div>
          {loading ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading...</div>
          ) : groupedHistory.length > 0 ? (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {groupedHistory.map((group) => {
                const key = group.invoiceNumber || group.items[0]?._id;
                const expanded = expandedInvoices[key];
                const totalQty = group.items.reduce((s, i) => s + i.quantity, 0);
                const totalCost = group.items.reduce((s, i) => s + (i.unitCost || 0) * i.quantity, 0);
                const isReturn = group.reason === 'returned';
                const returnInv = group.items[0]?.returnInvoice;
                return (
                  <div key={key} className={`border rounded-lg overflow-hidden ${isReturn ? 'border-amber-300 bg-amber-50/50 dark:border-amber-700 dark:bg-amber-900/20' : 'border-gray-200 dark:border-gray-600'}`}>
                    <button onClick={() => toggleInvoice(key)} className="w-full flex items-center justify-between p-3 hover:bg-gray-50 dark:hover:bg-gray-700 text-left">
                      <div className="flex items-center gap-3">
                        {expanded ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
                        <div>
                          <div className="flex items-center gap-2">
                            {isReturn && <span className="text-xs font-semibold bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded">RETURN</span>}
                            {group.invoiceNumber && <span className="text-xs font-mono bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded text-gray-800 dark:text-gray-200">{group.invoiceNumber}</span>}
                            <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{group.items.length} item{group.items.length > 1 ? 's' : ''}</span>
                            <span className={`text-sm font-semibold ${isReturn ? 'text-amber-600' : 'text-green-600'}`}>+{totalQty}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            <span>{formatDateTime(group.date)}</span>
                            {totalCost > 0 && <span>${totalCost.toFixed(2)}</span>}
                            {returnInv && <span className="text-amber-600 font-medium">Ref: {returnInv}</span>}
                          </div>
                        </div>
                      </div>
                    </button>
                    {expanded && (
                      <div className={`border-t px-3 py-2 ${isReturn ? 'border-amber-200 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20' : 'border-gray-100 bg-gray-50 dark:border-gray-600 dark:bg-gray-700/50'}`}>
                        {group.items.map(item => (
                          <div key={item._id} className="flex items-center justify-between py-1.5 text-sm">
                            <div>
                              <span className="font-mono text-xs text-gray-500 dark:text-gray-400 mr-2">{item.product?.sku}</span>
                              <span className="text-gray-800 dark:text-gray-200">{item.product?.name}</span>
                              {item.notes && <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">({item.notes})</span>}
                            </div>
                            <span className={`font-semibold ${isReturn ? 'text-amber-600' : 'text-green-600'}`}>+{item.quantity}</span>
                          </div>
                        ))}
                        {returnInv && <p className="text-xs text-amber-600 mt-1 pt-1 border-t border-amber-200 dark:border-amber-700 font-medium">Return Invoice: {returnInv}</p>}
                        {group.items[0]?.reference && <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 pt-1 border-t border-gray-200 dark:border-gray-600">Ref: {group.items[0].reference}</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">No stock in history</p>
          )}
        </div>
      </div>

      {invoiceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" id="invoice-print">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Stock In Invoice</h2>
                <button onClick={() => setInvoiceModal(null)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"><X size={20} className="text-gray-500 dark:text-gray-400" /></button>
              </div>
              <div className="text-center mb-4 border-b border-gray-200 dark:border-gray-600 pb-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">Invoice Number</p>
                <p className="text-lg font-mono font-bold text-gray-800 dark:text-gray-200">{invoiceModal.invoiceNumber}</p>
              </div>
              <div className="mb-4 text-sm">
                <p className="text-gray-500 dark:text-gray-400">Date</p>
                <p className="font-medium text-gray-800 dark:text-gray-200">{formatDateTime(invoiceModal.date)}</p>
              </div>
              <table className="w-full text-sm mb-4">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-600">
                    <th className="text-left py-2 font-medium text-gray-600 dark:text-gray-300">Product</th>
                    <th className="text-right py-2 font-medium text-gray-600 dark:text-gray-300">Qty</th>
                    <th className="text-right py-2 font-medium text-gray-600 dark:text-gray-300">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceModal.items.map((item, i) => (
                    <tr key={i} className="border-b border-gray-100 dark:border-gray-600">
                      <td className="py-2">
                        <span className="text-gray-800 dark:text-gray-200">{item.productName || item.product?.name}</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400 ml-2 font-mono">{item.productSku || item.product?.sku}</span>
                      </td>
                      <td className="py-2 text-right font-medium text-gray-800 dark:text-gray-200">+{item.quantity}</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">{item.unitCost ? `$${(item.unitCost * item.quantity).toFixed(2)}` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between text-sm font-semibold border-t border-gray-200 dark:border-gray-600 pt-2 mb-4 text-gray-800 dark:text-gray-200">
                <span>Total Items</span>
                <span className="text-green-600">+{invoiceModal.items.reduce((s, i) => s + i.quantity, 0)}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { const el = document.getElementById('invoice-print'); const w = window.open('', '_blank'); w.document.write('<html><head><title>Invoice</title><style>body{font-family:sans-serif;padding:20px}table{width:100%}th,td{padding:4px 0}</style></head><body>' + el.innerHTML + '</body></html>'); w.document.close(); w.print(); }} className="flex-1 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 flex items-center justify-center gap-2"><Printer size={16} /> Print</button>
                <button onClick={() => setInvoiceModal(null)} className="flex-1 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-300 dark:hover:bg-gray-600">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
