import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const SERVICE_LABELS = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'انستا باي',
  other_wallet: 'محفظة تانية',
};

const MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const WARN_AT = 80; // same thresholds as the Cash page
const DANGER_AT = 95;

const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the user's timezone

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

// Commission is shown in whole pounds (no long decimals like 1,648.78)
const fmtRound = (n) => Math.round(Number(n || 0)).toLocaleString('en-US');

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

const barColor = (percent) => (percent >= DANGER_AT ? '#B91C1C' : percent >= WARN_AT ? '#B45309' : '#047857');

// How "full" a line is, in words
const lineStatus = (r) => {
  if (!r.limit) return { label: 'من غير حد', color: '#475569' };
  if (r.month.remaining === 0) return { label: 'ممتلي', color: '#B91C1C' };
  if (r.month.percent >= DANGER_AT) return { label: 'تقريبًا ممتلي', color: '#B91C1C' };
  if (r.month.percent >= WARN_AT) return { label: 'قرّب يمتلي', color: '#B45309' };
  return { label: 'متاح', color: '#047857' };
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DashboardHome() {
  const [counts, setCounts] = useState({ inStock: 0, tickets: 0 });
  const [month, setMonth] = useState(() => todayKey().slice(0, 7)); // the month the commission + lines refer to
  const [cash, setCash] = useState({ lines: [], today: 0, month: 0 });
  // Hidden until the setting is known, so commission never flashes on screen before it loads
  const [hideCommission, setHideCommission] = useState(true);

  const currentMonth = todayKey().slice(0, 7);
  const isCurrentMonth = month === currentMonth;

  // Stock and tickets don't depend on the month
  useEffect(() => {
    const load = async () => {
      const [products, tickets] = await Promise.allSettled([
        api.get('/products', { params: { status: 'in_stock' } }),
        api.get('/maintenance'),
      ]);
      setCounts({
        inStock: products.status === 'fulfilled' ? products.value.data.length : 0,
        tickets:
          tickets.status === 'fulfilled' ? tickets.value.data.filter((t) => t.status !== 'delivered').length : 0,
      });
      [products, tickets].forEach((r) => {
        if (r.status === 'rejected') console.error(r.reason);
      });
    };
    load();
  }, []);

  // The 'hide commission' switch from the Cash page settings
  useEffect(() => {
    api
      .get('/cash/settings')
      .then((res) => setHideCommission(Boolean(res.data.hideCommissionOnDashboard)))
      .catch(() => setHideCommission(false));
  }, []);

  // Cash numbers come from the same source as the Cash page, for the chosen month
  useEffect(() => {
    let cancelled = false;
    api
      .get('/cash/overview', { params: { month, date: todayKey() } })
      .then((res) => {
        if (cancelled) return;
        const rows = res.data.accounts || [];
        setCash({
          lines: rows,
          today: rows.reduce((sum, r) => sum + (r.day?.commission || 0), 0),
          month: rows.reduce((sum, r) => sum + (r.month?.commission || 0), 0),
        });
      })
      .catch((err) => console.error(err));
    return () => {
      cancelled = true;
    };
  }, [month]);

  const cards = [
    { label: 'قطع متاحة في المخزون', value: fmt(counts.inStock) },
    { label: 'تذاكر صيانة مفتوحة', value: fmt(counts.tickets) },
    ...(hideCommission
      ? []
      : [
          { label: 'عمولة كاش النهاردة', value: `${fmtRound(cash.today)} جنيه` },
          {
            label: isCurrentMonth ? 'عمولة كاش الشهر ده' : `عمولة كاش ${monthLabel(month)}`,
            value: `${fmtRound(cash.month)} جنيه`,
            highlight: !isCurrentMonth,
          },
        ]),
  ];

  // Lines with the most room left come first; lines with no limit go last
  const sortedLines = [...cash.lines].sort((a, b) => {
    const ra = a.limit ? a.month.remaining : -1;
    const rb = b.limit ? b.month.remaining : -1;
    return rb - ra;
  });
  const availableCount = cash.lines.filter((r) => !r.limit || r.month.remaining > 0).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="font-display font-800 text-2xl text-cream">نظرة عامة</h1>
        <MonthSwitcher
          month={month}
          isCurrentMonth={isCurrentMonth}
          onPrev={() => setMonth((m) => shiftMonth(m, -1))}
          onNext={() => setMonth((m) => shiftMonth(m, 1))}
          onCurrent={() => setMonth(currentMonth)}
          onPick={setMonth}
        />
      </div>

      <div className={`grid sm:grid-cols-2 ${hideCommission ? '' : 'lg:grid-cols-4'} gap-4`}>
        {cards.map((c) => (
          <div
            key={c.label}
            className="bg-panel border rounded-2xl p-6"
            style={{ borderColor: c.highlight ? '#047857' : undefined }}
          >
            <p className="text-muted text-sm mb-2">{c.label}</p>
            <p className="font-mono text-3xl text-gold">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Each line on its own: how full it is in the chosen month, from empty to full */}
      <div className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-700 text-xl text-cream">حالة الخطوط - {monthLabel(month)}</h2>
            {cash.lines.length > 0 && (
              <p className="text-sm text-muted mt-1">
                {availableCount} من {cash.lines.length} خطوط لسه فيها مساحة
              </p>
            )}
          </div>
          <Link to="/dashboard/cash" className="text-sm text-teal hover:underline">
            فتح صفحة الكاش
          </Link>
        </div>

        {cash.lines.length === 0 ? (
          <div className="bg-panel border border-panel2 rounded-2xl p-8 text-center">
            <p className="text-muted text-sm">مفيش خطوط لسه - ضيف خط من صفحة الكاش.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedLines.map((r) => (
              <LineCard key={r.account._id} r={r} isCurrentMonth={isCurrentMonth} hideCommission={hideCommission} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

// Pick any month: previous / next, or straight from the month field
function MonthSwitcher({ month, isCurrentMonth, onPrev, onNext, onCurrent, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button onClick={onPrev} className="border border-panel2 text-cream rounded-lg px-3 py-1.5 hover:border-teal transition-colors">
        الشهر السابق
      </button>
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

function LineCard({ r, isCurrentMonth, hideCommission }) {
  const status = lineStatus(r);
  const limited = r.limit > 0;
  const percent = r.month.percent;

  // The two small figures at the bottom of the card. With commission hidden, they show counts instead.
  const cells = [];
  if (isCurrentMonth) {
    cells.push({
      label: 'النهاردة',
      value: fmt(r.day.amount),
      tone: 'text-gold',
      sub: !hideCommission && Math.round(r.day.commission) > 0 ? `عمولة ${fmtRound(r.day.commission)}` : null,
    });
  } else {
    cells.push({ label: 'عدد العمليات', value: fmt(r.month.count), tone: 'text-gold' });
  }
  if (!hideCommission) {
    cells.push({
      label: 'عمولة الشهر',
      value: Math.round(r.month.commission) > 0 ? fmtRound(r.month.commission) : '—',
      tone: 'text-teal',
      sub: r.month.carriedIn > 0 ? `مرحّل ${fmt(r.month.carriedIn)}` : null,
      subTone: 'text-gold',
    });
  } else if (isCurrentMonth) {
    cells.push({ label: 'عمليات الشهر', value: fmt(r.month.count), tone: 'text-gold' });
  } else {
    cells.push({ label: 'مرحّل من الشهر اللي فات', value: r.month.carriedIn > 0 ? fmt(r.month.carriedIn) : '—', tone: 'text-gold' });
  }

  return (
    <div className="bg-panel border border-panel2 rounded-2xl p-5 flex flex-col" style={{ borderTop: `4px solid ${status.color}` }}>
      {/* Name + status */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display font-700 text-cream text-lg leading-snug">{r.account.label}</p>
          <p className="text-xs text-muted">
            {SERVICE_LABELS[r.account.service]}
            {r.account.identifier ? ` · ${r.account.identifier}` : ''}
          </p>
        </div>
        <span
          className="text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap"
          style={{ backgroundColor: status.color, color: '#fff' }}
        >
          {status.label}
        </span>
      </div>

      {/* Fill bar: empty on the start side, full on the end side */}
      {limited ? (
        <div className="mt-5">
          <div className="flex items-end justify-between mb-2">
            <span className="font-mono text-2xl font-bold" style={{ color: barColor(percent) }}>
              {percent}%
            </span>
            <span className="text-xs text-muted">
              {fmt(r.month.used)} من {fmt(r.limit)}
            </span>
          </div>
          <div className="rounded-full overflow-hidden bg-panel2" style={{ height: '0.8rem' }}>
            <div
              style={{
                width: `${Math.min(100, percent)}%`,
                height: '100%',
                backgroundColor: barColor(percent),
                transition: 'width 0.4s',
              }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted mt-1">
            <span>فاضي</span>
            <span>مليان</span>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm text-muted">الخط ده من غير حد شهري. إجمالي الشهر: {fmt(r.month.used)} جنيه.</p>
      )}

      {/* The number that matters when choosing a line */}
      {limited && (
        <div className="mt-4">
          <p className="text-xs text-muted">المتبقي</p>
          <p className="font-mono text-2xl text-cream">{fmt(r.month.remaining)} جنيه</p>
        </div>
      )}

      {/* This line's own figures for the chosen month */}
      <div className="mt-4 pt-4 border-t border-panel2 grid grid-cols-2 gap-3 text-sm">
        {cells.map((c) => (
          <div key={c.label}>
            <p className="text-xs text-muted">{c.label}</p>
            <p className={`font-mono ${c.tone}`}>{c.value}</p>
            {c.sub && <p className={`text-xs ${c.subTone || 'text-teal'}`}>{c.sub}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}