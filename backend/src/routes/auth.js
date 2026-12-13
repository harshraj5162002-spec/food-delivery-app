const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { wrap } = require('../middleware/auth');

const cleanPhone = (p) => String(p || '').replace(/\D/g, '').slice(-10);
const sign = (u) => jwt.sign({ id: String(u._id), role: u.role }, process.env.JWT_SECRET, { expiresIn: '30d' });

router.post('/register', wrap(async (req, res) => {
  const { name, password, role = 'customer', language } = req.body;
  const phone = cleanPhone(req.body.phone);
  if (!name || phone.length !== 10 || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, 10-digit phone and password (min 6) are required' });
  }
  if (!['customer', 'restaurant'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
  if (await User.findOne({ phone })) return res.status(409).json({ error: 'Phone already registered' });

  const user = await User.create({ name, phone, role, language, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(user), user: { id: user._id, name, phone, role } });
}));

router.post('/login', wrap(async (req, res) => {
  const user = await User.findOne({ phone: cleanPhone(req.body.phone) });
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) {
    return res.status(401).json({ error: 'Wrong phone or password' });
  }
  res.json({ token: sign(user), user: { id: user._id, name: user.name, phone: user.phone, role: user.role } });
}));

module.exports = router;
