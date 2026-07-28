import { useEffect, useState } from 'react';
import { DollarSign, ShoppingCart, Package, AlertTriangle } from 'lucide-react';
import { reportAPI } from '../../services/api';
import type { DashboardSummary } from '../../types';

export default function Dashboard() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await reportAPI.getDashboard();
        setData(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  const stats = [
    { label: 'Today Sales', value: `$${data?.todaySales.toFixed(2) || 0}`, icon: DollarSign, color: 'bg-green-500' },
    { label: 'Transactions', value: data?.todayTransactions || 0, icon: ShoppingCart, color: 'bg-blue-500' },
    { label: 'Products', value: data?.totalProducts || 0, icon: Package, color: 'bg-purple-500' },
    { label: 'Low Stock', value: data?.lowStockProducts || 0, icon: AlertTriangle, color: 'bg-red-500' },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div key={index} className="bg-white p-6 rounded-lg shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">{stat.label}</p>
                  <p className="text-2xl font-bold mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="text-white" size={24} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}