import { useState, useEffect } from 'react';
import { inventoryAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { Search, AlertTriangle, Package, Eye, X } from 'lucide-react';
import { formatCurrency, formatKHR, EXCHANGE_RATE } from '../../utils/helpers';

export default function Inventory() {
  const [inventory, setInventory] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewingImage, setViewingImage] = useState(null);

  useEffect(() => {
    fetchInventory();
    fetchLowStock();
  }, []);

  const fetchInventory = async () => {
    try {
      const res = await inventoryAPI.getAll();
      setInventory(res.data.inventory || []);
    } catch (error) {
      toast.error('Failed to fetch inventory');
    } finally {
      setLoading(false);
    }
  };

  const fetchLowStock = async () => {
    try {
      const res = await inventoryAPI.getLowStock();
      setLowStock(res.data.lowStockItems || []);
    } catch (error) {
      console.error('Failed to fetch low stock:', error);
    }
  };

  const filteredInventory = inventory.filter(item => 
    (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (item.sku || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Inventory</h1>
        {lowStock.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-700 rounded-lg">
            <AlertTriangle size={20} />
            {lowStock.length} Low Stock Items
          </div>
        )}
      </div>

      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inventory..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Product</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">SKU</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Category</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Price</th>
                  {/* <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Cost</th> */}
                  {/* <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Min Stock</th> */}
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">Quantity</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredInventory.map(item => (
                  <tr key={item._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div 
                          onClick={() => item.image && setViewingImage(item.image)}
                          className={`w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-400 transition-all ${item.image ? '' : 'cursor-default'}`}
                        >
                          {item.image ? (
                            <img src={item.image} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <Package className="text-gray-400" size={24} />
                          )}
                        </div>
                        <span className="font-medium text-gray-800">{item.name}</span>
                        {item.image && (
                          <Eye size={16} className="text-gray-400" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{item.sku || '-'}</td>
                    <td className="px-4 py-3 text-gray-600">{item.category?.name || '-'}</td>
                    <td className="px-4 py-3 text-right font-medium">
                      <div className='flex flex-col'>
                        <span>{formatCurrency(item.price)}</span>
                     

                      <span className="text-xs text-gray-400 ml-1"><span className='text-lg '>៛</span>({formatKHR(item.price * EXCHANGE_RATE)})</span>
                      </div>
                    </td>
                    {/* <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(item.cost)}</td> */}
                    {/* <td className="px-4 py-3 text-right text-gray-600">{item.minStock}</td> */}
                    <td className="px-4 py-3 text-right">
                      <span className={`font-medium ${item.quantity < (item.minStock || 300) ? 'text-red-500 font-bold' : ''}`}>
                        {item.quantity} pcs
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {item.quantity < (item.minStock || 300) ? (
                        <span className="px-3 py-1 rounded-full text-xs bg-red-100 text-red-700 flex items-center gap-1 w-fit mx-auto font-semibold">
                          <AlertTriangle size={12} /> Low
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                          OK
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewingImage && (
        <div 
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          onClick={() => setViewingImage(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh]">
            <button 
              onClick={() => setViewingImage(null)}
              className="absolute -top-10 right-0 text-white hover:text-gray-300 flex items-center gap-1"
            >
              <X size={20} /> Close
            </button>
            <img 
              src={viewingImage} 
              alt="Product" 
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}
