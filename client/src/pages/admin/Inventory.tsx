import { useEffect, useState } from 'react';
import { Plus, Search, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { inventoryAPI, productAPI } from '../../services/api';
import type { Inventory, Product, Pagination } from '../../types';

export default function InventoryPage() {
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'in' | 'out'>('in');
  const [formData, setFormData] = useState({ product: '', quantity: 1, unitCost: 0, reference: '', notes: '' });

  const fetchInventory = async (page = 1) => {
    setLoading(true);
    try {
      const res = await inventoryAPI.getInventory({ type: type || undefined, page, limit: 20 });
      setInventory(res.data.inventory);
      setPagination(res.data.pagination);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await productAPI.getProducts({ limit: 100 });
      setProducts(res.data.products);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchInventory();
    fetchProducts();
  }, [type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (modalType === 'in') {
        await inventoryAPI.createStockIn(formData);
      } else {
        await inventoryAPI.createStockOut(formData);
      }
      setShowModal(false);
      setFormData({ product: '', quantity: 1, unitCost: 0, reference: '', notes: '' });
      fetchInventory();
    } catch (err) {
      console.error(err);
    }
  };

  const selectedProduct = products.find(p => p._id === formData.product);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Inventory</h1>
        <div className="flex gap-2">
          <button onClick={() => { setModalType('in'); setShowModal(true); }} className="bg-green-500 text-white px-4 py-2 rounded-lg flex items-center gap-2">
            <ArrowDownCircle size={20} /> Stock In
          </button>
          <button onClick={() => { setModalType('out'); setShowModal(true); }} className="bg-red-500 text-white px-4 py-2 rounded-lg flex items-center gap-2">
            <ArrowUpCircle size={20} /> Stock Out
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="flex gap-4">
          <button onClick={() => setType('')} className={`px-4 py-2 rounded-lg ${!type ? 'bg-blue-500 text-white' : 'bg-gray-100'}`}>All</button>
          <button onClick={() => setType('in')} className={`px-4 py-2 rounded-lg ${type === 'in' ? 'bg-green-500 text-white' : 'bg-gray-100'}`}>Stock In</button>
          <button onClick={() => setType('out')} className={`px-4 py-2 rounded-lg ${type === 'out' ? 'bg-red-500 text-white' : 'bg-gray-100'}`}>Stock Out</button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Date</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Type</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Product</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Quantity</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Unit Cost</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">Reference</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">By</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center">Loading...</td></tr>
            ) : inventory.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center">No inventory records</td></tr>
            ) : inventory.map(item => (
              <tr key={item._id} className="border-t hover:bg-gray-50">
                <td className="px-4 py-3">{new Date(item.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-xs ${item.type === 'in' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {item.type.toUpperCase()}
                  </span>
                </td>
                <td className="px-4 py-3">{typeof item.product === 'object' ? item.product.name : '-'}</td>
                <td className="px-4 py-3">{item.quantity}</td>
                <td className="px-4 py-3">${item.unitCost.toFixed(2)}</td>
                <td className="px-4 py-3">{item.reference || '-'}</td>
                <td className="px-4 py-3">{typeof item.createdBy === 'object' ? (item.createdBy as unknown as { username: string }).username : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">{modalType === 'in' ? 'Stock In' : 'Stock Out'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Product *</label>
                  <select value={formData.product} onChange={(e) => { setFormData({ ...formData, product: e.target.value, unitCost: selectedProduct?.costPrice || 0 }); }} className="w-full border rounded-lg px-3 py-2" required>
                    <option value="">Select</option>
                    {products.map(p => <option key={p._id} value={p._id}>{p.name} (Stock: {p.quantity})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Quantity *</label>
                  <input type="number" min="1" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })} className="w-full border rounded-lg px-3 py-2" required />
                </div>
                {modalType === 'in' && (
                  <div>
                    <label className="block text-sm font-medium mb-1">Unit Cost</label>
                    <input type="number" step="0.01" value={formData.unitCost} onChange={(e) => setFormData({ ...formData, unitCost: Number(e.target.value) })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium mb-1">Reference</label>
                  <input type="text" value={formData.reference} onChange={(e) => setFormData({ ...formData, reference: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Notes</label>
                  <input type="text" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>
              <div className="flex gap-4 mt-6">
                <button type="submit" className={`${modalType === 'in' ? 'bg-green' : 'bg-red'}-500 text-white px-6 py-2 rounded-lg`}>
                  {modalType === 'in' ? 'Stock In' : 'Stock Out'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="px-6 py-2 border rounded-lg">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}