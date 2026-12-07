import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const SERVICE_LABELS = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'انستا باي',
  other_wallet: 'محفظة تانية',
};

const TYPE_LABELS = {
  deposit: 'إيداع',
  withdraw: 'سحب',
  transfer: 'تحويل',
};

const MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const LAST_ACCOUNT_KEY = 'cash:lastAccount';
const DEFAULT_LIMIT = 200000;
const WARN_AT = 80; // % of the monthly limit
const DANGER_AT = 95;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the user's timezone

const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
};

const shiftMonth = (key, delta) => {
  let [y, m] = key.split('-').map(Number);
  m += delta;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
};

const dateLabel = (dateKey) =>
  new Date(`${dateKey}T12:00:00`).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' });

const barColor = (percent) => (percent >= DANGER_AT ? '#B91C1C' : percent >= WARN_AT ? '#B45309' : '#047857');

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

const readLastAccount = () => {
  try {
    return localStorage.getItem(LAST_ACCOUNT_KEY) || '';
  } catch {
    return '';
  }
};

const saveLastAccount = (id) => {
  try {
    localStorage.setItem(LAST_ACCOUNT_KEY, id);
  } catch {
    /* ignore */
  }
};

const EMPTY_ACCOUNT = { service: 'vodafone_cash', label: '', identifier: '', monthlyLimit: '' };

