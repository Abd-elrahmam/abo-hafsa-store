const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'مفيش تسجيل دخول، من فضلك سجل دخول الأول' });
  }
  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'abo_hafsa_secret');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'الجلسة انتهت، سجل دخول تاني' });
  }
};

module.exports = { protect };
