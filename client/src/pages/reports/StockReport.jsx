import { useState, useEffect } from 'react';
import { reportAPI, productAPI, authAPI, stockAPI } from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ArrowDownToLine, ArrowUpFromLine, Package, User, Calendar, Phone, FileText, Truck, Download, Search, X, Plus, RotateCcw, FileSpreadsheet, File } from 'lucide-react';
import toast from 'react-hot-toast';

const exportToPDF = (stockIn, stockOut, returns, filename, title) => {
  const doc = new jsPDF();
  doc.text(title, 14, 15);
  
  const prepareData = (data, prefix) => data.map((item, idx) => [
    idx + 1,
    item.product?.name || 'Unknown',
    item.product?.sku || '-',
    item.quantity,
    item.user?.name || 'Unknown',
    formatDateTime(item.createdAt)
  ]);

  autoTable(doc, {
    head: [['#', 'Product', 'SKU', 'Qty', 'User', 'Date']],
    body: prepareData(stockOut, 'Out'),
    startY: 25,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [239, 68, 68] },
  });

  doc.addPage();
  autoTable(doc, {
    head: [['#', 'Product', 'SKU', 'Qty', 'User', 'Date']],
    body: prepareData(stockIn, 'In'),
    startY: 15,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [34, 197, 94] },
  });

  doc.save(`${filename}.pdf`);
};

