import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

/* ================================================================== */
/* Constants                                                           */
/* ================================================================== */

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
const WARN_AT = 80; // % of the monthly limit
const DANGER_AT = 95;
// Used until the saved settings arrive from the server
const DEFAULT_SETTINGS = { commissionPer1000: 10, defaultMonthlyLimit: 200000, hideCommissionOnDashboard: false };

const DELIVERED_COLOR = '#047857';
const PENDING_COLOR = '#B45309';

const EMPTY_ACCOUNT = { service: 'vodafone_cash', label: '', identifier: '', monthlyLimit: '', notes: '' };

/* ================================================================== */
/* Helpers                                                             */
/* ================================================================== */

const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the user's timezone

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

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

// The month a transaction belongs to (by its own date)
const txMonth = (t) =>
  t.allocation?.ownMonth || (t.createdAt ? new Date(t.createdAt).toLocaleDateString('en-CA').slice(0, 7) : '');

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

const emptyTx = () => ({
  account: '',
  transactionType: 'deposit',
  amount: '',
  commission: '',
  date: todayKey(),
  customerName: '',
  customerPhone: '',
  notes: '',
  received: false,
});

const stop = (e) => e.stopPropagation();

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */

export default function Cash() {
  /* ---------- state: data ---------- */
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [overview, setOverview] = useState({ accounts: [] });
  const [month, setMonth] = useState(() => todayKey().slice(0, 7)); // drives the stats AND the history
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);

  /* ---------- state: transaction form ---------- */
  const [txForm, setTxForm] = useState(() => ({ ...emptyTx(), account: readLastAccount() }));
  const [editingTxId, setEditingTxId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  /* ---------- state: lines panel ---------- */
  const [showAccountsList, setShowAccountsList] = useState(true);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT);
  const [expandedAccountId, setExpandedAccountId] = useState(null);
  const [menuAccountId, setMenuAccountId] = useState(null);
  const [limitEdit, setLimitEdit] = useState(null); // { id, value }
  const [editAccountData, setEditAccountData] = useState(null); // { id, service, label, identifier }
  const [noteEdit, setNoteEdit] = useState(null); // { kind: 'tx' | 'account', id, value }

  const amountRef = useRef(null);
  const previewSeq = useRef(0);

  /* ---------- loading ---------- */

  const loadBasics = () => {
    api.get('/cash-accounts').then((res) => setAccounts(res.data)).catch((err) => console.error(err));
    api.get('/cash').then((res) => setTransactions(res.data)).catch((err) => console.error(err));
    api.get('/cash/settings').then((res) => setSettings(res.data)).catch((err) => console.error(err));
  };

  const loadOverview = (m = month) => {
    api
      .get('/cash/overview', { params: { month: m, date: todayKey() } })
      .then((res) => setOverview(res.data))
      .catch((err) => console.error(err));
  };

  const load = () => {
    loadBasics();
    loadOverview();
  };

  useEffect(() => {
    loadBasics();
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

  // Ask the server where this transaction would land, so the form can warn about the monthly limit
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

  /* ---------- actions: transaction form ---------- */

  const pickAccount = (id) => {
    setTxForm((f) => ({ ...f, account: id }));
    saveLastAccount(id);
  };

  // Typing an amount fills the commission automatically (it can still be edited by hand afterwards)
  const handleAmountChange = (e) => {
    const value = e.target.value;
    const amount = Number(value);
    const commission = amount > 0 ? Number(((amount / 1000) * settings.commissionPer1000).toFixed(2)) : '';
    setTxForm((f) => ({ ...f, amount: value, commission }));
  };

  const clearEntryFields = () =>
    setTxForm((f) => ({ ...f, amount: '', commission: '', customerName: '', customerPhone: '', notes: '', received: false }));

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
      clearEntryFields(); // the line, type and date stay, so a batch of entries is quick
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
      customerName: tx.customerName || '',
      customerPhone: tx.customerPhone || '',
      notes: tx.notes || '',
      received: tx.received || false,
    });
    amountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountRef.current?.focus();
  };

  const cancelEdit = () => {
    setEditingTxId(null);
    clearEntryFields();
  };

  const startEntryFor = (id) => {
    pickAccount(id);
    amountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    amountRef.current?.focus();
  };

  /* ---------- actions: transactions in the history ---------- */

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

  const toggleDeliveryStatus = async (id, current) => {
    try {
      await api.put(`/cash/${id}`, { received: !current });
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نعدل حالة التسليم، حاول تاني.');
    }
  };

  /* ---------- actions: lines ---------- */

  const submitAccount = async (e) => {
    e.preventDefault();
    try {
      const payload = { service: accountForm.service, label: accountForm.label, identifier: accountForm.identifier };
      payload.monthlyLimit = accountForm.monthlyLimit !== '' ? Number(accountForm.monthlyLimit) : settings.defaultMonthlyLimit;
      if (accountForm.notes.trim()) payload.notes = accountForm.notes.trim();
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

  const saveAccountEdit = async () => {
    if (!editAccountData) return;
    try {
      await api.put(`/cash-accounts/${editAccountData.id}`, {
        service: editAccountData.service,
        label: editAccountData.label,
        identifier: editAccountData.identifier,
      });
      setEditAccountData(null);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نعدل بيانات الخط، حاول تاني.');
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

  // Show / hide a line (name + number) on the public home page
  const toggleSite = async (acc) => {
    setMenuAccountId(null);
    try {
      await api.put(`/cash-accounts/${acc._id}`, { showOnSite: !acc.showOnSite });
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نغيّر ظهور الخط في الموقع، حاول تاني.');
    }
  };

  // One note editor for both lines and transactions
  const saveNote = async () => {
    if (!noteEdit) return;
    const url = noteEdit.kind === 'tx' ? `/cash/${noteEdit.id}` : `/cash-accounts/${noteEdit.id}`;
    try {
      await api.put(url, { notes: noteEdit.value.trim() });
      setNoteEdit(null);
      load();
    } catch (err) {
      console.error(err);
      alert('معرفناش نحفظ الملاحظة، حاول تاني.');
    }
  };

  /* ---------- actions: settings ---------- */

  // applyToAll = also give every existing line the new default limit
  const saveSettings = async (values, applyToAll) => {
    try {
      const res = await api.put('/cash/settings', { ...values, applyLimitToAll: applyToAll });
      setSettings(res.data);
      if (applyToAll) load();
      else loadOverview();
      return true;
    } catch (err) {
      console.error(err);
      alert('معرفناش نحفظ الإعدادات، حاول تاني.');
      return false;
    }
  };

  /* ---------- derived ---------- */

  const rows = overview.accounts || [];
  const rowFor = (id) => rows.find((r) => r.account._id === id);
  const transactionsFor = (id) => transactions.filter((t) => t.account?._id === id);

  const totalToday = rows.reduce((sum, r) => sum + (r.day?.amount || 0), 0);
  const totalCommissionToday = rows.reduce((sum, r) => sum + (r.day?.commission || 0), 0);

  const isCurrentMonth = month === todayKey().slice(0, 7);
  const dateIsToday = txForm.date === todayKey();

  // Everything an account row needs to act on itself
  const rowHandlers = {
    goToMonth: (m) => setMonth(m),
    toggleExpand: (id) => setExpandedAccountId((cur) => (cur === id ? null : id)),
    startEntry: startEntryFor,
    toggleMenu: (id) => setMenuAccountId((cur) => (cur === id ? null : id)),
    closeMenu: () => setMenuAccountId(null),
    removeAccount,
    toggleSite,

    startAccountEdit: (acc) => {
      setMenuAccountId(null);
      setEditAccountData({ id: acc._id, service: acc.service, label: acc.label, identifier: acc.identifier || '' });
    },
    setAccountEditField: (field, value) => setEditAccountData((d) => d && { ...d, [field]: value }),
    saveAccountEdit,
    cancelAccountEdit: () => setEditAccountData(null),

    startLimitEdit: (id, value) => {
      setMenuAccountId(null);
      setLimitEdit({ id, value: String(value) });
    },
    setLimitValue: (value) => setLimitEdit((l) => l && { ...l, value }),
    saveLimit,
    cancelLimit: () => setLimitEdit(null),

    startNote: (kind, id, value) => setNoteEdit({ kind, id, value }),
    setNoteValue: (value) => setNoteEdit((n) => n && { ...n, value }),
    saveNote,
    cancelNote: () => setNoteEdit(null),

    startEditTx,
    removeTx,
    toggleDelivery: toggleDeliveryStatus,
  };

  /* ---------- render ---------- */

  return (
    <div>
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display font-800 text-2xl text-cream mb-1">فودافون كاش / انستا باي</h1>
          <p className="text-muted text-sm">إجمالي النهاردة بيصفّر كل يوم، وإجمالي الشهر بيصفّر أول كل شهر - لكل خط لوحده</p>
        </div>
        <div className="flex items-end gap-4">
          <button
            onClick={() => setShowSettings((s) => !s)}
            className={`text-sm rounded-xl px-4 py-2 border transition-colors ${
              showSettings ? 'bg-teal text-deep border-teal font-bold' : 'border-panel2 text-cream hover:border-teal'
            }`}
          >
            ⚙ إعدادات
          </button>
          <div className="text-left">
            <p className="text-xs text-muted">إجمالي النهاردة (كل الخطوط)</p>
            <p className="font-mono text-gold text-xl">{fmt(totalToday)} جنيه</p>
            {totalCommissionToday > 0 && <p className="text-xs text-teal">عمولة {fmt(totalCommissionToday)} جنيه</p>}
          </div>
        </div>
      </div>

      {showSettings && (
        <SettingsPanel settings={settings} onSave={saveSettings} onClose={() => setShowSettings(false)} />
      )}

      <NearLimitAlert rows={rows} month={month} />

      <TransactionForm
        form={txForm}
        setForm={setTxForm}
        accounts={accounts}
        rowFor={rowFor}
        editing={Boolean(editingTxId)}
        saving={saving}
        justSaved={justSaved}
        preview={preview}
        amountRef={amountRef}
        dateIsToday={dateIsToday}
        onSubmit={submitTx}
        onCancelEdit={cancelEdit}
        onPickAccount={pickAccount}
        onAmountChange={handleAmountChange}
      />

      {/* Lines and accounts: stats, notes, and one history per month */}
      <div className="bg-panel border border-panel2 rounded-2xl overflow-hidden mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-panel2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAccountsList((s) => !s)}
              className="flex items-center gap-2 bg-panel2/50 hover:bg-panel2 px-3 py-1.5 rounded-lg transition-colors text-sm text-cream"
              title={showAccountsList ? 'إخفاء القائمة' : 'إظهار القائمة'}
            >
              <span className="text-teal font-bold">{showAccountsList ? '▲' : '▼'}</span>
              <span>{showAccountsList ? 'إخفاء' : 'إظهار'}</span>
            </button>
            <h2 className="font-display font-700 text-lg text-cream">الخطوط والحسابات</h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <MonthSwitcher
              month={month}
              isCurrentMonth={isCurrentMonth}
              onPrev={() => setMonth((m) => shiftMonth(m, -1))}
              onNext={() => setMonth((m) => shiftMonth(m, 1))}
              onCurrent={() => setMonth(todayKey().slice(0, 7))}
              onPick={setMonth}
            />
            <button onClick={() => setShowAccountForm((s) => !s)} className="text-sm text-teal hover:underline">
              {showAccountForm ? 'إلغاء' : '+ إضافة خط / حساب جديد'}
            </button>
          </div>
        </div>

        {showAccountsList && (
          <div>
            {showAccountForm && (
              <AddAccountForm
                form={accountForm}
                setForm={setAccountForm}
                defaultLimit={settings.defaultMonthlyLimit}
                onSubmit={submitAccount}
              />
            )}

            {accounts.length === 0 ? (
              <p className="text-muted text-sm px-5 py-6">مفيش خطوط أو حسابات لسه - ضيف واحد عشان تقدر تسجل عمليات.</p>
            ) : (
              <div className="divide-y divide-panel2">
                {accounts.map((acc) => (
                  <AccountRow
                    key={acc._id}
                    acc={acc}
                    row={rowFor(acc._id)}
                    month={month}
                    allTx={transactionsFor(acc._id)}
                    isExpanded={expandedAccountId === acc._id}
                    isSelected={txForm.account === acc._id}
                    menuOpen={menuAccountId === acc._id}
                    limitEdit={limitEdit}
                    accountEdit={editAccountData}
                    noteEdit={noteEdit}
                    defaultLimit={settings.defaultMonthlyLimit}
                    h={rowHandlers}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================== */
/* Transaction form                                                    */
/* ================================================================== */

function TransactionForm({
  form,
  setForm,
  accounts,
  rowFor,
  editing,
  saving,
  justSaved,
  preview,
  amountRef,
  dateIsToday,
  onSubmit,
  onCancelEdit,
  onPickAccount,
  onAmountChange,
}) {
  return (
    <form
      onSubmit={onSubmit}
      className={`bg-panel border ${editing ? 'border-gold' : 'border-panel2'} rounded-2xl p-5 mb-6 space-y-5 transition-colors`}
    >
      {editing && (
        <div className="flex items-center justify-between bg-gold/10 text-gold px-3 py-1.5 rounded-lg text-sm">
          <span>أنت في وضع التعديل...</span>
          <button type="button" onClick={onCancelEdit} className="underline text-xs">
            إلغاء التعديل
          </button>
        </div>
      )}

      {/* 1) Line */}
      <div>
        <p className="text-sm font-bold text-cream mb-3">الخط</p>
        {accounts.length === 0 ? (
          <p className="text-sm text-muted">ضيف خط أو حساب الأول من تحت.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {accounts.map((acc) => {
              const active = form.account === acc._id;
              const percent = rowFor(acc._id)?.month.percent || 0;
              return (
                <button
                  key={acc._id}
                  type="button"
                  title={SERVICE_LABELS[acc.service]}
                  disabled={editing && !active}
                  onClick={() => onPickAccount(acc._id)}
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

      {/* 2) Transaction */}
      <div className="border-t border-panel2 pt-4">
        <p className="text-sm font-bold text-cream mb-3">بيانات العملية</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-muted mb-1.5">النوع</label>
            <div className="flex rounded-xl border border-panel2 overflow-hidden">
              {Object.entries(TYPE_LABELS).map(([value, label]) => {
                const active = form.transactionType === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setForm({ ...form, transactionType: value })}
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
              value={form.amount}
              onChange={onAmountChange}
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
              value={form.commission}
              onChange={(e) => setForm({ ...form, commission: e.target.value })}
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
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="input w-full"
              style={dateIsToday ? undefined : { borderColor: '#B45309' }}
              required
            />
            {!dateIsToday && (
              <button
                type="button"
                onClick={() => setForm({ ...form, date: todayKey() })}
                className="text-xs text-gold underline mt-1"
              >
                رجّع لتاريخ النهاردة
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3) Customer, note, delivery */}
      <div className="border-t border-panel2 pt-4">
        <p className="text-sm font-bold text-cream mb-3">العميل والتسليم</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-muted mb-1.5">اسم العميل</label>
            <input
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              placeholder="اختياري"
              className="input w-full"
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1.5">رقم العميل</label>
            <input
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              placeholder="اختياري"
              className="input w-full"
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1.5">ملاحظة</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="اختياري"
              className="input w-full"
            />
          </div>

          <div>
            <label className="block text-xs text-muted mb-1.5">حالة التسليم</label>
            <DeliveryToggle value={form.received} onChange={(v) => setForm({ ...form, received: v })} />
          </div>
        </div>
      </div>

      <PreviewNote preview={preview} commission={Number(form.commission) || 0} />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving || accounts.length === 0}
          className={`font-display font-700 px-10 py-3 rounded-xl disabled:opacity-50 w-full sm:w-auto ${
            editing ? 'bg-teal text-deep' : 'bg-gold text-deep'
          }`}
        >
          {saving ? 'بيتسجل...' : editing ? 'تحديث العملية' : 'سجّل العملية'}
        </button>
        {justSaved && <span className="text-teal text-sm">✓ تم الحفظ</span>}
      </div>
    </form>
  );
}

/* ================================================================== */
/* Settings                                                            */
/* ================================================================== */

function SettingsPanel({ settings, onSave, onClose }) {
  const [commission, setCommission] = useState(String(settings.commissionPer1000));
  const [limit, setLimit] = useState(String(settings.defaultMonthlyLimit));
  const [applyAll, setApplyAll] = useState(false);
  const [hideCommission, setHideCommission] = useState(Boolean(settings.hideCommissionOnDashboard));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Follow the server values when they arrive or change
  useEffect(() => {
    setCommission(String(settings.commissionPer1000));
    setLimit(String(settings.defaultMonthlyLimit));
    setHideCommission(Boolean(settings.hideCommissionOnDashboard));
  }, [settings.commissionPer1000, settings.defaultMonthlyLimit, settings.hideCommissionOnDashboard]);

  const commissionNum = Number(commission);
  const limitNum = Number(limit);
  const valid = commission !== '' && limit !== '' && commissionNum >= 0 && limitNum >= 0;
  const percent = commission !== '' && commissionNum >= 0 ? Math.round((commissionNum / 10) * 100) / 100 : null;
  const exampleCommission = Number(((5000 / 1000) * commissionNum).toFixed(2));

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    const ok = await onSave(
      { commissionPer1000: commissionNum, defaultMonthlyLimit: limitNum, hideCommissionOnDashboard: hideCommission },
      applyAll
    );
    setSaving(false);
    if (ok) {
      setApplyAll(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  return (
    <form onSubmit={submit} className="bg-panel border border-teal/40 rounded-2xl p-5 mb-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-700 text-lg text-cream">إعدادات صفحة الكاش</h2>
        <button type="button" onClick={onClose} className="text-sm text-muted hover:text-cream">
          إغلاق
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Commission */}
        <div>
          <label className="block text-sm font-bold text-cream mb-1">نسبة العمولة</label>
          <p className="text-xs text-muted mb-2">العمولة اللي بتتكتب لوحدها لما تدخل المبلغ، لكل 1,000 جنيه</p>
          <div className="flex items-center gap-2">
            <div className="w-32">
              <input
                type="number"
                min="0"
                step="any"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
                className="input w-full"
                required
              />
            </div>
            <span className="text-sm text-muted">جنيه لكل 1,000</span>
          </div>
          {percent !== null && (
            <p className="text-xs text-muted mt-2">
              يعني <span className="text-cream font-bold">{percent}%</span> — مثلًا مبلغ 5,000 عمولته{' '}
              <span className="text-teal font-bold">{fmt(exampleCommission)}</span> جنيه.
            </p>
          )}
          <p className="text-xs text-muted mt-1">بتتطبق على العمليات الجديدة بس، والقديمة بتفضل زي ما هي.</p>
        </div>

        {/* Limit */}
        <div>
          <label className="block text-sm font-bold text-cream mb-1">الحد الافتراضي للشهر</label>
          <p className="text-xs text-muted mb-2">بيتطبق على الخطوط الجديدة، وعلى أي خط معندوش حد خاص</p>
          <div className="flex items-center gap-2">
            <div className="w-40">
              <input
                type="number"
                min="0"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="input w-full"
                required
              />
            </div>
            <span className="text-sm text-muted">جنيه (0 = من غير حد)</span>
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-cream mt-3">
            <input
              type="checkbox"
              checked={applyAll}
              onChange={(e) => setApplyAll(e.target.checked)}
              className="w-4 h-4 accent-teal"
            />
            طبّق الحد ده على كل الخطوط الموجودة دلوقتي
          </label>
          {applyAll && (
            <p className="text-xs text-gold mt-1">ده هيغيّر حد كل خط. وتقدر تعدّل حد خط معين بعدها من ⋯ ← تعديل حد الشهر.</p>
          )}
        </div>
      </div>

      {/* Switch: hide commission on the dashboard overview */}
      <div className="border-t border-panel2 pt-4 flex items-start gap-4">
        <button
          type="button"
          role="switch"
          aria-checked={hideCommission}
          aria-label="إخفاء العمولة من نظرة عامة"
          onClick={() => setHideCommission((v) => !v)}
          className="relative shrink-0 rounded-full transition-colors"
          style={{ width: '2.75rem', height: '1.5rem', backgroundColor: hideCommission ? '#047857' : 'rgba(128,128,128,0.4)' }}
        >
          <span
            className="absolute rounded-full bg-white transition-transform"
            style={{
              top: '0.2rem',
              left: '0.2rem',
              width: '1.1rem',
              height: '1.1rem',
              transform: hideCommission ? 'translateX(1.25rem)' : 'translateX(0)',
            }}
          />
        </button>
        <div>
          <p className="text-sm font-bold text-cream">إخفاء العمولة من "نظرة عامة"</p>
          <p className="text-xs text-muted mt-0.5">
            بيخفي أرقام العمولة من الصفحة الرئيسية للوحة التحكم (كروت العمولة وعمولة كل خط). صفحة الكاش نفسها مش بتتأثر.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!valid || saving}
          className="bg-teal text-deep font-display font-700 px-8 py-2.5 rounded-xl disabled:opacity-50"
        >
          {saving ? 'بيتحفظ...' : 'حفظ الإعدادات'}
        </button>
        {saved && <span className="text-teal text-sm">✓ تم الحفظ</span>}
      </div>
    </form>
  );
}

/* ================================================================== */
/* Lines panel                                                         */
/* ================================================================== */

function MonthSwitcher({ month, isCurrentMonth, onPrev, onNext, onCurrent, onPick }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <button onClick={onPrev} className="border border-panel2 text-cream rounded-lg px-3 py-1.5 hover:border-teal transition-colors">
        الشهر السابق
      </button>
      {/* Pick any month directly */}
      <input
        type="month"
        value={month}
        onChange={(e) => e.target.value && onPick(e.target.value)}
        className="input text-sm py-1.5 px-3 font-bold"
        style={{ width: '10.5rem' }}
        aria-label="اختار الشهر"
      />
      <button onClick={onNext} className="border border-panel2 text-cream rounded-lg px-3 py-1.5 hover:border-teal transition-colors">
        الشهر التالي
      </button>
      {!isCurrentMonth && (
        <button onClick={onCurrent} className="text-teal underline">
          الشهر الحالي
        </button>
      )}
    </div>
  );
}

function AddAccountForm({ form, setForm, defaultLimit, onSubmit }) {
  return (
    <div className="bg-panel border-b border-panel2 p-5">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <select value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} className="input">
          {Object.entries(SERVICE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
          placeholder="اسم مميز للخط (مثلاً: خط أحمد)"
          className="input"
          required
        />
        <input
          value={form.identifier}
          onChange={(e) => setForm({ ...form, identifier: e.target.value })}
          placeholder="رقم الهاتف أو الحساب"
          className="input"
        />
        <input
          value={form.monthlyLimit}
          onChange={(e) => setForm({ ...form, monthlyLimit: e.target.value })}
          type="number"
          min="0"
          placeholder={`حد الشهر (الافتراضي ${fmt(defaultLimit)})`}
          className="input"
        />
        <input
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          placeholder="ملاحظة (اختياري)"
          className="input"
        />
        <button type="submit" className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl">
          إضافة
        </button>
      </form>
    </div>
  );
}

// Small inline panel under a row (limit, line details, note)
function EditPanel({ children }) {
  return (
    <div className="border-t border-panel2 bg-deep/30 px-5 py-3 flex flex-wrap items-center gap-3" onClick={stop}>
      {children}
    </div>
  );
}

function Stat({ label, children }) {
  return (
    <div>
      <p className="text-xs text-muted mb-0.5">{label}</p>
      {children}
    </div>
  );
}

function AccountRow({
  acc,
  row,
  month,
  allTx,
  isExpanded,
  isSelected,
  menuOpen,
  limitEdit,
  accountEdit,
  noteEdit,
  defaultLimit,
  h,
}) {
  const limit = row ? row.limit : typeof acc.monthlyLimit === 'number' ? acc.monthlyLimit : defaultLimit;
  const used = row?.month.used || 0;
  const percent = row?.month.percent || 0;
  const remaining = row?.month.remaining;

  // This line's transactions: the selected month's, and which months have any at all
  const monthTx = allTx.filter((t) => txMonth(t) === month);
  const monthCounts = {};
  allTx.forEach((t) => {
    const m = txMonth(t);
    if (m) monthCounts[m] = (monthCounts[m] || 0) + 1;
  });
  const monthsWithTx = Object.keys(monthCounts)
    .sort()
    .reverse()
    .map((m) => ({ month: m, count: monthCounts[m] }));

  const editingLimit = limitEdit?.id === acc._id;
  const editingAccount = accountEdit?.id === acc._id;
  const editingNote = noteEdit?.kind === 'account' && noteEdit.id === acc._id;

  return (
    <div className={isSelected ? 'bg-teal/5' : ''}>
      {/* Main block (click anywhere to open / close the history) */}
      <div
        className="px-5 py-4 cursor-pointer hover:bg-panel2/30 transition-colors"
        onClick={() => h.toggleExpand(acc._id)}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-[10rem] flex-1">
            <p className="font-display font-700 text-cream text-lg">{acc.label}</p>
            <p className="text-xs text-muted">
              {SERVICE_LABELS[acc.service]}
              {acc.showOnSite && <span className="mr-2 text-teal">· ظاهر في الموقع</span>}
            </p>
            {acc.notes && !editingNote && <p className="text-xs text-gold mt-1">ملاحظة: {acc.notes}</p>}
            {!editingNote && (
              <button
                onClick={(e) => {
                  stop(e);
                  h.startNote('account', acc._id, acc.notes || '');
                }}
                className="text-xs text-teal hover:underline mt-1"
              >
                {acc.notes ? 'تعديل الملاحظة' : '+ ملاحظة'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              onClick={(e) => {
                stop(e);
                h.startEntry(acc._id);
              }}
              className="bg-teal text-deep font-700 text-sm rounded-lg px-4 py-2"
            >
              + سجّل عملية
            </button>
            <span className="text-sm text-muted">{isExpanded ? 'إخفاء السجل ▲' : `سجل ${monthLabel(month)} (${monthTx.length}) ▼`}</span>
            <button
              onClick={(e) => {
                stop(e);
                h.toggleMenu(acc._id);
              }}
              aria-label="خيارات الخط"
              className="text-muted hover:text-cream px-2 text-lg leading-none"
            >
              ⋯
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={(e) => {
                    stop(e);
                    h.closeMenu();
                  }}
                />
                <div className="absolute left-0 top-full mt-1 z-20 bg-panel border border-panel2 rounded-xl shadow-lg overflow-hidden">
                  <button
                    onClick={(e) => {
                      stop(e);
                      h.startAccountEdit(acc);
                    }}
                    className="block w-full text-right text-sm text-cream px-4 py-2.5 hover:bg-panel2/50 whitespace-nowrap"
                  >
                    تعديل بيانات الخط
                  </button>
                  <button
                    onClick={(e) => {
                      stop(e);
                      h.startLimitEdit(acc._id, limit);
                    }}
                    className="block w-full text-right text-sm text-cream px-4 py-2.5 hover:bg-panel2/50 whitespace-nowrap"
                  >
                    تعديل حد الشهر
                  </button>
                  <button
                    onClick={(e) => {
                      stop(e);
                      h.toggleSite(acc);
                    }}
                    className="block w-full text-right text-sm text-cream px-4 py-2.5 hover:bg-panel2/50 whitespace-nowrap"
                  >
                    {acc.showOnSite ? 'إخفاء من الموقع' : 'إظهار في الموقع'}
                  </button>
                  <button
                    onClick={(e) => {
                      stop(e);
                      h.removeAccount(acc._id);
                    }}
                    className="block w-full text-right text-sm text-red-400 px-4 py-2.5 hover:bg-panel2/50 whitespace-nowrap"
                  >
                    مسح الخط
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* The numbers: number, month total, limit, remaining (+ today and a usage bar) */}
        <div className="mt-4 grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="الرقم">
            <p className="font-mono text-sm text-muted">{acc.identifier || '—'}</p>
          </Stat>
          <Stat label="النهاردة">
            <p className="font-mono text-gold">{fmt(row?.day.amount)} جنيه</p>
            {(row?.day.commission || 0) > 0 && <p className="text-xs text-teal">عمولة {fmt(row.day.commission)}</p>}
          </Stat>
          <Stat label={`إجمالي ${monthLabel(month)}`}>
            <p className="font-mono text-gold text-lg">{fmt(used)}</p>
          </Stat>
          <Stat label="الحد">
            <p className="font-mono text-muted">{limit ? fmt(limit) : 'من غير حد'}</p>
          </Stat>
          <Stat label="المتبقي">
            <p className="font-mono text-cream text-lg">{limit ? fmt(remaining) : '—'}</p>
          </Stat>
          <Stat label="الاستهلاك">
            {limit > 0 ? (
              <>
                <UsageBar percent={percent} />
                <p className="text-xs mt-1" style={{ color: barColor(percent) }}>
                  {percent}%
                </p>
              </>
            ) : (
              <p className="text-muted">—</p>
            )}
          </Stat>
        </div>
      </div>

      {editingNote && (
        <EditPanel>
          <label className="text-sm text-muted">ملاحظة على {acc.label}</label>
          <div className="flex-1 min-w-[12rem]">
            <input
              value={noteEdit.value}
              onChange={(e) => h.setNoteValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') h.saveNote();
                if (e.key === 'Escape') h.cancelNote();
              }}
              className="input w-full"
              placeholder="اكتب ملاحظة..."
              autoFocus
            />
          </div>
          <button onClick={h.saveNote} className="bg-teal text-deep font-bold px-4 py-2 rounded-lg text-sm">
            حفظ
          </button>
          <button onClick={h.cancelNote} className="text-muted text-sm">
            إلغاء
          </button>
        </EditPanel>
      )}

      {editingAccount && (
        <EditPanel>
          <label className="text-sm text-muted">تعديل بيانات خط {acc.label}</label>
          <select
            value={accountEdit.service}
            onChange={(e) => h.setAccountEditField('service', e.target.value)}
            className="input w-32"
          >
            {Object.entries(SERVICE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={accountEdit.label}
            onChange={(e) => h.setAccountEditField('label', e.target.value)}
            className="input w-40"
            placeholder="اسم الخط"
          />
          <input
            type="text"
            value={accountEdit.identifier}
            onChange={(e) => h.setAccountEditField('identifier', e.target.value)}
            className="input w-40"
            placeholder="الرقم"
          />
          <button onClick={h.saveAccountEdit} className="bg-teal text-deep font-bold px-4 py-2 rounded-lg text-sm">
            حفظ
          </button>
          <button onClick={h.cancelAccountEdit} className="text-muted text-sm">
            إلغاء
          </button>
        </EditPanel>
      )}

      {editingLimit && (
        <EditPanel>
          <label className="text-sm text-muted">حد الشهر لخط {acc.label}</label>
          <div className="w-40">
            <input
              type="number"
              min="0"
              value={limitEdit.value}
              onChange={(e) => h.setLimitValue(e.target.value)}
              className="input w-full"
              autoFocus
            />
          </div>
          <button onClick={h.saveLimit} className="bg-teal text-deep font-bold px-4 py-2 rounded-lg text-sm">
            حفظ
          </button>
          <button onClick={h.cancelLimit} className="text-muted text-sm">
            إلغاء
          </button>
          <span className="text-xs text-muted">0 معناها من غير حد</span>
        </EditPanel>
      )}

      {isExpanded && (
        <TransactionLog
          transactions={monthTx}
          monthsWithTx={monthsWithTx}
          month={month}
          carriedIn={row?.month.carriedIn || 0}
          noteEdit={noteEdit}
          h={h}
        />
      )}
    </div>
  );
}

/* ================================================================== */
/* History (one month at a time)                                       */
/* ================================================================== */

function TransactionLog({ transactions, monthsWithTx, month, carriedIn, noteEdit, h }) {
  return (
    <div className="border-t border-panel2 bg-deep/30 px-5 py-4" onClick={stop}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-sm font-bold text-cream">
          عمليات {monthLabel(month)} ({transactions.length})
        </p>
        {carriedIn > 0 && <p className="text-xs text-gold">مرحّل من الشهر اللي فات: {fmt(carriedIn)} جنيه</p>}
      </div>

      {/* Months that have transactions on this line: tap one to jump to it */}
      {monthsWithTx.length > 0 && !(monthsWithTx.length === 1 && monthsWithTx[0].month === month) && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-xs text-muted">الشهور اللي فيها عمليات:</span>
          {monthsWithTx.map(({ month: m, count }) => (
            <button
              key={m}
              onClick={() => h.goToMonth(m)}
              className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                m === month ? 'bg-teal text-deep border-teal font-bold' : 'border-panel2 text-muted hover:text-cream'
              }`}
            >
              {monthLabel(m)} ({count})
            </button>
          ))}
        </div>
      )}

      {transactions.length === 0 ? (
        <p className="text-muted text-sm">
          مفيش عمليات مسجلة على الخط ده في {monthLabel(month)}.
          {monthsWithTx.length > 0 && ' اختار شهر من اللي فوق عشان تشوف عملياته.'}
        </p>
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
                <th>ملاحظة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => {
                const alloc = t.allocation;
                const carried = alloc && alloc.overflowAmount > 0;
                return (
                  <tr key={t._id} className="border-b border-panel2/50 align-top">
                    <td className="py-3 text-cream whitespace-nowrap">{alloc ? dateLabel(alloc.dateKey) : '—'}</td>
                    <td className="py-3 text-cream">{TYPE_LABELS[t.transactionType]}</td>
                    <td className="py-3 text-cream">
                      {t.customerName || '—'}
                      {t.customerPhone && <span className="block text-xs text-muted">{t.customerPhone}</span>}
                    </td>
                    <td className="py-3 font-mono text-gold">
                      {fmt(t.amount)}
                      {carried && (
                        <span className="block text-xs text-gold" style={{ fontFamily: 'inherit' }}>
                          منها {fmt(alloc.overflowAmount)} اتحسبت على {monthLabel(alloc.overflow[0].month)}
                          {alloc.overflow.length > 1 ? ' وبعده' : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3 font-mono text-teal">
                      {t.commission > 0 ? fmt(t.commission) : '—'}
                      {carried && t.commission > 0 && (
                        <span className="block text-xs text-muted" style={{ fontFamily: 'inherit' }}>
                          محتسبة {fmt(alloc.countedCommission)}
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <DeliveryPill received={t.received} onClick={() => h.toggleDelivery(t._id, t.received)} />
                    </td>
                    <td className="py-3" style={{ minWidth: '9rem' }}>
                      <NoteCell tx={t} noteEdit={noteEdit} h={h} />
                    </td>
                    <td className="py-3 text-left whitespace-nowrap">
                      <button onClick={() => h.startEditTx(t)} className="text-xs text-gold hover:underline ml-3">
                        تعديل
                      </button>
                      <button onClick={() => h.removeTx(t._id)} className="text-xs text-red-400 hover:underline">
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
  );
}

// Note next to a transaction: click to add or edit it right in the table
function NoteCell({ tx, noteEdit, h }) {
  const editing = noteEdit?.kind === 'tx' && noteEdit.id === tx._id;

  if (editing) {
    return (
      <div className="flex items-center gap-1" style={{ minWidth: '12rem' }}>
        <input
          value={noteEdit.value}
          onChange={(e) => h.setNoteValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              h.saveNote();
            }
            if (e.key === 'Escape') h.cancelNote();
          }}
          className="input text-sm py-1 px-2 flex-1"
          placeholder="اكتب ملاحظة..."
          autoFocus
        />
        <button onClick={h.saveNote} className="text-xs text-teal px-1">
          حفظ
        </button>
        <button onClick={h.cancelNote} className="text-xs text-muted px-1" aria-label="إلغاء">
          ✕
        </button>
      </div>
    );
  }

  if (tx.notes) {
    return (
      <button
        onClick={() => h.startNote('tx', tx._id, tx.notes)}
        className="text-xs text-cream text-right hover:underline"
        title="اضغط لتعديل الملاحظة"
      >
        {tx.notes}
      </button>
    );
  }

  return (
    <button onClick={() => h.startNote('tx', tx._id, '')} className="text-xs text-muted hover:text-teal">
      + ملاحظة
    </button>
  );
}

/* ================================================================== */
/* Small pieces                                                        */
/* ================================================================== */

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

// Clickable status badge used in the history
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

// Lines close to (or over) their monthly limit
function NearLimitAlert({ rows, month }) {
  const near = rows.filter((r) => r.limit && r.month.percent >= WARN_AT);
  if (near.length === 0) return null;

  const danger = near.some((r) => r.month.percent >= DANGER_AT);
  const color = danger ? '#B91C1C' : '#B45309';

  return (
    <div className="rounded-2xl p-4 mb-5 text-sm" style={{ backgroundColor: `${color}1A`, border: `1px solid ${color}55` }}>
      <p className="font-bold text-cream mb-1">تنبيه: خطوط قربت من حد الشهر ({monthLabel(month)})</p>
      <ul className="space-y-0.5 text-muted">
        {near.map((r) => (
          <li key={r.account._id}>
            <span className="text-cream">{r.account.label}</span>
            {' — '}
            {r.month.percent}% ({fmt(r.month.used)} من {fmt(r.limit)}) · المتبقي {fmt(r.month.remaining)}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Shown under the form: where this transaction would land, and whether it crosses the monthly limit
function PreviewNote({ preview, commission }) {
  if (!preview || !preview.limit) return null;

  const hasOverflow = preview.overflowAmount > 0;
  const near = preview.percentAfter >= WARN_AT;
  if (!hasOverflow && !near) return null;

  const danger = hasOverflow || preview.percentAfter >= DANGER_AT;
  const color = danger ? '#B91C1C' : '#B45309';
  const overflowText = preview.overflow.map((o) => `${monthLabel(o.month)} (${fmt(o.amount)})`).join('، ');

  return (
    <div className="rounded-xl p-3 text-sm space-y-1" style={{ backgroundColor: `${color}1A`, border: `1px solid ${color}55` }}>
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