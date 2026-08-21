import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { productAPI, categoryAPI, productGroupAPI } from "../../services/api";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Package,
  X,
  Camera,
  Eye,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  LayoutGrid,
  List,
  FileSpreadsheet,
  FileText,
  ClipboardPaste,
  AlertTriangle,
  Check,
} from "lucide-react";
import { formatCurrency, formatKHR, EXCHANGE_RATE } from "../../utils/helpers";

const exportToExcel = (data, filename) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Products");
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

const exportToPDF = (data, filename, title) => {
  const doc = new jsPDF("landscape");
  doc.setFontSize(13);
  doc.text(title, 14, 15);
  autoTable(doc, {
    head: [
      Object.fromEntries(
        Object.keys(data[0] || {}).map((key) => [key, key]),
      ),
    ],
    body: data,
    startY: 25,
    styles: { fontSize: 13, cellPadding: 4 },
    headStyles: { fillColor: [59, 130, 246], halign: "center" },
    columnStyles: {
      Image: { cellWidth: 60, minCellHeight: 40, halign: "center" },
      SKU: { cellWidth: 35 },
    },
    didParseCell: (data) => {
      data.cell.raw = data.row.raw;
      if (data.section === "body" && data.column.dataKey === "Image") {
        data.cell.styles.minCellHeight = 40;
      }
      if (data.section === "body") {
        data.cell.text = [];
      }
    },
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.dataKey === "Image") {
        const img = data.cell.raw && data.cell.raw.Image;
        if (img) {
        const imgW = data.cell.width - 10;
        const imgH = data.cell.height - 10;
          if (imgW > 0 && imgH > 0) {
            try {
              const fmt =
                img.indexOf("data:image/png") === 0 ? "PNG" : "JPEG";
              doc.addImage(
                img,
                fmt,
                data.cell.x + (data.cell.width - imgW) / 2,
                data.cell.y + (data.cell.height - imgH) / 2,
                imgW,
                imgH,
              );
            } catch (err) {
              console.warn("Could not draw product image:", err);
            }
          }
        }
      } else if (data.section === "body") {
        const key = data.column.dataKey;
        let value = data.row.raw[key];
        if (value == null) value = "";
        const text = String(value);
        if (text) {
          const cx = data.cell.x + data.cell.width / 2;
          const cy = data.cell.y + data.cell.height / 2;
          doc.text(text, cx, cy, { align: "center" });
        }
      }
    },
  });
  doc.save(`${filename}.pdf`);
};

