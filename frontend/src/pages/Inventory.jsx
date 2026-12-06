import { useEffect, useState } from 'react';
import api, { getFileUrl } from '../api/axios';
import ImageUploader from '../components/ImageUploader';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const CATEGORIES_KEY = 'inventory_categories';
const VIEW_KEY = 'inventory_view';
const PAGE_SIZE = 30;

const DEFAULT_CATEGORIES = [
  { value: 'phone', label: 'موبايل' },
  { value: 'accessory', label: 'إكسسوار' },
];

const EMPTY_FORM = {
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

// One "state" per product, combining status + hidden, so it can be filtered as one thing.
const STATE_ORDER = ['available', 'hidden', 'reserved', 'sold'];
const STATE_META = {
  available: { label: 'متاح', badge: 'متاح', color: '#047857' },
  hidden: { label: 'مخفي', badge: 'مخفي من الموقع', color: '#475569' },
  reserved: { label: 'محجوز', badge: 'محجوز', color: '#2563EB' },
  sold: { label: 'اتباع', badge: 'اتباع', color: '#B45309' },
};

// Must match the value used for "reserved" in the Product model's status enum.
const RESERVED_STATUS = 'reserved';

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'priceAsc', label: 'السعر: الأقل' },
  { value: 'priceDesc', label: 'السعر: الأعلى' },
  { value: 'name', label: 'الاسم' },
];

// Select styling (custom arrow) used by the form
const SELECT_CLASS =
  'w-full bg-panel text-cream border border-panel2 rounded-xl px-4 py-2.5 text-sm outline-none appearance-none transition-colors focus:border-teal cursor-pointer';
const ARROW_STYLE = {
  backgroundImage:
    "url(\"data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'left 1rem center',
  backgroundSize: '1.2rem',
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const loadSavedCategories = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CATEGORIES_KEY));
    return Array.isArray(saved) && saved.length ? saved : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
};

const loadSavedView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'list';
  } catch {
    return 'list';
  }
};

const getState = (item) => {
  if (item.status === 'sold') return 'sold';
  if (item.status === 'in_stock') return item.hidden ? 'hidden' : 'available';
  return 'reserved';
};

// "active" = everything that's still in the shop (not sold yet). It's the default view.
const matchesState = (item, filter) => {
  if (filter === 'all') return true;
  if (filter === 'active') return getState(item) !== 'sold';
  return getState(item) === filter;
};

const formFromItem = (item) => ({
  type: item.type || 'phone',
  name: item.name || '',
  brand: item.brand || '',
  imei: item.imei || '',
  condition: item.condition || 'used',
  purchasePrice: item.purchasePrice ?? '',
  sellingPrice: item.sellingPrice ?? '',
  quantity: item.quantity ?? 1,
  imageUrl: item.imageUrl || '',
});

