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
    // Monthly limit for this line (EGP). 0 = no limit. Lines saved before this field existed use 200,000.
    monthlyLimit: { type: Number, default: 200000, min: 0 },
    // Show this line (name + number) on the public home page. Off by default: the owner opts in per line.
    showOnSite: { type: Boolean, default: false },
    notes: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashAccount', cashAccountSchema);