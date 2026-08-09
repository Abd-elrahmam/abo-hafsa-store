const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const signToken = (user) =>
  jwt.sign(
    { id: user._id, username: user.username, role: user.role, name: user.name },
    process.env.JWT_SECRET || 'abo_hafsa_secret',
    { expiresIn: '7d' }
  );

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: 'اسم المستخدم أو الباسورد غلط' });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ message: 'اسم المستخدم أو الباسورد غلط' });

    const token = signToken(user);
    res.json({
      token,
      user: { id: user._id, name: user.name, username: user.username, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ في السيرفر', error: err.message });
  }
});

// POST /api/auth/register - creates staff/owner accounts.
// Only an existing owner can create new accounts; the very first account
// can be created freely (used once during setup, see README).
router.post('/register', async (req, res) => {
  try {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      // Require an authenticated owner to create further accounts
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'لازم تكون صاحب المحل ومسجل دخول عشان تضيف مستخدم جديد' });
      }
      const token = header.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'abo_hafsa_secret');
      if (decoded.role !== 'owner') {
        return res.status(403).json({ message: 'صاحب المحل بس اللي يقدر يضيف مستخدمين جداد' });
      }
    }

    const { name, username, password, role } = req.body;
    const user = await User.create({
      name,
      username,
      password,
      role: existingUsers === 0 ? 'owner' : role || 'staff',
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, username: user.username, role: user.role },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'اسم المستخدم ده مستخدم قبل كده' });
    }
    res.status(500).json({ message: 'حصل خطأ في السيرفر', error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

// PUT /api/auth/change-password - lets a logged-in user change their own password
router.put('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'لازم تكتب الباسورد الحالي والباسورد الجديد' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'الباسورد الجديد لازم يكون 6 حروف/أرقام على الأقل' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'المستخدم مش موجود' });

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) return res.status(401).json({ message: 'الباسورد الحالي غلط' });

    user.password = newPassword; // pre-save hook hashes it automatically
    await user.save();

    res.json({ message: 'اتغيّر الباسورد بنجاح' });
  } catch (err) {
    res.status(500).json({ message: 'حصل خطأ في السيرفر', error: err.message });
  }
});

module.exports = router;
