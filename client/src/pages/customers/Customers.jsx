import { useState, useEffect } from 'react';
import { customerAPI, salesAPI, authAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { Search, Plus, User, Phone, DollarSign, Calendar, X, ChevronDown, Edit2 } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../../utils/helpers';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', staffRef: '' });
  const [submitting, setSubmitting] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [editStaffValue, setEditStaffValue] = useState('');

  useEffect(() => {
    fetchCustomers();
    fetchStaff();
  }, []);

  const fetchCustomers = async (searchTerm = '') => {
    try {
      setLoading(true);
      const params = searchTerm ? { search: searchTerm } : {};
      const res = await customerAPI.getAll(params);
      setCustomers(res.data.customers || []);
    } catch (error) {
      toast.error('Failed to fetch customers');
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async () => {
    try {
      const res = await authAPI.getUsers();
      setStaffList(res.data.users || []);
    } catch (error) {
      console.error('Failed to fetch staff');
    }
  };

  const handleSearch = (e) => {
    const value = e.target.value;
    setSearch(value);
    fetchCustomers(value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) {
      toast.error('Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      await customerAPI.create(formData);
      toast.success('Customer created successfully');
      setShowModal(false);
      setFormData({ name: '', phone: '', staffRef: '' });
      fetchCustomers(search);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create customer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditStaff = async (customer) => {
    try {
      await customerAPI.update(customer._id, { staffRef: editStaffValue });
      toast.success('Staff reference updated');
      setEditingStaff(null);
      setEditStaffValue('');
      fetchCustomers(search);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update staff reference');
    }
  };

  const viewCustomerDetails = async (customer) => {
    setSelectedCustomer(customer);
    setLoadingOrders(true);
    try {
      const res = await salesAPI.getAll({ customerId: customer._id });
      setCustomerOrders(res.data.transactions || []);
    } catch (error) {
      toast.error('Failed to fetch order history');
      setCustomerOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  const toggleOrderExpand = (orderId) => {
    setExpandedOrder(expandedOrder === orderId ? null : orderId);
  };

  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone.includes(search) ||
    (c.staffRef && c.staffRef.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Clients</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
          Add Client
        </button>
      </div>

      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            value={search}
            onChange={handleSearch}
            placeholder="Search by name, phone, or staff..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : filteredCustomers.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          {search ? 'No customers match your search' : 'No customers yet'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map(customer => (
            <div
              key={customer._id}
              className="bg-white rounded-xl shadow p-6 cursor-pointer hover:shadow-lg transition-shadow"
              onClick={() => viewCustomerDetails(customer)}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <User className="text-blue-600" size={24} />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800">{customer.name}</h3>
                  <div className="flex items-center gap-1 text-gray-500 text-sm mt-1">
                    <Phone size={14} />
                    {customer.phone}
                  </div>
                </div>
              </div>

              {customer.staffRef && (
                <div className="mt-3 flex items-center gap-1 text-xs">
                  <span className="text-gray-500">Staff Ref:</span>
                  <span className="text-blue-600 font-medium">@{customer.staffRef}</span>
                </div>
              )}

              <div className="mt-3 pt-3 border-t border-gray-100 flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingStaff(customer._id);
                    setEditStaffValue(customer.staffRef || '');
                  }}
                  className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded"
                >
                  <Edit2 size={12} /> Edit Staff Ref
                </button>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500">Total Spent</p>
                  <p className="font-semibold text-green-600 flex items-center gap-1">
                    <DollarSign size={14} />
                    {formatCurrency(customer.totalSpent)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Visits</p>
                  <p className="font-semibold text-gray-800">{customer.totalTransactions}</p>
                </div>
              </div>

              {customer.lastVisit && (
                <div className="mt-2 flex items-center gap-1 text-xs text-gray-400">
                  <Calendar size={12} />
                  Last visit: {formatDateTime(customer.lastVisit)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-800">Add Client</h2>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Staff Reference</label>
                <select
                  value={formData.staffRef}
                  onChange={(e) => setFormData({...formData, staffRef: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">-- Select staff --</option>
                  {staffList.map(s => (
                    <option key={s._id} value={s.username}>{s.username}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 border border-gray-300 rounded-lg font-medium hover:bg-gray-50">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50">
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingStaff && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-sm">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-800">Edit Staff Reference</h2>
              <button onClick={() => { setEditingStaff(null); setEditStaffValue(''); }} className="p-1 hover:bg-gray-100 rounded">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Staff Reference</label>
                <select
                  value={editStaffValue}
                  onChange={(e) => setEditStaffValue(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">-- None --</option>
                  {staffList.map(s => (
                    <option key={s._id} value={s.username}>{s.username}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => { setEditingStaff(null); setEditStaffValue(''); }} className="flex-1 py-3 border border-gray-300 rounded-lg font-medium hover:bg-gray-50">
                  Cancel
                </button>
                <button onClick={() => handleEditStaff(staffList.find(c => c._id === editingStaff) || { _id: editingStaff })} className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700">
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedCustomer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-gray-800">{selectedCustomer.name}</h2>
                <p className="text-gray-500 text-sm flex items-center gap-1 mt-1">
                  <Phone size={14} /> {selectedCustomer.phone}
                </p>
                {selectedCustomer.staffRef && (
                  <p className="text-xs text-blue-600 mt-1">Staff Ref: @{selectedCustomer.staffRef}</p>
                )}
              </div>
              <button onClick={() => { setSelectedCustomer(null); setCustomerOrders([]); }} className="p-1 hover:bg-gray-100 rounded">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 bg-gray-50 border-b border-gray-200">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="bg-white p-4 rounded-lg shadow">
                  <p className="text-gray-500 text-sm">Total Spent</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(selectedCustomer.totalSpent)}</p>
                </div>
                <div className="bg-white p-4 rounded-lg shadow">
                  <p className="text-gray-500 text-sm">Total Orders</p>
                  <p className="text-2xl font-bold text-blue-600">{selectedCustomer.totalTransactions}</p>
                </div>
                <div className="bg-white p-4 rounded-lg shadow">
                  <p className="text-gray-500 text-sm">Last Visit</p>
                  <p className="text-lg font-semibold text-gray-800">{selectedCustomer.lastVisit ? formatDateTime(selectedCustomer.lastVisit) : 'N/A'}</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <h3 className="font-semibold text-gray-800 mb-4">Order History</h3>
              {loadingOrders ? (
                <div className="text-center py-8">Loading orders...</div>
              ) : customerOrders.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No orders yet</div>
              ) : (
                <div className="space-y-3">
                  {customerOrders.map((order) => (
                    <div key={order._id} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                      <div
                        className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                        onClick={() => toggleOrderExpand(order._id)}
                      >
                        <div>
                          <p className="font-semibold text-gray-800">{order.invoiceNumber}</p>
                          <p className="text-sm text-gray-500 flex items-center gap-1">
                            <Calendar size={12} /> {formatDateTime(order.createdAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-green-600">{formatCurrency(order.total)}</p>
                          <p className="text-xs text-gray-500 capitalize">{order.paymentMethod}</p>
                        </div>
                        <ChevronDown
                          size={20}
                          className={`text-gray-400 transition-transform ${expandedOrder === order._id ? 'rotate-180' : ''}`}
                        />
                      </div>
                      
                      {expandedOrder === order._id && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <table className="w-full">
                            <thead>
                              <tr className="text-left text-sm text-gray-500">
                                <th className="pb-2">Item</th>
                                <th className="pb-2 text-center">Qty</th>
                                <th className="pb-2 text-right">Price</th>
                                <th className="pb-2 text-right">Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {order.items.map((item, idx) => (
                                <tr key={idx} className="text-sm">
                                  <td className="py-1">{item.name}</td>
                                  <td className="py-1 text-center">{item.quantity}</td>
                                  <td className="py-1 text-right">{formatCurrency(item.price)}</td>
                                  <td className="py-1 text-right">{formatCurrency(item.total)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="mt-3 pt-3 border-t border-gray-200 space-y-1">
                            <div className="flex justify-between text-sm">
                              <span>Subtotal</span>
                              <span>{formatCurrency(order.subtotal)}</span>
                            </div>
                            {order.discount > 0 && (
                              <div className="flex justify-between text-sm text-green-600">
                                <span>Discount</span>
                                <span>-{formatCurrency(order.discount)}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-sm">
                              <span>Tax (10%)</span>
                              <span>{formatCurrency(order.tax)}</span>
                            </div>
                            <div className="flex justify-between font-bold text-lg pt-2 border-t border-gray-200">
                              <span>Total</span>
                              <span className="text-green-600">{formatCurrency(order.total)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
