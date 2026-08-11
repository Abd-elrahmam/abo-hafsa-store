const express = require("express");
const upload = require("../middleware/upload");
const { protect } = require("../middleware/auth");
const cloudinary = require("../config/cloudinary");

const router = express.Router();

// Streams a file buffer to Cloudinary and resolves with the upload result
const uploadBufferToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const folder = process.env.CLOUDINARY_FOLDER || "abo-hafsa-store";
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      },
    );
    stream.end(buffer);
  });

// POST /api/upload - accepts a single image file under field name "image"
// Uploads it to Cloudinary (permanent storage) and returns the full URL.
router.post("/", protect, upload.single("image"), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "مفيش صورة اتبعتت" });
  try {
    const result = await uploadBufferToCloudinary(req.file.buffer);
    res.json({ url: result.secure_url });
  } catch (err) {
    console.error("Cloudinary upload error:", err);
    res.status(500).json({ message: "حصل خطأ في رفع الصورة، حاول تاني" });
  }
});

// Multer error handler for this router (file too big, wrong type, etc.)
router.use((err, req, res, next) => {
  res.status(400).json({ message: err.message || "حصل خطأ في رفع الصورة" });
});

module.exports = router;