const emptyTx = () => ({
  account: '',
  transactionType: 'deposit',
  amount: '',
  commission: '',
  date: todayKey(),
  customerPhone: '',
  customerName: '',
  received: false,
});

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Cash() {
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [overview, setOverview] = useState({ accounts: [] });
  const [month, setMonth] = useState(() => todayKey().slice(0, 7));

  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT);
  const [txForm, setTxForm] = useState(() => ({ ...emptyTx(), account: readLastAccount() }));
  const [editingTxId, setEditingTxId] = useState(null);
  const [preview, setPreview] = useState(null);

  const [showAccountForm, setShowAccountForm] = useState(false);
  const [expandedAccountId, setExpandedAccountId] = useState(null);
  const [menuAccountId, setMenuAccountId] = useState(null);
  const [limitEdit, setLimitEdit] = useState(null); // { id, value }
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const amountRef = useRef(null);
  const previewSeq = useRef(0);

  /* ---------- data ---------- */

  const loadOverview = (m = month) => {
    api
      .get('/cash/overview', { params: { month: m, date: todayKey() } })
      .then((res) => setOverview(res.data))
      .catch((err) => console.error(err));
  };

  const load = () => {
    api.get('/cash-accounts').then((res) => setAccounts(res.data)).catch((err) => console.error(err));
    api.get('/cash').then((res) => setTransactions(res.data)).catch((err) => console.error(err));
    loadOverview();
  };

  useEffect(() => {
    api.get('/cash-accounts').then((res) => setAccounts(res.data)).catch((err) => console.error(err));
    api.get('/cash').then((res) => setTransactions(res.data)).catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    loadOverview(month);
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  // If the remembered line was deleted, fall back to the first one
  useEffect(() => {
    if (accounts.length === 0) return;
    if (!accounts.some((a) => a._id === txForm.account)) {
      setTxForm((f) => ({ ...f, account: accounts[0]._id }));
    }
  }, [accounts]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ask the server where this transaction would land (before saving) so we can warn about the limit
  useEffect(() => {
    if (!txForm.account || !(Number(txForm.amount) > 0)) {
      setPreview(null);
      return undefined;
    }
    const id = ++previewSeq.current;
    const timer = setTimeout(() => {
      api
        .post('/cash/preview', {
          account: txForm.account,
          date: txForm.date,
          amount: Number(txForm.amount),
          commission: Number(txForm.commission) || 0,
          excludeId: editingTxId || undefined,
        })
        .then((res) => {
          if (id === previewSeq.current) setPreview(res.data);
        })
        .catch(() => {
          if (id === previewSeq.current) setPreview(null);
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [txForm.account, txForm.date, txForm.amount, txForm.commission, editingTxId]);

  const pickAccount = (id) => {
    setTxForm((f) => ({ ...f, account: id }));
    saveLastAccount(id);
  };

  /* ---------- lines ---------- */

  const submitAccount = async (e) => {
    e.preventDefault();
    try {
      const payload = { service: accountForm.service, label: accountForm.label, identifier: accountForm.identifier };
      if (accountForm.monthlyLimit !== '') payload.monthlyLimit = Number(accountForm.monthlyLimit);
      await api.post('/cash-accounts', payload);
      setAccountForm(EMPTY_ACCOUNT);
      setShowAccountForm(false);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نضيف الخط، حاول تاني.');
    }
  };

  const removeAccount = async (id) => {
    setMenuAccountId(null);
    if (!confirm('متأكد إنك عايز تمسح الخط/الحساب ده؟ العمليات القديمة هتفضل موجودة بس مش هتقدر تسجل عليه عمليات جديدة.')) return;
    try {
      await api.delete(`/cash-accounts/${id}`);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نمسح الخط، حاول تاني.');
    }
  };

  const saveLimit = async () => {
    if (!limitEdit) return;
    const value = Number(limitEdit.value);
    if (Number.isNaN(value) || value < 0) {
      alert('الحد لازم يكون رقم (0 معناه من غير حد).');
      return;
    }
    try {
      await api.put(`/cash-accounts/${limitEdit.id}`, { monthlyLimit: value });
      setLimitEdit(null);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نغيّر الحد، حاول تاني.');
    }
  };

  /* ---------- transactions ---------- */

  const submitTx = async (e) => {
    e.preventDefault();
    if (!txForm.account || !txForm.amount || saving) return;
    setSaving(true);
    const payload = {
      ...txForm,
      amount: Number(txForm.amount) || 0,
      commission: Number(txForm.commission) || 0,
      received: Boolean(txForm.received),
    };
    try {
      if (editingTxId) {
        await api.put(`/cash/${editingTxId}`, payload);
        setEditingTxId(null);
      } else {
        await api.post('/cash', payload);
      }
      // Keep the line, type and date so a batch of entries is quick
      setTxForm((f) => ({ ...f, amount: '', commission: '', customerPhone: '', customerName: '', received: false }));
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
      load();
      amountRef.current?.focus();
    } catch (err) {
      console.error(err);
      alert(editingTxId ? 'التعديل محصلش، حاول تاني.' : 'العملية متسجلتش، حاول تاني.');
    } finally {
      setSaving(false);
    }
  };

  const startEditTx = (tx) => {
    setEditingTxId(tx._id);
    setTxForm({
      account: tx.account._id,
      transactionType: tx.transactionType,
      amount: tx.amount,
      commission: tx.commission || '',
      date: tx.allocation?.dateKey || todayKey(),
      customerPhone: tx.customerPhone || '',
      customerName: tx.customerName || '',
      received: tx.received || false,
    });
    amountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountRef.current?.focus();
  };

  const cancelEdit = () => {
    setEditingTxId(null);
    setTxForm((f) => ({ ...f, amount: '', commission: '', customerPhone: '', customerName: '', received: false }));
  };

  const removeTx = async (id) => {
    if (!confirm('متأكد إنك عايز تمسح العملية دي؟')) return;
    try {
      await api.delete(`/cash/${id}`);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نمسح العملية، حاول تاني.');
    }
  };

  const toggleDeliveryStatus = async (id, currentStatus) => {
    try {
      await api.put(`/cash/${id}`, { received: !currentStatus });
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نعدل حالة التسليم، حاول تاني.');
    }
  };

  const startEntryFor = (id) => {
    pickAccount(id);
    amountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountRef.current?.focus();
  };

  /* ---------- derived ---------- */

  const rows = overview.accounts || [];
  const rowFor = (id) => rows.find((r) => r.account._id === id);
  const transactionsForAccount = (id) => transactions.filter((t) => t.account?._id === id);

  const totalToday = rows.reduce((sum, r) => sum + (r.day?.amount || 0), 0);
  const totalCommissionToday = rows.reduce((sum, r) => sum + (r.day?.commission || 0), 0);
  const nearLimit = rows.filter((r) => r.limit && r.month.percent >= WARN_AT);

  const isCurrentMonth = month === todayKey().slice(0, 7);
  const dateIsToday = txForm.date === todayKey();

  /* ---------- render ---------- */

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display font-800 text-2xl text-cream mb-1">فودافون كاش / انستا باي</h1>
          <p className="text-muted text-sm">إجمالي النهاردة بيصفّر كل يوم، وإجمالي الشهر بيصفّر أول كل شهر - لكل خط لوحده</p>
        </div>
        <div className="text-left">
          <p className="text-xs text-muted">إجمالي النهاردة (كل الخطوط)</p>
          <p className="font-mono text-gold text-xl">{fmt(totalToday)} جنيه</p>
          {totalCommissionToday > 0 && <p className="text-xs text-teal">عمولة {fmt(totalCommissionToday)} جنيه</p>}
        </div>
      </div>

      {/* Lines close to (or over) their monthly limit */}
      {nearLimit.length > 0 && (
        <div
          className="rounded-2xl p-4 mb-5 text-sm"
          style={{
            backgroundColor: nearLimit.some((r) => r.month.percent >= DANGER_AT) ? '#B91C1C1A' : '#B453091A',
            border: `1px solid ${nearLimit.some((r) => r.month.percent >= DANGER_AT) ? '#B91C1C55' : '#B4530955'}`,
          }}
        >
          <p className="font-bold text-cream mb-1">تنبيه: خطوط قربت من حد الشهر ({monthLabel(month)})</p>
          <ul className="space-y-0.5 text-muted">
            {nearLimit.map((r) => (
              <li key={r.account._id}>
                <span className="text-cream">{r.account.label}</span>
                {' — '}
                {r.month.percent}% ({fmt(r.month.used)} من {fmt(r.limit)}) · المتبقي {fmt(r.month.remaining)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Quick entry / edit form: everything visible, grouped into three clear sections */}
      <form
        onSubmit={submitTx}
        className={`bg-panel border ${editingTxId ? 'border-gold' : 'border-panel2'} rounded-2xl p-5 mb-6 space-y-5 transition-colors`}
      >
        {editingTxId && (
          <div className="flex items-center justify-between bg-gold/10 text-gold px-3 py-1.5 rounded-lg text-sm">
            <span>أنت في وضع التعديل...</span>
            <button type="button" onClick={cancelEdit} className="underline text-xs">
              إلغاء التعديل
            </button>
          </div>
        )}

        {/* 1) Which line: one tap */}
        <div>
          <p className="text-sm font-bold text-cream mb-3">الخط</p>
          {accounts.length === 0 ? (
            <p className="text-sm text-muted">ضيف خط أو حساب الأول من تحت.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {accounts.map((acc) => {
                const active = txForm.account === acc._id;
                const percent = rowFor(acc._id)?.month.percent || 0;
                return (
                  <button
                    key={acc._id}
                    type="button"
                    title={SERVICE_LABELS[acc.service]}
                    disabled={Boolean(editingTxId) && !active}
                    onClick={() => pickAccount(acc._id)}
                    className={`px-4 py-2 rounded-xl text-sm transition-colors border disabled:opacity-40 ${
                      active ? 'bg-teal text-deep border-teal font-700' : 'border-panel2 text-muted hover:text-cream'
                    }`}
                  >
                    {percent >= WARN_AT && (
                      <span
                        className="inline-block rounded-full ml-2 align-middle"
                        style={{ width: '0.5rem', height: '0.5rem', backgroundColor: barColor(percent) }}
                      />
                    )}
                    {acc.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 2) The transaction */}
        <div className="border-t border-panel2 pt-4">
          <p className="text-sm font-bold text-cream mb-3">بيانات العملية</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">النوع</label>
              <div className="flex rounded-xl border border-panel2 overflow-hidden">
                {Object.entries(TYPE_LABELS).map(([value, label]) => {
                  const active = txForm.transactionType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTxForm({ ...txForm, transactionType: value })}
                      className={`flex-1 px-3 py-2.5 text-sm transition-colors ${
                        active ? 'bg-teal text-deep font-700' : 'text-muted hover:text-cream'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs text-muted mb-1.5">المبلغ</label>
              <input
                ref={amountRef}
                value={txForm.amount}
                onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                type="number"
                inputMode="decimal"
                placeholder="0"
                className="input w-full"
                style={{ fontSize: '1.1rem' }}
                required
              />
            </div>

            <div>
              <label className="block text-xs text-muted mb-1.5">العمولة</label>
              <input
                value={txForm.commission}
                onChange={(e) => setTxForm({ ...txForm, commission: e.target.value })}
                type="number"
                inputMode="decimal"
                placeholder="0"
                className="input w-full"
                style={{ fontSize: '1.1rem' }}
              />
            </div>

            <div>
              <label className="block text-xs text-muted mb-1.5">التاريخ</label>
              <input
                type="date"
                value={txForm.date}
                onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                className="input w-full"
                style={dateIsToday ? undefined : { borderColor: '#B45309' }}
                required
              />
              {!dateIsToday && (
                <button
                  type="button"
                  onClick={() => setTxForm({ ...txForm, date: todayKey() })}
                  className="text-xs text-gold underline mt-1"
                >
                  رجّع لتاريخ النهاردة
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3) The customer + delivery */}
        <div className="border-t border-panel2 pt-4">
          <p className="text-sm font-bold text-cream mb-3">العميل والتسليم</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-muted mb-1.5">اسم العميل</label>
              <input
                value={txForm.customerName}
                onChange={(e) => setTxForm({ ...txForm, customerName: e.target.value })}
                placeholder="اختياري"
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-xs text-muted mb-1.5">رقم العميل</label>
              <input
                value={txForm.customerPhone}
                onChange={(e) => setTxForm({ ...txForm, customerPhone: e.target.value })}
                placeholder="اختياري"
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-xs text-muted mb-1.5">حالة التسليم</label>
              <DeliveryToggle value={txForm.received} onChange={(v) => setTxForm({ ...txForm, received: v })} />
            </div>
          </div>
        </div>

        <PreviewNote preview={preview} commission={Number(txForm.commission) || 0} />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving || accounts.length === 0}
            className={`font-display font-700 px-10 py-3 rounded-xl disabled:opacity-50 w-full sm:w-auto ${
              editingTxId ? 'bg-teal text-deep' : 'bg-gold text-deep'
            }`}
          >
            {saving ? 'بيتسجل...' : editingTxId ? 'تحديث العملية' : 'سجّل العملية'}
          </button>
          {justSaved && <span className="text-teal text-sm">✓ تم الحفظ</span>}
        </div>
      </form>

      {/* Month summary table for every line */}
      <MonthSummary
        rows={rows}
        month={month}
        isCurrentMonth={isCurrentMonth}
        onPrev={() => setMonth((m) => shiftMonth(m, -1))}
        onNext={() => setMonth((m) => shiftMonth(m, 1))}
        onCurrent={() => setMonth(todayKey().slice(0, 7))}
      />

      {/* Lines */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display font-700 text-lg text-cream">الخطوط والحسابات</h2>
        <button onClick={() => setShowAccountForm((s) => !s)} className="text-sm text-teal font-body hover:underline">
          {showAccountForm ? 'إلغاء' : '+ إضافة خط / حساب جديد'}
        </button>
      </div>

      {showAccountForm && (
        <form onSubmit={submitAccount} className="bg-panel border border-panel2 rounded-2xl p-5 mb-4 grid sm:grid-cols-5 gap-4">
          <select
            value={accountForm.service}
            onChange={(e) => setAccountForm({ ...accountForm, service: e.target.value })}
            className="input"
          >
            {Object.entries(SERVICE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <input
            value={accountForm.label}
            onChange={(e) => setAccountForm({ ...accountForm, label: e.target.value })}
            placeholder="اسم مميز للخط (مثلاً: خط أحمد)"
            className="input"
            required
          />
          <input
            value={accountForm.identifier}
            onChange={(e) => setAccountForm({ ...accountForm, identifier: e.target.value })}
            placeholder="رقم الهاتف أو الحساب"
            className="input"
          />
          <input
            value={accountForm.monthlyLimit}
            onChange={(e) => setAccountForm({ ...accountForm, monthlyLimit: e.target.value })}
            type="number"
            min="0"
            placeholder={`حد الشهر (الافتراضي ${fmt(DEFAULT_LIMIT)})`}
            className="input"
          />
          <button type="submit" className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl">
            إضافة
          </button>
        </form>
      )}

      {accounts.length === 0 ? (
        <p className="text-muted text-sm">مفيش خطوط أو حسابات لسه - ضيف واحد عشان تقدر تسجل عمليات.</p>
      ) : (
        <div className="bg-panel border border-panel2 rounded-2xl divide-y divide-panel2">
          {accounts.map((acc) => {
            const row = rowFor(acc._id);
            const limit = row ? row.limit : typeof acc.monthlyLimit === 'number' ? acc.monthlyLimit : DEFAULT_LIMIT;
            const used = row?.month.used || 0;
            const percent = row?.month.percent || 0;
            const accTx = transactionsForAccount(acc._id);
            const isExpanded = expandedAccountId === acc._id;
            const isSelected = txForm.account === acc._id;
            const menuOpen = menuAccountId === acc._id;
            const editingLimit = limitEdit?.id === acc._id;

            return (
              <div key={acc._id} className={isSelected ? 'bg-teal/5' : ''}>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
                  <div className="min-w-[9rem] flex-1">
                    <p className="font-display font-700 text-cream">{acc.label}</p>
                    <p className="text-xs text-muted">
                      {SERVICE_LABELS[acc.service]}
                      {acc.identifier ? ` · ${acc.identifier}` : ''}
                    </p>
                  </div>

                  <div className="min-w-[7rem]">
                    <p className="text-xs text-muted">النهاردة</p>
                    <p className="font-mono text-gold text-lg">{fmt(row?.day.amount)} جنيه</p>
                    {(row?.day.commission || 0) > 0 && <p className="text-xs text-teal">عمولة {fmt(row.day.commission)}</p>}
                  </div>

                  <div className="min-w-[11rem]">
                    <p className="text-xs text-muted">شهر {monthLabel(month)}</p>
                    <p className="font-mono text-cream/80 text-sm">
                      {fmt(used)} / {limit ? fmt(limit) : 'من غير حد'}
                    </p>
                    {limit > 0 && <UsageBar percent={percent} />}
                  </div>

                  <div className="flex items-center gap-2 relative">
                    <button onClick={() => startEntryFor(acc._id)} className="bg-teal text-deep font-700 text-sm rounded-lg px-4 py-2">
                      + سجّل عملية
                    </button>
                    <button
                      onClick={() => setExpandedAccountId(isExpanded ? null : acc._id)}
                      className="text-sm text-muted hover:text-cream underline-offset-2 hover:underline"
                    >
                      {isExpanded ? 'اخفاء السجل' : `السجل (${accTx.length})`}
                    </button>
                    <button
                      onClick={() => setMenuAccountId(menuOpen ? null : acc._id)}
                      aria-label="خيارات الخط"
                      className="text-muted hover:text-cream px-2 text-lg leading-none"
                    >
                      ⋯
                    </button>
                    {menuOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuAccountId(null)} />
                        <div className="absolute left-0 top-full mt-1 z-20 bg-panel border border-panel2 rounded-xl shadow-lg overflow-hidden">
                          <button
                            onClick={() => {
                              setMenuAccountId(null);
                              setLimitEdit({ id: acc._id, value: String(limit) });
                            }}
                            className="block w-full text-right text-sm text-cream px-4 py-2.5 hover:bg-panel2/50 whitespace-nowrap"
                          >
                            تعديل حد الشهر
                          </button>
                          <button
                            onClick={() => removeAccount(acc._id)}
                            className="block w-full text-right text-sm text-red-400 px-4 py-2.5 hover:bg-panel2/50 whitespace-nowrap"
                          >
                            مسح الخط
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {editingLimit && (
                  <div className="border-t border-panel2 bg-deep/30 px-5 py-3 flex flex-wrap items-center gap-3">
                    <label className="text-sm text-muted">حد الشهر لخط {acc.label}</label>
                    <div className="w-40">
                      <input
                        type="number"
                        min="0"
                        value={limitEdit.value}
                        onChange={(e) => setLimitEdit({ ...limitEdit, value: e.target.value })}
                        className="input w-full"
                        autoFocus
                      />
                    </div>
                    <button onClick={saveLimit} className="bg-teal text-deep font-bold px-4 py-2 rounded-lg text-sm">
                      حفظ
                    </button>
                    <button onClick={() => setLimitEdit(null)} className="text-muted text-sm">
                      إلغاء
                    </button>
                    <span className="text-xs text-muted">0 معناها من غير حد</span>
                  </div>
                )}

                {isExpanded && (
                  <div className="border-t border-panel2 bg-deep/30 px-5 py-4">
                    {accTx.length === 0 ? (
                      <p className="text-muted text-sm">مفيش عمليات مسجلة على الخط ده لسه.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-muted text-right border-b border-panel2">
                              <th className="py-2">التاريخ</th>
                              <th>النوع</th>
                              <th>العميل</th>
                              <th>المبلغ</th>
                              <th>العمولة</th>
                              <th>التسليم</th>
                              <th>إجراءات</th>
                            </tr>
                          </thead>
                          <tbody>
                            {accTx.map((t) => {
                              const alloc = t.allocation;
                              const carried = alloc && alloc.overflowAmount > 0;
                              return (
                                <tr key={t._id} className="border-b border-panel2/50">
                                  <td className="py-3 text-cream whitespace-nowrap">{alloc ? dateLabel(alloc.dateKey) : '—'}</td>
                                  <td className="text-cream">{TYPE_LABELS[t.transactionType]}</td>
                                  <td className="text-cream">
                                    {t.customerName || '—'}
                                    {t.customerPhone && <span className="block text-xs text-muted">{t.customerPhone}</span>}
                                  </td>
                                  <td className="font-mono text-gold">
                                    {fmt(t.amount)}
                                    {carried && (
                                      <span className="block text-xs text-gold" style={{ fontFamily: 'inherit' }}>
                                        منها {fmt(alloc.overflowAmount)} اتحسبت على {monthLabel(alloc.overflow[0].month)}
                                        {alloc.overflow.length > 1 ? ' وبعده' : ''}
                                      </span>
                                    )}
                                  </td>
                                  <td className="font-mono text-teal">
                                    {t.commission > 0 ? fmt(t.commission) : '—'}
                                    {carried && t.commission > 0 && (
                                      <span className="block text-xs text-muted" style={{ fontFamily: 'inherit' }}>
                                        محتسبة {fmt(alloc.countedCommission)}
                                      </span>
                                    )}
                                  </td>
                                  <td>
                                    <DeliveryPill received={t.received} onClick={() => toggleDeliveryStatus(t._id, t.received)} />
                                  </td>
                                  <td className="text-left whitespace-nowrap">
                                    <button onClick={() => startEditTx(t)} className="text-xs text-gold hover:underline ml-3">
                                      تعديل
                                    </button>
                                    <button onClick={() => removeTx(t._id)} className="text-xs text-red-400 hover:underline">
                                      مسح
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

const DELIVERED_COLOR = '#047857';
const PENDING_COLOR = '#B45309';

// Two-option switch used in the form: clear which one is selected
function DeliveryToggle({ value, onChange }) {
  return (
    <div className="flex rounded-xl border border-panel2 overflow-hidden" role="group" aria-label="حالة التسليم">
      <button
        type="button"
        onClick={() => onChange(false)}
        className="flex-1 px-3 py-2.5 text-sm transition-colors"
        style={!value ? { backgroundColor: PENDING_COLOR, color: '#fff', fontWeight: 700 } : { color: 'inherit', opacity: 0.6 }}
      >
        ○ لم يتم
      </button>
      <button
        type="button"
        onClick={() => onChange(true)}
        className="flex-1 px-3 py-2.5 text-sm transition-colors"
        style={value ? { backgroundColor: DELIVERED_COLOR, color: '#fff', fontWeight: 700 } : { color: 'inherit', opacity: 0.6 }}
      >
        ✓ تم التسليم
      </button>
    </div>
  );
}

// Clickable status badge used in the history table
function DeliveryPill({ received, onClick }) {
  return (
    <button
      onClick={onClick}
      title="اضغط لتغيير الحالة"
      className="text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap transition-opacity hover:opacity-80"
      style={
        received
          ? { backgroundColor: DELIVERED_COLOR, color: '#fff' }
          : { backgroundColor: `${PENDING_COLOR}1A`, color: PENDING_COLOR, border: `1px solid ${PENDING_COLOR}66` }
      }
    >
      {received ? '✓ تم التسليم' : '○ لم يتم'}
    </button>
  );
}

function UsageBar({ percent }) {
  return (
    <div className="mt-1 rounded-full overflow-hidden bg-panel2" style={{ height: '0.4rem', width: '100%' }}>
      <div
        style={{
          width: `${Math.min(100, percent)}%`,
          height: '100%',
          backgroundColor: barColor(percent),
          transition: 'width 0.3s',
        }}
      />
    </div>
  );
}

// Shown under the form while typing: tells you if this transaction crosses (or nears) the monthly limit
function PreviewNote({ preview, commission }) {
  if (!preview || !preview.limit) return null;

  const hasOverflow = preview.overflowAmount > 0;
  const near = preview.percentAfter >= WARN_AT;
  if (!hasOverflow && !near) return null;

  const danger = hasOverflow || preview.percentAfter >= DANGER_AT;
  const color = danger ? '#B91C1C' : '#B45309';
  const overflowText = preview.overflow.map((o) => `${monthLabel(o.month)} (${fmt(o.amount)})`).join('، ');

  return (
    <div
      className="rounded-xl p-3 text-sm space-y-1"
      style={{ backgroundColor: `${color}1A`, border: `1px solid ${color}55` }}
    >
      {hasOverflow ? (
        <>
          <p className="font-bold text-cream">العملية دي هتعدّي حد الشهر</p>
          <p className="text-muted">
            {preview.inOwn > 0
              ? `${fmt(preview.inOwn)} هتتحسب على ${monthLabel(preview.ownMonth)}، والزيادة ${fmt(preview.overflowAmount)} هتتحسب على ${overflowText} من غير عمولة.`
              : `الخط ممتلي لشهر ${monthLabel(preview.ownMonth)}، فالمبلغ كله هيتحسب على ${overflowText} من غير عمولة.`}
          </p>
          {commission > 0 && (
            <p className="text-muted">
              العمولة المحتسبة {fmt(preview.countedCommission)} من {fmt(commission)}.
            </p>
          )}
        </>
      ) : (
        <p className="text-muted">
          بعد العملية الخط هيوصل <span className="text-cream font-bold">{preview.percentAfter}%</span> من حد{' '}
          {monthLabel(preview.ownMonth)}، والمتبقي {fmt(preview.remainingAfter)}.
        </p>
      )}
    </div>
  );
}

function MonthSummary({ rows, month, isCurrentMonth, onPrev, onNext, onCurrent }) {
  const limited = rows.filter((r) => r.limit > 0);
  const totalUsed = rows.reduce((s, r) => s + r.month.used, 0);
  const totalRemaining = limited.reduce((s, r) => s + (r.month.remaining || 0), 0);
  const totalCarried = rows.reduce((s, r) => s + r.month.carriedIn, 0);
  const totalCommission = rows.reduce((s, r) => s + r.month.commission, 0);

  return (
    <div className="bg-panel border border-panel2 rounded-2xl overflow-hidden mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-panel2">
        <h2 className="font-display font-700 text-lg text-cream">ملخص الخطوط - {monthLabel(month)}</h2>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={onPrev} className="border border-panel2 text-cream rounded-lg px-3 py-1.5 hover:border-teal transition-colors">
            الشهر السابق
          </button>
          <button
            onClick={onNext}
            className="border border-panel2 text-cream rounded-lg px-3 py-1.5 hover:border-teal transition-colors"
          >
            الشهر التالي
          </button>
          {!isCurrentMonth && (
            <button onClick={onCurrent} className="text-teal underline">
              الشهر الحالي
            </button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted text-sm px-5 py-6">مفيش خطوط لسه.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted text-right border-b border-panel2">
                <th className="py-3 px-5 font-normal">الخط</th>
                <th className="font-normal">إجمالي الشهر</th>
                <th className="font-normal">الحد</th>
                <th className="font-normal">المتبقي</th>
                <th className="font-normal" style={{ minWidth: '9rem' }}>
                  الاستهلاك
                </th>
                <th className="font-normal">مرحّل من الشهر اللي فات</th>
                <th className="font-normal">عمولة الشهر</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.account._id} className="border-b border-panel2/50">
                  <td className="py-3 px-5">
                    <p className="text-cream font-bold">{r.account.label}</p>
                    <p className="text-xs text-muted">{SERVICE_LABELS[r.account.service]}</p>
                  </td>
                  <td className="font-mono text-gold">{fmt(r.month.used)}</td>
                  <td className="font-mono text-muted">{r.limit ? fmt(r.limit) : 'من غير حد'}</td>
                  <td className="font-mono text-cream">{r.limit ? fmt(r.month.remaining) : '—'}</td>
                  <td className="pl-4">
                    {r.limit ? (
                      <div>
                        <UsageBar percent={r.month.percent} />
                        <p className="text-xs mt-1" style={{ color: barColor(r.month.percent) }}>
                          {r.month.percent}%
                        </p>
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="font-mono text-muted">{r.month.carriedIn > 0 ? fmt(r.month.carriedIn) : '—'}</td>
                  <td className="font-mono text-teal">{r.month.commission > 0 ? fmt(r.month.commission) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-deep/20 text-cream font-bold">
                <td className="py-3 px-5">الإجمالي</td>
                <td className="font-mono text-gold">{fmt(totalUsed)}</td>
                <td />
                <td className="font-mono">{limited.length ? fmt(totalRemaining) : '—'}</td>
                <td />
                <td className="font-mono">{totalCarried > 0 ? fmt(totalCarried) : '—'}</td>
                <td className="font-mono text-teal">{totalCommission > 0 ? fmt(totalCommission) : '—'}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}