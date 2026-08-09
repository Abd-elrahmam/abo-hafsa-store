require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const maintenanceRoutes = require('./routes/maintenance');
const cashRoutes = require('./routes/cash');
const cashAccountRoutes = require('./routes/cashAccounts');
const uploadRoutes = require('./routes/upload');
const settingsRoutes = require('./routes/settings');

const app = express();

connectDB();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => res.json({ status: 'ok', store: 'Abo Hafsa Store' }));

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/cash', cashRoutes);
app.use('/api/cash-accounts', cashAccountRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/settings', settingsRoutes);

// Basic error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'حصل خطأ غير متوقع في السيرفر' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Abo Hafsa Store API running on port ${PORT}`));
