const mongoose = require('mongoose');

const cashAccountSchema = new mongoose.Schema(
  {
    service: {
      type: String,
      enum: ['vodafone_cash', 'instapay', 'other_wallet'],
      required: true,
    },
    label: { type: String, required: true }, // e.g. "خط 0100xxxxxxx" or "حساب البنك الأهلي"
    identifier: { type: String }, // phone number or bank account number
    notes: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashAccount', cashAccountSchema);