export default function StockReport() {
  const [loading, setLoading] = useState(true);
  const [stockIn, setStockIn] = useState([]);
  const [stockOut, setStockOut] = useState([]);
  const [returns, setReturns] = useState([]);
  const [summary, setSummary] = useState(null);
  const [activeTab, setActiveTab] = useState('stockout');
  const [showFilters, setShowFilters] = useState(false);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    productId: '',
    userId: ''
  });
  const [newReturn, setNewReturn] = useState({
    productId: '',
    quantity: 1,
    reason: 'customer_return',
    notes: '',
    invoiceNumber: '',
    customerName: '',
    customerPhone: '',
    refundAmount: 0
  });

  useEffect(() => {
    fetchStockReport();
    fetchProducts();
    fetchUsers();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await productAPI.getAll({ limit: 100000 });
      setProducts(res.data.products || []);
    } catch (error) {
      console.error('Failed to fetch products');
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await authAPI.getUsers();
      setUsers(res.data.users || []);
    } catch (error) {
      console.error('Failed to fetch users');
    }
  };

  const fetchStockReport = async (filterParams = filters) => {
    try {
      setLoading(true);
      const params = {};
      if (filterParams.startDate) params.startDate = filterParams.startDate;
      if (filterParams.endDate) params.endDate = filterParams.endDate;
      if (filterParams.productId) params.productId = filterParams.productId;
      if (filterParams.userId) params.userId = filterParams.userId;
      
      const res = await reportAPI.getStockReport(params);
      setStockIn(res.data.stockIn || []);
      setStockOut(res.data.stockOut || []);
      setReturns(res.data.returns || []);
      setSummary(res.data.summary);
    } catch (error) {
      console.error('Failed to fetch stock report:', error);
      toast.error('Failed to fetch stock report');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters({ ...filters, [key]: value });
  };

  const applyFilters = () => {
    fetchStockReport(filters);
    setShowFilters(false);
  };

  const clearFilters = () => {
    const emptyFilters = { startDate: '', endDate: '', productId: '', userId: '' };
    setFilters(emptyFilters);
    fetchStockReport(emptyFilters);
    setShowFilters(false);
  };

  const handleCreateReturn = async (e) => {
    e.preventDefault();
    if (!newReturn.productId || !newReturn.quantity) {
      toast.error('Please fill in required fields');
      return;
    }

    try {
      await stockAPI.returnStock({
        items: [{ product: newReturn.productId, quantity: newReturn.quantity }],
        notes: newReturn.notes,
        returnInvoice: newReturn.invoiceNumber,
      });
      toast.success('Return recorded successfully');
      setShowReturnModal(false);
      setNewReturn({
        productId: '',
        quantity: 1,
        reason: 'customer_return',
        notes: '',
        invoiceNumber: '',
        customerName: '',
        customerPhone: '',
        refundAmount: 0
      });
      fetchStockReport();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create return');
    }
  };

  const exportToExcel = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      if (filters.productId) params.append('productId', filters.productId);
      if (filters.userId) params.append('userId', filters.userId);
      params.append('format', 'excel');
      
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/reports/stock?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error('Export failed');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `stock-report-${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      
      toast.success('Excel file downloaded successfully!');
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export to Excel');
    } finally {
      setExporting(false);
    }
  };

  const tabs = [
    { id: 'stockout', label: 'Stock Out', icon: ArrowUpFromLine, data: stockOut, color: 'text-red-600', bgColor: 'bg-red-50' },
    { id: 'stockin', label: 'Stock In', icon: ArrowDownToLine, data: stockIn, color: 'text-green-600', bgColor: 'bg-green-50' },
    { id: 'returns', label: 'Returns', icon: RotateCcw, data: returns, color: 'text-orange-600', bgColor: 'bg-orange-50' },
  ];

  const handleExportPDF = () => {
    exportToPDF(stockIn, stockOut, returns, `stock-report-${new Date().toISOString().split('T')[0]}`, 'Stock Report');
    toast.success('PDF exported successfully');
  };

  const currentTab = tabs.find(t => t.id === activeTab);
  const hasActiveFilters = filters.startDate || filters.endDate || filters.productId || filters.userId;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Stock Report</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowReturnModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
          >
            <Plus size={18} />
            Add Return
          </button>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              hasActiveFilters
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Search size={18} />
            Filters {hasActiveFilters && '(Active)'}
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            <File size={18} />
            PDF
          </button>
          <button
            onClick={exportToExcel}
            disabled={exporting}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            <FileSpreadsheet size={18} />
            {exporting ? 'Exporting...' : 'Excel'}
          </button>
        </div>
      </div>

      {showReturnModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-lg">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-800">Add Return</h2>
              <button onClick={() => setShowReturnModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleCreateReturn} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product *</label>
                <select
                  value={newReturn.productId}
                  onChange={(e) => setNewReturn({ ...newReturn, productId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                >
                  <option value="">Select Product</option>
                  {products.map(p => (
                    <option key={p._id} value={p._id}>{p.name} {p.sku ? `- ${p.sku}` : ''}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    value={newReturn.quantity}
                    onChange={(e) => setNewReturn({ ...newReturn, quantity: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Refund Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newReturn.refundAmount}
                    onChange={(e) => setNewReturn({ ...newReturn, refundAmount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <select
                  value={newReturn.reason}
                  onChange={(e) => setNewReturn({ ...newReturn, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="customer_return">Customer Return</option>
                  <option value="defective">Defective</option>
                  <option value="wrong_item">Wrong Item</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Invoice Number</label>
                  <input
                    type="text"
                    value={newReturn.invoiceNumber}
                    onChange={(e) => setNewReturn({ ...newReturn, invoiceNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name</label>
                  <input
                    type="text"
                    value={newReturn.customerName}
                    onChange={(e) => setNewReturn({ ...newReturn, customerName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Customer Phone</label>
                <input
                  type="text"
                  value={newReturn.customerPhone}
                  onChange={(e) => setNewReturn({ ...newReturn, customerPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={newReturn.notes}
                  onChange={(e) => setNewReturn({ ...newReturn, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  rows="2"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowReturnModal(false)} className="flex-1 py-3 border border-gray-300 rounded-lg font-medium hover:bg-gray-50">
                  Cancel
                </button>
                <button type="submit" className="flex-1 py-3 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700">
                  Record Return
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFilters && (
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Filter Options</h3>
            <button onClick={() => setShowFilters(false)} className="p-1 hover:bg-gray-100 rounded">
              <X size={20} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Product (Name - SKU)</label>
              <select
                value={filters.productId}
                onChange={(e) => handleFilterChange('productId', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">All Products</option>
                {products.map(p => (
                  <option key={p._id} value={p._id}>{p.name} {p.sku ? `- ${p.sku}` : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
              <select
                value={filters.userId}
                onChange={(e) => handleFilterChange('userId', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">All Users</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              onClick={applyFilters}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Apply Filters
            </button>
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              Clear Filters
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Stock Out</p>
              <p className="text-2xl font-bold text-red-600">{summary?.totalStockOut || 0}</p>
              <p className="text-xs text-gray-400">{summary?.countStockOut || 0} records</p>
            </div>
            <div className="bg-red-100 p-3 rounded-lg">
              <ArrowUpFromLine className="text-red-600" size={24} />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Stock In</p>
              <p className="text-2xl font-bold text-green-600">{summary?.totalStockIn || 0}</p>
              <p className="text-xs text-gray-400">{summary?.countStockIn || 0} records</p>
            </div>
            <div className="bg-green-100 p-3 rounded-lg">
              <ArrowDownToLine className="text-green-600" size={24} />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Returns</p>
              <p className="text-2xl font-bold text-orange-600">{summary?.totalReturns || 0}</p>
              <p className="text-xs text-gray-400">{summary?.countReturns || 0} records</p>
            </div>
            <div className="bg-orange-100 p-3 rounded-lg">
              <RotateCcw className="text-orange-600" size={24} />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Net Stock</p>
              <p className={`text-2xl font-bold ${((summary?.totalStockIn || 0) - (summary?.totalStockOut || 0) + (summary?.totalReturns || 0)) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {((summary?.totalStockIn || 0) - (summary?.totalStockOut || 0) + (summary?.totalReturns || 0)).toLocaleString()}
              </p>
            </div>
            <div className="bg-blue-100 p-3 rounded-lg">
              <Package className="text-blue-600" size={24} />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Showing</p>
              <p className="text-2xl font-bold text-gray-800">{currentTab.data.length}</p>
              <p className="text-xs text-gray-400">records</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-lg">
              <Calendar className="text-purple-600" size={24} />
            </div>
          </div>
        </div>
      </div>

      <div className="mb-4 flex gap-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              activeTab === tab.id 
                ? `${tab.bgColor} ${tab.color} font-semibold` 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow overflow-hidden">
        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : currentTab.data.length === 0 ? (
          <div className="text-center py-12 text-gray-500">No data available</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">#</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Product</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">SKU</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Qty</th>
                  {activeTab === 'stockout' ? (
                    <>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Invoice</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Customer</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Phone</th>
                    </>
                  ) : activeTab === 'stockin' ? (
                    <>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Supplier</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Reference</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Cost</th>
                    </>
                  ) : (
                    <>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Reason</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Invoice</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Return Ref</th>
                    </>
                  )}
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">User</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {currentTab.data.map((item, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {item.product?.name || 'Unknown'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 font-mono text-sm">
                      {item.product?.sku || '-'}
                    </td>
                    <td className={`px-4 py-3 text-right font-bold ${
                      activeTab === 'returns' ? 'text-orange-600' : 
                      activeTab === 'stockout' ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {activeTab === 'stockout' ? '-' : activeTab === 'returns' ? '+' : '+'}{item.quantity}
                    </td>
                    {activeTab === 'stockout' ? (
                      <>
                        <td className="px-4 py-3 text-gray-600">
                          <div className="flex items-center gap-1">
                            <FileText size={14} />
                            <span className="text-blue-600 font-medium">{item.invoiceNumber || item.transaction?.invoiceNumber || '-'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {item.customer?.name || '-'}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          <div className="flex items-center gap-1">
                            <Phone size={14} />
                            {item.customer?.phone || '-'}
                          </div>
                        </td>
                      </>
                    ) : activeTab === 'stockin' ? (
                      <>
                        <td className="px-4 py-3 text-gray-600">
                          <div className="flex items-center gap-1">
                            <Truck size={14} />
                            {item.supplier || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {item.reference || '-'}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          ${item.cost?.toFixed(2) || '0.00'}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-gray-600 capitalize">
                          {item.reason?.replace('_', ' ') || '-'}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {item.invoiceNumber || '-'}
                        </td>
                        <td className="px-4 py-3 text-orange-600 font-semibold">
                          {item.returnInvoice || '-'}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-3 text-gray-600">
                      <div className="flex items-center gap-1">
                        <User size={14} />
                        {item.user?.name || 'Unknown'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-sm">
                      {formatDateTime(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
