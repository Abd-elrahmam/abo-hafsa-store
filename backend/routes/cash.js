const express = require('express');
const CashTransaction = require('../models/CashTransaction');
const CashAccount = require('../models/CashAccount');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/cash
router.get('/', protect, async (req, res) => {
  try {
    const { service, account, from, to } = req.query;
    const filter = {};
    if (service) filter.service = service;
    if (account) filter.account = account;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }
    const transactions = await CashTransaction.find(filter)
      .populate('account', 'label service identifier')
      .sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// GET /api/cash/summary - totals per account (current month by default, or custom date range)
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

    // attach account label/identifier to each summary row
    const accountIds = summary.map((s) => s._id);
    const accounts = await CashAccount.find({ _id: { $in: accountIds } });
    const accountMap = Object.fromEntries(accounts.map((a) => [a._id.toString(), a]));

    const enriched = summary.map((s) => ({
      ...s,
      account: accountMap[s._id?.toString()] || null,
    }));

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/cash
router.post('/', protect, async (req, res) => {
  try {
    const { account: accountId, transactionType, amount, commission, customerPhone, notes } = req.body;
    const account = await CashAccount.findById(accountId);
    if (!account) return res.status(400).json({ message: 'الخط/الحساب المختار مش موجود' });

    const transaction = await CashTransaction.create({
      account: account._id,
      service: account.service,
      transactionType,
      amount,
      commission,
      customerPhone,
      notes,
      createdBy: req.user.id,
    });
    const populated = await transaction.populate('account', 'label service identifier');
    res.status(201).json(populated);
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
