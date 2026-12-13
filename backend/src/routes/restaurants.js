const router = require('express').Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { requireAuth, wrap } = require('../middleware/auth');

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function ownedRestaurant(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ error: 'Bad id' }); return null; }
  const r = await Restaurant.findById(req.params.id);
  if (!r) { res.status(404).json({ error: 'Restaurant not found' }); return null; }
  if (req.user.role !== 'admin' && String(r.owner) !== req.user.id) {
    res.status(403).json({ error: 'Not your restaurant' }); return null;
  }
  return r;
}

// List open restaurants (filter by village / pincode)
router.get('/', wrap(async (req, res) => {
  const q = { isOpen: true };
  if (req.query.village) q['address.village'] = new RegExp(`^${req.query.village}$`, 'i');
  if (req.query.pincode) q['address.pincode'] = req.query.pincode;
  if (req.query.shopType) q.shopType = req.query.shopType; // restaurant, dhaba, sweets, kirana, sabzi, medical
  const list = await Restaurant.find(q).select('-owner -commissionPercent -riders');
  res.json(list.map((r) => ({ ...r.toObject(), openNow: r.isOpenNow() })));
}));

// QR menu: the QR code opens a link with this slug, no login or app needed
router.get('/qr/:slug', wrap(async (req, res) => {
  const r = await Restaurant.findOne({ qrSlug: req.params.slug }).select('-owner -commissionPercent -riders');
  if (!r) return res.status(404).json({ error: 'Menu not found' });
  res.json({ restaurant: { ...r.toObject(), openNow: r.isOpenNow() }, menu: await MenuItem.find({ restaurant: r._id, isAvailable: true }) });
}));

router.get('/:id/menu', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Bad id' });
  res.json(await MenuItem.find({ restaurant: req.params.id, isAvailable: true }));
}));

// Shop owner: my restaurants, and my full menu (including items switched off)
router.get('/mine', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  res.json(await Restaurant.find({ owner: req.user.id }));
}));

router.get('/:id/menu/all', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  res.json(await MenuItem.find({ restaurant: r._id }));
}));

router.get('/:id/riders', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  res.json(await User.find({ _id: { $in: r.riders } }).select('name phone'));
}));

router.post('/', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const { name, nameHi, phone, address, shopType } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });
  const qrSlug = `${slugify(name)}-${crypto.randomBytes(2).toString('hex')}`;
  const r = await Restaurant.create({ owner: req.user.id, name, nameHi, phone, address, qrSlug, shopType });
  res.status(201).json(r);
}));

router.patch('/:id', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  const allowed = ['isOpen', 'supportsDelivery', 'supportsPickup', 'deliveryFee', 'freeDeliveryAbove', 'minOrder', 'nameHi', 'shopType', 'openTime', 'closeTime', 'deliveryZones', 'riderPayout'];
  allowed.forEach((k) => { if (req.body[k] !== undefined) r[k] = req.body[k]; });
  await r.save();
  res.json(r);
}));

router.post('/:id/menu', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  const { name, nameHi, price, category, isVeg } = req.body;
  if (!name || typeof price !== 'number' || price < 0) return res.status(400).json({ error: 'Name and numeric price required' });
  res.status(201).json(await MenuItem.create({ restaurant: r._id, name, nameHi, price, category, isVeg }));
}));

router.patch('/:id/menu/:itemId', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  const item = await MenuItem.findOne({ _id: req.params.itemId, restaurant: r._id });
  if (!item) return res.status(404).json({ error: 'Item not found' });
  ['name', 'nameHi', 'price', 'category', 'isVeg', 'isAvailable'].forEach((k) => {
    if (req.body[k] !== undefined) item[k] = req.body[k];
  });
  await item.save();
  res.json(item);
}));

// Restaurant creates a delivery rider account (rider logs in with phone + password)
router.post('/:id/riders', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await ownedRestaurant(req, res); if (!r) return;
  const { name, password } = req.body;
  const phone = String(req.body.phone || '').replace(/\D/g, '').slice(-10);
  if (!name || phone.length !== 10 || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, 10-digit phone and password (min 6) required' });
  }
  if (await User.findOne({ phone })) return res.status(409).json({ error: 'Phone already registered' });
  const rider = await User.create({ name, phone, role: 'rider', password: await bcrypt.hash(password, 10) });
  r.riders.push(rider._id);
  await r.save();
  res.status(201).json({ id: rider._id, name, phone });
}));

module.exports = router;
