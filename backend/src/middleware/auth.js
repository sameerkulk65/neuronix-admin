const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { AdminUser } = require('../models');

async function requireAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await AdminUser.findById(payload.sub);
    if (!user || !user.active) return res.status(401).json({ message: 'Account disabled or not found' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please sign in again' });
  }
}

const sign = (user) => jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn: env.jwtExpires });

module.exports = { requireAuth, sign };
