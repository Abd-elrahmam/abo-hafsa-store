const express = require('express');
const Product = require('../models/Product');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/products/public - public catalog for the landing page.
// Only in-stock items the owner hasn't hidden ($ne: true also covers old products without the field).
router.get('/public', async (req, res) => {
  try {
    const products = await Product.find({
      status: 'in_stock',
      hidden: { $ne: true },
    }).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// GET /api/products - full inventory (dashboard, requires login)
router.get('/', protect, async (req, res) => {
  try {
    const { type, status } = req.query;
    const filter = {};
    if (type) filter.type = type;
    if (status) filter.status = status;
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/products
router.post('/', protect, async (req, res) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// PUT /api/products/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ message: 'المنتج مش موجود' });
    res.json(product);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// DELETE /api/products/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'المنتج مش موجود' });
    res.json({ message: 'اتمسح بنجاح' });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

module.exports = router;