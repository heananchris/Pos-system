import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { productAPI, categoryAPI, salesAPI, authAPI, customerAPI } from "../../services/api";
import toast from "react-hot-toast";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  X,
  Printer,
  DollarSign,
  CreditCard,
  ScanBarcode,
  User,
  Percent,
  Package,
  RotateCcw,
} from "lucide-react";
import { formatCurrency, formatKHR, formatDateTime } from "../../utils/helpers";

const TAX_RATE = 0.1;
const EXCHANGE_RATE = 4100;
const QUICK_AMOUNTS = [1, 5, 10, 20, 50, 100];

const CARD_PAYMENTS = [
  { id: "acelida", name: "ACELIDA", color: "bg-purple-500" },
  { id: "aba", name: "ABA Bank", color: "bg-red-500" },
  { id: "wing", name: "Wing Bank", color: "bg-orange-500" },
];

export default function POS() {
  const { user } = useSelector((state) => state.auth);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [search, setSearch] = useState("");
  const [barcode, setBarcode] = useState("");
  const [cart, setCart] = useState([]);
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [cardPaymentType, setCardPaymentType] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState("percent");
  const [customer, setCustomer] = useState({ name: "", phone: "", _id: null });
  const [showCustomer, setShowCustomer] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [saleUser, setSaleUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [showSaleSelect, setShowSaleSelect] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerResults, setCustomerResults] = useState([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const barcodeInputRef = useRef(null);
  const customerDropdownRef = useRef(null);
  const { t } = useTranslation();

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchUsers();
    setSaleUser(user);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(event.target)) {
        setShowCustomerDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchProducts = async (category = null, searchTerm = "") => {
    try {
      setLoading(true);
      const params = { limit: 100000 };
      if (category) params.category = category;
      if (searchTerm) params.search = searchTerm;

      const res = await productAPI.getAll(params);
      setProducts(res.data.products || []);
    } catch (error) {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await categoryAPI.getAll();
      setCategories(res.data.categories || []);
    } catch (error) {
      toast.error("Failed to load categories");
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await authAPI.getUsers();
      const activeUsers = res.data.users?.filter(u => u.isActive) || [];
      setUsers(activeUsers);
    } catch (error) {
      console.error("Failed to load users");
    }
  };

  const searchCustomers = async (query) => {
    if (query.length < 1) {
      setCustomerResults([]);
      return;
    }
    try {
      const res = await customerAPI.getAll({ search: query });
      setCustomerResults(res.data.customers || []);
    } catch (error) {
      console.error("Failed to search customers");
    }
  };

  const handleCustomerSearch = (e) => {
    const value = e.target.value;
    setCustomerSearch(value);
    if (value.length >= 1) {
      searchCustomers(value);
      setShowCustomerDropdown(true);
    } else {
      setShowCustomerDropdown(false);
    }
  };

  const selectCustomer = (selectedCustomer) => {
    setCustomer({
      _id: selectedCustomer._id,
      name: selectedCustomer.name,
      phone: selectedCustomer.phone
    });
    setCustomerSearch(selectedCustomer.name + ' - ' + selectedCustomer.phone);
    setShowCustomerDropdown(false);
    setCustomerResults([]);
  };

  const clearCustomer = () => {
    setCustomer({ _id: null, name: "", phone: "" });
    setCustomerSearch("");
    setCustomerResults([]);
    setShowCustomerDropdown(false);
  };

  const handleCategoryClick = (categoryId) => {
    setSelectedCategory(categoryId);
    fetchProducts(categoryId, search);
  };

  const handleSearch = (e) => {
    const value = e.target.value;
    setSearch(value);
    fetchProducts(selectedCategory, value);
  };

  const handleBarcodeScan = async (e) => {
    if (e.key === "Enter" && barcode) {
      try {
        const res = await productAPI.getByBarcode(barcode);
        if (res.data.product) {
          addToCart(res.data.product);
        } else {
          toast.error("Product not found");
        }
      } catch (error) {
        toast.error("Product not found");
      }
      setBarcode("");
    }
  };

  const addToCart = (product) => {
    if (product.stock <= 0) {
      toast.error("Product out of stock");
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product === product._id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error("Not enough stock");
          return prev;
        }
        return prev.map((item) =>
          item.product === product._id
            ? {
                ...item,
                quantity: item.quantity + 1,
                total: (item.quantity + 1) * item.price,
              }
            : item,
        );
      }
      return [
        ...prev,
        {
          product: product._id,
          name: product.name,
          sku: product.sku,
          price: product.price,
          quantity: 1,
          total: product.price,
          stock: product.stock,
          unit: product.unit,
          size: product.size,
        },
      ];
    });
  };

  const updateQuantity = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product === productId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > item.stock) {
              toast.error("Not enough stock");
              return item;
            }
            return { ...item, quantity: newQty, total: newQty * item.price };
          }
          return item;
        })
        .filter(Boolean),
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setShowPayment(false);
    setAmountPaid("");
    setPaymentMethod("cash");
    setCardPaymentType("");
    setDiscount(0);
    setCustomer({ name: "", phone: "" });
    setShowCustomer(false);
    setSaleUser(user);
    setShowSaleSelect(false);
  };

  const calculateTotals = () => {
    const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
    const discountAmount =
      discountType === "percent" ? subtotal * (discount / 100) : discount;
    const afterDiscount = subtotal - discountAmount;
    const tax = afterDiscount * TAX_RATE;
    const total = afterDiscount + tax;
    return { subtotal, discountAmount, tax, total };
  };

  const { subtotal, discountAmount, tax, total } = calculateTotals();
  const change = parseFloat(amountPaid) - total;

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }

    if (paymentMethod === "cash" && parseFloat(amountPaid) < total) {
      toast.error("Insufficient payment");
      return;
    }

    if (paymentMethod === "card" && !cardPaymentType) {
      toast.error("Please select a card payment method");
      return;
    }

    const finalPaymentMethod =
      paymentMethod === "card" ? cardPaymentType : "cash";

    setIsProcessing(true);
    try {
      const res = await salesAPI.create({
        items: cart.map((item) => ({
          product: item.product,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
        paymentMethod: finalPaymentMethod,
        cardType: paymentMethod === "card" ? cardPaymentType : null,
        amountPaid: paymentMethod === "cash" ? parseFloat(amountPaid) : total,
        discount: discountAmount,
        customer: customer.name || customer.phone ? customer : null,
        saleId: saleUser?.id || user?.id,
      });

      toast.success("Sale completed successfully!");
      setSelectedTransaction(res.data.transaction);
      clearCart();
      fetchProducts(selectedCategory, search);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to complete sale");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleQuickAmount = (amount) => {
    setAmountPaid(amount.toString());
  };

  const formatKHRDisplay = (amount) => `(${formatKHR(amount * EXCHANGE_RATE)})`;

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-4">
      {/* Left Panel - Products */}
      <div className="flex-1 flex flex-col bg-white rounded-xl shadow-sm overflow-hidden">
        {/* Search Bar */}
        <div className="p-4 border-b border-gray-100">
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                value={search}
                onChange={handleSearch}
                placeholder={t('pos.search')}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white outline-none transition-all"
              />
            </div>
            <div className="relative w-44">
              <ScanBarcode
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={handleBarcodeScan}
                ref={barcodeInputRef}
                placeholder={t('pos.barcode')}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white outline-none transition-all"
              />
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => handleCategoryClick(null)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                !selectedCategory
                  ? "bg-blue-600 text-white shadow-md"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {t('pos.all')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                onClick={() => handleCategoryClick(cat._id)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                  selectedCategory === cat._id
                    ? "bg-blue-600 text-white shadow-md"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {loading ? (
              [...Array(10)].map((_, i) => (
                <div
                  key={i}
                  className="bg-gray-100 rounded-xl h-40 animate-pulse"
                />
              ))
            ) : products.filter((p) => p.isActive).length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-400">
                <Package size={48} className="mx-auto mb-3 opacity-50" />
                <p>No products found</p>
              </div>
            ) : (
              products
                .filter((p) => p.isActive)
                .map((product) => (
                  <button
                    key={product._id}
                    onClick={() => addToCart(product)}
                    disabled={product.stock <= 0}
                    className={`bg-white border-2 rounded-xl p-2 hover:shadow-lg transition-all text-left group ${
                      product.stock <= 0
                        ? "border-gray-100 opacity-50 cursor-not-allowed"
                        : "border-gray-100 hover:border-blue-400"
                    }`}
                  >
                    <div className="h-24 bg-gray-50 rounded-lg mb-2 flex items-center justify-center overflow-hidden">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <Package className="text-gray-300" size={32} />
                      )}
                    </div>
                    <p className="text-[10px] text-blue-600 font-mono font-bold">
                      {product.sku || "—"}
                    </p>
                    <p className="text-xs font-semibold text-gray-800 truncate">
                      {product.name}
                    </p>
                    {(product.unit || product.size) && (
                      <p className="text-[10px] text-gray-400">
                        {product.unit}{product.size ? ` | ${product.size}` : ''}
                      </p>
                    )}
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-base font-bold text-blue-600">
                        ${product.price.toFixed(2)}
                      </span>
                    </div>
                    <div
                      className={`text-[10px] mt-1 px-1.5 py-0.5 rounded-full text-center font-medium ${
                        product.stock === 0
                          ? "bg-red-100 text-red-600"
                          : product.stock < (product.minStock || 300)
                            ? "bg-amber-100 text-amber-600"
                            : "bg-green-100 text-green-600"
                      }`}
                    >
                      {product.stock} {t('pos.inStock')}
                    </div>
                  </button>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Right Panel - Cart */}
      <div className="w-[380px] bg-white rounded-xl shadow-lg flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <ShoppingCart size={20} className="text-blue-600" />
              <span>Cart</span>
              <span className="text-sm bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full">{cart.length}</span>
            </h2>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-red-500 hover:text-red-600 font-medium"
              >
                Clear All
              </button>
            )}
          </div>
          <button
            onClick={() => setShowSaleSelect(!showSaleSelect)}
            className="w-full flex items-center justify-between px-3 py-2.5 bg-gradient-to-r from-blue-50 to-blue-100/50 border border-blue-200 rounded-lg hover:from-blue-100 hover:to-blue-100 transition-all"
          >
            <div className="flex items-center gap-2">
              <User size={16} className="text-blue-600" />
              <span className="text-sm text-gray-600">Cashier:</span>
              <span className="font-semibold text-blue-700">{saleUser?.username || user?.username || t('pos.select')}</span>
            </div>
            <span className="text-blue-400">{showSaleSelect ? '▲' : '▼'}</span>
          </button>
          {showSaleSelect && (
            <div className="mt-2 max-h-32 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg">
              {users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => { setSaleUser(u); setShowSaleSelect(false); }}
                  className={`w-full text-left px-3 py-2.5 hover:bg-blue-50 transition-colors flex items-center justify-between ${
                    saleUser?.id === u.id ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                  }`}
                >
                  <span className="font-medium">{u.username}</span>
                  <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded capitalize">{u.role}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <ShoppingCart size={56} className="mb-3 opacity-30" />
              <p className="font-medium">{t('pos.cartEmpty')}</p>
              <p className="text-sm">{t('pos.tapToAdd')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {cart.map((item) => (
                <div
                  key={item.product}
                  className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg border border-gray-100 hover:border-blue-200 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-800 text-sm truncate">
                      {item.sku || item.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      ${item.price.toFixed(2)}
                      {item.unit && <span className="ml-1">/ {item.unit}</span>}
                      {item.size && <span className="ml-1"> | {item.size}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => updateQuantity(item.product, -1)}
                      className="w-7 h-7 flex items-center justify-center bg-white border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-600"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max={item.stock}
                      value={item.quantity}
                      onChange={(e) => {
                        const newQty = parseInt(e.target.value) || 1;
                        if (newQty > item.stock) {
                          toast.error("Not enough stock");
                          return;
                        }
                        setCart((prev) =>
                          prev.map((cartItem) =>
                            cartItem.product === item.product
                              ? {
                                  ...cartItem,
                                  quantity: newQty,
                                  total: newQty * cartItem.price,
                                }
                              : cartItem,
                          ),
                        );
                      }}
                      className="w-12 text-center border border-gray-200 rounded-lg py-1 font-semibold text-sm"
                    />
                    <button
                      onClick={() => updateQuantity(item.product, 1)}
                      className="w-7 h-7 flex items-center justify-center bg-white border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-600"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      onClick={() => removeFromCart(item.product)}
                      className="w-7 h-7 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100 bg-gray-50/50">
          {/* Totals */}
          <div className="bg-white rounded-xl p-4 mb-3 shadow-sm border border-gray-100">
            <div className="flex justify-between text-sm text-gray-500 mb-1">
              <span>{t('pos.subtotal')}</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-sm text-green-600 mb-1">
                <span>{t('pos.discount')}</span>
                <span>-${discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm text-gray-500 mb-1">
              <span>{t('pos.tax')}</span>
              <span>${tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xl font-bold text-gray-800 pt-2 border-t border-gray-100 mt-2">
              <span>{t('pos.total')}</span>
              <span className="text-blue-600">${total.toFixed(2)}</span>
            </div>
          </div>

          {!showPayment ? (
            <>
              {/* Discount & Customer Toggle */}
              <div className="bg-gray-100 rounded-xl p-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700 flex items-center gap-1">
                    {discountType === 'percent' ? <Percent size={14} /> : <DollarSign size={14} />} {t('pos.discount')}
                  </span>
                  <button
                    onClick={() => setShowCustomer(!showCustomer)}
                    className={`text-sm flex items-center gap-1 ${showCustomer ? 'text-blue-600' : 'text-gray-500'}`}
                  >
                    <User size={14} /> {t('pos.customer')}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) =>
                      setDiscount(Math.max(0, parseFloat(e.target.value) || 0))
                    }
                    className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="0"
                  />
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value)}
                    className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium"
                  >
                    <option value="percent">%</option>
                    <option value="amount">$</option>
                  </select>
                </div>
                {showCustomer && (
                  <div className="mt-2 relative" ref={customerDropdownRef}>
                    <div className="flex gap-2">
                      <div className="flex-1 relative">
                        <input
                          type="text"
                          value={customerSearch}
                          onChange={handleCustomerSearch}
                          onFocus={() => customerSearch.length >= 1 && setShowCustomerDropdown(true)}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                          placeholder={t('pos.searchCustomer')}
                        />
                        {showCustomerDropdown && customerResults.length > 0 && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto z-50">
                            {customerResults.map((c) => (
                              <button
                                key={c._id}
                                onClick={() => selectCustomer(c)}
                                className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-gray-100 last:border-0"
                              >
                                <span className="font-medium">{c.name}</span>
                                <span className="text-gray-400 text-sm ml-2">{c.phone}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {customer._id && (
                        <button
                          onClick={clearCustomer}
                          className="px-3 py-2 bg-red-100 text-red-600 rounded-lg text-sm hover:bg-red-200"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {customer._id && (
                      <div className="mt-2 p-2 bg-green-50 rounded-lg text-sm flex items-center justify-between">
                        <div>
                          <span className="text-green-700 font-medium">{customer.name}</span>
                          <span className="text-green-600 ml-2 text-xs">{customer.phone}</span>
                        </div>
                      </div>
                    )}
                    {!customer._id && (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={customer.phone}
                          onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                          className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm"
                          placeholder={t('pos.phone')}
                        />
                        <input
                          type="text"
                          value={customer.name}
                          onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                          className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm"
                          placeholder={t('pos.customerName')}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowPayment(true)}
                disabled={cart.length === 0}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 rounded-xl font-bold text-lg hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                💰 {t('pos.checkout')} ${total.toFixed(2)}
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  onClick={() => setPaymentMethod("cash")}
                  className={`flex-1 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all ${
                    paymentMethod === "cash"
                      ? "bg-green-500 text-white shadow-lg shadow-green-200"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  <DollarSign size={20} /> {t('pos.cash')}
                </button>
                <button
                  onClick={() => setPaymentMethod("card")}
                  className={`flex-1 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all ${
                    paymentMethod === "card"
                      ? "bg-purple-500 text-white shadow-lg shadow-purple-200"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  <CreditCard size={20} /> {t('pos.card')}
                </button>
              </div>

              {paymentMethod === "cash" && (
                <>
                  <div>
                    <label className="text-sm font-medium text-gray-600 block mb-2">
                      {t('pos.quickAmount')}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {QUICK_AMOUNTS.map((amt) => (
                        <button
                          key={amt}
                          onClick={() => handleQuickAmount(amt)}
                          className={`py-3 rounded-xl border-2 font-bold text-lg transition-all ${
                            parseFloat(amountPaid) === amt
                              ? "bg-green-500 text-white border-green-500"
                              : "border-gray-200 hover:border-green-300 bg-white"
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600 block mb-1">
                      {t('pos.amountPaid')}
                    </label>
                    <input
                      type="number"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className="w-full text-3xl font-bold text-center border-2 border-green-400 rounded-xl py-4 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                      placeholder="0.00"
                      step="0.01"
                    />
                  </div>
                  {amountPaid && change >= 0 && (
                    <div className="flex justify-between text-xl font-bold text-green-600 bg-green-50 p-3 rounded-xl">
                      <span>{t('pos.change')}:</span>
                      <span>${change.toFixed(2)}</span>
                    </div>
                  )}
                </>
              )}

              {paymentMethod === "card" && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-gray-700">
                    {t('pos.selectCard')}:
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {CARD_PAYMENTS.map((payment) => (
                      <button
                        key={payment.id}
                        onClick={() => setCardPaymentType(payment.id)}
                        className={`w-full py-4 rounded-xl flex items-center justify-center gap-3 text-white font-semibold transition-all ${
                          cardPaymentType === payment.id
                            ? `${payment.color} ring-4 ring-offset-2 ring-gray-300 scale-[1.02] shadow-lg`
                            : "bg-gray-300 hover:bg-gray-400"
                        }`}
                      >
                        <CreditCard size={24} />
                        <span className="text-lg">{payment.name}</span>
                      </button>
                    ))}
                  </div>
                  {cardPaymentType && (
                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-4 text-center border border-purple-100">
                      <p className="text-sm text-gray-500">{t('pos.totalToPay')}</p>
                      <p className="text-2xl font-bold text-gray-800">
                        ${total.toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setShowPayment(false)}
                  className="flex-1 py-3 border border-gray-300 rounded-xl font-medium hover:bg-gray-50 text-gray-600"
                >
                  ← {t('pos.back')}
                </button>
                <button
                  onClick={handleCompleteSale}
                  disabled={
                    isProcessing ||
                    (paymentMethod === "cash" &&
                      parseFloat(amountPaid) < total) ||
                    (paymentMethod === "card" && !cardPaymentType)
                  }
                  className="flex-1 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl font-bold hover:from-green-600 hover:to-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-green-200"
                >
                  {isProcessing ? (
                    t('pos.processing')
                  ) : (
                    <>
                      <Printer size={18} /> {t('pos.complete')}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Receipt Modal */}
      {selectedTransaction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="font-semibold">{t('pos.receipt')}</h3>
              <button
                onClick={() => setSelectedTransaction(null)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                ✕
              </button>
            </div>
            <div className="p-6">
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold">SMART POS</h1>
                <p className="text-gray-500 text-sm">
                  {t('pos.invoice')}: {selectedTransaction.invoiceNumber}
                </p>
                <p className="text-gray-500 text-sm">
                  {formatDateTime(selectedTransaction.createdAt)}
                </p>
                <p className="text-gray-500 text-sm">
                  {t('pos.cashier')}: {selectedTransaction.cashier?.name}
                </p>
                {selectedTransaction.customerName && (
                  <div className="mt-2 p-2 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-700">
                      {t('pos.customer')}: {selectedTransaction.customerName}
                    </p>
                    <p className="text-sm text-blue-600">
                      {t('pos.phone')}: {selectedTransaction.customerPhone}
                    </p>
                  </div>
                )}
              </div>
              <div className="border-t border-b border-dashed py-4 mb-4">
                  {selectedTransaction.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm py-1">
                      <span>
                        {item.sku || item.name} x {item.quantity}
                        {item.unit && <span className="ml-1">({item.unit})</span>}
                        {item.size && <span className="ml-1">[{item.size}]</span>}
                      </span>
                      <span>${item.total.toFixed(2)}</span>
                    </div>
                  ))}
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>{t('pos.subtotal')}</span>
                  <span>${selectedTransaction.subtotal.toFixed(2)}</span>
                </div>
                {selectedTransaction.discount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>{t('pos.discount')}</span>
                    <span>-${selectedTransaction.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{t('pos.tax')}</span>
                  <span>${selectedTransaction.tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg pt-2 border-t">
                  <span>{t('pos.total')}</span>
                  <span>${selectedTransaction.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('pos.paid')}</span>
                  <span>${selectedTransaction.amountPaid.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>{t('pos.change')}</span>
                  <span>${selectedTransaction.change.toFixed(2)}</span>
                </div>
              </div>
              <div className="mt-6 text-center text-gray-500 text-sm">
                <p>{t('pos.thankYou')}</p>
              </div>
            </div>
            <div className="p-4 border-t flex gap-2">
              <button
                onClick={() => setSelectedTransaction(null)}
                className="flex-1 py-3 border rounded-lg font-medium hover:bg-gray-50"
              >
                {t('pos.close')}
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Printer size={18} /> {t('pos.print')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
