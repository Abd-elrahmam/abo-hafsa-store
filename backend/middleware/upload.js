const multer = require('multer');

// 1. التخزين في الذاكرة (مهم جداً لـ Cloudinary)
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 ميجا
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('الملف لازم يكون صورة'));
    }
  }
});

module.exports = upload;