export default function Products() {
  const [searchParams] = useSearchParams();
  const groupId = searchParams.get("group");
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState(null);
  const [skuFilter, setSkuFilter] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [hoveredImage, setHoveredImage] = useState(null);
  const fileInputRef = useRef(null);
  const { t } = useTranslation();
  const [mode, setMode] = useState("table");
  const [view, setView] = useState("row");
  const [pasteText, setPasteText] = useState("");
  const [pasteRows, setPasteRows] = useState([]);
  const [pasteLoading, setPasteLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    barcode: "",
    category: "",
    unit: "",
    size: "",
    price: "",
    cost: "",
    quantity: "",
    minStock: 300,
    isActive: true,
    isApproved: false,
    image: "",
  });

  const UNITS = ["支", "片", "张", "个", "对", "套"];

  const prepareExportData = () => {
    return filteredProducts.map((p, index) => ({
      "#": index + 1,
      SKU: p.sku || "-",
      Name: p.name,
      Category: p.category?.name || "-",
      Unit: p.unit || "-",
      Size: p.size || "-",
      "Price ($)": p.price,
      "Cost ($)": p.cost || 0,
      Stock: p.stock,
      "Min Stock": p.minStock || 10,
      Status: p.stock < (p.minStock || 300) ? "Low Stock" : "OK",
    }));
  };

  const handleExportExcel = () => {
    const data = prepareExportData();
    exportToExcel(data, `products_${new Date().toISOString().split("T")[0]}`);
    toast.success("Exported to Excel successfully");
  };

  const handleExportPDF = () => {
    const data = filteredProducts.map((p, index) => ({
      "#": index + 1,
      SKU: p.sku || "-",
      Image: p.image || "",
      Name: p.name,
      Unit: p.unit || "-",
      Size: p.size || "-",
      Stock: p.stock,
      Remark: p.description || "",
    }));
    exportToPDF(
      data,
      `products_${new Date().toISOString().split("T")[0]}`,
      "Products Report",
    );
    toast.success("Exported to PDF successfully");
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  useEffect(() => {
    if (groupId) {
      productGroupAPI.getAll().then((res) => {
        const groups = res.data.groups || [];
        const group = groups.find((g) => g._id === groupId);
        if (group) {
          const catIds = group.categories.map((c) => c._id || c);
          setGroupFilter(catIds);
          setFilteredProducts((prev) => {
            return products.filter((p) => {
              const matchSku = !skuFilter || p.sku?.toLowerCase().includes(skuFilter.toLowerCase());
              return matchSku && catIds.includes(p.category?._id);
            });
          });
        }
      });
    } else {
      setGroupFilter(null);
      applyFiltersAndSort(products, skuFilter, sortBy, sortOrder, categoryFilter, null);
    }
  }, [groupId]);

  const fetchProducts = async () => {
    try {
      const res = await productAPI.getAll({ limit: 100000 });
      const fetchedProducts = res.data.products || [];
      setProducts(fetchedProducts);
      applyFiltersAndSort(
        fetchedProducts,
        skuFilter,
        sortBy,
        sortOrder,
        categoryFilter,
        groupFilter,
      );
    } catch (error) {
      toast.error("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  const applyFiltersAndSort = (productList, sku, sort, order, category, groupCatIds) => {
    let result = [...productList];

    if (sku) {
      result = result.filter((p) =>
        p.sku?.toLowerCase().includes(sku.toLowerCase()),
      );
    }

    if (category) {
      result = result.filter((p) => p.category?._id === category);
    }

    if (groupCatIds && groupCatIds.length > 0) {
      result = result.filter((p) => groupCatIds.includes(p.category?._id));
    }

    result.sort((a, b) => {
      let valA = a[sort] || "";
      let valB = b[sort] || "";

      if (typeof valA === "string") {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return order === "asc" ? -1 : 1;
      if (valA > valB) return order === "asc" ? 1 : -1;
      return 0;
    });

    setFilteredProducts(result);
  };

  const handleSkuFilter = (value) => {
    setSkuFilter(value);
    applyFiltersAndSort(products, value, sortBy, sortOrder, categoryFilter, groupFilter);
  };

  const handleCategoryFilter = (value) => {
    setCategoryFilter(value);
    applyFiltersAndSort(products, skuFilter, sortBy, sortOrder, value, groupFilter);
  };

  const handleSort = (column) => {
    const newOrder = sortBy === column && sortOrder === "asc" ? "desc" : "asc";
    setSortBy(column);
    setSortOrder(newOrder);
    applyFiltersAndSort(products, skuFilter, column, newOrder, categoryFilter, groupFilter);
  };

  const fetchCategories = async () => {
    try {
      const res = await categoryAPI.getAll();
      setCategories(res.data.categories || []);
    } catch (error) {
      toast.error("Failed to fetch categories");
    }
  };

  const openModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        sku: product.sku || "",
        barcode: product.barcode || "",
        category: product.category?._id || "",
        unit: product.unit || "",
        size: product.size || "",
        price: product.price,
        cost: product.cost || 0,
        quantity: product.stock ?? product.quantity ?? "",
        minStock: product.minStock || 10,
        isActive: product.isActive,
        isApproved: product.isApproved || false,
        image: product.image || "",
      });
      setImagePreview(product.image || null);
    } else {
      setEditingProduct(null);
      setFormData({
        name: "",
        sku: "",
        barcode: "",
        category: "",
        unit: "",
        size: "",
        price: "",
        cost: "",
        quantity: "",
        minStock: 10,
        isActive: true,
        isApproved: false,
        image: "",
      });
      setImagePreview(null);
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await productAPI.update(editingProduct._id, formData);
        toast.success("Product updated successfully");
      } else {
        await productAPI.create(formData);
        toast.success("Product created successfully");
      }
      setShowModal(false);
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save product");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      await productAPI.delete(id);
      toast.success("Product deleted successfully");
      fetchProducts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete product");
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Image size must be less than 10MB");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const MAX = 1024;
          let { width, height } = img;
          if (width > MAX || height > MAX) {
            const scale = MAX / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.8);
          setFormData({ ...formData, image: compressed });
          setImagePreview(compressed);
        };
        img.onerror = () => {
          toast.error("Failed to read image file");
        };
        img.src = reader.result;
      };
      reader.onerror = () => {
        toast.error("Failed to read image file");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageRemove = () => {
    setFormData({ ...formData, image: "" });
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleImageHover = (image) => {
    if (image) {
      setHoveredImage(image);
    }
  };

  const handleImageLeave = () => {
    setHoveredImage(null);
  };

  const toggleApproval = async (id, approved) => {
    try {
      await productAPI.update(id, { isApproved: approved });
      toast.success(approved ? "Product approved for storefront" : "Product removed from storefront");
      fetchProducts();
    } catch (error) {
      toast.error("Failed to update approval status");
    }
  };

  const parsePastedData = (text) => {
    if (!text.trim()) { setPasteRows([]); return; }
    const lines = text.trim().split('\n').filter(l => l.trim());
    const HEADER_KEYWORDS = ['sku', 'name', 'product', 'price', 'cost', 'quantity', 'stock', 'minstock', 'unit', 'size', 'barcode', 'category', 'description', 'min'];

    const firstLineCols = lines[0].split('\t').map(c => c.trim().toLowerCase().replace(/["']/g, ''));
    const hasHeaders = firstLineCols.some(c => HEADER_KEYWORDS.some(k => c.includes(k)));
    const startIdx = hasHeaders ? 1 : 0;

    let colMap = {};
    if (hasHeaders) {
      firstLineCols.forEach((col, i) => {
        if (col.includes('sku')) colMap.sku = i;
        else if (col.includes('name') || col.includes('product')) colMap.name = i;
        else if (col.includes('price') && !col.includes('cost')) colMap.price = i;
        else if (col.includes('cost')) colMap.cost = i;
        else if (col.includes('quantity') || col.includes('stock') || col.includes('qty')) colMap.quantity = i;
        else if (col.includes('minstock') || col.includes('min')) colMap.minStock = i;
        else if (col.includes('unit')) colMap.unit = i;
        else if (col.includes('size')) colMap.size = i;
        else if (col.includes('barcode')) colMap.barcode = i;
        else if (col.includes('category') || col.includes('cat')) colMap.category = i;
        else if (col.includes('desc')) colMap.description = i;
      });
    } else {
      // Fast mode (3 columns): SKU, Unit, Qty
      if (firstLineCols.length === 3) {
        colMap = { sku: 0, unit: 1, quantity: 2 };
      } else {
        // Default order: SKU, Name, Price, Cost, Quantity, MinStock, Unit, Size, Barcode, Category
        colMap = { sku: 0, name: 1, price: 2, cost: 3, quantity: 4, minStock: 5, unit: 6, size: 7, barcode: 8, category: 9 };
      }
    }

    const existingSkus = new Set(products.map(p => p.sku?.toUpperCase()));
    const seenSkus = new Set();
    const rows = [];

    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split('\t').map(c => c.trim().replace(/["']/g, ''));
      const sku = colMap.sku !== undefined ? (cols[colMap.sku] || '').trim() : '';
      const name = colMap.name !== undefined ? (cols[colMap.name] || '').trim() : '';
      if (!sku && !name) continue;
      const upperSku = sku.toUpperCase();
      let status = 'new';
      if (existingSkus.has(upperSku)) status = 'duplicate';
      else if (seenSkus.has(upperSku)) status = 'duplicate_in_list';
      seenSkus.add(upperSku);

      rows.push({
        sku,
        name: name || sku,
        price: colMap.price !== undefined ? (parseFloat(cols[colMap.price]) || 0) : 0,
        cost: colMap.cost !== undefined ? (parseFloat(cols[colMap.cost]) || 0) : 0,
        quantity: colMap.quantity !== undefined ? (parseInt(cols[colMap.quantity]) || 0) : 0,
        minStock: colMap.minStock !== undefined ? (parseInt(cols[colMap.minStock]) || 300) : 300,
        unit: colMap.unit !== undefined ? (cols[colMap.unit] || '') : '',
        size: colMap.size !== undefined ? (cols[colMap.size] || '') : '',
        barcode: colMap.barcode !== undefined ? (cols[colMap.barcode] || '') : '',
        category: colMap.category !== undefined ? (cols[colMap.category] || '') : '',
        description: colMap.description !== undefined ? (cols[colMap.description] || '') : '',
        status,
      });
    }
    setPasteRows(rows);
  };

  const handlePasteTextChange = (e) => { setPasteText(e.target.value); parsePastedData(e.target.value); };
  const updatePasteRow = (index, field, value) => { setPasteRows(prev => prev.map((r, i) => i === index ? { ...r, [field]: value } : r)); };
  const removePasteRow = (index) => { setPasteRows(prev => prev.filter((_, i) => i !== index)); };

  const handlePasteSubmit = async () => {
    const validRows = pasteRows.filter(r => r.status === 'new' && r.name);
    if (validRows.length === 0) { toast.error('No valid products to create (need at least a name)'); return; }

    setPasteLoading(true);
    let created = 0;
    let errors = 0;
    try {
      for (const row of validRows) {
        try {
          const catId = categories.find(c => c.name.toLowerCase() === row.category.toLowerCase())?._id || '';
          await productAPI.create({
            name: row.name,
            sku: row.sku,
            barcode: row.barcode,
            category: catId,
            unit: row.unit,
            size: row.size,
            price: row.price || 0,
            cost: row.cost || 0,
            quantity: row.quantity || 0,
            minStock: row.minStock || 300,
            isActive: true,
            isApproved: false,
            description: row.description,
          });
          created++;
        } catch { errors++; }
      }

      if (created > 0) {
        toast.success(`${created} products created${errors > 0 ? ` (${errors} failed)` : ''}`);
        setPasteRows([]);
        setPasteText('');
        fetchProducts();
      } else {
        toast.error('All products failed to create');
      }
    } catch (error) {
      toast.error('Failed to create products');
    } finally {
      setPasteLoading(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          {t("products.title")}
        </h1>
        <div className="flex items-center gap-2">
          <button onClick={() => setMode('table')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'table' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
            <LayoutGrid size={16} className="inline mr-1" />Table
          </button>
          <button onClick={() => setMode('paste')} className={`px-4 py-2 rounded-lg font-medium transition-colors ${mode === 'paste' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
            <ClipboardPaste size={16} className="inline mr-1" />Paste SKU
          </button>
          <div className="w-px h-6 bg-gray-300 mx-1"></div>
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium text-sm"
          >
            <FileSpreadsheet size={18} /> {t("products.excel")}
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium text-sm"
          >
            <FileText size={18} /> {t("products.pdf")}
          </button>
          <button
            onClick={() => openModal()}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
          >
            <Plus size={20} /> {t("products.addProduct")}
          </button>
        </div>
      </div>

      {mode === 'table' && (
      <div>
      <div className="mb-4 flex gap-3">
        <div className="relative flex-1">
          <LayoutGrid
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            size={20}
          />
          <select
            value={categoryFilter}
            onChange={(e) => handleCategoryFilter(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
          >
            <option value="">{t("products.allCategories")}</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
        <div className="relative w-64">
          <Filter
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            size={20}
          />
          <input
            type="text"
            value={skuFilter}
            onChange={(e) => handleSkuFilter(e.target.value)}
            placeholder={t("products.filterSku")}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <button
          onClick={() => handleSort("sku")}
          className={`px-4 py-2 border rounded-lg flex items-center gap-2 transition-colors ${
            sortBy === "sku"
              ? "bg-blue-50 border-blue-300 text-blue-600"
              : "border-gray-300 hover:bg-gray-50"
          }`}
        >
          SKU
          {sortBy === "sku" ? (
            sortOrder === "asc" ? (
              <ArrowUp size={16} />
            ) : (
              <ArrowDown size={16} />
            )
          ) : (
            <ArrowUpDown size={16} className="text-gray-400" />
          )}
        </button>
        <button
          onClick={() => handleSort("name")}
          className={`px-4 py-2 border rounded-lg flex items-center gap-2 transition-colors ${
            sortBy === "name"
              ? "bg-blue-50 border-blue-300 text-blue-600"
              : "border-gray-300 hover:bg-gray-50"
          }`}
        >
          {t("products.name")}
          {sortBy === "name" ? (
            sortOrder === "asc" ? (
              <ArrowUp size={16} />
            ) : (
              <ArrowDown size={16} />
            )
          ) : (
            <ArrowUpDown size={16} className="text-gray-400" />
          )}
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setView("row")}
            title="Row view"
            className={`px-3 py-2 border rounded-lg flex items-center gap-2 transition-colors ${
              view === "row"
                ? "bg-blue-600 text-white border-blue-600"
                : "border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            <List size={16} /> Row
          </button>
          <button
            onClick={() => setView("column")}
            title="Column view"
            className={`px-3 py-2 border rounded-lg flex items-center gap-2 transition-colors ${
              view === "column"
                ? "bg-blue-600 text-white border-blue-600"
                : "border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            <LayoutGrid size={16} /> Column
          </button>
        </div>
      </div>

      {loading && (
        <div className="text-center py-12">{t("products.loading")}</div>
      )}

      {!loading && view === 'row' && (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                    {t("products.title")}
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                    {t("products.sku")}
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                    {t("products.category")}
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600">
                    {t("products.unit")}
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                    {t("products.size")}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">
                    {t("products.price")}
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">
                    {t("products.stock")}
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600">
                    {t("products.minStock")}
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600">
                    {t("products.status")}
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600">
                    Storefront
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600">
                    {t("products.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan="10"
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      {t("products.noProducts")}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr key={product._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            onMouseEnter={() => handleImageHover(product.image)}
                            onMouseLeave={handleImageLeave}
                            className={`w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-400 transition-all ${product.image ? "" : "cursor-default"}`}
                          >
                            {product.image ? (
                              <img
                                src={product.image}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="text-gray-400" size={24} />
                            )}
                          </div>
                          <span className="font-medium text-gray-800">
                            {product.name}
                          </span>
                          {product.image && (
                            <Eye
                              size={16}
                              className="text-gray-400"
                              title="Hover to preview"
                            />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {product.sku || "-"}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {product.category?.name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600">
                        {product.unit || "-"}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {product.size || "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatCurrency(product.price)}
                        <span className="text-xs text-gray-400 ml-1">
                          ({formatKHR(product.price * EXCHANGE_RATE)})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`font-medium ${product.stock < (product.minStock || 300) ? "text-red-500 font-bold" : ""}`}
                        >
                          {product.stock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-gray-500">
                        {product.minStock || 10}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            product.stock < (product.minStock || 300)
                              ? "bg-red-100 text-red-700 font-semibold"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {product.stock < (product.minStock || 300)
                            ? t("products.low")
                            : t("products.ok")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => toggleApproval(product._id, !product.isApproved)}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                            product.isApproved
                              ? "bg-green-100 text-green-700 hover:bg-green-200"
                              : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                          }`}
                        >
                          {product.isApproved ? "Approved" : "Pending"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openModal(product)}
                            className="p-1 hover:bg-gray-100 rounded"
                          >
                            <Edit size={18} className="text-gray-600" />
                          </button>
                          <button
                            onClick={() => handleDelete(product._id)}
                            className="p-1 hover:bg-red-50 rounded"
                          >
                            <Trash2 size={18} className="text-red-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
             </table>
          </div>
        </div>
      )}

      {!loading && view === 'column' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl shadow p-8 text-center text-gray-500">
              {t("products.noProducts")}
            </div>
          ) : (
            filteredProducts.map((product) => (
              <div key={product._id} className="bg-white rounded-xl shadow overflow-hidden hover:shadow-lg transition-shadow">
                <div
                  onMouseEnter={() => handleImageHover(product.image)}
                  onMouseLeave={handleImageLeave}
                  className={`h-44 bg-gray-100 relative overflow-hidden cursor-pointer ${product.image ? "" : "cursor-default"}`}
                >
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="text-gray-400" size={48} />
                    </div>
                  )}
                  <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-semibold ${
                    product.stock < (product.minStock || 300)
                      ? "bg-red-100 text-red-700"
                      : "bg-green-100 text-green-700"
                  }`}>
                    {product.stock < (product.minStock || 300)
                      ? t("products.low")
                      : t("products.ok")}
                  </span>
                  <button
                    onClick={() => toggleApproval(product._id, !product.isApproved)}
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                      product.isApproved
                        ? "bg-green-100 text-green-700 hover:bg-green-200"
                        : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}
                  >
                    {product.isApproved ? "Approved" : "Pending"}
                  </button>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-gray-800 truncate">{product.name}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">SKU: {product.sku || "-"}</p>
                  <p className="text-xs text-gray-500">
                    {product.category?.name || "-"}
                    {product.size ? ` • ${product.size}` : ""}
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    <div>
                      <span className="text-lg font-bold text-blue-600">
                        {formatCurrency(product.price)}
                      </span>
                      <span className="text-xs text-gray-400 ml-1">
                        ({formatKHR(product.price * EXCHANGE_RATE)})
                      </span>
                    </div>
                    <span className="text-sm text-gray-600">
                      {t("products.stock")}:{" "}
                      <span className={product.stock < (product.minStock || 300) ? "text-red-500 font-bold" : "font-medium"}>
                        {product.stock}
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-gray-100">
                    <button onClick={() => openModal(product)} className="p-2 hover:bg-gray-100 rounded-lg" title="Edit">
                      <Edit size={18} className="text-gray-600" />
                    </button>
                    <button onClick={() => handleDelete(product._id)} className="p-2 hover:bg-red-50 rounded-lg" title="Delete">
                      <Trash2 size={18} className="text-red-500" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      </div>
      )}

      {mode === 'paste' && (
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <ClipboardPaste size={20} className="text-blue-600" />Create Products (Paste SKU)
          </h2>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Paste product data from Excel (tab-separated)</label>
            <textarea value={pasteText} onChange={handlePasteTextChange} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono text-sm" rows={8} placeholder={"Paste from Excel — first row can be headers\n\nFast mode (3 columns): SKU\tUnit\tQty\n\nExample:\nSKU\tName\tPrice\tCost\tQuantity\nSKU001\tPlain panel\t12.50\t8.00\t100\n\nFast mode example:\n石皮A-12610（奶酪色8）\t片\t22"} />
            <p className="text-xs text-gray-500 mt-1">First row can be column headers (auto-detected). Without headers: <strong>3 columns = SKU, Unit, Qty</strong> (fast mode, name defaults to SKU); otherwise default order: SKU, Name, Price, Cost, Quantity, MinStock, Unit, Size, Barcode, Category.</p>
          </div>
          {pasteRows.length > 0 && (
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-medium text-gray-700">
                  {pasteRows.filter(r => r.status === 'new').length} new, {pasteRows.filter(r => r.status === 'duplicate').length + pasteRows.filter(r => r.status === 'duplicate_in_list').length} duplicates
                </label>
                {pasteRows.some(r => r.status !== 'new') && (
                  <span className="text-xs text-amber-600 flex items-center gap-1">
                    <AlertTriangle size={14} />
                    {pasteRows.filter(r => r.status === 'duplicate').length} already in database, {pasteRows.filter(r => r.status === 'duplicate_in_list').length} duplicated in paste
                  </span>
                )}
              </div>
              <div className="max-h-96 overflow-y-auto border border-gray-200 rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-gray-600 w-10">#</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600">SKU</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Name</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Price</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Cost</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Qty</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600 w-20">Min</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600">Unit</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600">Size</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600">Category</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600 w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pasteRows.map((row, i) => (
                      <tr key={i} className={`border-t border-gray-100 ${row.status !== 'new' ? 'bg-gray-50 opacity-60' : ''}`}>
                        <td className="px-3 py-1.5 text-gray-500 text-xs">{i + 1}</td>
                        <td className="px-3 py-1.5">
                          <input type="text" value={row.sku} onChange={(e) => updatePasteRow(i, 'sku', e.target.value)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs font-mono" placeholder="SKU" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="text" value={row.name} onChange={(e) => updatePasteRow(i, 'name', e.target.value)} className={`w-full px-2 py-1 border rounded text-xs ${!row.name ? 'border-red-300 bg-red-50' : 'border-gray-200'}`} disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="number" step="0.01" value={row.price} onChange={(e) => updatePasteRow(i, 'price', parseFloat(e.target.value) || 0)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="number" step="0.01" value={row.cost} onChange={(e) => updatePasteRow(i, 'cost', parseFloat(e.target.value) || 0)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="number" value={row.quantity} onChange={(e) => updatePasteRow(i, 'quantity', parseInt(e.target.value) || 0)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="number" value={row.minStock} onChange={(e) => updatePasteRow(i, 'minStock', parseInt(e.target.value) || 0)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="text" value={row.unit} onChange={(e) => updatePasteRow(i, 'unit', e.target.value)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="text" value={row.size} onChange={(e) => updatePasteRow(i, 'size', e.target.value)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} />
                        </td>
                        <td className="px-3 py-1.5">
                          <input type="text" value={row.category} onChange={(e) => updatePasteRow(i, 'category', e.target.value)} className="w-full px-2 py-1 border border-gray-200 rounded text-xs text-center" disabled={row.status !== 'new'} placeholder="Category name" />
                        </td>
                        <td className="px-3 py-1.5 text-center">
                          <button onClick={() => removePasteRow(i)} className="p-1 text-red-500 hover:bg-red-100 rounded"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {pasteRows.filter(r => r.status === 'new' && r.name).length > 0 && (
            <div className="bg-blue-50 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm">
                <span>Products to create:</span>
                <span className="font-medium">{pasteRows.filter(r => r.status === 'new' && r.name).length}</span>
              </div>
            </div>
          )}
          <button onClick={handlePasteSubmit} disabled={pasteLoading || pasteRows.filter(r => r.status === 'new' && r.name).length === 0} className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50">
            {pasteLoading ? 'Creating...' : `Create ${pasteRows.filter(r => r.status === 'new' && r.name).length} Products`}
          </button>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-800">
                {editingProduct
                  ? t("products.editProduct")
                  : t("products.addProduct")}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X size={24} />
              </button>
            </div>
            <div className="flex gap-6 p-6">
              <div className="flex-1 space-y-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t("products.name")} *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        SKU
                      </label>
                      <input
                        type="text"
                        value={formData.sku}
                        onChange={(e) =>
                          setFormData({ ...formData, sku: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Barcode
                      </label>
                      <input
                        type="text"
                        value={formData.barcode}
                        onChange={(e) =>
                          setFormData({ ...formData, barcode: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t("products.category")}
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="">{t("products.selectCategory")}</option>
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Unit
                      </label>
                      <select
                        value={formData.unit}
                        onChange={(e) =>
                          setFormData({ ...formData, unit: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <option value="">{t("products.selectUnit")}</option>
                        {UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t("products.size")}
                      </label>
                      <input
                        type="text"
                        value={formData.size}
                        onChange={(e) =>
                          setFormData({ ...formData, size: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="S, M, L, XL"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t("products.price")} *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.price}
                        onChange={(e) =>
                          setFormData({ ...formData, price: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t("products.cost")}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.cost}
                        onChange={(e) =>
                          setFormData({ ...formData, cost: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t("products.stock")}
                      </label>
                      <input
                        type="number"
                        value={formData.quantity}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            quantity: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t("products.minStock")}
                      </label>
                      <input
                        type="number"
                        value={formData.minStock}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            minStock: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div className="flex items-center h-full pt-6">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.isActive}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              isActive: e.target.checked,
                            })
                          }
                          className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                        />
                        <span className="text-sm font-medium text-gray-700">
                          {t("products.active")}
                        </span>
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center h-full pt-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.isApproved}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            isApproved: e.target.checked,
                          })
                        }
                        className="w-5 h-5 text-green-600 rounded focus:ring-green-500"
                      />
                      <span className="text-sm font-medium text-gray-700">
                        Show on Storefront
                      </span>
                    </label>
                  </div>
                  <div className="flex gap-3 pt-4 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 font-medium"
                    >
                      {t("products.cancel")}
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                    >
                      {editingProduct
                        ? t("products.update")
                        : t("products.create")}
                    </button>
                  </div>
                </form>
              </div>
              <div className="w-64 space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-500 hover:bg-gray-50 transition-colors aspect-square"
                >
                  {imagePreview ? (
                    <div className="relative w-23 h-23">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="w-full h-full object-cover rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleImageRemove();
                        }}
                        className="absolute -top-2 -right-2 w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Camera className="text-gray-400 mb-2" size={48} />
                      <span className="text-sm text-gray-500">
                        {t("products.addPhoto")}
                      </span>
                      <span className="text-xs text-gray-400 mt-1">
                        {t("products.photoHint")}
                      </span>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {hoveredImage && (
        <div className=" text-center fixed top-1/4 left-1/2 -translate-x-1/2 pointer-events-none z-50">
          <div className="bg-white rounded-lg shadow-2xl border border-gray-200 p-2">
            <img
              src={hoveredImage}
              alt="Preview"
              className="w-264 h-264 object-cover rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
}
