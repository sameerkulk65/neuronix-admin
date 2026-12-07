const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { AdminUser } = require('../models');
const { requireAuth, sign } = require('../middleware/auth');
const { wrap } = require('../middleware/error');
const { audit } = require('../services/audit');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts, try again later' } });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

router.post('/login', limiter, wrap(async (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const password = String(req.body.password || '');
  const user = await AdminUser.findOne({ email }).select('+passwordHash');
  const fail = () => res.status(401).json({ message: 'Invalid email or password' });
  if (!user || !user.active) return fail();
  if (user.lockedUntil && user.lockedUntil > new Date()) return res.status(423).json({ message: 'Account temporarily locked. Try again in a few minutes.' });
  if (!(await user.verify(password))) {
    user.failedLogins += 1;
    if (user.failedLogins >= 5) { user.lockedUntil = new Date(Date.now() + 10 * 60 * 1000); user.failedLogins = 0; }
    await user.save();
    return fail();
  }
  user.failedLogins = 0; user.lockedUntil = undefined; user.lastLoginAt = new Date();
  await user.save();
  req.user = user;
  await audit(req, 'auth.login', 'AdminUser', user._id, 'Signed in');
  res.json({ token: sign(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

router.post('/change-password', requireAuth, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || String(newPassword).length < 10) return res.status(400).json({ message: 'New password must be at least 10 characters' });
  const user = await AdminUser.findById(req.user._id).select('+passwordHash');
  if (!(await user.verify(String(currentPassword || '')))) return res.status(400).json({ message: 'Current password is incorrect' });
  user.passwordHash = await AdminUser.hash(String(newPassword));
  await user.save();
  await audit(req, 'auth.password', 'AdminUser', user._id, 'Changed password');
  res.json({ ok: true });
}));

module.exports = router;
