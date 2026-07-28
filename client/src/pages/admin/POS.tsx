import { useEffect, useState, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus, Minus, Trash2, Search, ShoppingCart, X } from 'lucide-react';
import { productAPI, transactionAPI, customerAPI } from '../../services/api';
import { addToCart, removeFromCart, updateQuantity, clearCart } from '../../store';
import type { RootState } from '../../store';
import type { Product, Customer } from '../../types';

export default function POS() {
  const dispatch = useDispatch();
  const { items } = useSelector((state: RootState) => state.cart);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'bank_transfer'>('cash');
  const [amountPaid, setAmountPaid] = useState(0);

  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.product.sellPrice * item.quantity, 0), [items]);
  const total = subtotal;
  const change = amountPaid - total;

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await productAPI.getProductsForPOS();
      setProducts(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await customerAPI.getCustomers({ limit: 100 });
      setCustomers(res.data.customers);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCustomers();
  }, []);

  const filteredProducts = useMemo(() => {
    if (!search) return products;
    const s = search.toLowerCase();
    return products.filter(p => 
      p.name.toLowerCase().includes(s) || 
      p.sku.toLowerCase().includes(s) ||
      p.barcode?.toLowerCase().includes(s)
    );
  }, [products, search]);

  const handleAddToCart = (product: Product) => {
    dispatch(addToCart(product));
  };

  const handleQuantityChange = (id: string, qty: number) => {
    dispatch(updateQuantity({ id, quantity: qty }));
  };

  const handleRemove = (id: string) => {
    dispatch(removeFromCart(id));
  };

  const handleCheckout = async () => {
    try {
      const transactionItems = items.map(item => ({
        product: item.product._id,
        quantity: item.quantity,
      }));
      await transactionAPI.createTransaction({
        items: transactionItems,
        amountPaid,
        paymentMethod,
        customer: selectedCustomer || undefined,
      });
      dispatch(clearCart());
      setShowCheckout(false);
      setAmountPaid(0);
      setSelectedCustomer('');
      alert('Transaction completed!');
    } catch (err) {
      console.error(err);
      alert('Transaction failed');
    }
  };

  return (
    <div>
      <div className="flex gap-6">
        {/* Product grid */}
        <div className="flex-1">
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input type="text" placeholder="Search products by name, SKU, or barcode..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 border rounded-lg" />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProducts.map(product => (
                <button
                  key={product._id}
                  onClick={() => handleAddToCart(product)}
                  className="bg-white p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow text-left"
                >
                  <p className="font-medium truncate">{product.name}</p>
                  <p className="text-sm text-gray-500">{product.sku}</p>
                  <p className="text-lg font-bold text-blue-600 mt-2">${product.sellPrice.toFixed(2)}</p>
                  <p className="text-xs text-gray-400">Stock: {product.quantity}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cart sidebar */}
        <div className="w-96 bg-white rounded-lg shadow-sm p-4 h-fit sticky top-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <ShoppingCart size={20} /> Cart
            </h2>
            <span className="bg-blue-500 text-white px-2 py-1 rounded-full text-sm">{items.length}</span>
          </div>

          {items.length === 0 ? (
            <p className="text-gray-500 text-center py-8">Cart is empty</p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {items.map(item => (
                <div key={item.product._id} className="flex items-center gap-2 p-2 border rounded">
                  <div className="flex-1">
                    <p className="font-medium text-sm truncate">{item.product.name}</p>
                    <p className="text-sm text-gray-500">${item.product.sellPrice.toFixed(2)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleQuantityChange(item.product._id, item.quantity - 1)} className="p-1 hover:bg-gray-100 rounded"><Minus size={16} /></button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <button onClick={() => handleQuantityChange(item.product._id, item.quantity + 1)} className="p-1 hover:bg-gray-100 rounded"><Plus size={16} /></button>
                  </div>
                  <button onClick={() => handleRemove(item.product._id)} className="p-1 text-red-500 hover:bg-red-50 rounded"><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
          )}

          {items.length > 0 && (
            <div className="border-t mt-4 pt-4">
              <div className="flex justify-between text-lg font-bold mb-4">
                <span>Total:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <button onClick={() => setShowCheckout(true)} className="w-full bg-blue-500 text-white py-3 rounded-lg font-bold">
                Checkout
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Checkout modal */}
      {showCheckout && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Checkout</h2>
              <button onClick={() => setShowCheckout(false)}><X size={24} /></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Customer (optional)</label>
                <select value={selectedCustomer} onChange={(e) => setSelectedCustomer(e.target.value)} className="w-full border rounded-lg px-3 py-2">
                  <option value="">Walk-in Customer</option>
                  {customers.map(c => <option key={c._id} value={c._id}>{c.name} - {c.phone}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Payment Method</label>
                <div className="flex gap-2">
                  {(['cash', 'card', 'bank_transfer'] as const).map(m => (
                    <button key={m} onClick={() => setPaymentMethod(m)} className={`flex-1 py-2 rounded-lg border ${paymentMethod === m ? 'bg-blue-500 text-white' : ''}`}>
                      {m === 'cash' ? 'Cash' : m === 'card' ? 'Card' : 'Bank'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Amount Paid</label>
                <input type="number" value={amountPaid} onChange={(e) => setAmountPaid(Number(e.target.value))} className="w-full border rounded-lg px-3 py-2 text-lg" />
                <div className="flex gap-2 mt-2">
                  {[10, 20, 50, 100].map(amt => (
                    <button key={amt} onClick={() => setAmountPaid(amt)} className="flex-1 py-2 border rounded hover:bg-gray-50">${amt}</button>
                  ))}
                </div>
              </div>

              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span>${total.toFixed(2)}</span>
              </div>

              {paymentMethod === 'cash' && (
                <div className="flex justify-between text-lg">
                  <span>Change:</span>
                  <span className={change < 0 ? 'text-red-500' : 'text-green-500'}>${Math.max(0, change).toFixed(2)}</span>
                </div>
              )}

              <button onClick={handleCheckout} disabled={change < 0} className="w-full bg-green-500 text-white py-3 rounded-lg font-bold disabled:opacity-50">
                Complete Sale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}