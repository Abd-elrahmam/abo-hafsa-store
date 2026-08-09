const express = require('express');
const MaintenanceTicket = require('../models/MaintenanceTicket');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/maintenance/track/:ticketNumber - public lookup for customers
router.get('/track/:ticketNumber', async (req, res) => {
  try {
    const ticket = await MaintenanceTicket.findOne({
      ticketNumber: req.params.ticketNumber,
    }).select(
      'ticketNumber customerName deviceModel issueDescription status estimatedCost finalCost receivedAt deliveredAt'
    );
    if (!ticket) return res.status(404).json({ message: 'مفيش تذكرة بالرقم ده' });
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// GET /api/maintenance - full list (dashboard)
router.get('/', protect, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const tickets = await MaintenanceTicket.find(filter).sort({ createdAt: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

// POST /api/maintenance
router.post('/', protect, async (req, res) => {
  try {
    // auto-generate a simple sequential numeric ticket number, e.g. 1001, 1002...
    const count = await MaintenanceTicket.countDocuments();
    const ticketNumber = `${1001 + count}`;
    const ticket = await MaintenanceTicket.create({ ...req.body, ticketNumber });
    res.status(201).json(ticket);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// PUT /api/maintenance/:id
router.put('/:id', protect, async (req, res) => {
  try {
    const update = { ...req.body };
    if (update.status === 'delivered' && !update.deliveredAt) {
      update.deliveredAt = new Date();
    }
    const ticket = await MaintenanceTicket.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!ticket) return res.status(404).json({ message: 'التذكرة مش موجودة' });
    res.json(ticket);
  } catch (err) {
    res.status(400).json({ message: 'بيانات غلط', error: err.message });
  }
});

// DELETE /api/maintenance/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const ticket = await MaintenanceTicket.findByIdAndDelete(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'التذكرة مش موجودة' });
    res.json({ message: 'اتمسحت بنجاح' });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ', error: err.message });
  }
});

module.exports = router;
