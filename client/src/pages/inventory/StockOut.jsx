import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { productAPI, stockAPI, salesAPI, customerAPI } from '../../services/api';
import toast from 'react-hot-toast';
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ArrowUpFromLine, ArrowLeft, Check, Trash2, Package, Search, FileSpreadsheet, FileText, ClipboardPaste, AlertTriangle, X, User, Phone, Printer, ChevronDown, ChevronRight } from 'lucide-react';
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

const generateInvoiceNumber = () => {
  const prefix = 'SO-D';
  const last = parseInt(localStorage.getItem('soInvoiceLast') || '0', 10);
  const next = last + 1;
  localStorage.setItem('soInvoiceLast', next.toString());
  return `${prefix}${next.toString().padStart(4, '0')}`;
};

const reasonLabels = {
  sold: 'Sold', damaged: 'Damaged', expired: 'Expired', returned: 'Returned', other: 'Other'
};

function CustomerInput({ className, selectedCustomer, onSelect, onClear, onStaffRef }) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const timerRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setResults([]);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const doSearch = useCallback((val) => {
    setSearch(val);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (val.length < 2) { setResults([]); return; }
    timerRef.current = setTimeout(async () => {
      try {
        const res = await customerAPI.getAll({ search: val });
        setResults(res.data.customers || res.data || []);
      } catch { setResults([]); }
    }, 300);
  }, []);

  const pick = (c) => {
    onSelect(c);
    if (onStaffRef && c.staffRef) onStaffRef(c.staffRef);
    setSearch('');
    setResults([]);
    setShowNew(false);
  };

  const handleCreate = async () => {
    if (!newName.trim() || !newPhone.trim()) { toast.error('Name and phone are required'); return; }
    try {
      const res = await customerAPI.create({ name: newName.trim(), phone: newPhone.trim() });
      const created = res.data.customer || res.data;
      onSelect(created);
      setShowNew(false);
      setNewName('');
      setNewPhone('');
      setSearch('');
      toast.success('Customer created');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create customer');
    }
  };

  const doFocusSearch = useCallback(() => {
    if (search.length >= 2) return;
    const timer = setTimeout(async () => {
      try {
        const res = await customerAPI.getAll({});
        setResults(res.data.customers || res.data || []);
      } catch { setResults([]); }
    }, 100);
    return () => clearTimeout(timer);
  }, [search]);

  if (selectedCustomer) {
    return (
      <div className={className}>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Customer (optional)</label>
        <div className="flex items-center justify-between px-3 py-2 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg">
          <div className="flex items-center gap-2">
            <User size={16} className="text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{selectedCustomer.name}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">{selectedCustomer.phone}</span>
          </div>
          <button type="button" onClick={onClear} className="text-gray-400 hover:text-red-500"><X size={16} /></button>
        </div>
      </div>
    );
  }

  if (showNew) {
    return (
      <div className={className}>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Customer (optional)</label>
        <div className="space-y-2 p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg">
          <input type="text" placeholder="Customer name *" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
          <input type="text" placeholder="Phone number *" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
          <div className="flex gap-2">
            <button type="button" onClick={handleCreate} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700">Save</button>
            <button type="button" onClick={() => setShowNew(false)} className="px-3 py-1.5 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-300 dark:hover:bg-gray-500">Cancel</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Customer (optional)</label>
      <div className="relative" ref={wrapRef}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => doSearch(e.target.value)}
              onFocus={doFocusSearch}
              placeholder="Search by phone or name..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <button type="button" onClick={() => setShowNew(true)} className="px-3 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 whitespace-nowrap">+ New</button>
        </div>
        {results.length > 0 && (
          <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto">
            {results.map(c => (
              <button type="button" key={c._id} onMouseDown={(e) => { e.preventDefault(); pick(c); }} className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-gray-700 border-b border-gray-100 dark:border-gray-600 last:border-0">
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{c.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{c.phone}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function StockOut() {
  const { user } = useSelector((state) => state.auth);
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
  const [pasteText, setPasteText] = useState('');
  const [pasteRows, setPasteRows] = useState([]);
  const [pasteReason, setPasteReason] = useState('other');
  const [pasteNotes, setPasteNotes] = useState('');

  const [returnSearch, setReturnSearch] = useState('');
  const [returnType, setReturnType] = useState('sales');
  const [returnInvoiceData, setReturnInvoiceData] = useState(null);
  const [returnSearchLoading, setReturnSearchLoading] = useState(false);
  const [returnItems, setReturnItems] = useState([]);
  const [returnNotes, setReturnNotes] = useState('');

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [staffRef, setStaffRef] = useState('');
  const [invoiceModal, setInvoiceModal] = useState(null);
  const [expandedInvoices, setExpandedInvoices] = useState({});

  useEffect(() => {
    fetchProducts();
    fetchHistory();
    if (user?.username) setStaffRef(user.username);
  }, [user]);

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
      const res = await stockAPI.getOutHistory({ limit: 200 });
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

  const showInvoiceModal = (invoiceNumber, items, reason) => {
    setInvoiceModal({
      invoiceNumber,
      items,
      customer: selectedCustomer,
      reason: reasonLabels[reason] || reason,
      date: new Date().toISOString(),
    });
  };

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

    const invNum = generateInvoiceNumber();
    setSubmitting(true);
    try {
      const res = await stockAPI.stockOut({
        product: formData.productId,
        quantity: parseInt(formData.quantity),
        reason: formData.reason,
        notes: formData.notes,
        invoiceNumber: invNum,
        reference: staffRef,
        customer: selectedCustomer ? { phone: selectedCustomer.phone, name: selectedCustomer.name } : undefined,
      });

      toast.success('Stock removed successfully');
      showInvoiceModal(invNum, [{ ...res.data, productName: res.data.product?.name, productSku: res.data.product?.sku, quantity: parseInt(formData.quantity) }], formData.reason);
      setFormData({ productId: '', quantity: '', reason: 'other', notes: '' });
      setSelectedCustomer(null);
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
      if (exists) return prev.filter(p => p.productId !== product._id);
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

    const invNum = generateInvoiceNumber();
    setSubmitting(true);
    try {
      for (const item of selectedProducts) {
        await stockAPI.stockOut({
          product: item.productId,
          quantity: item.quantity,
          reason: formData.reason,
          notes: formData.notes,
          invoiceNumber: invNum,
          reference: staffRef,
          customer: selectedCustomer ? { phone: selectedCustomer.phone, name: selectedCustomer.name } : undefined,
        });
      }

      toast.success(`${selectedProducts.length} products stock removed!`);
      showInvoiceModal(invNum, selectedProducts.map(p => ({ productName: p.name, productSku: p.sku, quantity: p.quantity })), formData.reason);
      setSelectedProducts([]);
      setSkuFilter('');
      setFormData({ ...formData, notes: '' });
      setSelectedCustomer(null);
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove stock');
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
        rows.push({ sku: product.sku, productId: product._id, name: product.name, stock: product.stock, quantity: parsedQty, status: 'found' });
      } else if (!product) {
        seenSkus.add(upperSku);
        rows.push({ sku: rawSku, productId: null, name: null, stock: 0, quantity: parsedQty, status: 'not_found' });
      }
    }
    setPasteRows(rows);
  };

  const handlePasteTextChange = (e) => { setPasteText(e.target.value); parsePastedData(e.target.value); };
  const updatePasteRowQuantity = (sku, qty) => { setPasteRows(prev => prev.map(r => r.sku === sku ? { ...r, quantity: parseInt(qty) || 0 } : r)); };
  const removePasteRow = (sku) => { setPasteRows(prev => prev.filter(r => r.sku !== sku)); };

  const handlePasteSubmit = async (e) => {
    e.preventDefault();
    const validRows = pasteRows.filter(r => r.status === 'found' && r.quantity > 0);
    if (validRows.length === 0) { toast.error('No valid rows with quantity to remove'); return; }
    const invalidRows = validRows.filter(r => r.quantity > r.stock);
    if (invalidRows.length > 0) { toast.error(`Quantity exceeds stock for: ${invalidRows.map(r => r.sku).join(', ')}`); return; }

    const invNum = generateInvoiceNumber();
    setSubmitting(true);
    try {
      for (const row of validRows) {
        await stockAPI.stockOut({
          product: row.productId,
          quantity: row.quantity,
          reason: pasteReason,
          notes: pasteNotes,
          invoiceNumber: invNum,
          reference: staffRef,
          customer: selectedCustomer ? { phone: selectedCustomer.phone, name: selectedCustomer.name } : undefined,
        });
      }
      toast.success(`${validRows.length} products stock removed!`);
      showInvoiceModal(invNum, validRows.map(r => ({ productName: r.name, productSku: r.sku, quantity: r.quantity, stock: r.stock })), pasteReason);
      setPasteRows([]);
      setPasteText('');
      setPasteReason('other');
      setPasteNotes('');
      setSelectedCustomer(null);
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to remove stock');
    } finally {
      setSubmitting(false);
    }
  };

  const searchReturnInvoice = async () => {
    if (!returnSearch.trim()) { toast.error('Enter an invoice number'); return; }
    setReturnSearchLoading(true);
    setReturnInvoiceData(null);
    setReturnItems([]);
    try {
      let invoiceData, items;
      if (returnType === 'sales') {
        const res = await salesAPI.getByInvoice(returnSearch.trim());
        invoiceData = res.data.transaction;
        items = invoiceData.items || [];
      } else {
        const res = await stockAPI.getOutByInvoice(returnSearch.trim());
        invoiceData = { invoiceNumber: returnSearch.trim(), items: res.data.invoice || [] };
        items = invoiceData.items;
      }
      setReturnInvoiceData(invoiceData);
      const mappedItems = items.map((item, idx) => ({
        key: idx,
        productId: item.product?._id || item.product,
        sku: item.product?.sku || '-',
        name: item.product?.name || '-',
        originalQty: item.quantity,
        returnQty: 0,
        maxQty: item.quantity,
      }));
      setReturnItems(mappedItems);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Invoice not found');
    } finally {
      setReturnSearchLoading(false);
    }
  };

  const updateReturnQty = (key, qty) => {
    setReturnItems(prev => prev.map(item =>
      item.key === key ? { ...item, returnQty: Math.max(0, Math.min(parseInt(qty) || 0, item.maxQty)) } : item
    ));
  };

  const handleReturnSubmit = async () => {
    const itemsToReturn = returnItems.filter(i => i.returnQty > 0);
    if (itemsToReturn.length === 0) { toast.error('Select at least one item to return'); return; }

    const lastRet = parseInt(localStorage.getItem('retInvoiceLast') || '0', 10);
    const nextRet = lastRet + 1;
    localStorage.setItem('retInvoiceLast', nextRet.toString());
    const invNum = `RET-D${nextRet.toString().padStart(4, '0')}`;
    setSubmitting(true);
    try {
      for (const item of itemsToReturn) {
        await stockAPI.stockIn({
          product: item.productId,
          quantity: item.returnQty,
          reason: 'returned',
          notes: returnNotes,
          invoiceNumber: invNum,
          reference: staffRef,
          returnInvoice: returnSearch.trim(),
        });
      }
      toast.success(`${itemsToReturn.length} item(s) returned successfully`);
      showInvoiceModal(invNum, itemsToReturn.map(i => ({ productName: i.name, productSku: i.sku, quantity: i.returnQty })), 'returned');
      setReturnSearch('');
      setReturnInvoiceData(null);
      setReturnItems([]);
      setReturnNotes('');
      fetchHistory();
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to process return');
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
          customer: item.customer,
          createdBy: item.createdBy,
          reason: item.reason,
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

  const totalDeduct = selectedProducts.reduce((sum, p) => sum + (parseInt(p.quantity) || 0), 0);

  const prepareStockOutExport = () => {
    return history.map((item, index) => ({
      '#': index + 1,
      'Date': formatDateTime(item.createdAt),
      'Invoice': item.invoiceNumber || '-',
      'Customer': item.customer?.name || '-',
      'SKU': item.product?.sku || '-',
      'Product': item.product?.name || '-',
      'Quantity': `-${item.quantity}`,
      'Reason': reasonLabels[item.reason] || item.reason,
      'Return Ref': item.returnInvoice || '-',
      'Notes': item.notes || '-',
      'Reference': item.reference || '-',
      'By': item.createdBy?.username || '-',
    }));
  };

  const handleExportStockOutExcel = () => {
    exportToExcel(prepareStockOutExport(), `stock_out_${new Date().toISOString().split('T')[0]}`);
    toast.success('Exported to Excel');
  };

  const handleExportStockOutPDF = () => {
    exportToPDF(prepareStockOutExport(), `stock_out_${new Date().toISOString().split('T')[0]}`, 'Stock Out Report');
    toast.success('Exported to PDF');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Stock Out</h1>
        <div className="flex gap-2">
          <button onClick={() => setMode('single')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'single' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>Single</button>
          <button onClick={() => setMode('bulk')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'bulk' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>Bulk ({selectedProducts.length})</button>
          <button onClick={() => setMode('paste')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'paste' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}><ClipboardPaste size={16} className="inline mr-1" />Paste SKU</button>
          <button onClick={() => setMode('return')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'return' ? 'bg-amber-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}><ArrowLeft size={16} className="inline mr-1" />Return</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {mode === 'single' && (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowUpFromLine size={20} className="text-red-600" />Remove Stock (Single)
            </h2>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input type="text" value={skuFilter} onChange={(e) => setSkuFilter(e.target.value)} placeholder="Search by SKU, Name, or Barcode..." className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
            </div>
            <form onSubmit={handleSingleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product *</label>
                <select value={formData.productId} onChange={(e) => setFormData({...formData, productId: e.target.value, quantity: ''})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" required>
                  <option value="">Select product</option>
                  {filteredProducts.map(p => (<option key={p._id} value={p._id}>{p.sku ? `[${p.sku}] ` : ''}{p.name} (Stock: {p.stock})</option>))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                  <input type="number" min="1" value={formData.quantity} onChange={(e) => setFormData({...formData, quantity: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                  <select value={formData.reason} onChange={(e) => setFormData({...formData, reason: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                    <option value="sold">Sold</option><option value="damaged">Damaged</option><option value="expired">Expired</option><option value="other">Other</option>
                  </select>
                </div>
              </div>
              <CustomerInput selectedCustomer={selectedCustomer} onSelect={setSelectedCustomer} onClear={() => setSelectedCustomer(null)} onStaffRef={setStaffRef} />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Staff Reference</label>
                <input type="text" value={staffRef} onChange={(e) => setStaffRef(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Staff username..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" rows={2} placeholder="Reason for removal..." />
              </div>
              <button type="submit" disabled={submitting} className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50">{submitting ? 'Processing...' : 'Remove Stock'}</button>
            </form>
          </div>
        )}

        {mode === 'bulk' && (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowUpFromLine size={20} className="text-red-600" />Remove Stock (Bulk)
            </h2>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input type="text" value={skuFilter} onChange={(e) => setSkuFilter(e.target.value)} placeholder="Search by SKU, Name, or Barcode..." className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Products ({filteredProducts.length} available):</label>
              <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                {filteredProducts.filter(p => p.stock > 0).map(product => {
                  const selected = selectedProducts.find(p => p.productId === product._id);
                  return (
                    <div key={product._id} onClick={() => toggleProductSelection(product)} className={`flex items-center justify-between p-3 border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${selected ? 'bg-red-50' : ''}`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${selected ? 'bg-red-500 border-red-500' : 'border-gray-300'}`}>
                          {selected && <Check size={14} className="text-white" />}
                        </div>
                        <div className="flex items-center gap-2">
                          {product.image ? <img src={product.image} alt="" className="w-8 h-8 object-cover rounded" /> : <Package className="text-gray-400" size={20} />}
                          <div>
                            <p className="font-medium text-gray-800 text-sm">{product.name}</p>
                            <p className="text-xs text-gray-500 font-mono">SKU: {product.sku || '-'}</p>
                          </div>
                        </div>
                      </div>
                      <span className={`text-sm font-medium ${product.stock <= product.minStock ? 'text-red-500' : 'text-gray-600'}`}>Stock: {product.stock}</span>
                    </div>
                  );
                })}
                {filteredProducts.filter(p => p.stock > 0).length === 0 && (<div className="p-4 text-center text-gray-500">{skuFilter ? 'No products match your search' : 'No products with stock'}</div>)}
              </div>
            </div>
            {selectedProducts.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity for each product:</label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedProducts.map(item => (
                    <div key={item.productId} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                      <span className="flex-1 text-sm"><span className="font-mono text-xs text-gray-500">{item.sku || '-'}</span><span className="font-medium ml-2">{item.name}</span></span>
                      <input type="number" min="1" max={item.stock} value={item.quantity} onChange={(e) => updateSelectedQuantity(item.productId, e.target.value)} className="w-20 px-2 py-1 border border-gray-300 rounded text-center" />
                      <span className="text-xs text-gray-500 w-16 text-right">Max: {item.stock}</span>
                      <button onClick={() => setSelectedProducts(prev => prev.filter(p => p.productId !== item.productId))} className="p-1 text-red-500 hover:bg-red-100 rounded"><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <select value={formData.reason} onChange={(e) => setFormData({...formData, reason: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="sold">Sold</option><option value="damaged">Damaged</option><option value="expired">Expired</option><option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <input type="text" value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Common notes..." />
              </div>
            </div>
            <CustomerInput className="mb-4" selectedCustomer={selectedCustomer} onSelect={setSelectedCustomer} onClear={() => setSelectedCustomer(null)} onStaffRef={setStaffRef} />
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Staff Reference</label>
              <input type="text" value={staffRef} onChange={(e) => setStaffRef(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Staff username..." />
            </div>
            <div className="bg-red-50 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm"><span>Selected Products:</span><span className="font-medium">{selectedProducts.length}</span></div>
              <div className="flex justify-between text-sm"><span>Total Items to Remove:</span><span className="font-medium">{totalDeduct}</span></div>
            </div>
            <button onClick={handleBulkSubmit} disabled={submitting || selectedProducts.length === 0} className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50">{submitting ? 'Processing...' : `Remove Stock (${selectedProducts.length} products)`}</button>
          </div>
        )}

        {mode === 'paste' && (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ClipboardPaste size={20} className="text-red-600" />Remove Stock (Paste SKU)
            </h2>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Paste SKU data from Excel (tab-separated)</label>
              <textarea value={pasteText} onChange={handlePasteTextChange} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm" rows={6} placeholder={"Paste from Excel — each line: SKU\\tName\\tQuantity\nExample:\n85008\\tPlain panel mouldings\\t10\n85009\\tCeiling panel\\t5"} />
              <p className="text-xs text-gray-500 mt-1">Copy SKU column from Excel (tab-separated). SKU must be in the first column.</p>
            </div>
            {pasteRows.length > 0 && (
              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium text-gray-700">Matched {pasteRows.filter(r => r.status === 'found').length} of {pasteRows.length} SKUs</label>
                  {pasteRows.some(r => r.status === 'not_found') && (<span className="text-xs text-amber-600 flex items-center gap-1"><AlertTriangle size={14} />{pasteRows.filter(r => r.status === 'not_found').length} not found</span>)}
                </div>
                <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium text-gray-600">SKU</th>
                        <th className="text-left px-3 py-2 font-medium text-gray-600">Product</th>
                        <th className="text-right px-3 py-2 font-medium text-gray-600">Stock</th>
                        <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Qty</th>
                        <th className="text-center px-3 py-2 font-medium text-gray-600 w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {pasteRows.map(row => (
                        <tr key={row.sku} className={`border-t border-gray-100 ${row.status === 'not_found' ? 'bg-red-50' : ''}`}>
                          <td className="px-3 py-2 font-mono text-xs">{row.sku}</td>
                          <td className="px-3 py-2">{row.status === 'found' ? <span>{row.name}</span> : <span className="text-red-500 italic">Not found</span>}</td>
                          <td className="px-3 py-2 text-right">{row.status === 'found' ? <span className={row.stock === 0 ? 'text-red-500 font-medium' : 'text-gray-600'}>{row.stock}</span> : <span className="text-gray-400">-</span>}</td>
                          <td className="px-3 py-2 text-center">
                            {row.status === 'found' ? <input type="number" min="1" max={row.stock} value={row.quantity || ''} onChange={(e) => updatePasteRowQuantity(row.sku, e.target.value)} className="w-16 px-1 py-1 border border-gray-300 rounded text-center text-sm" placeholder="0" /> : <span className="text-gray-400">-</span>}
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <select value={pasteReason} onChange={(e) => setPasteReason(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="sold">Sold</option><option value="damaged">Damaged</option><option value="expired">Expired</option><option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <input type="text" value={pasteNotes} onChange={(e) => setPasteNotes(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Common notes..." />
              </div>
            </div>
            <CustomerInput className="mb-4" selectedCustomer={selectedCustomer} onSelect={setSelectedCustomer} onClear={() => setSelectedCustomer(null)} onStaffRef={setStaffRef} />
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Staff Reference</label>
              <input type="text" value={staffRef} onChange={(e) => setStaffRef(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Staff username..." />
            </div>
            {pasteRows.filter(r => r.status === 'found').length > 0 && (
              <div className="bg-red-50 rounded-lg p-3 mb-4">
                <div className="flex justify-between text-sm"><span>Valid Products:</span><span className="font-medium">{pasteRows.filter(r => r.status === 'found').length}</span></div>
                <div className="flex justify-between text-sm"><span>Total to Remove:</span><span className="font-medium">{pasteRows.reduce((sum, r) => sum + (r.quantity || 0), 0)}</span></div>
              </div>
            )}
            <button onClick={handlePasteSubmit} disabled={submitting || pasteRows.filter(r => r.status === 'found' && r.quantity > 0).length === 0} className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50">
              {submitting ? 'Processing...' : `Remove Stock (${pasteRows.filter(r => r.status === 'found' && r.quantity > 0).length} products)`}
            </button>
          </div>
        )}

        {mode === 'return' && (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ArrowLeft size={20} className="text-amber-600" />Process Return
            </h2>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Invoice Type</label>
              <div className="flex gap-2">
                <button onClick={() => setReturnType('sales')} className={`flex-1 py-2 rounded-lg text-sm font-medium ${returnType === 'sales' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>Sales Invoice (INV-D)</button>
                <button onClick={() => setReturnType('stockout')} className={`flex-1 py-2 rounded-lg text-sm font-medium ${returnType === 'stockout' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>Stock Out Invoice (SO-D)</button>
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Invoice Number</label>
              <div className="flex gap-2">
                <input type="text" value={returnSearch} onChange={(e) => setReturnSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && searchReturnInvoice()} placeholder={returnType === 'sales' ? 'INV-D0001' : 'SO-D0001'} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono" />
                <button onClick={searchReturnInvoice} disabled={returnSearchLoading} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
                  {returnSearchLoading ? 'Searching...' : <><Search size={16} /> Search</>}
                </button>
              </div>
            </div>
            {returnInvoiceData && (
              <>
                <div className="mb-3 p-3 bg-gray-50 rounded-lg text-sm">
                  <div className="flex justify-between"><span className="text-gray-500">Invoice:</span><span className="font-mono font-medium">{returnInvoiceData.invoiceNumber || returnSearch}</span></div>
                  {returnInvoiceData.customer && <div className="flex justify-between"><span className="text-gray-500">Customer:</span><span className="font-medium">{returnInvoiceData.customer.name}</span></div>}
                </div>
                {returnItems.length > 0 && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select items to return:</label>
                    <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 sticky top-0">
                          <tr>
                            <th className="text-left px-3 py-2 font-medium text-gray-600">SKU</th>
                            <th className="text-left px-3 py-2 font-medium text-gray-600">Product</th>
                            <th className="text-center px-3 py-2 font-medium text-gray-600">Original Qty</th>
                            <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Return Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {returnItems.map(item => (
                            <tr key={item.key} className="border-t border-gray-100">
                              <td className="px-3 py-2 font-mono text-xs">{item.sku}</td>
                              <td className="px-3 py-2">{item.name}</td>
                              <td className="px-3 py-2 text-center text-gray-600">{item.originalQty}</td>
                              <td className="px-3 py-2 text-center">
                                <input type="number" min="0" max={item.maxQty} value={item.returnQty || ''} onChange={(e) => updateReturnQty(item.key, e.target.value)} className="w-16 px-1 py-1 border border-gray-300 rounded text-center text-sm" placeholder="0" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Staff Reference</label>
                  <input type="text" value={staffRef} onChange={(e) => setStaffRef(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Staff username..." />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                  <textarea value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" rows={2} placeholder="Reason for return..." />
                </div>
                <div className="bg-amber-50 rounded-lg p-3 mb-4">
                  <div className="flex justify-between text-sm"><span>Items to return:</span><span className="font-medium">{returnItems.filter(i => i.returnQty > 0).length}</span></div>
                  <div className="flex justify-between text-sm"><span>Total return quantity:</span><span className="font-medium">{returnItems.reduce((s, i) => s + i.returnQty, 0)}</span></div>
                </div>
                <button onClick={handleReturnSubmit} disabled={submitting || returnItems.filter(i => i.returnQty > 0).length === 0} className="w-full py-3 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700 disabled:opacity-50">
                  {submitting ? 'Processing...' : 'Process Return'}
                </button>
              </>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">Stock Out History</h2>
            <div className="flex gap-2">
              <button onClick={handleExportStockOutExcel} className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"><FileSpreadsheet size={16} /> Excel</button>
              <button onClick={handleExportStockOutPDF} className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"><FileText size={16} /> PDF</button>
            </div>
          </div>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : groupedHistory.length > 0 ? (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {groupedHistory.map((group) => {
                const key = group.invoiceNumber || group.items[0]?._id;
                const expanded = expandedInvoices[key];
                const totalQty = group.items.reduce((s, i) => s + i.quantity, 0);
                const isReturn = group.reason === 'returned';
                const returnInv = group.items[0]?.returnInvoice;
                return (
                  <div key={key} className={`border rounded-lg overflow-hidden ${isReturn ? 'border-amber-300 bg-amber-50/50' : 'border-gray-200'}`}>
                    <button onClick={() => toggleInvoice(key)} className="w-full flex items-center justify-between p-3 hover:bg-gray-50 text-left">
                      <div className="flex items-center gap-3">
                        {expanded ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
                        <div>
                          <div className="flex items-center gap-2">
                            {isReturn && <span className="text-xs font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded">RETURN</span>}
                            {group.invoiceNumber && <span className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded">{group.invoiceNumber}</span>}
                            <span className="text-sm font-medium text-gray-800">{group.items.length} item{group.items.length > 1 ? 's' : ''}</span>
                            <span className={`text-sm font-semibold ${isReturn ? 'text-amber-600' : 'text-red-600'}`}>-{totalQty}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                            {group.customer?.name && <span className="flex items-center gap-1"><User size={12} />{group.customer.name}</span>}
                            {group.items[0]?.reference && <span className="text-blue-600 font-medium">@{group.items[0].reference}</span>}
                            <span>{formatDateTime(group.date)}</span>
                            {returnInv && <span className="text-amber-600 font-medium">Ref: {returnInv}</span>}
                            {!returnInv && group.reason && <span className="capitalize">{reasonLabels[group.reason] || group.reason}</span>}
                          </div>
                        </div>
                      </div>
                    </button>
                    {expanded && (
                      <div className={`border-t px-3 py-2 ${isReturn ? 'border-amber-200 bg-amber-50' : 'border-gray-100 bg-gray-50'}`}>
                        {group.items.map(item => (
                          <div key={item._id} className="flex items-center justify-between py-1.5 text-sm">
                            <div>
                              <span className="font-mono text-xs text-gray-500 mr-2">{item.product?.sku}</span>
                              <span className="text-gray-800">{item.product?.name}</span>
                              {item.notes && <span className="text-xs text-gray-400 ml-2">({item.notes})</span>}
                            </div>
                            <span className={`font-semibold ${isReturn ? 'text-amber-600' : 'text-red-600'}`}>-{item.quantity}</span>
                          </div>
                        ))}
                        {returnInv && <p className="text-xs text-amber-600 mt-1 pt-1 border-t border-amber-200 font-medium">Return Invoice: {returnInv}</p>}
                        {group.customer?.phone && <p className="text-xs text-gray-500 mt-1 pt-1 border-t border-gray-200">Phone: {group.customer.phone}</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No stock out history</p>
          )}
        </div>
      </div>

      {invoiceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" id="invoice-print">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-800">Stock Out Invoice</h2>
                <button onClick={() => setInvoiceModal(null)} className="p-1 hover:bg-gray-100 rounded"><X size={20} /></button>
              </div>
              <div className="text-center mb-4 border-b pb-4">
                <p className="text-sm text-gray-500">Invoice Number</p>
                <p className="text-lg font-mono font-bold text-gray-800">{invoiceModal.invoiceNumber}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                <div>
                  <p className="text-gray-500">Date</p>
                  <p className="font-medium">{formatDateTime(invoiceModal.date)}</p>
                </div>
                <div>
                  <p className="text-gray-500">Reason</p>
                  <p className="font-medium">{invoiceModal.reason}</p>
                </div>
                {invoiceModal.customer && (
                  <>
                    <div>
                      <p className="text-gray-500">Customer</p>
                      <p className="font-medium">{invoiceModal.customer.name}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Phone</p>
                      <p className="font-medium">{invoiceModal.customer.phone}</p>
                    </div>
                  </>
                )}
              </div>
              <table className="w-full text-sm mb-4">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 font-medium text-gray-600">Product</th>
                    <th className="text-right py-2 font-medium text-gray-600">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceModal.items.map((item, i) => (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="py-2">
                        <span className="text-gray-800">{item.productName || item.product?.name}</span>
                        <span className="text-xs text-gray-500 ml-2 font-mono">{item.productSku || item.product?.sku}</span>
                      </td>
                      <td className="py-2 text-right font-medium">-{item.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between text-sm font-semibold border-t border-gray-200 pt-2 mb-4">
                <span>Total Items</span>
                <span className="text-red-600">-{invoiceModal.items.reduce((s, i) => s + i.quantity, 0)}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { const el = document.getElementById('invoice-print'); const w = window.open('', '_blank'); w.document.write('<html><head><title>Invoice</title><style>body{font-family:sans-serif;padding:20px}table{width:100%}th,td{padding:4px 0}</style></head><body>' + el.innerHTML + '</body></html>'); w.document.close(); w.print(); }} className="flex-1 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2"><Printer size={16} /> Print</button>
                <button onClick={() => setInvoiceModal(null)} className="flex-1 py-2 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