const sortItems = (list, sortBy) => {
  const arr = [...list];
  switch (sortBy) {
    case 'priceAsc':
      return arr.sort((a, b) => (a.sellingPrice || 0) - (b.sellingPrice || 0));
    case 'priceDesc':
      return arr.sort((a, b) => (b.sellingPrice || 0) - (a.sellingPrice || 0));
    case 'name':
      return arr.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    default:
      return arr.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
};

const money = (n) => Number(n || 0).toLocaleString('en-US');

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(loadSavedCategories);
  const [activeTab, setActiveTab] = useState('phone');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('active');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState(loadSavedView);
  const [limit, setLimit] = useState(PAGE_SIZE);

  /* ---------- data ---------- */

  // The landing page can't read this browser's localStorage, so each product in a
  // custom category also stores the category's display name. Older products saved
  // before that get their label filled in here, quietly.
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

  // Start from the first page again whenever the list being looked at changes
  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [activeTab, search, stateFilter, conditionFilter, sortBy]);

  const getCategoryLabel = (typeVal) => {
    const cat = categories.find((c) => c.value === typeVal);
    return cat ? cat.label : typeVal;
  };

  const changeView = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_KEY, mode);
    } catch {
      /* ignore */
    }
  };

  /* ---------- categories ---------- */

  const addCategory = () => {
    const label = newCategoryName.trim();
    if (!label) return;

    const existing = categories.find((c) => c.label === label);
    if (existing) {
      setActiveTab(existing.value);
    } else {
      const newCat = { value: `cat_${Date.now()}`, label };
      const updated = [...categories, newCat];
      setCategories(updated);
      try {
        localStorage.setItem(CATEGORIES_KEY, JSON.stringify(updated));
      } catch {
        /* ignore */
      }
      setActiveTab(newCat.value);
    }
    setNewCategoryName('');
    setShowAddCategory(false);
  };

  /* ---------- form ---------- */

  const openNewForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, type: activeTab }); // new product starts in the open category
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const startEdit = (item) => {
    setForm(formFromItem(item));
    setEditingId(item._id);
    setShowForm(true);
    if (item.type !== activeTab) setActiveTab(item.type);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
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
      closeForm();
      load();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || 'معرفناش نحفظ المنتج، حاول تاني.');
    } finally {
      setSaving(false);
    }
  };

  /* ---------- product actions ---------- */

  const runAction = async (fn, errorMessage) => {
    try {
      await fn();
      load();
    } catch (err) {
      console.error(err);
      alert(errorMessage);
    }
  };

  const markSold = (item) =>
    runAction(() => api.put(`/products/${item._id}`, { status: 'sold' }), 'معرفناش نسجّل البيع، حاول تاني.');

  const reserveItem = (item) =>
    runAction(
      () => api.put(`/products/${item._id}`, { status: RESERVED_STATUS }),
      'معرفناش نحجز المنتج، حاول تاني.'
    );

  const releaseItem = (item) =>
    runAction(
      () => api.put(`/products/${item._id}`, { status: 'in_stock' }),
      'معرفناش نلغي الحجز، حاول تاني.'
    );

  // Hide/show on the public site without deleting. Stays in the inventory either way.
  const toggleHidden = (item) =>
    runAction(
      () => api.put(`/products/${item._id}`, { hidden: !item.hidden }),
      'معرفناش نغيّر حالة الظهور، حاول تاني.'
    );

  const removeItem = (item) => {
    if (!confirm(`متأكد إنك عايز تمسح "${item.name}"؟ مش هتقدر ترجعه.`)) return;
    runAction(() => api.delete(`/products/${item._id}`), 'معرفناش نمسح المنتج، حاول تاني.');
  };

  const actionProps = (item) => ({
    item,
    onSold: () => markSold(item),
    onReserve: () => reserveItem(item),
    onRelease: () => releaseItem(item),
    onToggleHidden: () => toggleHidden(item),
    onEdit: () => startEdit(item),
    onRemove: () => removeItem(item),
  });

  /* ---------- filtering ---------- */

  const q = search.trim().toLowerCase();

  // 1) this category, 2) search + condition → counts for the state chips come from here
  const base = items
    .filter((i) => i.type === activeTab)
    .filter((i) => !q || [i.name, i.brand, i.imei].some((v) => (v || '').toLowerCase().includes(q)))
    .filter((i) => conditionFilter === 'all' || i.condition === conditionFilter);

  const chips = [
    { key: 'active', label: 'الحالية', count: base.filter((i) => matchesState(i, 'active')).length },
    { key: 'all', label: 'الكل', count: base.length },
    ...STATE_ORDER.map((s) => ({
      key: s,
      label: STATE_META[s].label,
      count: base.filter((i) => getState(i) === s).length,
    })),
  ];

  // 3) state chip, 4) sort, 5) paging
  const visible = sortItems(
    base.filter((i) => matchesState(i, stateFilter)),
    sortBy
  );
  const shown = visible.slice(0, limit);

  const categoryTotal = items.filter((i) => i.type === activeTab).length;
  const hasActiveFilters = Boolean(q) || stateFilter !== 'active' || conditionFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setStateFilter('active');
    setConditionFilter('all');
  };

  /* ---------- render ---------- */

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="font-display font-800 text-2xl text-cream">المخزون</h1>
        <button
          onClick={showForm ? closeForm : openNewForm}
          className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl hover:opacity-90 transition"
        >
          {showForm ? 'إلغاء' : '+ إضافة منتج'}
        </button>
      </div>

      {showForm && (
        <ProductForm
          form={form}
          setForm={setForm}
          categories={categories}
          editing={Boolean(editingId)}
          saving={saving}
          onSubmit={submit}
          onCancel={closeForm}
        />
      )}

      {/* Category tabs: each category on its own */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
        {categories.map((cat) => {
          const count = items.filter((i) => i.type === cat.value).length;
          return (
            <TabButton key={cat.value} active={activeTab === cat.value} onClick={() => setActiveTab(cat.value)}>
              {cat.label} ({count})
            </TabButton>
          );
        })}
        <button
          onClick={() => setShowAddCategory((s) => !s)}
          className="whitespace-nowrap px-4 py-2.5 rounded-xl text-sm text-teal border border-dashed border-teal/40 hover:bg-teal/10 transition-colors"
        >
          + فئة جديدة
        </button>
      </div>

      {showAddCategory && (
        <div className="bg-panel border border-teal/30 rounded-2xl p-4 mb-4 flex flex-wrap gap-3 items-center">
          <input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addCategory()}
            placeholder="اسم الفئة الجديدة (مثلاً: ساعات)"
            className="input max-w-xs"
            autoFocus
          />
          <button onClick={addCategory} className="bg-teal text-deep font-bold px-4 py-2 rounded-lg text-sm">
            إضافة الفئة
          </button>
          <button onClick={() => setShowAddCategory(false)} className="text-muted text-sm">
            إلغاء
          </button>
        </div>
      )}

      <FilterBar
        search={search}
        onSearch={setSearch}
        conditionFilter={conditionFilter}
        onCondition={setConditionFilter}
        sortBy={sortBy}
        onSort={setSortBy}
        stateFilter={stateFilter}
        onState={setStateFilter}
        chips={chips}
        hasActiveFilters={hasActiveFilters}
        onClear={clearFilters}
      />

      {/* Result count + view switch */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-muted">
          {visible.length === 0 ? '' : `عرض ${shown.length} من ${visible.length}`}
        </p>
        <div className="flex rounded-xl border border-panel2 overflow-hidden text-sm">
          {[
            { key: 'list', label: 'قائمة' },
            { key: 'cards', label: 'كروت' },
          ].map((v) => (
            <button
              key={v.key}
              onClick={() => changeView(v.key)}
              className={`px-4 py-1.5 transition-colors ${
                viewMode === v.key ? 'bg-teal text-deep font-bold' : 'text-muted hover:text-cream'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products */}
      {visible.length === 0 ? (
        <div className="bg-panel border border-panel2 rounded-2xl p-10 text-center">
          <p className="text-muted text-sm">
            {categoryTotal === 0 ? 'مفيش منتجات في القسم ده لسه.' : 'مفيش نتايج بالفلاتر دي.'}
          </p>
          {categoryTotal > 0 && hasActiveFilters && (
            <button onClick={clearFilters} className="mt-3 text-sm text-teal hover:underline">
              مسح الفلاتر
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-panel border border-panel2 rounded-2xl divide-y divide-panel2 overflow-hidden">
          {shown.map((item) => (
            <ProductRow key={item._id} {...actionProps(item)} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => (
            <ProductCard key={item._id} {...actionProps(item)} />
          ))}
        </div>
      )}

      {visible.length > shown.length && (
        <div className="mt-6 text-center">
          <button
            onClick={() => setLimit((l) => l + PAGE_SIZE)}
            className="px-6 py-2.5 rounded-xl border border-panel2 text-cream hover:border-teal transition-colors text-sm"
          >
            عرض المزيد ({visible.length - shown.length} متبقي)
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap px-5 py-2.5 rounded-xl font-display font-700 text-sm transition-colors ${
        active ? 'bg-teal text-deep' : 'bg-panel border border-panel2 text-muted hover:text-cream'
      }`}
    >
      {children}
    </button>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-sm transition-colors border ${
        active ? 'bg-teal text-deep border-teal font-bold' : 'border-panel2 text-muted hover:text-cream'
      }`}
    >
      {children}
    </button>
  );
}

function FilterBar({
  search,
  onSearch,
  conditionFilter,
  onCondition,
  sortBy,
  onSort,
  stateFilter,
  onState,
  chips,
  hasActiveFilters,
  onClear,
}) {
  return (
    <div className="mb-5 space-y-3">
      {/* Wrapped in fixed-width divs so the dropdowns don't stretch to full width */}
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:flex-1 sm:min-w-[220px]">
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="دور بالاسم أو الماركة أو الـ IMEI..."
            className="input w-full"
          />
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-44">
          <select value={conditionFilter} onChange={(e) => onCondition(e.target.value)} className="input w-full">
            <option value="all">جديد ومستعمل</option>
            <option value="new">جديد بس</option>
            <option value="used">مستعمل بس</option>
          </select>
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-48">
          <select value={sortBy} onChange={(e) => onSort(e.target.value)} className="input w-full">
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                ترتيب: {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <Chip key={c.key} active={stateFilter === c.key} onClick={() => onState(c.key)}>
            {c.label} ({c.count})
          </Chip>
        ))}
        {hasActiveFilters && (
          <button onClick={onClear} className="text-sm text-teal hover:underline mr-2">
            مسح الفلاتر
          </button>
        )}
      </div>
    </div>
  );
}

function ProductForm({ form, setForm, categories, editing, saving, onSubmit, onCancel }) {
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <form
      onSubmit={onSubmit}
      className="bg-panel border border-panel2 rounded-2xl p-6 mb-6 grid sm:grid-cols-3 gap-4"
    >
      <div className="sm:col-span-3">
        <ImageUploader
          label="صورة المنتج"
          value={form.imageUrl}
          onChange={(url) => setForm({ ...form, imageUrl: url })}
        />
      </div>

      <select name="type" value={form.type} onChange={handleChange} className={SELECT_CLASS} style={ARROW_STYLE}>
        {categories.map((cat) => (
          <option key={cat.value} value={cat.value} className="bg-panel text-cream">
            {cat.label}
          </option>
        ))}
      </select>

      <input name="name" value={form.name} onChange={handleChange} placeholder="اسم المنتج" className="input" required />
      <input name="brand" value={form.brand} onChange={handleChange} placeholder="الماركة" className="input" />

      {form.type === 'phone' && (
        <input name="imei" value={form.imei} onChange={handleChange} placeholder="IMEI" className="input" />
      )}

      <select
        name="condition"
        value={form.condition}
        onChange={handleChange}
        className={SELECT_CLASS}
        style={ARROW_STYLE}
      >
        <option value="new" className="bg-panel text-cream">جديد</option>
        <option value="used" className="bg-panel text-cream">مستعمل</option>
      </select>

      <input name="purchasePrice" value={form.purchasePrice} onChange={handleChange} type="number" placeholder="سعر الشراء" className="input" />
      <input name="sellingPrice" value={form.sellingPrice} onChange={handleChange} type="number" placeholder="سعر البيع" className="input" />

      {form.type !== 'phone' && (
        <input name="quantity" value={form.quantity} onChange={handleChange} type="number" placeholder="الكمية" className="input" />
      )}

      <div className="sm:col-span-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl disabled:opacity-50"
        >
          {saving ? 'بيتحفظ...' : editing ? 'حفظ التعديل' : 'إضافة للمخزون'}
        </button>
        <button type="button" onClick={onCancel} className="text-muted text-sm">
          إلغاء
        </button>
      </div>
    </form>
  );
}

// Same buttons in both views
function ProductActions({ item, onSold, onReserve, onRelease, onToggleHidden, onEdit, onRemove }) {
  const state = getState(item);
  const inStock = item.status === 'in_stock';
  const isReserved = state === 'reserved';

  const outline =
    'text-xs text-cream border border-panel2 rounded-lg px-3 py-1.5 hover:border-teal transition-colors';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {(inStock || isReserved) && (
        <button onClick={onSold} className="text-xs bg-teal text-deep font-bold rounded-lg px-3 py-1.5">
          اتباع
        </button>
      )}
      {inStock && (
        <button onClick={onReserve} className={outline}>
          حجز
        </button>
      )}
      {isReserved && (
        <button onClick={onRelease} className={outline}>
          إلغاء الحجز
        </button>
      )}
      {inStock && (
        <button onClick={onToggleHidden} className={outline}>
          {item.hidden ? 'إظهار' : 'إخفاء'}
        </button>
      )}
      <button
        onClick={onEdit}
        className="text-xs text-gold border border-gold/30 rounded-lg px-3 py-1.5 hover:bg-gold/10 transition-colors"
      >
        تعديل
      </button>
      <button
        onClick={onRemove}
        className="text-xs text-red-400 border border-red-400/30 rounded-lg px-3 py-1.5 hover:bg-red-400/10 transition-colors"
      >
        مسح
      </button>
    </div>
  );
}

function Thumb({ item, size }) {
  return (
    <div
      className="rounded-lg overflow-hidden bg-panel2/40 shrink-0 flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {item.imageUrl ? (
        <img
          src={getFileUrl(item.imageUrl)}
          alt={item.name}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        <span className="text-muted" style={{ fontSize: '0.6rem' }}>
          بدون صورة
        </span>
      )}
    </div>
  );
}

// Compact row: the default view, so many products stay easy to scan
function ProductRow(props) {
  const { item } = props;
  const state = getState(item);
  const meta = STATE_META[state];
  const profit = (item.sellingPrice || 0) - (item.purchasePrice || 0);
  const showProfit = item.sellingPrice > 0 && item.purchasePrice > 0;

  const details = [
    item.brand,
    item.condition === 'new' ? 'جديد' : 'مستعمل',
    item.type !== 'phone' ? `الكمية ${item.quantity}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 ${
        state === 'hidden' || state === 'sold' ? 'opacity-75' : ''
      }`}
    >
      <Thumb item={item} size="3.5rem" />

      <div className="flex-1 min-w-[10rem]">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display font-700 text-cream leading-snug">{item.name}</p>
          <span
            className="text-xs font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: meta.color, color: '#fff' }}
          >
            {meta.badge}
          </span>
        </div>
        <p className="text-xs text-muted mt-0.5">{details}</p>
        {item.type === 'phone' && item.imei && (
          <p className="font-mono text-xs text-muted mt-0.5" style={{ direction: 'ltr', textAlign: 'right' }}>
            IMEI: {item.imei}
          </p>
        )}
      </div>

      <div className="min-w-[7.5rem]">
        <p className="font-mono font-bold text-gold">
          {money(item.sellingPrice)} <span className="text-xs">ج.م</span>
        </p>
        <p className="text-xs text-muted mt-0.5">
          شراء {money(item.purchasePrice)}
          {showProfit && (
            <>
              {' · ربح '}
              <span className={profit >= 0 ? 'text-teal' : 'text-red-400'}>{money(profit)}</span>
            </>
          )}
        </p>
      </div>

      <div className="w-full sm:w-auto">
        <ProductActions {...props} />
      </div>
    </div>
  );
}

function ProductCard(props) {
  const { item } = props;
  const state = getState(item);
  const meta = STATE_META[state];
  const profit = (item.sellingPrice || 0) - (item.purchasePrice || 0);
  const showProfit = item.sellingPrice > 0 && item.purchasePrice > 0;

  return (
    <div
      className={`bg-panel border border-panel2 rounded-2xl overflow-hidden flex flex-col ${
        state === 'hidden' || state === 'sold' ? 'opacity-75' : ''
      }`}
    >
      {/* Image + badges */}
      <div className="relative bg-panel2/40" style={{ height: '8rem' }}>
        {item.imageUrl ? (
          <img
            src={getFileUrl(item.imageUrl)}
            alt={item.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted text-xs">مفيش صورة</div>
        )}
        <span
          className="absolute top-2 right-2 text-xs font-bold px-2.5 py-1 rounded-full"
          style={{ backgroundColor: meta.color, color: '#fff' }}
        >
          {meta.badge}
        </span>
        <span
          className="absolute top-2 left-2 text-xs px-2 py-1 rounded-md"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff' }}
        >
          {item.condition === 'new' ? 'جديد' : 'مستعمل'}
        </span>
      </div>

      {/* Details */}
      <div className="p-4 flex-1">
        <p className="font-display font-700 text-cream leading-snug">{item.name}</p>
        {item.brand && <p className="text-muted text-xs mt-0.5">{item.brand}</p>}
        {item.type === 'phone' && item.imei && (
          <p className="font-mono text-xs text-muted mt-1" style={{ direction: 'ltr', textAlign: 'right' }}>
            IMEI: {item.imei}
          </p>
        )}
        {item.type !== 'phone' && <p className="text-xs text-muted mt-1">الكمية: {item.quantity}</p>}

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-xs text-muted">شراء</p>
            <p className="font-mono text-sm text-muted">{money(item.purchasePrice)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">بيع</p>
            <p className="font-mono text-base font-bold text-gold">{money(item.sellingPrice)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">ربح</p>
            <p className={`font-mono text-sm ${showProfit ? (profit >= 0 ? 'text-teal' : 'text-red-400') : 'text-muted'}`}>
              {showProfit ? money(profit) : '—'}
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-panel2 bg-deep/20">
        <ProductActions {...props} />
      </div>
    </div>
  );
}