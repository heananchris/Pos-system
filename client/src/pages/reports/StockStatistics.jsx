import { useState, useEffect } from 'react';
import { reportAPI, categoryAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { formatCurrency, formatKHR, EXCHANGE_RATE } from '../../utils/helpers';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Package,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Skull,
  ArrowUpCircle,
  Search,
  Download,
  Filter,
  ChevronDown,
  X,
  BarChart3,
  FileText,
  FileSpreadsheet,
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const STATUS_TABS = [
  { key: 'all', label: 'All Items', icon: Package },
  { key: 'high', label: 'High Stock', icon: TrendingUp },
  { key: 'overstocked', label: 'Overstocked', icon: ArrowUpCircle },
  { key: 'low', label: 'Low Stock', icon: AlertTriangle },
  { key: 'out_of_stock', label: 'Out of Stock', icon: X },
  { key: 'dead_stock', label: 'Dead Stock', icon: Skull },
];

export default function StockStatistics() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [stockDistribution, setStockDistribution] = useState([]);
  const [categorySummary, setCategorySummary] = useState([]);
  const [deductionSummary, setDeductionSummary] = useState([]);
  const [items, setItems] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [overstockedItems, setOverstockedItems] = useState([]);
  const [deadStockItems, setDeadStockItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortField, setSortField] = useState('stockValue');
  const [sortDir, setSortDir] = useState('desc');
  const [deadStockDays, setDeadStockDays] = useState(90);

  useEffect(() => {
    fetchStats();
    categoryAPI.getAll().then(res => setCategories(res.data.categories || [])).catch(() => {});
  }, []);

  const fetchStats = async (days) => {
    setLoading(true);
    try {
      const params = {};
      if (days) params.days = days;
      if (categoryFilter) params.category = categoryFilter;
      const res = await reportAPI.getStockStats(params);
      const d = res.data;
      setStats(d.stats);
      setStockDistribution(d.stockDistribution || []);
      setCategorySummary(d.categorySummary || []);
      setDeductionSummary(d.deductionSummary || []);
      setItems(d.items || []);
      setLowStockItems(d.lowStockItems || []);
      setOverstockedItems(d.overstockedItems || []);
      setDeadStockItems(d.deadStockItems || []);
    } catch (error) {
      toast.error('Failed to load stock statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats(deadStockDays);
  }, [categoryFilter, deadStockDays]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const getFilteredItems = () => {
    let list = items;
    if (activeTab === 'high') list = items.filter(i => i.stockStatus === 'high');
    else if (activeTab === 'overstocked') list = overstockedItems;
    else if (activeTab === 'low') list = lowStockItems;
    else if (activeTab === 'out_of_stock') list = items.filter(i => i.stockStatus === 'out_of_stock');
    else if (activeTab === 'dead_stock') list = deadStockItems;

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(i =>
        (i.product || '').toLowerCase().includes(q) ||
        (i.sku || '').toLowerCase().includes(q)
      );
    }

    list = [...list].sort((a, b) => {
      const aVal = a[sortField] ?? 0;
      const bVal = b[sortField] ?? 0;
      if (typeof aVal === 'string') {
        return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });
    return list;
  };

  const filteredItems = getFilteredItems();

  const handleExportExcel = async () => {
    try {
      const res = await reportAPI.getStockStats({ format: 'excel', days: deadStockDays });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'stock-statistics.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
  };

  const handleExportPDF = () => {
    import('jspdf').then(({ default: jsPDF }) => {
      import('jspdf-autotable').then(() => {
        const doc = new jsPDF('l', 'mm', 'a4');
        doc.setFontSize(16);
        doc.text('Stock Statistics Report', 14, 15);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 22);

        if (stats) {
          const summaryData = [
            ['Total SKUs', stats.totalSKUs],
            ['Total Quantity', stats.totalQuantity.toLocaleString()],
            ['Total Stock Value', formatCurrency(stats.totalStockValue)],
            ['High Stock Items', stats.highStockCount],
            ['Low Stock Items', stats.lowStockCount],
            ['Out of Stock', stats.outOfStockCount],
            ['Overstocked', stats.overstockedCount],
            ['Dead Stock', stats.deadStockCount],
          ];
          doc.autoTable({
            startY: 28,
            head: [['Metric', 'Value']],
            body: summaryData,
            theme: 'grid',
            headStyles: { fillColor: [59, 130, 246] },
          });
        }

        const tableData = filteredItems.map(i => [
          i.sku,
          i.product,
          i.category,
          i.quantity,
          i.minStock,
          formatCurrency(i.stockValue),
          i.stockStatus,
        ]);

        doc.autoTable({
          startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 120,
          head: [['SKU', 'Product', 'Category', 'Qty', 'Min', 'Value', 'Status']],
          body: tableData,
          theme: 'striped',
          headStyles: { fillColor: [59, 130, 246] },
          styles: { fontSize: 8 },
        });

        doc.save('stock-statistics.pdf');
        toast.success('PDF exported');
      });
    });
  };

  const statusColor = (status) => {
    switch (status) {
      case 'out_of_stock': return 'bg-red-100 text-red-700';
      case 'low': return 'bg-amber-100 text-amber-700';
      case 'normal': return 'bg-green-100 text-green-700';
      case 'high': return 'bg-blue-100 text-blue-700';
      case 'overstocked': return 'bg-purple-100 text-purple-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const statusLabel = (status) => {
    switch (status) {
      case 'out_of_stock': return 'Out of Stock';
      case 'low': return 'Low';
      case 'normal': return 'Normal';
      case 'high': return 'High';
      case 'overstocked': return 'Overstocked';
      default: return status;
    }
  };

  const distChartData = {
    labels: stockDistribution.map(d => d.range),
    datasets: [{
      label: 'Number of SKUs',
      data: stockDistribution.map(d => d.count),
      backgroundColor: [
        '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'
      ],
      borderRadius: 6,
    }],
  };

  const distChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, title: { display: false } },
    scales: {
      y: { beginAtZero: true, ticks: { stepSize: 1 } },
      x: { grid: { display: false } },
    },
  };

  const catChartData = {
    labels: categorySummary.slice(0, 8).map(c => c.name),
    datasets: [{
      label: 'SKUs',
      data: categorySummary.slice(0, 8).map(c => c.skuCount),
      backgroundColor: [
        '#3b82f6', '#22c55e', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b', '#6366f1'
      ],
      borderWidth: 2,
    }],
  };

  const catChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right', labels: { boxWidth: 12, padding: 8 } },
    },
  };

  const SortHeader = ({ field, children }) => (
    <th
      className="px-3 py-3 text-left text-xs font-semibold text-gray-600 cursor-pointer hover:text-blue-600 select-none"
      onClick={() => handleSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {sortField === field && (
          <span className="text-blue-600">{sortDir === 'asc' ? '▲' : '▼'}</span>
        )}
      </span>
    </th>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Stock Statistics</h1>
          <p className="text-sm text-gray-500 mt-1">Inventory analysis and stock level monitoring</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
          >
            <FileSpreadsheet size={16} /> Excel
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
          >
            <FileText size={16} /> PDF
          </button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: 'Total SKUs', value: stats.totalSKUs, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Total Qty', value: stats.totalQuantity.toLocaleString(), color: 'text-indigo-600', bg: 'bg-indigo-50' },
            { label: 'Stock Value', value: formatCurrency(stats.totalStockValue), color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Avg per SKU', value: stats.avgStockPerSKU.toLocaleString(), color: 'text-cyan-600', bg: 'bg-cyan-50' },
            { label: 'High Stock', value: stats.highStockCount, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Overstocked', value: stats.overstockedCount, color: 'text-purple-600', bg: 'bg-purple-50' },
            { label: 'Low Stock', value: stats.lowStockCount, color: 'text-amber-600', bg: 'bg-amber-50' },
            { label: 'Dead Stock', value: stats.deadStockCount, color: 'text-red-600', bg: 'bg-red-50' },
          ].map((card, idx) => (
            <div key={idx} className={`${card.bg} rounded-xl p-3`}>
              <p className="text-xs text-gray-500">{card.label}</p>
              <p className={`text-lg font-bold ${card.color} mt-1`}>{card.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Stock Level Distribution</h3>
          <div className="h-64">
            <Bar data={distChartData} options={distChartOptions} />
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">SKUs by Category</h3>
          <div className="h-64">
            <Doughnut data={catChartData} options={catChartOptions} />
          </div>
        </div>
      </div>

      {deductionSummary.length > 0 && (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="px-5 py-3 border-b flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700">SKU Deduction Summary - Most Sold</h3>
            <span className="text-xs text-gray-500">{deductionSummary.length} SKUs with deductions</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">#</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">SKU</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Product</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Category</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Unit</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">Total Deducted</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">Stock In</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">Current Qty</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">Cost</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">Deduction Value</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Last Sold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {deductionSummary.map((item, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-4 py-2 text-sm text-gray-500">{idx + 1}</td>
                    <td className="px-4 py-2 text-sm font-mono text-gray-800">{item.sku || '-'}</td>
                    <td className="px-4 py-2 text-sm font-medium text-gray-800 max-w-[200px] truncate">{item.product}</td>
                    <td className="px-4 py-2 text-sm text-gray-600">{item.category}</td>
                    <td className="px-4 py-2 text-sm text-gray-600">{item.unit || '-'}</td>
                    <td className="px-4 py-2 text-sm text-right font-bold text-red-600">{item.totalDeducted.toLocaleString()}</td>
                    <td className="px-4 py-2 text-sm text-right text-green-600">{item.totalIn.toLocaleString()}</td>
                    <td className="px-4 py-2 text-sm text-right font-medium">{item.quantity.toLocaleString()}</td>
                    <td className="px-4 py-2 text-sm text-right text-gray-600">{formatCurrency(item.cost)}</td>
                    <td className="px-4 py-2 text-sm text-right font-medium">{formatCurrency(item.deductionValue)}</td>
                    <td className="px-4 py-2 text-sm text-gray-600">
                      {item.lastOut ? new Date(item.lastOut).toLocaleDateString('en-GB') : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-2 border-b">
          {STATUS_TABS.map(tab => {
            const Icon = tab.icon;
            const count = tab.key === 'all' ? items.length
              : tab.key === 'high' ? items.filter(i => i.stockStatus === 'high').length
              : tab.key === 'overstocked' ? overstockedItems.length
              : tab.key === 'low' ? lowStockItems.length
              : tab.key === 'out_of_stock' ? items.filter(i => i.stockStatus === 'out_of_stock').length
              : deadStockItems.length;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Icon size={14} />
                {tab.label}
                <span className={`ml-1 text-xs px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.key ? 'bg-blue-500' : 'bg-gray-200'
                }`}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b bg-gray-50">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or SKU..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
          {activeTab === 'dead_stock' && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500">No movement for</label>
              <select
                value={deadStockDays}
                onChange={(e) => setDeadStockDays(Number(e.target.value))}
                className="appearance-none px-2 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value={30}>30 days</option>
                <option value={60}>60 days</option>
                <option value={90}>90 days</option>
                <option value={180}>180 days</option>
                <option value={365}>365 days</option>
              </select>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <SortHeader field="sku">SKU</SortHeader>
                <SortHeader field="product">Product</SortHeader>
                <SortHeader field="category">Category</SortHeader>
                <SortHeader field="unit">Unit</SortHeader>
                <SortHeader field="quantity">Qty</SortHeader>
                <SortHeader field="minStock">Min</SortHeader>
                <SortHeader field="cost">Cost</SortHeader>
                <SortHeader field="price">Price</SortHeader>
                <SortHeader field="stockValue">Stock Value</SortHeader>
                <SortHeader field="turnover">Turnover</SortHeader>
                <th className="px-3 py-3 text-center text-xs font-semibold text-gray-600">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-gray-500">
                    No items found
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-3 py-2 text-sm text-gray-600">{item.sku || '-'}</td>
                    <td className="px-3 py-2 text-sm font-medium text-gray-800 max-w-[200px] truncate">{item.product}</td>
                    <td className="px-3 py-2 text-sm text-gray-600">{item.category}</td>
                    <td className="px-3 py-2 text-sm text-gray-600">{item.unit || '-'}</td>
                    <td className={`px-3 py-2 text-sm font-medium text-right ${
                      item.stockStatus === 'out_of_stock' ? 'text-red-600 font-bold' :
                      item.stockStatus === 'low' ? 'text-amber-600 font-bold' : ''
                    }`}>
                      {item.quantity.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-sm text-right text-gray-600">{item.minStock}</td>
                    <td className="px-3 py-2 text-sm text-right text-gray-600">{formatCurrency(item.cost)}</td>
                    <td className="px-3 py-2 text-sm text-right text-gray-600">{formatCurrency(item.price)}</td>
                    <td className="px-3 py-2 text-sm text-right font-medium">{formatCurrency(item.stockValue)}</td>
                    <td className="px-3 py-2 text-sm text-right text-gray-600">{item.turnover}</td>
                    <td className="px-3 py-2 text-center">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusColor(item.stockStatus)}`}>
                        {statusLabel(item.stockStatus)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t bg-gray-50 text-sm text-gray-500">
          Showing {filteredItems.length} of {items.length} items
        </div>
      </div>
    </div>
  );
}
