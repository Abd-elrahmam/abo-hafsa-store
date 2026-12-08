// Monthly-limit logic for cash lines (Vodafone Cash / InstaPay ...).
//
// Rules:
//  - Every line has a monthly limit (its own, or the default from the cash settings, 200,000 EGP at first). 0 means "no limit".
//  - All transaction types (deposit / withdraw / transfer) count toward the limit together.
//  - A transaction belongs to the month of its own date. If that month has no room left,
//    the excess is carried to the next month on the same line (and keeps cascading if
//    that month is full too).
//  - The carried part earns no commission. The commission the owner typed is counted
//    only in proportion to the part that fit inside the transaction's own month.
//
// Nothing is stored for the carry-over: everything is recomputed from the transactions,
// sorted by date, so editing or deleting a transaction always keeps the numbers consistent.

const DEFAULT_LIMIT = 200000;
const DEFAULT_COMMISSION_PER_1000 = 10;
const TIMEZONE = 'Africa/Cairo';

// 'YYYY-MM-DD' for a Date, as seen in Egypt
const cairoDateKey = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

// 'YYYY-MM-DD' (or an ISO string) -> Date at UTC midnight, or null if it isn't a real date
const normalizeDateInput = (value) => {
  if (!value) return null;
  const s = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return null;
  return d;
};

// Effective day of a transaction. Older ones (saved before the date field existed) use createdAt.
const txDateKey = (tx) =>
  tx.date ? new Date(tx.date).toISOString().slice(0, 10) : cairoDateKey(new Date(tx.createdAt));

const monthOf = (dateKey) => dateKey.slice(0, 7); // 'YYYY-MM'

const nextMonth = (month) => {
  let [y, m] = month.split('-').map(Number);
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
};

// A line's own limit, or the page-wide default (from the cash settings) when it has none
const limitOf = (account, fallback = DEFAULT_LIMIT) =>
  account && typeof account.monthlyLimit === 'number' ? account.monthlyLimit : fallback;

const round2 = (n) => Math.round(n * 100) / 100;

// transactions: every transaction of ONE account (plain objects with _id, date?, createdAt, amount, commission)
// Returns:
//   usage[month]     amount counted in that month (own transactions + carried in)
//   carriedIn[month] the part of usage that came from earlier months
//   results[txId]    { dateKey, ownMonth, inOwn, overflow:[{month, amount}], overflowAmount, countedCommission }
function allocateAccount(transactions, limit) {
  const sorted = [...transactions].sort((a, b) => {
    const da = txDateKey(a);
    const db = txDateKey(b);
    if (da !== db) return da < db ? -1 : 1;
    return new Date(a.createdAt) - new Date(b.createdAt);
  });

  const usage = {};
  const carriedIn = {};
  const results = {};

  for (const tx of sorted) {
    const dateKey = txDateKey(tx);
    const ownMonth = monthOf(dateKey);
    const amount = Number(tx.amount) || 0;
    const commission = Number(tx.commission) || 0;

    let left = amount;
    let month = ownMonth;
    let inOwn = 0;
    const overflow = [];

    if (!limit) {
      // no limit on this line
      usage[ownMonth] = (usage[ownMonth] || 0) + amount;
      inOwn = amount;
      left = 0;
    }

    while (left > 0) {
      const free = Math.max(0, limit - (usage[month] || 0));
      const take = Math.min(left, free);
      if (take > 0) {
        usage[month] = (usage[month] || 0) + take;
        if (month === ownMonth) {
          inOwn += take;
        } else {
          overflow.push({ month, amount: take });
          carriedIn[month] = (carriedIn[month] || 0) + take;
        }
        left -= take;
      }
      if (left > 0) month = nextMonth(month);
    }

    const overflowAmount = overflow.reduce((s, o) => s + o.amount, 0);
    const countedCommission = amount > 0 ? round2(commission * (inOwn / amount)) : commission;

    results[String(tx._id)] = { dateKey, ownMonth, inOwn, overflow, overflowAmount, countedCommission };
  }

  return { usage, carriedIn, results };
}

module.exports = {
  DEFAULT_LIMIT,
  DEFAULT_COMMISSION_PER_1000,
  cairoDateKey,
  normalizeDateInput,
  txDateKey,
  monthOf,
  nextMonth,
  limitOf,
  round2,
  allocateAccount,
};