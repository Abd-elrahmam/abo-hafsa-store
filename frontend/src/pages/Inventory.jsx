import { useEffect, useState } from 'react';
import api, { getFileUrl } from '../api/axios';
import ImageUploader from '../components/ImageUploader';

const EMPTY = {
  type: 'phone',
  name: '',
  brand: '',
  imei: '',
  condition: 'used',
  purchasePrice: '',
  sellingPrice: '',
  quantity: 1,
  imageUrl: '',
};

const DEFAULT_CATEGORIES = [
  { value: 'phone', label: 'موبايل' },
  { value: 'accessory', label: 'إكسسوار' },
];

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('');
  const [categories, setCategories] = useState(() => {
    const saved = localStorage.getItem('inventory_categories');
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });
  const [activeTab, setActiveTab] = useState('phone');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // The landing page can't read this browser's localStorage, so each product in a
  // custom category also stores the category's display name. Older products that
  // were saved before that get their label filled in here, once, quietly.
  const backfillLabels = (list) => {
    list
      .filter((i) => !i.categoryLabel && i.type !== 'phone' && i.type !== 'accessory')
      .forEach((i) => {
        const cat = categories.find((c) => c.value === i.type);
        if (cat) api.put(`/products/${i._id}`, { categoryLabel: cat.label }).catch(() => {});
      });
  };

  const load = () => {
    api
      .get('/products')
      .then((res) => {
        setItems(res.data);
        backfillLabels(res.data);
      })
      .catch((err) => console.error(err));
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return;
    const newValue = `cat_${Date.now()}`;
    const newCat = { value: newValue, label: newCategoryName.trim() };
    const updatedCats = [...categories, newCat];
    setCategories(updatedCats);
    localStorage.setItem('inventory_categories', JSON.stringify(updatedCats));
    setForm({ ...form, type: newValue });
    setActiveTab(newValue);
    setNewCategoryName('');
    setShowAddCategory(false);
  };

  const getCategoryLabel = (typeVal) => {
    const cat = categories.find((c) => c.value === typeVal);
    return cat ? cat.label : typeVal;
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      categoryLabel: getCategoryLabel(form.type),
      purchasePrice: Number(form.purchasePrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      quantity: Number(form.quantity) || 1,
    };
    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
      } else {
        await api.post('/products', payload);
      }
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || 'معرفناش نحفظ المنتج، حاول تاني.');
    }
  };

  const edit = (item) => {
    setForm({ ...item });
    setEditingId(item._id);
    if (item.type !== activeTab) {
      setActiveTab(item.type);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (id) => {
    if (!confirm('متأكد إنك عايز تمسح المنتج ده؟')) return;
    await api.delete(`/products/${id}`);
    load();
  };

  const markSold = async (id) => {
    await api.put(`/products/${id}`, { status: 'sold' });
    load();
  };

  // Hide/show on the public site without deleting. Stays in the inventory either way.
  const toggleHidden = async (item) => {
    try {
      await api.put(`/products/${item._id}`, { hidden: !item.hidden });
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نغيّر حالة الظهور، حاول تاني.');
    }
  };

  const activeItems = items.filter((i) => i.type === activeTab);
  const filtered = activeItems.filter((i) =>
    i.name.toLowerCase().includes(filter.toLowerCase())
  );

  // كلاس موحد للـ Select عشان شكله يبقى حلو
  const selectClass = "w-full bg-panel text-cream border border-panel2 rounded-xl px-4 py-2.5 text-sm outline-none appearance-none transition-colors focus:border-teal cursor-pointer";
  // السهم المخصص (SVG)
  const arrowBg = "url(\"data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e\")";

  return (
    <div>
      <h1 className="font-display font-800 text-2xl text-cream mb-6">المخزون</h1>

      <form onSubmit={submit} className="bg-panel border border-panel2 rounded-2xl p-6 mb-8 grid sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3">
          <ImageUploader
            label="صورة المنتج"
            value={form.imageUrl}
            onChange={(url) => setForm({ ...form, imageUrl: url })}
          />
        </div>

        {/* قسم اختيار الفئة مع زرار الإضافة */}
        <div className="flex gap-2 items-center">
          <select
            name="type"
            value={form.type}
            onChange={handleChange}
            className={selectClass}
            style={{ backgroundImage: arrowBg, backgroundRepeat: 'no-repeat', backgroundPosition: 'left 1rem center', backgroundSize: '1.2rem' }}
          >
            {categories.map((cat) => (
              <option key={cat.value} value={cat.value} className="bg-panel text-cream">
                {cat.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowAddCategory(!showAddCategory)}
            className="bg-panel2 text-cream px-3 py-2.5 rounded-xl border border-panel2 hover:bg-panel2/80 transition-colors shrink-0"
            title="إضافة فئة جديدة"
          >
            +
          </button>
        </div>

        <input name="name" value={form.name} onChange={handleChange} placeholder="اسم المنتج" className="input" required />
        <input name="brand" value={form.brand} onChange={handleChange} placeholder="الماركة" className="input" />

        {form.type === 'phone' && (
          <input name="imei" value={form.imei} onChange={handleChange} placeholder="IMEI" className="input" />
        )}

        <select
          name="condition"
          value={form.condition}
          onChange={handleChange}
          className={selectClass}
          style={{ backgroundImage: arrowBg, backgroundRepeat: 'no-repeat', backgroundPosition: 'left 1rem center', backgroundSize: '1.2rem' }}
        >
          <option value="new" className="bg-panel text-cream">جديد</option>
          <option value="used" className="bg-panel text-cream">مستعمل</option>
        </select>

        <input name="purchasePrice" value={form.purchasePrice} onChange={handleChange} type="number" placeholder="سعر الشراء" className="input" />
        <input name="sellingPrice" value={form.sellingPrice} onChange={handleChange} type="number" placeholder="سعر البيع" className="input" />

        {form.type !== 'phone' && (
          <input name="quantity" value={form.quantity} onChange={handleChange} type="number" placeholder="الكمية" className="input" />
        )}

        <div className="sm:col-span-3 flex gap-3">
          <button type="submit" className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl">
            {editingId ? 'حفظ التعديل' : 'إضافة للمخزون'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY);
                setEditingId(null);
              }}
              className="text-muted text-sm"
            >
              إلغاء
            </button>
          )}
        </div>
      </form>

      {showAddCategory && (
        <div className="bg-panel border border-teal/30 rounded-2xl p-4 mb-4 flex gap-3 items-center">
          <input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="اسم الفئة الجديدة (مثلاً: ساعات)"
            className="input max-w-xs"
            autoFocus
          />
          <button onClick={handleAddCategory} className="bg-teal text-deep font-bold px-4 py-2 rounded-lg text-sm">إضافة الفئة</button>
          <button onClick={() => setShowAddCategory(false)} className="text-muted text-sm">إلغاء</button>
        </div>
      )}

      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
        {categories.map((cat) => {
          const count = items.filter((i) => i.type === cat.value).length;
          return (
            <button
              key={cat.value}
              onClick={() => setActiveTab(cat.value)}
              className={`whitespace-nowrap px-5 py-2.5 rounded-xl font-display font-700 text-sm transition-colors ${
                activeTab === cat.value
                  ? 'bg-teal text-deep'
                  : 'bg-panel border border-panel2 text-muted hover:text-cream'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="دور باسم المنتج..."
        className="input max-w-xs mb-4"
      />

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted text-right border-b border-panel2">
              <th className="py-2"></th>
              <th>الاسم</th>
              <th>النوع</th>
              <th>الحالة</th>
              <th>شراء</th>
              <th>بيع</th>
              <th>الحالة</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item._id} className={`border-b border-panel2/50 ${item.hidden ? 'opacity-60' : ''}`}>
                <td className="py-3">
                  {item.imageUrl ? (
                    <img src={getFileUrl(item.imageUrl)} alt={item.name} className="w-10 h-10 rounded-lg object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-panel2" />
                  )}
                </td>
                <td className="py-3 text-cream">{item.name}</td>
                <td className="text-muted">{getCategoryLabel(item.type)}</td>
                <td className="text-muted">{item.condition === 'new' ? 'جديد' : 'مستعمل'}</td>
                <td className="font-mono text-muted">{item.purchasePrice}</td>
                <td className="font-mono text-gold">{item.sellingPrice}</td>
                <td>
                  <span className={item.status === 'in_stock' ? 'text-teal' : 'text-muted'}>
                    {item.status === 'in_stock' ? 'متاح' : item.status === 'sold' ? 'اتباع' : 'محجوز'}
                  </span>
                  {item.hidden && item.status === 'in_stock' && (
                    <span className="block text-xs text-muted">مخفي من الموقع</span>
                  )}
                </td>
                <td className="text-left space-x-2 space-x-reverse whitespace-nowrap">
                  {item.status === 'in_stock' && (
                    <button onClick={() => markSold(item._id)} className="text-xs text-teal">
                      اتباع
                    </button>
                  )}
                  {item.status === 'in_stock' && (
                    <button onClick={() => toggleHidden(item)} className="text-xs text-cream mx-2">
                      {item.hidden ? 'إظهار' : 'إخفاء'}
                    </button>
                  )}
                  <button onClick={() => edit(item)} className="text-xs text-gold mx-2">
                    تعديل
                  </button>
                  <button onClick={() => remove(item._id)} className="text-xs text-red-400">
                    مسح
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="8" className="py-8 text-center text-muted">
                  مفيش منتجات في القسم ده لسه.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}