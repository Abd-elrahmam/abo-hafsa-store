import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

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

const startOfDayISO = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

const startOfMonthISO = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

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

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

const EMPTY_ACCOUNT = { service: 'vodafone_cash', label: '', identifier: '' };
const EMPTY_TX = { 
  account: '', 
  transactionType: 'deposit', 
  amount: '', 
  commission: '', 
  customerPhone: '', 
  customerName: '', 
  received: false 
};

export default function Cash() {
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [dailySummary, setDailySummary] = useState([]);
  const [monthlySummary, setMonthlySummary] = useState([]);
  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT);
  const [txForm, setTxForm] = useState({ ...EMPTY_TX, account: readLastAccount() });
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [expandedAccountId, setExpandedAccountId] = useState(null);
  const [menuAccountId, setMenuAccountId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  
  // جديد: عشان نعرف إحنا في وضع التعديل ولا إضافة
  const [editingTxId, setEditingTxId] = useState(null); 
  
  const amountRef = useRef(null);

  const load = () => {
    api.get('/cash-accounts').then((res) => setAccounts(res.data)).catch((err) => console.error(err));
    api.get('/cash').then((res) => setTransactions(res.data)).catch((err) => console.error(err));
    api
      .get('/cash/summary', { params: { from: startOfDayISO() } })
      .then((res) => setDailySummary(res.data))
      .catch((err) => console.error(err));
    api
      .get('/cash/summary', { params: { from: startOfMonthISO() } })
      .then((res) => setMonthlySummary(res.data))
      .catch((err) => console.error(err));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (accounts.length === 0) return;
    const stillExists = accounts.some((a) => a._id === txForm.account);
    if (!stillExists) {
      setTxForm((f) => ({ ...f, account: accounts[0]._id }));
    }
  }, [accounts]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickAccount = (id) => {
    setTxForm((f) => ({ ...f, account: id }));
    saveLastAccount(id);
  };

  const submitAccount = async (e) => {
    e.preventDefault();
    try {
      await api.post('/cash-accounts', accountForm);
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

  const submitTx = async (e) => {
    e.preventDefault();
    if (!txForm.account || !txForm.amount || saving) return;
    setSaving(true);
    try {
      if (editingTxId) {
        // لو في وضع التعديل، نستخدم PUT
        await api.put(`/cash/${editingTxId}`, {
          ...txForm,
          amount: Number(txForm.amount) || 0,
          commission: Number(txForm.commission) || 0,
          received: Boolean(txForm.received),
        });
        setEditingTxId(null); // نخرج من وضع التعديل
      } else {
        // وضع الإضافة العادي
        await api.post('/cash', {
          ...txForm,
          amount: Number(txForm.amount) || 0,
          commission: Number(txForm.commission) || 0,
          received: Boolean(txForm.received),
        });
      }

      // تفريغ الحقول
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

  const dailyForAccount = (id) => dailySummary.find((s) => s.account?._id === id);
  const monthlyForAccount = (id) => monthlySummary.find((s) => s.account?._id === id);
  const transactionsForAccount = (id) => transactions.filter((t) => t.account?._id === id);

  const totalToday = dailySummary.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
  const totalCommissionToday = dailySummary.reduce((sum, s) => sum + (s.totalCommission || 0), 0);

  const now = new Date();
  const currentMonthLabel = `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`;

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
          {totalCommissionToday > 0 && (
            <p className="text-xs text-teal">عمولة {fmt(totalCommissionToday)} جنيه</p>
          )}
        </div>
      </div>

      {/* Quick entry / Edit Form */}
      <form
        onSubmit={submitTx}
        className={`bg-panel border ${editingTxId ? 'border-gold' : 'border-panel2'} rounded-2xl p-4 mb-6 space-y-3 transition-colors`}
      >
        {editingTxId && (
          <div className="flex items-center justify-between bg-gold/10 text-gold px-3 py-1.5 rounded-lg text-sm mb-2">
            <span>أنت في وضع التعديل...</span>
            <button type="button" onClick={cancelEdit} className="underline text-xs">إلغاء التعديل</button>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-[1.4fr_auto_1fr_1fr_auto] items-center">
          <select
            value={txForm.account}
            onChange={(e) => pickAccount(e.target.value)}
            className="input"
            required
            disabled={!!editingTxId} // مينفعش نغير الخط في وضع التعديل
          >
            <option value="">اختار الخط / الحساب</option>
            {accounts.map((acc) => (
              <option key={acc._id} value={acc._id}>
                {SERVICE_LABELS[acc.service]} — {acc.label}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-panel2 overflow-hidden">
            {Object.entries(TYPE_LABELS).map(([value, label]) => {
              const active = txForm.transactionType === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTxForm({ ...txForm, transactionType: value })}
                  className={`px-3 py-2 text-sm transition-colors ${
                    active ? 'bg-teal text-deep font-700' : 'text-muted hover:text-cream'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <input
            ref={amountRef}
            value={txForm.amount}
            onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
            type="number"
            inputMode="decimal"
            placeholder="المبلغ"
            className="input"
            required
          />
          <input
            value={txForm.commission}
            onChange={(e) => setTxForm({ ...txForm, commission: e.target.value })}
            type="number"
            inputMode="decimal"
            placeholder="العمولة"
            className="input"
          />
          <button
            type="submit"
            disabled={saving || accounts.length === 0}
            className={`font-display font-700 px-6 py-2.5 rounded-xl disabled:opacity-50 ${
              editingTxId ? 'bg-teal text-deep' : 'bg-gold text-deep'
            }`}
          >
            {saving ? 'بيتسجل...' : editingTxId ? 'تحديث' : 'سجّل'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 min-h-[1.5rem] mt-2">
          <input
            value={txForm.customerName}
            onChange={(e) => setTxForm({ ...txForm, customerName: e.target.value })}
            placeholder="اسم العميل (اختياري)"
            className="input max-w-xs"
          />
          
          {showPhone ? (
            <input
              value={txForm.customerPhone}
              onChange={(e) => setTxForm({ ...txForm, customerPhone: e.target.value })}
              placeholder="رقم العميل (اختياري)"
              className="input max-w-xs"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowPhone(true)}
              className="text-xs text-muted hover:text-cream"
            >
              + رقم العميل
            </button>
          )}

          <label className="flex items-center gap-2 cursor-pointer text-sm text-cream">
            <input 
              type="checkbox" 
              checked={txForm.received}
              onChange={(e) => setTxForm({ ...txForm, received: e.target.checked })}
              className="w-4 h-4 accent-teal"
            />
            تم التسليم
          </label>

          {justSaved && <span className="text-sm text-teal mr-auto">تم الحفظ</span>}
        </div>
      </form>

      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display font-700 text-lg text-cream">الخطوط والحسابات</h2>
        <button
          onClick={() => setShowAccountForm((s) => !s)}
          className="text-sm text-teal font-body hover:underline"
        >
          {showAccountForm ? 'إلغاء' : '+ إضافة خط / حساب جديد'}
        </button>
      </div>

      {showAccountForm && (
        <form onSubmit={submitAccount} className="bg-panel border border-panel2 rounded-2xl p-5 mb-4 grid sm:grid-cols-4 gap-4">
          <select
            value={accountForm.service}
            onChange={(e) => setAccountForm({ ...accountForm, service: e.target.value })}
            className="input"
          >
            {Object.entries(SERVICE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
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
            const daily = dailyForAccount(acc._id);
            const monthly = monthlyForAccount(acc._id);
            const accTx = transactionsForAccount(acc._id);
            const isExpanded = expandedAccountId === acc._id;
            const isSelected = txForm.account === acc._id;
            const menuOpen = menuAccountId === acc._id;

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
                    <p className="font-mono text-gold text-lg">{fmt(daily?.totalAmount)} جنيه</p>
                    {(daily?.totalCommission || 0) > 0 && (
                      <p className="text-xs text-teal">عمولة {fmt(daily.totalCommission)}</p>
                    )}
                  </div>

                  <div className="min-w-[7rem]">
                    <p className="text-xs text-muted">شهر {currentMonthLabel}</p>
                    <p className="font-mono text-cream/70 text-sm">{fmt(monthly?.totalAmount)} جنيه</p>
                    {(monthly?.totalCommission || 0) > 0 && (
                      <p className="text-xs text-muted">عمولة {fmt(monthly.totalCommission)}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 relative">
                    <button
                      onClick={() => startEntryFor(acc._id)}
                      className="bg-teal text-deep font-700 text-sm rounded-lg px-4 py-2"
                    >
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

                {isExpanded && (
                  <div className="border-t border-panel2 bg-deep/30 px-5 py-4">
                    {accTx.length === 0 ? (
                      <p className="text-muted text-sm">مفيش عمليات مسجلة على الخط ده لسه.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-muted text-right border-b border-panel2">
                              <th className="py-2">النوع</th>
                              <th>العميل</th>
                              <th>المبلغ</th>
                              <th>العمولة</th>
                              <th>الوقت</th>
                              <th>التسليم</th>
                              <th>إجراءات</th> {/* عمود جديد */}
                            </tr>
                          </thead>
                          <tbody>
                            {accTx.map((t) => (
                              <tr key={t._id} className="border-b border-panel2/50">
                                <td className="py-3 text-cream">{TYPE_LABELS[t.transactionType]}</td>
                                <td className="text-cream">
                                  {t.customerName || '—'}
                                  {t.customerPhone && <span className="block text-xs text-muted">{t.customerPhone}</span>}
                                </td>
                                <td className="font-mono text-gold">{fmt(t.amount)}</td>
                                <td className="font-mono text-teal">{t.commission > 0 ? fmt(t.commission) : '—'}</td>
                                <td className="text-muted text-xs">{new Date(t.createdAt).toLocaleString('ar-EG')}</td>
                                <td>
                                  <button 
                                    onClick={() => toggleDeliveryStatus(t._id, t.received)}
                                    className={`text-xs px-2 py-1 rounded-full border ${t.received ? 'border-teal/30 text-teal bg-teal/10' : 'border-red-500/30 text-red-400 bg-red-500/10'}`}
                                  >
                                    {t.received ? 'تم التسليم' : 'لم يسلم'}
                                  </button>
                                </td>
                                <td className="text-left whitespace-nowrap">
                                  {/* زرار التعديل الجديد */}
                                  <button 
                                    onClick={() => startEditTx(t)} 
                                    className="text-xs text-gold hover:underline ml-3"
                                  >
                                    تعديل
                                  </button>
                                  <button onClick={() => removeTx(t._id)} className="text-xs text-red-400 hover:underline">مسح</button>
                                </td>
                              </tr>
                            ))}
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