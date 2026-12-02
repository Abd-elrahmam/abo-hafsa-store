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
    <div className="max-w-6xl mx-auto">
      <h1 className="font-display font-800 text-2xl text-cream mb-6">الصيانة</h1>

      {/* الفورم */}
      <form onSubmit={submit} className="bg-panel border border-panel2 rounded-2xl p-6 mb-8 grid sm:grid-cols-3 gap-4">
        <input name="customerName" value={form.customerName} onChange={handleChange} placeholder="اسم العميل" className="input" required />
        <input name="customerPhone" value={form.customerPhone} onChange={handleChange} placeholder="رقم التليفون" className="input" required />
        <input name="deviceModel" value={form.deviceModel} onChange={handleChange} placeholder="موديل الجهاز" className="input" required />
        
        <input name="estimatedCost" value={form.estimatedCost} onChange={handleChange} type="number" placeholder="التكلفة التقريبية" className="input" />
        <div className="sm:col-span-1">
          <input
            name="receivedAt"
            value={form.receivedAt}
            onChange={handleChange}
            type="date"
            className="input w-full"
            required
          />
        </div>
        
        <textarea
          name="issueDescription"
          value={form.issueDescription}
          onChange={handleChange}
          placeholder="وصف العطل"
          className="input sm:col-span-3"
          rows={2}
          required
        />
        <button type="submit" className="sm:col-span-3 bg-teal text-deep font-display font-700 px-5 py-2.5 rounded-xl w-fit hover:opacity-90 transition">
          فتح تذكرة صيانة جديدة
        </button>
      </form>

      {/* الجدول */}
      <div className="bg-panel border border-panel2 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-panel2/50 text-muted text-sm border-b border-panel2">
                <th className="p-4 font-normal">التذكرة</th>
                <th className="p-4 font-normal">العميل</th>
                <th className="p-4 font-normal">الجهاز والعطل</th>
                <th className="p-4 font-normal">تاريخ الاستلام</th>
                <th className="p-4 font-normal">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-panel2">
              {tickets.map((t) => (
                <tr key={t._id} className="hover:bg-panel2/20 transition-colors">
                  <td className="p-4 whitespace-nowrap">
                    <span className="font-mono text-gold text-sm bg-gold/10 px-2 py-1 rounded">
                      {t.ticketNumber}
                    </span>
                  </td>
                  <td className="p-4">
                    <p className="font-display font-700 text-cream">{t.customerName}</p>
                    <p className="text-muted text-xs mt-1 dir-ltr text-right">{t.customerPhone}</p>
                  </td>
                  <td className="p-4">
                    <p className="text-cream text-sm">{t.deviceModel}</p>
                    <p className="text-muted text-xs mt-1 truncate max-w-[200px]" title={t.issueDescription}>
                      {t.issueDescription}
                    </p>
                  </td>
                  <td className="p-4 whitespace-nowrap">
                    <p className="text-muted text-sm">
                      {t.receivedAt ? new Date(t.receivedAt).toLocaleDateString('ar-EG') : '—'}
                    </p>
                  </td>
                  <td className="p-4 w-40">
                    <select
                      value={t.status}
                      onChange={(e) => updateStatus(t._id, e.target.value)}
                      className="input w-full text-sm py-1.5 px-2"
                    >
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {tickets.length === 0 && (
          <div className="p-8 text-center">
            <p className="text-muted text-sm">مفيش تذاكر صيانة لسه.</p>
          </div>
        )}
      </div>
    </div>
  );
}