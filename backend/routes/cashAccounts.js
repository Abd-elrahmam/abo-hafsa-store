const express = require('express');
const CashAccount = require('../models/CashAccount');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/cash-accounts/public - lines the owner chose to show on the home page.
// No login needed, so it returns ONLY the name, service and number. Never limits, notes or totals.
router.get('/public', async (req, res) => {
  try {
    const accounts = await CashAccount.find({
      showOnSite: true,
      isActive: { $ne: false },
      identifier: { $exists: true, $nin: [null, ''] },
    })
      .select('service label identifier')
      .sort({ createdAt: 1 })
      .lean();

    res.json(
      accounts.map((a) => ({
        _id: a._id,
        service: a.service,
        label: a.label,
        identifier: a.identifier,
      }))
    );
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ' });
  }
});

// GET /api/cash-accounts
router.get('/', protect, async (req, res) => {
  try {
    const { service } = req.query;
    const filter = service ? { service } : {};
    const accounts = await CashAccount.find(filter).sort({ createdAt: 1 });
    res.json(accounts);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/cash-accounts
router.post('/', protect, async (req, res) => {
  try {
    const account = await CashAccount.create(req.body);
    res.status(201).json(account);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// PUT /api/cash-accounts/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const account = await CashAccount.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!account) return res.status(404).json({ message: 'الخط/الحساب مش موجود' });
    res.json(account);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// DELETE /api/cash-accounts/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const account = await CashAccount.findByIdAndDelete(req.params.id);
    if (!account) return res.status(404).json({ message: 'الخط/الحساب مش موجود' });
    res.json({ message: 'اتمسح بنجاح' });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

module.exports = router;