const mongoose = require('mongoose');

// One document for the whole cash page (found by key = 'cash')
const cashSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'cash', unique: true },
    // Auto commission: how many EGP of commission for every 1,000 EGP (10 = 1%)
    commissionPer1000: { type: Number, default: 10, min: 0 },
    // Limit used for new lines and for lines that don't have their own. 0 = no limit.
    defaultMonthlyLimit: { type: Number, default: 200000, min: 0 },
    // Hide every commission figure on the dashboard overview page (the Cash page itself is not affected)
    hideCommissionOnDashboard: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashSettings', cashSettingsSchema);