const multer = require('multer');
const path = require('path');

// Images are held in memory only long enough to stream them to Cloudinary -
// nothing is written to the server's local disk, since that storage isn't
// persistent on most hosting platforms (files disappear on every restart).
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) cb(null, true);
  else cb(new Error('نوع الملف مش مدعوم - استخدم صورة jpg أو png أو webp'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

module.exports = upload;