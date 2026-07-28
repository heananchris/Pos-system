import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { reportAPI } from "../services/api";
import { formatCurrency } from "../utils/helpers";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";
import {
  DollarSign,
  ShoppingCart,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Package,
  AlertCircle,
} from "lucide-react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
);

const roleLabels = {
  admin: "Admin",
  manager: "General Manager",
  accounting: "Accounting",
  purchase: "Purchase",
  warehouse: "Warehouse",
  sale: "Sale",
};

export default function Dashboard() {
  const { user } = useSelector((state) => state.auth);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dailyData, setDailyData] = useState([]);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await reportAPI.getDashboard();
      setStats(res.data.stats);

      const dailyRes = await reportAPI.getDaily({ days: 7 });
      setDailyData(dailyRes.data.dailySummary || []);
    } catch (error) {
      console.error("Failed to fetch dashboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const chartData = {
    labels: dailyData.map((d) => d._id),
    datasets: [
      {
        label: "Sales",
        data: dailyData.map((d) => d.totalSales),
        borderColor: "rgb(59, 130, 246)",
        backgroundColor: "rgba(59, 130, 246, 0.1)",
        fill: true,
        tension: 0.3,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { x: { display: false }, y: { display: false } },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">Loading...</div>
    );
  }

  const statCards = [
    {
      label: "Today's Sales",
      value: formatCurrency(stats?.todaySales),
      icon: DollarSign,
      color: "bg-green-500",
      bgColor: "bg-green-50",
    },
    {
      label: "Today's Transactions",
      value: stats?.todayTransactions || 0,
      icon: ShoppingCart,
      color: "bg-blue-500",
      bgColor: "bg-blue-50",
    },
    {
      label: "Low Stock Alert",
      value: stats?.lowStockCount || 0,
      icon: AlertTriangle,
      color: "bg-red-500",
      bgColor: "bg-red-50",
      link: "/inventory",
    },
    {
      label: "Total Products",
      value: stats?.totalProducts || 0,
      icon: Package,
      color: "bg-purple-500",
      bgColor: "bg-purple-50",
      link: "/products",
    },
  ];

  return (
    <div>
      {/* <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Welcome, {user?.username}
        </h1>
        <p className="text-gray-500">{roleLabels[user?.role] || "Staff"}</p>
      </div> */}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat, index) => (
          <Link
            key={index}
            to={stat.link || "#"}
            className="bg-white rounded-xl shadow hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between p-6">
              <div>
                <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-800">{stat.value}</p>
              </div>
              <div className={`${stat.bgColor} p-3 rounded-lg`}>
                <stat.icon className={`${stat.color} text-white`} size={24} />
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow">
          <div className="p-6 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800">
                Recent Transactions
              </h3>
              <Link
                to="/sales"
                className="text-blue-600 hover:text-blue-700 flex items-center gap-1 text-sm"
              >
                View All <ArrowRight size={16} />
              </Link>
            </div>
          </div>
          <div className="p-6">
            {stats?.recentTransactions?.length > 0 ? (
              <div className="space-y-3">
                {stats.recentTransactions.map((tx) => (
                  <div
                    key={tx._id}
                    className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
                  >
                    <div>
                      <p className="font-medium text-gray-800">
                        {tx.invoiceNumber}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatDate(tx.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-800">
                        {formatCurrency(tx.total)}
                      </p>
                      <p className="text-sm text-gray-500 capitalize">
                        {tx.paymentMethod}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">
                No transactions yet
              </p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow">
          <div className="p-6 border-b border-gray-100">
            <h3 className="text-lg font-semibold text-gray-800">7-Day Trend</h3>
          </div>
          <div className="p-6">
            {dailyData.length > 0 ? (
              <div className="h-40">
                <Line data={chartData} options={chartOptions} />
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">No data yet</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            Quick Actions
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <Link
              to="/pos"
              className="flex flex-col items-center justify-center p-6 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors"
            >
              <ShoppingCart className="text-blue-600 mb-2" size={32} />
              <span className="font-medium text-blue-700">New Sale</span>
            </Link>
            <Link
              to="/stock-in"
              className="flex flex-col items-center justify-center p-6 bg-green-50 rounded-xl hover:bg-green-100 transition-colors"
            >
              <TrendingUp className="text-green-600 mb-2" size={32} />
              <span className="font-medium text-green-700">Stock In</span>
            </Link>
            <Link
              to="/products"
              className="flex flex-col items-center justify-center p-6 bg-purple-50 rounded-xl hover:bg-purple-100 transition-colors"
            >
              <Package className="text-purple-600 mb-2" size={32} />
              <span className="font-medium text-purple-700">Products</span>
            </Link>
            <Link
              to="/reports"
              className="flex flex-col items-center justify-center p-6 bg-amber-50 rounded-xl hover:bg-amber-100 transition-colors"
            >
              <TrendingUp className="text-amber-600 mb-2" size={32} />
              <span className="font-medium text-amber-700">Reports</span>
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-red-600 flex items-center gap-2">
              <AlertCircle size={20} />
              Low Stock Alert ({stats?.lowStockCount || 0} items)
            </h3>
            <Link
              to="/inventory"
              className="text-blue-600 hover:text-blue-700 flex items-center gap-1 text-sm"
            >
              View All <ArrowRight size={16} />
            </Link>
          </div>
          {stats?.lowStockItems?.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {stats.lowStockItems.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-100"
                >
                  <div>
                    <p className="font-medium text-gray-800">
                      {item.product?.name || "Unknown"}
                    </p>
                    <p className="text-xs text-gray-500 font-mono">
                      SKU: {item.sku || "N/A"} | Min: {item.minStock || 300}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-red-600">
                      {item.quantity} pcs
                    </p>
                    <p className="text-xs text-red-400">Need restock</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">
              All stock levels are healthy
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
