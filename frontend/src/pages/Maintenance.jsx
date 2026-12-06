import { useEffect, useState } from 'react';
import api from '../api/axios';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const VIEW_KEY = 'maintenance_view';
const PAGE_SIZE = 30;

// Same order and colors as the customer-facing ticket card
const STATUS_ORDER = ['received', 'diagnosing', 'in_repair', 'ready', 'delivered'];

const STATUS_META = {
  received: { label: 'تم الاستلام', color: '#2563EB' },
  diagnosing: { label: 'جاري الفحص', color: '#B45309' },
  in_repair: { label: 'قيد الإصلاح', color: '#C2410C' },
  ready: { label: 'جاهز للاستلام', color: '#047857' },
  delivered: { label: 'تم التسليم', color: '#475569' },
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'oldest', label: 'الأقدم' },
];

const todayStr = () => new Date().toISOString().slice(0, 10);

const EMPTY = {
  customerName: '',
  customerPhone: '',
  deviceModel: '',
  issueDescription: '',
  estimatedCost: '',
  receivedAt: todayStr(),
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const loadSavedView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'list';
  } catch {
    return 'list';
  }
};

const metaFor = (status) => STATUS_META[status] || { label: status, color: '#475569' };

// "active" = every ticket that hasn't been handed back to the customer yet. It's the default view.
const matchesStatus = (ticket, filter) => {
  if (filter === 'all') return true;
  if (filter === 'active') return ticket.status !== 'delivered';
  return ticket.status === filter;
};

const ticketDate = (t) => new Date(t.receivedAt || t.createdAt || 0);

const daysSince = (t) => {
  const d = ticketDate(t);
  if (!d.getTime()) return null;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
};

const dayLabel = (n) => {
  if (n === 0) return 'النهاردة';
  if (n === 1) return 'من يوم';
  if (n === 2) return 'من يومين';
  if (n <= 10) return `من ${n} أيام`;
  return `من ${n} يوم`;
};

