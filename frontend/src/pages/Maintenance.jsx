import { useEffect, useState } from 'react';
import api from '../api/axios';

const STATUS_LABELS = {
  received: 'تم الاستلام',
  diagnosing: 'جاري الفحص',
  in_repair: 'قيد الإصلاح',
  ready: 'جاهز للاستلام',
  delivered: 'تم التسليم',
};

const todayStr = () => new Date().toISOString().slice(0, 10);

const EMPTY = {
  customerName: '',
  customerPhone: '',
  deviceModel: '',
  issueDescription: '',
  estimatedCost: '',
  receivedAt: todayStr(),
};

export default function Maintenance() {
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = () => {
    api
      .get('/maintenance')
      .then((res) => setTickets(res.data))
      .catch((err) => console.error('Failed to load tickets:', err));
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    await api.post('/maintenance', {
      ...form,
      estimatedCost: Number(form.estimatedCost) || 0,
      receivedAt: form.receivedAt ? new Date(form.receivedAt) : new Date(),
    });
    setForm({ ...EMPTY, receivedAt: todayStr() });
    load();
  };

  const updateStatus = async (id, status) => {
    await api.put(`/maintenance/${id}`, { status });
    load();
  };

  return (
    <div>
      <h1 className="font-display font-800 text-2xl text-cream mb-6">الصيانة</h1>

      <form onSubmit={submit} className="bg-panel border border-panel2 rounded-2xl p-6 mb-8 grid sm:grid-cols-2 gap-4">
        <input name="customerName" value={form.customerName} onChange={handleChange} placeholder="اسم العميل" className="input" required />
        <input name="customerPhone" value={form.customerPhone} onChange={handleChange} placeholder="رقم التليفون" className="input" required />
        <input name="deviceModel" value={form.deviceModel} onChange={handleChange} placeholder="موديل الجهاز" className="input" required />
        <input name="estimatedCost" value={form.estimatedCost} onChange={handleChange} type="number" placeholder="التكلفة التقريبية" className="input" />
        <div>
          <label className="block text-xs text-muted mb-1">تاريخ الاستلام من العميل</label>
          <input
            name="receivedAt"
            value={form.receivedAt}
            onChange={handleChange}
            type="date"
            className="input"
            required
          />
        </div>
        <textarea
          name="issueDescription"
          value={form.issueDescription}
          onChange={handleChange}
          placeholder="وصف العطل"
          className="input sm:col-span-2"
          rows={2}
          required
        />
        <button type="submit" className="sm:col-span-2 bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl w-fit">
          فتح تذكرة صيانة جديدة
        </button>
      </form>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tickets.map((t) => (
          <div key={t._id} className="bg-panel border border-panel2 rounded-2xl p-5 flex flex-col gap-3">
            <div>
              <p className="font-mono text-gold text-sm">{t.ticketNumber}</p>
              <p className="font-display font-700 text-cream">{t.deviceModel} — {t.customerName}</p>
              <p className="text-muted text-sm">{t.issueDescription}</p>
              <p className="text-muted text-xs mt-1">{t.customerPhone}</p>
              <p className="text-muted text-xs mt-1">
                استلام: {t.receivedAt ? new Date(t.receivedAt).toLocaleDateString('ar-EG') : '—'}
              </p>
            </div>
            <select
              value={t.status}
              onChange={(e) => updateStatus(t._id, e.target.value)}
              className="input w-full"
            >
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        ))}
        {tickets.length === 0 && <p className="text-muted text-sm">مفيش تذاكر صيانة لسه.</p>}
      </div>
    </div>
  );
}
