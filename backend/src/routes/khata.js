const router = require('express').Router();
const mongoose = require('mongoose');
const Khata = require('../models/Khata');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const { requireAuth, wrap } = require('../middleware/auth');

const cleanPhone = (p) => String(p || '').replace(/\D/g, '').slice(-10);

async function ownedRestaurant(req, res) {
  if (!mongoose.isValidObjectId(req.params.restaurantId)) { res.status(400).json({ error: 'Bad id' }); return null; }
  const r = await Restaurant.findById(req.params.restaurantId);
  if (!r) { res.status(404).json({ error: 'Restaurant not found' }); return null; }
  if (req.user.role !== 'admin' && String(r.owner) !== req.user.id) { res.status(403).json({ error: 'Not your restaurant' }); return null; }
  return r;
}

// Customer: what I owe at each shop
router.get('/my', requireAuth('customer'), wrap(async (req, res) => {
  const u = await User.findById(req.user.id);
  res.json(await Khata.find({ customerPhone: u.phone, balance: { $gt: 0 } }).populate('restaurant', 'name phone'));
}));

// Shop: who owes me
router.get('/:restaurantId', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  res.json(await Khata.find({ restaurant: r._id }).sort('-balance'));
}));

// Shop: allow khata for a customer with a limit (set 0 to stop)
router.put('/:restaurantId/:phone', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  const creditLimit = Number(req.body.creditLimit);
  if (!(creditLimit >= 0)) return res.status(400).json({ error: 'creditLimit must be 0 or more' });
  const set = { creditLimit };
  if (req.body.customerName) set.customerName = req.body.customerName;
  const k = await Khata.findOneAndUpdate(
    { restaurant: r._id, customerPhone: cleanPhone(req.params.phone) },
    { $set: set }, { upsert: true, new: true, setDefaultsOnInsert: true });
  res.json(k);
}));

// Shop: customer paid some of the udhaar
router.post('/:restaurantId/:phone/settle', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  const amount = Number(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'amount must be more than 0' });
  const k = await Khata.findOneAndUpdate(
    { restaurant: r._id, customerPhone: cleanPhone(req.params.phone), balance: { $gte: amount } },
    { $inc: { balance: -amount } }, { new: true });
  if (!k) return res.status(400).json({ error: 'Amount is more than the balance, or no khata found' });
  res.json(k);
}));

module.exports = router;