const sortTickets = (list, sortBy) =>
  [...list].sort((a, b) => (sortBy === 'oldest' ? ticketDate(a) - ticketDate(b) : ticketDate(b) - ticketDate(a)));

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Maintenance() {
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState(loadSavedView);
  const [limit, setLimit] = useState(PAGE_SIZE);

  /* ---------- data ---------- */

  const load = () => {
    api
      .get('/maintenance')
      .then((res) => setTickets(res.data))
      .catch((err) => console.error('Failed to load tickets:', err));
  };

  useEffect(() => {
    load();
  }, []);

  // Start from the first page again whenever the list being looked at changes
  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [search, statusFilter, sortBy]);

  const changeView = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_KEY, mode);
    } catch {
      /* ignore */
    }
  };

  /* ---------- actions ---------- */

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await api.post('/maintenance', {
        ...form,
        estimatedCost: Number(form.estimatedCost) || 0,
        receivedAt: form.receivedAt ? new Date(form.receivedAt) : new Date(),
      });
      setForm({ ...EMPTY, receivedAt: todayStr() });
      setShowForm(false);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نفتح التذكرة، حاول تاني.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/maintenance/${id}`, { status });
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نغيّر الحالة، حاول تاني.');
    }
  };

  const removeTicket = async (t) => {
    if (!confirm(`متأكد إنك عايز تمسح تذكرة ${t.ticketNumber} الخاصة بـ ${t.customerName}؟ مش هتقدر ترجعها.`)) return;
    try {
      await api.delete(`/maintenance/${t._id}`);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نمسح التذكرة، حاول تاني.');
    }
  };

  const rowProps = (t) => ({
    ticket: t,
    onStatus: (status) => updateStatus(t._id, status),
    onRemove: () => removeTicket(t),
  });

  /* ---------- filtering ---------- */

  const q = search.trim().toLowerCase();

  // 1) search by customer name / phone / ticket number → counts for the chips come from here
  const base = tickets.filter(
    (t) =>
      !q ||
      [t.customerName, t.customerPhone, String(t.ticketNumber ?? '')].some((v) =>
        (v || '').toLowerCase().includes(q)
      )
  );

  const chips = [
    { key: 'active', label: 'الحالية', count: base.filter((t) => matchesStatus(t, 'active')).length },
    { key: 'all', label: 'الكل', count: base.length },
    ...STATUS_ORDER.map((s) => ({
      key: s,
      label: STATUS_META[s].label,
      color: STATUS_META[s].color,
      count: base.filter((t) => t.status === s).length,
    })),
  ];

  // 2) status chip, 3) sort, 4) paging
  const visible = sortTickets(
    base.filter((t) => matchesStatus(t, statusFilter)),
    sortBy
  );
  const shown = visible.slice(0, limit);

  const hasActiveFilters = Boolean(q) || statusFilter !== 'active';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('active');
  };

  /* ---------- render ---------- */

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="font-display font-800 text-2xl text-cream">الصيانة</h1>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl hover:opacity-90 transition"
        >
          {showForm ? 'إلغاء' : '+ تذكرة صيانة جديدة'}
        </button>
      </div>

      {/* New ticket form (collapsed by default so the list is the first thing you see) */}
      {showForm && (
        <form
          onSubmit={submit}
          className="bg-panel border border-panel2 rounded-2xl p-6 mb-6 grid sm:grid-cols-3 gap-4"
        >
          <input name="customerName" value={form.customerName} onChange={handleChange} placeholder="اسم العميل" className="input" required />
          <input name="customerPhone" value={form.customerPhone} onChange={handleChange} placeholder="رقم التليفون" className="input" required />
          <input name="deviceModel" value={form.deviceModel} onChange={handleChange} placeholder="موديل الجهاز" className="input" required />
          <input name="estimatedCost" value={form.estimatedCost} onChange={handleChange} type="number" placeholder="التكلفة التقريبية" className="input" />
          <input name="receivedAt" value={form.receivedAt} onChange={handleChange} type="date" className="input w-full" required />
          <div className="hidden sm:block" />
          <textarea
            name="issueDescription"
            value={form.issueDescription}
            onChange={handleChange}
            placeholder="وصف العطل"
            className="input sm:col-span-3"
            rows={2}
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-3 bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl w-fit hover:opacity-90 transition disabled:opacity-50"
          >
            {saving ? 'بيتحفظ...' : 'فتح التذكرة'}
          </button>
        </form>
      )}

      {/* Search + sort (wrapped in fixed-width divs so nothing stretches full width) */}
      <div className="flex flex-wrap gap-3 mb-3">
        <div className="w-full sm:flex-1 sm:min-w-[240px]">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="دور باسم العميل أو رقمه أو رقم التذكرة..."
            className="input w-full"
          />
        </div>
        <div className="w-full sm:w-44">
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input w-full">
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                ترتيب: {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* One chip per status, with live counts */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {chips.map((c) => (
          <Chip key={c.key} active={statusFilter === c.key} onClick={() => setStatusFilter(c.key)}>
            {c.color && (
              <span
                className="inline-block rounded-full ml-2 align-middle"
                style={{ width: '0.6rem', height: '0.6rem', backgroundColor: c.color }}
              />
            )}
            {c.label} ({c.count})
          </Chip>
        ))}
        {hasActiveFilters && (
          <button onClick={clearFilters} className="text-sm text-teal hover:underline mr-2">
            مسح الفلاتر
          </button>
        )}
      </div>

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

      {/* Tickets */}
      {visible.length === 0 ? (
        <div className="bg-panel border border-panel2 rounded-2xl p-10 text-center">
          <p className="text-muted text-sm">
            {tickets.length === 0 ? 'مفيش تذاكر صيانة لسه.' : 'مفيش نتايج بالفلاتر دي.'}
          </p>
          {tickets.length > 0 && hasActiveFilters && (
            <button onClick={clearFilters} className="mt-3 text-sm text-teal hover:underline">
              مسح الفلاتر
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-panel border border-panel2 rounded-2xl divide-y divide-panel2 overflow-hidden">
          {shown.map((t) => (
            <TicketRow key={t._id} {...rowProps(t)} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((t) => (
            <TicketCard key={t._id} {...rowProps(t)} />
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

// Status dropdown + delete, shared by both views
function TicketControls({ ticket, onStatus, onRemove }) {
  const meta = metaFor(ticket.status);
  return (
    <div className="flex items-center gap-2">
      <select
        value={ticket.status}
        onChange={(e) => onStatus(e.target.value)}
        className="input text-sm py-1.5 px-2 flex-1 sm:flex-none sm:w-40"
        style={{ borderColor: meta.color, borderWidth: '2px' }}
        aria-label="تغيير الحالة"
      >
        {STATUS_ORDER.map((value) => (
          <option key={value} value={value}>
            {STATUS_META[value].label}
          </option>
        ))}
      </select>
      <button
        onClick={onRemove}
        className="text-xs text-red-400 border border-red-400/30 rounded-lg px-3 py-2 hover:bg-red-400/10 transition-colors shrink-0"
      >
        مسح
      </button>
    </div>
  );
}

// Days since the device came in; turns red when a ticket has been open for a week or more
function AgeNote({ ticket }) {
  const days = daysSince(ticket);
  if (days === null) return null;
  const isOpen = ticket.status !== 'ready' && ticket.status !== 'delivered';
  const late = isOpen && days >= 7;
  return <span className={late ? 'text-red-400' : ''}>{dayLabel(days)}</span>;
}

// Compact row: the default view, so many tickets stay easy to scan
function TicketRow(props) {
  const { ticket: t } = props;
  const meta = metaFor(t.status);

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3" style={{ borderRight: `4px solid ${meta.color}` }}>
      <span className="font-mono text-gold text-sm bg-gold/10 px-2.5 py-1 rounded-lg shrink-0">{t.ticketNumber}</span>

      <div className="min-w-[10rem] flex-1">
        <p className="font-display font-700 text-cream leading-snug">{t.customerName}</p>
        <p className="text-muted text-xs mt-0.5" style={{ direction: 'ltr', textAlign: 'right' }}>
          {t.customerPhone}
        </p>
      </div>

      <div className="min-w-[10rem] flex-1">
        <p className="text-cream text-sm font-bold">{t.deviceModel}</p>
        <p className="text-muted text-xs mt-0.5 leading-relaxed" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={t.issueDescription}>
          {t.issueDescription}
        </p>
      </div>

      <div className="min-w-[6.5rem] text-xs text-muted">
        <p>{t.receivedAt ? new Date(t.receivedAt).toLocaleDateString('ar-EG') : '—'}</p>
        <p className="mt-0.5">
          <AgeNote ticket={t} />
        </p>
        {t.estimatedCost > 0 && <p className="font-mono text-gold text-sm mt-0.5">{t.estimatedCost} جنيه</p>}
      </div>

      <div className="w-full sm:w-auto">
        <TicketControls {...props} />
      </div>
    </div>
  );
}

function TicketCard(props) {
  const { ticket: t } = props;
  const meta = metaFor(t.status);

  return (
    <div
      className="bg-panel border border-panel2 rounded-2xl overflow-hidden flex flex-col"
      style={{ borderTop: `4px solid ${meta.color}` }}
    >
      <div className="p-5 flex-1">
        <div className="flex items-center justify-between gap-2 mb-4">
          <span className="font-mono text-gold text-sm bg-gold/10 px-2.5 py-1 rounded-lg">{t.ticketNumber}</span>
          <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: meta.color, color: '#fff' }}>
            {meta.label}
          </span>
        </div>

        <p className="font-display font-700 text-cream text-lg leading-snug">{t.customerName}</p>
        <p className="text-muted text-sm mt-1" style={{ direction: 'ltr', textAlign: 'right' }}>
          {t.customerPhone}
        </p>

        <div className="mt-4 pt-4 border-t border-panel2">
          <p className="text-cream text-sm font-bold">{t.deviceModel}</p>
          <p className="text-muted text-sm mt-1 leading-relaxed">{t.issueDescription}</p>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-muted">
          <span>
            {t.receivedAt ? new Date(t.receivedAt).toLocaleDateString('ar-EG') : '—'} · <AgeNote ticket={t} />
          </span>
          {t.estimatedCost > 0 && <span className="font-mono text-gold text-sm">{t.estimatedCost} جنيه</span>}
        </div>
      </div>

      <div className="px-5 py-3 border-t border-panel2 bg-deep/20">
        <TicketControls {...props} />
      </div>
    </div>
  );
}