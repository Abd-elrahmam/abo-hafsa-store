const express = require('express');
const upload = require('../middleware/upload');
const { protect } = require('../middleware/auth');

const router = express.Router();

// POST /api/upload - accepts a single image file under field name "image"
// Returns { url } which is a relative path served statically from /uploads
router.post('/', protect, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'مفيش صورة اتبعتت' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

// Multer error handler for this router (file too big, wrong type, etc.)
router.use((err, req, res, next) => {
  res.status(400).json({ message: err.message || 'حصل خطأ في رفع الصورة' });
});

module.exports = router;
