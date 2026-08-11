import { useEffect, useState } from 'react';
import api from '../api/axios';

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

export default function DashboardHome() {
  const [stats, setStats] = useState({ inStock: 0, tickets: 0, cashToday: 0, cashMonth: 0 });

  useEffect(() => {
    const load = async () => {
      try {
        const [products, tickets, cashDaily, cashMonthly] = await Promise.all([
          api.get('/products', { params: { status: 'in_stock' } }),
          api.get('/maintenance'),
          api.get('/cash/summary', { params: { from: startOfDayISO() } }),
          api.get('/cash/summary', { params: { from: startOfMonthISO() } }),
        ]);
        const openTickets = tickets.data.filter((t) => t.status !== 'delivered').length;
        const cashToday = cashDaily.data.reduce((sum, s) => sum + s.totalCommission, 0);
        const cashMonth = cashMonthly.data.reduce((sum, s) => sum + s.totalCommission, 0);
        setStats({ inStock: products.data.length, tickets: openTickets, cashToday, cashMonth });
      } catch (err) {
        console.error(err);
      }
    };
    load();
  }, []);

  const cards = [
    { label: 'قطع متاحة في المخزون', value: stats.inStock },
    { label: 'تذاكر صيانة مفتوحة', value: stats.tickets },
    { label: 'عمولة كاش النهاردة', value: `${stats.cashToday} جنيه` },
    { label: 'عمولة كاش الشهر ده', value: `${stats.cashMonth} جنيه` },
  ];

  return (
    <div>
      <h1 className="font-display font-800 text-2xl text-cream mb-6">نظرة عامة</h1>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-panel border border-panel2 rounded-2xl p-6">
            <p className="text-muted text-sm mb-2">{c.label}</p>
            <p className="font-mono text-3xl text-gold">{c.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
