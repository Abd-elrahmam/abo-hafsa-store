const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    deviceModel: { type: String, required: true },
    issueDescription: { type: String, required: true },
    status: {
      type: String,
      enum: ['received', 'diagnosing', 'in_repair', 'ready', 'delivered'],
      default: 'received',
    },
    estimatedCost: { type: Number, default: 0 },
    finalCost: { type: Number },
    notes: { type: String },
    receivedAt: { type: Date, default: Date.now },
    deliveredAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MaintenanceTicket', ticketSchema);
