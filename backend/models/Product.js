const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true },
    // type: { type: String, enum: ['phone', 'accessory'], required: true },
    name: { type: String, required: true }, // e.g. "iPhone 12 64GB" or "USB-C Cable"
    brand: { type: String },
    imei: { type: String }, // only for phones
    condition: { type: String, enum: ['new', 'used'], default: 'used' },
    purchasePrice: { type: Number, required: true, default: 0 },
    sellingPrice: { type: Number, required: true, default: 0 },
    quantity: { type: Number, default: 1 }, // mainly for accessories
    imageUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['in_stock', 'sold', 'reserved'],
      default: 'in_stock',
    },
    notes: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
