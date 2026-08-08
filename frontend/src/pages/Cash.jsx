import { useEffect, useState } from 'react';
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

const EMPTY = {
  service: 'vodafone_cash',
  transactionType: 'deposit',
  amount: '',
  commission: '',
  customerPhone: '',
};

export default function Cash() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = () => {
    api.get('/cash').then((res) => setTransactions(res.data)).catch((err) => console.error(err));
    api.get('/cash/summary').then((res) => setSummary(res.data)).catch((err) => console.error(err));
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    await api.post('/cash', {
      ...form,
      amount: Number(form.amount) || 0,
      commission: Number(form.commission) || 0,
    });
    setForm(EMPTY);
    load();
  };

  const remove = async (id) => {
    if (!confirm('متأكد إنك عايز تمسح العملية دي؟')) return;
    await api.delete(`/cash/${id}`);
    load();
  };

  return (
    <div>
      <h1 className="font-display font-800 text-2xl text-cream mb-6">فودافون كاش / انستا باي</h1>

      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {summary.map((s) => (
          <div key={s._id} className="bg-panel border border-panel2 rounded-2xl p-5">
            <p className="text-muted text-sm mb-1">{SERVICE_LABELS[s._id] || s._id} - النهاردة</p>
            <p className="font-mono text-xl text-gold">{s.totalAmount} جنيه</p>
            <p className="text-xs text-muted mt-1">عمولة: {s.totalCommission} جنيه ({s.count} عملية)</p>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="bg-panel border border-panel2 rounded-2xl p-6 mb-8 grid sm:grid-cols-3 gap-4">
        <select name="service" value={form.service} onChange={handleChange} className="input">
          {Object.entries(SERVICE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select name="transactionType" value={form.transactionType} onChange={handleChange} className="input">
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input name="customerPhone" value={form.customerPhone} onChange={handleChange} placeholder="رقم العميل (اختياري)" className="input" />
        <input name="amount" value={form.amount} onChange={handleChange} type="number" placeholder="المبلغ" className="input" required />
        <input name="commission" value={form.commission} onChange={handleChange} type="number" placeholder="العمولة" className="input" />
        <button type="submit" className="bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl w-fit">
          تسجيل العملية
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted text-right border-b border-panel2">
              <th className="py-2">الخدمة</th>
              <th>النوع</th>
              <th>المبلغ</th>
              <th>العمولة</th>
              <th>الوقت</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t._id} className="border-b border-panel2/50">
                <td className="py-3 text-cream">{SERVICE_LABELS[t.service]}</td>
                <td className="text-muted">{TYPE_LABELS[t.transactionType]}</td>
                <td className="font-mono text-gold">{t.amount}</td>
                <td className="font-mono text-teal">{t.commission}</td>
                <td className="text-muted text-xs">{new Date(t.createdAt).toLocaleString('ar-EG')}</td>
                <td className="text-left">
                  <button onClick={() => remove(t._id)} className="text-xs text-red-400">مسح</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
