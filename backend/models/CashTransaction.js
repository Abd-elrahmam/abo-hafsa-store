const mongoose = require('mongoose');

const cashTransactionSchema = new mongoose.Schema(
  {
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'CashAccount', required: true },
    service: {
      type: String,
      enum: ['vodafone_cash', 'instapay', 'other_wallet'],
      required: true,
    },
    transactionType: {
      type: String,
      enum: ['deposit', 'withdraw', 'transfer'], // deposit = customer deposits cash to wallet, withdraw = customer withdraws cash from wallet
      required: true,
    },
    amount: { type: Number, required: true },
    commission: { type: Number, required: true, default: 0 },
    customerName: { type: String, trim: true },
    customerPhone: { type: String },
    // Has the customer received it? Old transactions default to false.
    received: { type: Boolean, default: false },
    notes: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashTransaction', cashTransactionSchema);