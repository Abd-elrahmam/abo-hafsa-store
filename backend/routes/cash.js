const express = require('express');
const CashTransaction = require('../models/CashTransaction');
const CashAccount = require('../models/CashAccount');
const CashSettings = require('../models/CashSettings');
const { protect } = require('../middleware/auth');
const {
  DEFAULT_LIMIT,
  DEFAULT_COMMISSION_PER_1000,
  cairoDateKey,
  normalizeDateInput,
  txDateKey,
  limitOf,
  round2,
  allocateAccount,
} = require('../utils/cashLimits');

const router = express.Router();

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY = /^\d{4}-\d{2}$/;

// Page settings (commission rate and default monthly limit). Falls back to the defaults until saved once.
async function getSettings() {
  const doc = await CashSettings.findOne({ key: 'cash' }).lean();
  return {
    commissionPer1000:
      doc && typeof doc.commissionPer1000 === 'number' ? doc.commissionPer1000 : DEFAULT_COMMISSION_PER_1000,
    defaultMonthlyLimit:
      doc && typeof doc.defaultMonthlyLimit === 'number' ? doc.defaultMonthlyLimit : DEFAULT_LIMIT,
    hideCommissionOnDashboard: Boolean(doc && doc.hideCommissionOnDashboard),
  };
}

// Loads every transaction and line, then applies the monthly limit per line.
// (A shop's volume is small, and the carry-over chain needs the full history of a line.)
async function loadAllocated() {
  const [transactions, accounts, settings] = await Promise.all([
    CashTransaction.find().lean(),
    CashAccount.find().lean(),
    getSettings(),
  ]);
  const defaultLimit = settings.defaultMonthlyLimit;

  const accountMap = {};
  accounts.forEach((a) => {
    accountMap[String(a._id)] = a;
  });

  const byAccount = {};
  transactions.forEach((t) => {
    const key = String(t.account);
    if (!byAccount[key]) byAccount[key] = [];
    byAccount[key].push(t);
  });

  const allocations = {};
  Object.keys(byAccount).forEach((key) => {
    allocations[key] = allocateAccount(byAccount[key], limitOf(accountMap[key], defaultLimit));
  });

  return { transactions, accounts, accountMap, byAccount, allocations, defaultLimit };
}

const accountSummary = (acc, defaultLimit) =>
  acc
    ? {
        _id: acc._id,
        label: acc.label,
        service: acc.service,
        identifier: acc.identifier,
        monthlyLimit: limitOf(acc, defaultLimit),
      }
    : null;

const shapeTransaction = (t, ctx) => {
  const key = String(t.account);
  const r = ctx.allocations[key].results[String(t._id)];
  return {
    ...t,
    account: accountSummary(ctx.accountMap[key], ctx.defaultLimit),
    allocation: {
      dateKey: r.dateKey,
      ownMonth: r.ownMonth,
      inOwn: r.inOwn,
      overflow: r.overflow,
      overflowAmount: r.overflowAmount,
      countedCommission: r.countedCommission,
    },
  };
};

// Parses an optional date from the request. Returns { error } for a bad value.
const parseDate = (value) => {
  if (value === undefined || value === null || value === '') return { date: undefined };
  const date = normalizeDateInput(value);
  return date ? { date } : { error: true };
};

