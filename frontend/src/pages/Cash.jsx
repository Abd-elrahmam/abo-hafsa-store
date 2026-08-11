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

const EMPTY_ACCOUNT = { service: 'vodafone_cash', label: '', identifier: '' };
const EMPTY_TX = { account: '', transactionType: 'deposit', amount: '', commission: '', customerPhone: '' };

export default function Cash() {
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [dailySummary, setDailySummary] = useState([]);
  const [monthlySummary, setMonthlySummary] = useState([]);
  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT);
  const [txForm, setTxForm] = useState(EMPTY_TX);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [expandedAccountId, setExpandedAccountId] = useState(null);
  const txFormRef = useRef(null);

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

  const submitAccount = async (e) => {
    e.preventDefault();
    await api.post('/cash-accounts', accountForm);
    setAccountForm(EMPTY_ACCOUNT);
    setShowAccountForm(false);
    load();
  };

  const removeAccount = async (id) => {
    if (!confirm('متأكد إنك عايز تمسح الخط/الحساب ده؟ العمليات القديمة هتفضل موجودة بس مش هتقدر تسجل عليه عمليات جديدة.')) return;
    await api.delete(`/cash-accounts/${id}`);
    load();
  };

  const submitTx = async (e) => {
    e.preventDefault();
    if (!txForm.account) return;
    await api.post('/cash', {
      ...txForm,
      amount: Number(txForm.amount) || 0,
      commission: Number(txForm.commission) || 0,
    });
    setTxForm({ ...EMPTY_TX, account: txForm.account });
    load();
  };

  const removeTx = async (id) => {
    if (!confirm('متأكد إنك عايز تمسح العملية دي؟')) return;
    await api.delete(`/cash/${id}`);
    load();
  };

  const dailyForAccount = (accountId) => dailySummary.find((s) => s.account?._id === accountId);
  const monthlyForAccount = (accountId) => monthlySummary.find((s) => s.account?._id === accountId);
  const transactionsForAccount = (accountId) =>
    transactions.filter((t) => t.account?._id === accountId);

  const now = new Date();
  const currentMonthLabel = `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`;

  return (
    <div>
      <h1 className="font-display font-800 text-2xl text-cream mb-1">فودافون كاش / انستا باي</h1>
      <p className="text-muted text-sm mb-6">إجمالي النهاردة بيصفّر كل يوم، وإجمالي الشهر بيصفّر أول كل شهر - لكل خط لوحده</p>

      {/* Accounts / lines */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display font-700 text-lg text-cream">الخطوط والحسابات</h2>
        <button
          onClick={() => setShowAccountForm((s) => !s)}
          className="text-sm text-teal font-body hover:underline"
        >
          {showAccountForm ? 'إلغاء' : '+ إضافة خط / حساب جديد'}
        </button>
      </div>

      {showAccountForm && (
        <form onSubmit={submitAccount} className="bg-panel border border-panel2 rounded-2xl p-6 mb-6 grid sm:grid-cols-4 gap-4">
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
        <p className="text-muted text-sm mb-8">مفيش خطوط أو حسابات لسه - ضيف واحد عشان تقدر تسجل عمليات.</p>
      ) : (
        <div className="space-y-4 mb-10">
          {accounts.map((acc) => {
            const daily = dailyForAccount(acc._id);
            const monthly = monthlyForAccount(acc._id);
            const accTx = transactionsForAccount(acc._id);
            const isExpanded = expandedAccountId === acc._id;
            return (
              <div key={acc._id} className="bg-panel border border-panel2 rounded-2xl overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-xs text-teal">{SERVICE_LABELS[acc.service]}</span>
                      <h3 className="font-display font-700 text-cream mt-1">{acc.label}</h3>
                      {acc.identifier && <p className="text-xs text-muted mt-0.5">{acc.identifier}</p>}
                    </div>
                    <button onClick={() => removeAccount(acc._id)} className="text-xs text-red-400">مسح</button>
                  </div>
                  <div className="mt-4 grid sm:grid-cols-2 gap-3">
                    <div className="bg-deep/30 rounded-xl p-3">
                      <p className="text-xs text-muted">النهاردة</p>
                      <p className="font-mono text-gold">{daily?.totalAmount || 0} جنيه</p>
                      <p className="text-xs text-muted">عمولة: {daily?.totalCommission || 0} جنيه ({daily?.count || 0} عملية)</p>
                    </div>
                    <div className="bg-deep/30 rounded-xl p-3">
                      <p className="text-xs text-muted">شهر {currentMonthLabel}</p>
                      <p className="font-mono text-gold">{monthly?.totalAmount || 0} جنيه</p>
                      <p className="text-xs text-muted">عمولة: {monthly?.totalCommission || 0} جنيه ({monthly?.count || 0} عملية)</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      onClick={() => setExpandedAccountId(isExpanded ? null : acc._id)}
                      className="text-xs bg-panel2/50 text-cream border border-panel2 rounded-lg px-3 py-1.5 hover:border-teal transition-colors"
                    >
                      {isExpanded ? 'اخفاء السجل' : `سجل العمليات (${accTx.length})`}
                    </button>
                    <button
                      onClick={() => {
                        setTxForm({ ...EMPTY_TX, account: acc._id });
                        txFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="text-xs bg-teal/10 text-teal border border-teal/30 rounded-lg px-3 py-1.5 hover:bg-teal/20 transition-colors"
                    >
                      تسجيل عملية
                    </button>
                  </div>
                </div>

                {/* Each line's own separate history - not mixed with other lines */}
                {isExpanded && (
                  <div className="border-t border-panel2 bg-deep/30 p-5">
                    {accTx.length === 0 ? (
                      <p className="text-muted text-sm">مفيش عمليات مسجلة على الخط ده لسه.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-muted text-right border-b border-panel2">
                              <th className="py-2">النوع</th>
                              <th>المبلغ</th>
                              <th>العمولة</th>
                              <th>الوقت</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {accTx.map((t) => (
                              <tr key={t._id} className="border-b border-panel2/50">
                                <td className="py-3 text-cream">{TYPE_LABELS[t.transactionType]}</td>
                                <td className="font-mono text-gold">{t.amount}</td>
                                <td className="font-mono text-teal">{t.commission}</td>
                                <td className="text-muted text-xs">{new Date(t.createdAt).toLocaleString('ar-EG')}</td>
                                <td className="text-left">
                                  <button onClick={() => removeTx(t._id)} className="text-xs text-red-400">مسح</button>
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

      {/* Transaction form */}
      <h2 className="font-display font-700 text-lg text-cream mb-4">تسجيل عملية جديدة</h2>
      <form ref={txFormRef} onSubmit={submitTx} className="bg-panel border border-panel2 rounded-2xl p-6 grid sm:grid-cols-3 gap-4">
        <select
          value={txForm.account}
          onChange={(e) => setTxForm({ ...txForm, account: e.target.value })}
          className="input"
          required
        >
          <option value="">اختار الخط / الحساب</option>
          {accounts.map((acc) => (
            <option key={acc._id} value={acc._id}>
              {SERVICE_LABELS[acc.service]} — {acc.label}
            </option>
          ))}
        </select>
        <select
          value={txForm.transactionType}
          onChange={(e) => setTxForm({ ...txForm, transactionType: e.target.value })}
          className="input"
        >
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input
          value={txForm.customerPhone}
          onChange={(e) => setTxForm({ ...txForm, customerPhone: e.target.value })}
          placeholder="رقم العميل (اختياري)"
          className="input"
        />
        <input
          value={txForm.amount}
          onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
          type="number"
          placeholder="المبلغ"
          className="input"
          required
        />
        <input
          value={txForm.commission}
          onChange={(e) => setTxForm({ ...txForm, commission: e.target.value })}
          type="number"
          placeholder="العمولة"
          className="input"
        />
        <button type="submit" className="bg-gold text-deep font-display font-700 px-5 py-2.5 rounded-xl w-fit">
          تسجيل العملية
        </button>
      </form>
    </div>
  );
}
