const express = require('express');
const CashTransaction = require('../models/CashTransaction');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/cash
router.get('/', protect, async (req, res) => {
  try {
    const { service, from, to } = req.query;
    const filter = {};
    if (service) filter.service = service;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }
    const transactions = await CashTransaction.find(filter).sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// GET /api/cash/summary - totals per service (today by default, or date range)
router.get('/summary', protect, async (req, res) => {
  try {
    const { from, to } = req.query;
    const match = {};
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    } else {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      match.createdAt = { $gte: startOfDay };
    }

    const summary = await CashTransaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$service',
          totalAmount: { $sum: '$amount' },
          totalCommission: { $sum: '$commission' },
          count: { $sum: 1 },
        },
      },
    ]);
    res.json(summary);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/cash
router.post('/', protect, async (req, res) => {
  try {
    const transaction = await CashTransaction.create({
      ...req.body,
      createdBy: req.user.id,
    });
    res.status(201).json(transaction);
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