// GET /api/cash  (optional: service, account, from, to as YYYY-MM-DD)
router.get('/', protect, async (req, res) => {
  try {
    const { service, account, from, to } = req.query;
    const ctx = await loadAllocated();

    const fromKey = from ? String(from).slice(0, 10) : null;
    const toKey = to ? String(to).slice(0, 10) : null;

    const list = ctx.transactions
      .filter((t) => !service || t.service === service)
      .filter((t) => !account || String(t.account) === String(account))
      .filter((t) => {
        const key = txDateKey(t);
        if (fromKey && key < fromKey) return false;
        if (toKey && key > toKey) return false;
        return true;
      })
      .sort((a, b) => {
        const da = txDateKey(a);
        const db = txDateKey(b);
        if (da !== db) return da < db ? 1 : -1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });

    res.json(list.map((t) => shapeTransaction(t, ctx)));
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// GET /api/cash/overview?month=YYYY-MM&date=YYYY-MM-DD
// One row per line: the month (used / limit / remaining / carried in) and the day's totals.
router.get('/overview', protect, async (req, res) => {
  try {
    const today = cairoDateKey(new Date());
    const date = DATE_KEY.test(req.query.date || '') ? req.query.date : today;
    const month = MONTH_KEY.test(req.query.month || '') ? req.query.month : today.slice(0, 7);

    const ctx = await loadAllocated();

    const rows = [...ctx.accounts]
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((acc) => {
        const key = String(acc._id);
        const limit = limitOf(acc, ctx.defaultLimit);
        const alloc = ctx.allocations[key] || { usage: {}, carriedIn: {}, results: {} };
        const list = ctx.byAccount[key] || [];

        let monthCommission = 0;
        let monthCount = 0;
        const day = { amount: 0, commission: 0, count: 0 };

        list.forEach((t) => {
          const r = alloc.results[String(t._id)];
          if (r.ownMonth === month) {
            monthCommission += r.countedCommission;
            monthCount += 1;
          }
          if (r.dateKey === date) {
            day.amount += Number(t.amount) || 0;
            day.commission += r.countedCommission;
            day.count += 1;
          }
        });

        const used = alloc.usage[month] || 0;
        return {
          account: accountSummary(acc, ctx.defaultLimit),
          limit,
          month: {
            used,
            carriedIn: alloc.carriedIn[month] || 0,
            remaining: limit ? Math.max(0, limit - used) : null,
            percent: limit ? Math.round((used / limit) * 1000) / 10 : 0,
            commission: round2(monthCommission),
            count: monthCount,
          },
          day: { ...day, commission: round2(day.commission) },
        };
      });

    res.json({ month, date, defaultLimit: ctx.defaultLimit, accounts: rows });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/cash/preview - where a transaction WOULD land, without saving it.
// Used by the form to warn before the limit is crossed. excludeId = the transaction being edited.
router.post('/preview', protect, async (req, res) => {
  try {
    const { account: accountId, date, amount, commission, excludeId } = req.body;

    const account = await CashAccount.findById(accountId).lean();
    if (!account) return res.status(400).json({ message: 'الخط/الحساب المختار مش موجود' });

    const amt = Number(amount);
    if (!(amt > 0)) return res.status(400).json({ message: 'المبلغ لازم يكون أكبر من صفر' });

    const parsed = parseDate(date);
    if (parsed.error) return res.status(400).json({ message: 'التاريخ غلط' });
    const dateObj = parsed.date || normalizeDateInput(cairoDateKey(new Date()));

    let list = await CashTransaction.find({ account: account._id }).lean();
    let createdAt = new Date();
    if (excludeId) {
      const edited = list.find((t) => String(t._id) === String(excludeId));
      if (edited) createdAt = edited.createdAt;
      list = list.filter((t) => String(t._id) !== String(excludeId));
    }

    const settings = await getSettings();
    const limit = limitOf(account, settings.defaultMonthlyLimit);
    const probe = { _id: '__preview__', date: dateObj, amount: amt, commission: Number(commission) || 0, createdAt };
    const { usage, results } = allocateAccount([...list, probe], limit);
    const r = results.__preview__;
    const usedAfter = usage[r.ownMonth] || 0;

    res.json({
      limit,
      ownMonth: r.ownMonth,
      inOwn: r.inOwn,
      overflow: r.overflow,
      overflowAmount: r.overflowAmount,
      countedCommission: r.countedCommission,
      usedAfter,
      remainingAfter: limit ? Math.max(0, limit - usedAfter) : null,
      percentAfter: limit ? Math.round((usedAfter / limit) * 1000) / 10 : 0,
    });
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// GET /api/cash/summary - LEGACY: totals per account by createdAt. The Cash page now uses /overview.
router.get('/summary', protect, async (req, res) => {
  try {
    const { from, to } = req.query;
    const match = {};
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    } else {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      match.createdAt = { $gte: startOfMonth };
    }

    const summary = await CashTransaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$account',
          service: { $first: '$service' },
          totalAmount: { $sum: '$amount' },
          totalCommission: { $sum: '$commission' },
          count: { $sum: 1 },
        },
      },
    ]);

    const accountIds = summary.map((s) => s._id);
    const accounts = await CashAccount.find({ _id: { $in: accountIds } });
    const accountMap = Object.fromEntries(accounts.map((a) => [a._id.toString(), a]));

    res.json(summary.map((s) => ({ ...s, account: accountMap[s._id?.toString()] || null })));
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/cash
router.post('/', protect, async (req, res) => {
  try {
    const {
      account: accountId,
      transactionType,
      amount,
      commission,
      date,
      customerName,
      customerPhone,
      received,
      notes,
    } = req.body;

    const account = await CashAccount.findById(accountId);
    if (!account) return res.status(400).json({ message: 'الخط/الحساب المختار مش موجود' });

    const parsed = parseDate(date);
    if (parsed.error) return res.status(400).json({ message: 'التاريخ غلط' });

    const transaction = await CashTransaction.create({
      account: account._id,
      service: account.service,
      transactionType,
      amount,
      commission,
      date: parsed.date || normalizeDateInput(cairoDateKey(new Date())),
      customerName,
      customerPhone,
      received: received === true,
      notes,
      createdBy: req.user.id,
    });
    const populated = await transaction.populate('account', 'label service identifier');
    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// GET /api/cash/settings - commission rate (EGP per 1,000) and the default monthly limit
router.get('/settings', protect, async (req, res) => {
  try {
    res.json(await getSettings());
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// PUT /api/cash/settings - { commissionPer1000?, defaultMonthlyLimit?, hideCommissionOnDashboard?, applyLimitToAll? }
router.put('/settings', protect, async (req, res) => {
  try {
    const { commissionPer1000, defaultMonthlyLimit, hideCommissionOnDashboard, applyLimitToAll } = req.body;
    const updates = {};

    if (commissionPer1000 !== undefined) {
      const value = Number(commissionPer1000);
      if (Number.isNaN(value) || value < 0) {
        return res.status(400).json({ message: 'العمولة لازم تكون رقم (صفر أو أكتر)' });
      }
      updates.commissionPer1000 = value;
    }

    if (defaultMonthlyLimit !== undefined) {
      const value = Number(defaultMonthlyLimit);
      if (Number.isNaN(value) || value < 0) {
        return res.status(400).json({ message: 'الحد لازم يكون رقم (صفر أو أكتر)' });
      }
      updates.defaultMonthlyLimit = value;
    }

    if (hideCommissionOnDashboard !== undefined) {
      updates.hideCommissionOnDashboard = hideCommissionOnDashboard === true;
    }

    if (Object.keys(updates).length > 0) {
      await CashSettings.findOneAndUpdate({ key: 'cash' }, { $set: updates }, {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      });
    }

    // Optional: give every existing line the same limit
    if (applyLimitToAll === true && updates.defaultMonthlyLimit !== undefined) {
      await CashAccount.updateMany({}, { $set: { monthlyLimit: updates.defaultMonthlyLimit } });
    }

    res.json(await getSettings());
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// PUT /api/cash/:id - edit a transaction (only these fields can change; the line/account can't)
router.put('/:id', protect, async (req, res) => {
  try {
    const allowed = [
      'transactionType',
      'amount',
      'commission',
      'date',
      'customerName',
      'customerPhone',
      'received',
      'notes',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    if (updates.amount !== undefined && Number.isNaN(Number(updates.amount))) {
      return res.status(400).json({ message: 'المبلغ لازم يكون رقم' });
    }
    if (updates.commission !== undefined && Number.isNaN(Number(updates.commission))) {
      return res.status(400).json({ message: 'العمولة لازم تكون رقم' });
    }
    if (updates.date !== undefined) {
      const parsed = parseDate(updates.date);
      if (parsed.error || !parsed.date) return res.status(400).json({ message: 'التاريخ غلط' });
      updates.date = parsed.date;
    }

    const transaction = await CashTransaction.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('account', 'label service identifier');

    if (!transaction) return res.status(404).json({ message: 'العملية مش موجودة' });
    res.json(transaction);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// DELETE /api/cash/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const transaction = await CashTransaction.findByIdAndDelete(req.params.id);
    if (!transaction) return res.status(404).json({ message: 'العملية مش موجودة' });
    res.json({ message: 'اتمسحت بنجاح' });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

module.exports = router;