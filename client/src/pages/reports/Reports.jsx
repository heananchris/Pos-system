import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { reportAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../utils/helpers';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { 
  DollarSign, 
  TrendingUp, 
  BarChart3, 
  Package, 
  CreditCard, 
  Users, 
  User,
  Calendar,
  Clock,
  ChevronDown
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

export default function Reports() {
  const user = useSelector(state => state.auth.user);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [quickFilter, setQuickFilter] = useState('all');
  const [salesSummary, setSalesSummary] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [profit, setProfit] = useState(null);
  const [dailySummary, setDailySummary] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [cashierData, setCashierData] = useState([]);
  const [customerData, setCustomerData] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');

  const canViewAllReports = ['admin', 'manager', 'accounting', 'sale'].includes(user?.role);

  useEffect(() => {
    fetchReports();
  }, []);

  const getDateRange = () => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    switch (quickFilter) {
      case 'today':
        return { startDate: todayStr, endDate: todayStr };
      case 'week': {
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - 7);
        return { startDate: weekStart.toISOString().split('T')[0], endDate: todayStr };
      }
      case 'month': {
        const monthStart = new Date(today);
        monthStart.setMonth(today.getMonth() - 1);
        return { startDate: monthStart.toISOString().split('T')[0], endDate: todayStr };
      }
      case 'year': {
        const yearStart = new Date(today);
        yearStart.setFullYear(today.getFullYear() - 1);
        return { startDate: yearStart.toISOString().split('T')[0], endDate: todayStr };
      }
      default:
        return { startDate: dateRange.startDate, endDate: dateRange.endDate };
    }
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = getDateRange();
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [summaryRes, productsRes, profitRes, dailyRes, paymentRes, hourlyRes, cashierRes, customerRes] = await Promise.all([
        reportAPI.getSalesSummary(params),
        reportAPI.getTopProducts({ ...params, limit: 10 }),
        reportAPI.getProfit(params),
        reportAPI.getDaily(params),
        reportAPI.getPaymentMethods(params),
        reportAPI.getHourly(params),
        reportAPI.getCashiers(params),
        reportAPI.getCustomerReport(params)
      ]);

      setSalesSummary(summaryRes.data.summary);
      setTopProducts(productsRes.data.topProducts || []);
      setProfit(profitRes.data.profit);
      setDailySummary(dailyRes.data.dailySummary || []);
      setPaymentMethods(paymentRes.data.paymentMethods || []);
      setHourlyData(hourlyRes.data.hourlyData || []);
      setCashierData(cashierRes.data.cashierData || []);
      setCustomerData(customerRes.data.customerData || []);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
      toast.error(error.response?.data?.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const handleDateFilter = (e) => {
    e.preventDefault();
    setQuickFilter('custom');
    fetchReports();
  };

  const today = new Date().toISOString().split('T')[0];

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'hourly', label: 'Hourly', icon: Clock },
    { id: 'cashiers', label: 'Cashiers', icon: Users },
    { id: 'customers', label: 'Customers', icon: User },
  ];

  const salesChartData = {
    labels: dailySummary.map(d => d._id),
    datasets: [{
      label: 'Sales',
      data: dailySummary.map(d => d.totalSales),
      borderColor: 'rgb(59, 130, 246)',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      fill: true,
      tension: 0.3,
    }],
  };

  const salesChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true } },
  };

  const topProductsChartData = {
    labels: topProducts.slice(0, 5).map(p => p.name),
    datasets: [{
      label: 'Quantity Sold',
      data: topProducts.slice(0, 5).map(p => p.totalQuantity),
      backgroundColor: ['rgba(59, 130, 246, 0.8)', 'rgba(34, 197, 94, 0.8)', 'rgba(249, 115, 22, 0.8)', 'rgba(168, 85, 247, 0.8)', 'rgba(236, 72, 153, 0.8)'],
      borderWidth: 0,
    }],
  };

  const topProductsChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: { legend: { display: false } },
    scales: { x: { beginAtZero: true } },
  };

  const paymentChartData = {
    labels: paymentMethods.map(p => p._id || 'Unknown'),
    datasets: [{
      data: paymentMethods.map(p => p.total),
      backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(59, 130, 246, 0.8)', 'rgba(168, 85, 247, 0.8)', 'rgba(249, 115, 22, 0.8)'],
      borderWidth: 0,
    }],
  };

  const hourlyChartData = {
    labels: hourlyData.map(h => h.label),
    datasets: [{
      label: 'Sales',
      data: hourlyData.map(h => h.total),
      backgroundColor: 'rgba(59, 130, 246, 0.6)',
      borderWidth: 0,
    }],
  };

  const hourlyChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true } },
  };

  const cashierChartData = {
    labels: cashierData.map(c => c.cashierName),
    datasets: [{
      label: 'Total Sales',
      data: cashierData.map(c => c.total),
      backgroundColor: 'rgba(34, 197, 94, 0.8)',
      borderWidth: 0,
    }],
  };

  const cashierChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: { legend: { display: false } },
    scales: { x: { beginAtZero: true } },
  };

  const getPaymentMethodLabel = (method) => {
    const labels = {
      cash: 'Cash',
      acelida: 'ACELIDA',
      aba: 'ABA Bank',
      wing: 'Wing Bank',
      card: 'Card'
    };
    return labels[method] || method;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Reports</h1>
      </div>

      <div className="mb-6 bg-white rounded-xl shadow p-4">
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { id: 'all', label: 'All Time' },
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'year', label: 'This Year' },
          ].map(filter => (
            <button
              key={filter.id}
              onClick={() => { setQuickFilter(filter.id); fetchReports(); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                quickFilter === filter.id 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        
        <form onSubmit={handleDateFilter} className="flex gap-4 items-end">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Start Date</label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => { setDateRange({...dateRange, startDate: e.target.value}); setQuickFilter('custom'); }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              max={today}
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">End Date</label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => { setDateRange({...dateRange, endDate: e.target.value}); setQuickFilter('custom'); }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              max={today}
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">
            Apply Filter
          </button>
        </form>
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition-colors ${
              activeTab === tab.id 
                ? 'bg-blue-600 text-white' 
                : 'bg-white text-gray-700 hover:bg-gray-100'
            }`}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : (
        <>
          {!canViewAllReports && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
              Showing only your sales data. Contact admin to view all reports.
            </div>
          )}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="bg-white rounded-xl shadow p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500 mb-1">Total Sales</p>
                      <p className="text-2xl font-bold text-gray-800">{formatCurrency(salesSummary?.totalSales)}</p>
                    </div>
                    <div className="bg-green-100 p-3 rounded-lg">
                      <DollarSign className="text-green-600" size={24} />
                    </div>
                  </div>
                </div>
                
                <div className="bg-white rounded-xl shadow p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500 mb-1">Transactions</p>
                      <p className="text-2xl font-bold text-gray-800">{salesSummary?.transactionCount || 0}</p>
                    </div>
                    <div className="bg-blue-100 p-3 rounded-lg">
                      <BarChart3 className="text-blue-600" size={24} />
                    </div>
                  </div>
                </div>
                
                <div className="bg-white rounded-xl shadow p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500 mb-1">Average Sale</p>
                      <p className="text-2xl font-bold text-gray-800">{formatCurrency(salesSummary?.averageSale)}</p>
                    </div>
                    <div className="bg-purple-100 p-3 rounded-lg">
                      <TrendingUp className="text-purple-600" size={24} />
                    </div>
                  </div>
                </div>
                
                <div className="bg-white rounded-xl shadow p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500 mb-1">Profit</p>
                      <p className="text-2xl font-bold text-green-600">{formatCurrency(profit?.profit)}</p>
                      <p className="text-xs text-gray-500">{profit?.margin}% margin</p>
                    </div>
                    <div className="bg-green-100 p-3 rounded-lg">
                      <DollarSign className="text-green-600" size={24} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <Package size={20} />
                    Top Selling Products
                  </h3>
                  {topProducts.length > 0 ? (
                    <div className="h-80">
                      <Bar data={topProductsChartData} options={topProductsChartOptions} />
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-8">No data available</p>
                  )}
                </div>

                <div className="bg-white rounded-xl shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <TrendingUp size={20} />
                    Daily Sales Trend
                  </h3>
                  {dailySummary.length > 0 ? (
                    <div className="h-80">
                      <Line data={salesChartData} options={salesChartOptions} />
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-8">No data available</p>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === 'products' && (
            <div className="bg-white rounded-xl shadow p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Top Selling Products</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">#</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Product</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">SKU</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Qty Sold</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Revenue</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Cost</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {topProducts.map((product, idx) => (
                      <tr key={product._id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-600">{idx + 1}</td>
                        <td className="px-4 py-3 font-medium text-gray-800">{product.name}</td>
                        <td className="px-4 py-3 text-gray-600 text-right font-mono">{product.sku || '-'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-blue-600">{product.totalQuantity}</td>
                        <td className="px-4 py-3 text-right text-green-600">{formatCurrency(product.totalRevenue)}</td>
                        <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(product.totalCost)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-purple-600">{formatCurrency(product.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {topProducts.length === 0 && (
                  <p className="text-center py-8 text-gray-500">No product data available</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Payment Methods</h3>
                {paymentMethods.length > 0 ? (
                  <div className="h-64">
                    <Doughnut data={paymentChartData} />
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No payment data</p>
                )}
              </div>
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Payment Breakdown</h3>
                <div className="space-y-3">
                  {paymentMethods.map((method, idx) => (
                    <div key={method._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(59, 130, 246, 0.8)', 'rgba(168, 85, 247, 0.8)', 'rgba(249, 115, 22, 0.8)'][idx % 4] }}
                        />
                        <span className="font-medium text-gray-800">{getPaymentMethodLabel(method._id)}</span>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-600">{formatCurrency(method.total)}</p>
                        <p className="text-xs text-gray-500">{method.count} transactions</p>
                      </div>
                    </div>
                  ))}
                </div>
                {paymentMethods.length === 0 && (
                  <p className="text-center py-8 text-gray-500">No payment data</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'hourly' && (
            <div className="bg-white rounded-xl shadow p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Sales by Hour</h3>
              {hourlyData.some(h => h.total > 0) ? (
                <div className="h-80">
                  <Bar data={hourlyChartData} options={hourlyChartOptions} />
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">No hourly data available</p>
              )}
            </div>
          )}

          {activeTab === 'cashiers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Cashier Performance</h3>
                {cashierData.length > 0 ? (
                  <div className="h-80">
                    <Bar data={cashierChartData} options={cashierChartOptions} />
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No cashier data</p>
                )}
              </div>
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Cashier Details</h3>
                <div className="space-y-3">
                  {cashierData.map((cashier, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <Users className="text-blue-600" size={20} />
                        </div>
                        <div>
                          <span className="font-medium text-gray-800">{cashier?.cashierName}</span>
                          {cashier.cashierRole && (
                            <span className="ml-2 text-xs text-gray-400 capitalize">({cashier.cashierRole})</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-600">{formatCurrency(cashier.total)}</p>
                        <p className="text-xs text-gray-500">{cashier.count} transactions</p>
                      </div>
                    </div>
                  ))}
                </div>
                {cashierData.length === 0 && (
                  <p className="text-center py-8 text-gray-500">No cashier data</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'customers' && (
            <div className="bg-white rounded-xl shadow p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Top Customers</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">#</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Customer</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Phone</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Orders</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {customerData.map((customer, idx) => (
                      <tr key={customer.customerId} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-600">{idx + 1}</td>
                        <td className="px-4 py-3 font-medium text-gray-800">{customer.customerName || 'Unknown'}</td>
                        <td className="px-4 py-3 text-gray-600">{customer.customerPhone || '-'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-blue-600">{customer.count}</td>
                        <td className="px-4 py-3 text-right font-bold text-green-600">{formatCurrency(customer.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {customerData.length === 0 && (
                  <p className="text-center py-8 text-gray-500">No customer data</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
