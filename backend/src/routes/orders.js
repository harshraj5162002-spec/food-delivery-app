const router = require('express').Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const User = require('../models/User');
const Khata = require('../models/Khata');
const { optionalAuth, requireAuth, wrap } = require('../middleware/auth');

const cleanPhone = (p) => String(p || '').replace(/\D/g, '').slice(-10);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

// If an order paid by khata (credit) is cancelled, take the amount off the customer's balance
async function releaseKhata(order) {
  if (order.payment.method === 'khata') {
    await Khata.updateOne({ restaurant: order.restaurant, customerPhone: order.customerPhone }, { $inc: { balance: -order.total } });
  }
}

// Place an order. Same endpoint for app, QR menu, call (operator) and WhatsApp (bot).
router.post('/', optionalAuth, wrap(async (req, res) => {
  const { restaurantId, items, channel = 'app', fulfilmentType = 'delivery', address, paymentMethod = 'cod', note } = req.body;
  if (!mongoose.isValidObjectId(restaurantId)) return bad(res, 'Valid restaurantId required');
  if (!Array.isArray(items) || !items.length) return bad(res, 'Items required');
  if (!['app', 'qr', 'call', 'whatsapp', 'ai_call'].includes(channel)) return bad(res, 'Invalid channel');
  if (!['delivery', 'pickup'].includes(fulfilmentType)) return bad(res, 'Invalid fulfilmentType');
  if (!['cod', 'upi', 'khata'].includes(paymentMethod)) return bad(res, 'Invalid paymentMethod');

  // Optional pre-booking (festival, shaadi, bulk order): 30 minutes to 7 days ahead
  let scheduledFor;
  if (req.body.scheduledFor) {
    scheduledFor = new Date(req.body.scheduledFor);
    const diff = scheduledFor - Date.now();
    if (isNaN(scheduledFor) || diff < 30 * 60 * 1000 || diff > 7 * 24 * 3600 * 1000) {
      return bad(res, 'scheduledFor must be between 30 minutes and 7 days from now');
    }
  }

  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant || !restaurant.isOpen) return bad(res, 'Restaurant not available', 404);
  if (!scheduledFor && !restaurant.isOpenNow()) return bad(res, `Shop is closed now. Open ${restaurant.openTime} to ${restaurant.closeTime}. You can pre-book instead.`);

  // Who is ordering, based on channel
  const user = req.user;
  if (['whatsapp', 'ai_call'].includes(channel) && (!process.env.BOT_API_KEY || req.headers['x-bot-key'] !== process.env.BOT_API_KEY)) return bad(res, 'Bot key invalid', 401);
  if (channel === 'call') {
    const isOwner = user && (user.role === 'admin' || (user.role === 'restaurant' && String(restaurant.owner) === user.id));
    if (!isOwner) return bad(res, 'Only the restaurant or admin can place call orders', 403);
  }
  if (channel === 'app' && !user) return bad(res, 'Login required', 401);

  let customer, customerName = req.body.customerName, customerPhone = cleanPhone(req.body.customerPhone);
  if (channel === 'app' && user.role === 'customer') {
    const u = await User.findById(user.id);
    customer = u._id; customerName = u.name; customerPhone = u.phone;
  }
  if (!customerName || customerPhone.length !== 10) return bad(res, 'customerName and 10-digit customerPhone required');

  if (paymentMethod === 'khata' && ['qr', 'ai_call'].includes(channel)) return bad(res, 'Khata needs login. Please pay cash or UPI.');

  // Fulfilment checks
  let zoneFee;
  if (fulfilmentType === 'delivery') {
    if (!restaurant.supportsDelivery) return bad(res, 'This restaurant does not deliver');
    if (!address || !(address.line || address.landmark)) return bad(res, 'Address or landmark required for delivery');
    if (restaurant.deliveryZones.length) { // village-wise delivery
      const z = restaurant.deliveryZones.find((x) => x.village.toLowerCase() === String(address.village || '').toLowerCase());
      if (!z) return bad(res, 'We do not deliver to this village');
      zoneFee = z.fee;
    }
  } else if (!restaurant.supportsPickup) {
    return bad(res, 'This restaurant does not offer self pickup');
  }

  // Prices always come from the database, never from the client
  const ids = items.map((i) => i.menuItemId);
  if (ids.some((id) => !mongoose.isValidObjectId(id))) return bad(res, 'Invalid menuItemId');
  const menu = await MenuItem.find({ _id: { $in: ids }, restaurant: restaurant._id, isAvailable: true });
  const byId = new Map(menu.map((m) => [String(m._id), m]));
  const lines = [];
  for (const i of items) {
    const m = byId.get(String(i.menuItemId));
    const qty = Number(i.qty);
    if (!m) return bad(res, 'An item is unavailable or not from this restaurant');
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) return bad(res, 'Quantity must be 1 to 20');
    lines.push({ menuItem: m._id, name: m.name, price: m.price, qty, note: i.note });
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  if (subtotal < restaurant.minOrder) return bad(res, `Minimum order is ₹${restaurant.minOrder}`);
  const baseFee = zoneFee !== undefined ? zoneFee : restaurant.deliveryFee;
  const deliveryFee = fulfilmentType === 'pickup' || subtotal >= restaurant.freeDeliveryAbove ? 0 : baseFee;
  const total = subtotal + deliveryFee;

  // Khata (credit): shop sets a limit per customer phone; checked and reserved in one atomic step
  if (paymentMethod === 'khata') {
    const k = await Khata.findOneAndUpdate(
      { restaurant: restaurant._id, customerPhone, $expr: { $lte: [{ $add: ['$balance', total] }, '$creditLimit'] } },
      { $inc: { balance: total } });
    if (!k) return bad(res, 'Khata not enabled or limit exceeded. Please pay cash or UPI.');
  }

  let order;
  try {
    order = await Order.create({
    restaurant: restaurant._id, customer, customerName, customerPhone, channel, fulfilmentType,
    items: lines, address: fulfilmentType === 'delivery' ? address : undefined,
    payment: { method: paymentMethod }, subtotal, deliveryFee, total, note, scheduledFor,
    pickupCode: fulfilmentType === 'pickup' ? String(crypto.randomInt(1000, 10000)) : undefined,
    });
  } catch (e) {
    if (paymentMethod === 'khata') await Khata.updateOne({ restaurant: restaurant._id, customerPhone }, { $inc: { balance: -total } });
    throw e;
  }

  req.app.get('io').to(`restaurant:${restaurant._id}`).emit('order:new', order);
  res.status(201).json(order);
}));

// Customer's own orders
router.get('/my', requireAuth('customer'), wrap(async (req, res) => {
  res.json(await Order.find({ customer: req.user.id }).sort('-createdAt').populate('restaurant', 'name phone'));
}));

// Restaurant dashboard: orders of one restaurant
router.get('/restaurant/:restaurantId', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  const r = await Restaurant.findById(req.params.restaurantId);
  if (!r) return bad(res, 'Restaurant not found', 404);
  if (req.user.role !== 'admin' && String(r.owner) !== req.user.id) return bad(res, 'Not your restaurant', 403);
  const q = { restaurant: r._id };
  if (req.query.status) q.status = req.query.status;
  const orders = await Order.find(q).sort('-createdAt').limit(100).select('-pickupCode'); // restaurant must ask customer for the code
  res.json(orders);
}));

// Customer cancels before the restaurant accepts
router.post('/:id/cancel', optionalAuth, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Bad id');
  const order = await Order.findById(req.params.id);
  if (!order) return bad(res, 'Order not found', 404);
  const u = req.user;
  const isCustomer = (u && String(order.customer) === u.id) || cleanPhone(req.body.phone) === order.customerPhone;
  if (!isCustomer) return bad(res, 'Not allowed', 403);
  if (order.status !== 'placed') return bad(res, 'Order already accepted. Please call the shop.');
  order.status = 'cancelled';
  await order.save();
  await releaseKhata(order);
  const io = req.app.get('io');
  const payload = { orderId: order._id, status: order.status };
  io.to(`order:${order._id}`).emit('order:update', payload);
  io.to(`restaurant:${order.restaurant}`).emit('order:update', payload);
  res.json(order);
}));

// "Same as last time": returns a ready cart with current prices; client then POSTs /api/orders
router.get('/:id/reorder', requireAuth('customer'), wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Bad id');
  const order = await Order.findOne({ _id: req.params.id, customer: req.user.id });
  if (!order) return bad(res, 'Order not found', 404);
  const menu = await MenuItem.find({ _id: { $in: order.items.map((i) => i.menuItem) } });
  const byId = new Map(menu.map((m) => [String(m._id), m]));
  const items = order.items.map((i) => {
    const m = byId.get(String(i.menuItem));
    return { menuItemId: i.menuItem, name: i.name, qty: i.qty, note: i.note, price: m ? m.price : null, available: !!(m && m.isAvailable) };
  });
  res.json({ restaurantId: order.restaurant, fulfilmentType: order.fulfilmentType, address: order.address, paymentMethod: order.payment.method, items });
}));

// Rider: my active deliveries
router.get('/rider/mine', requireAuth('rider'), wrap(async (req, res) => {
  res.json(await Order.find({ rider: req.user.id, status: { $in: ['accepted', 'preparing', 'ready', 'out_for_delivery'] } })
    .sort('createdAt').populate('restaurant', 'name phone address').select('-pickupCode'));
}));

// Rider: earnings and cash to hand over (default: since midnight server time)
router.get('/rider/earnings', requireAuth('rider'), wrap(async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date(new Date().setHours(0, 0, 0, 0));
  const orders = await Order.find({ rider: req.user.id, status: 'delivered', updatedAt: { $gte: from } });
  res.json({
    deliveries: orders.length,
    earnings: orders.reduce((s, o) => s + (o.riderPayout || 0), 0),
    cashToDeposit: orders.filter((o) => o.payment.method === 'cod').reduce((s, o) => s + o.total, 0),
  });
}));

// Restaurant assigns one of its riders to an order
router.patch('/:id/assign', requireAuth('restaurant', 'admin'), wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Bad id');
  const order = await Order.findById(req.params.id);
  if (!order) return bad(res, 'Order not found', 404);
  const r = await Restaurant.findById(order.restaurant);
  if (req.user.role !== 'admin' && String(r.owner) !== req.user.id) return bad(res, 'Not your restaurant', 403);
  if (order.fulfilmentType !== 'delivery') return bad(res, 'Pickup orders need no rider');
  if (!r.riders.map(String).includes(String(req.body.riderId))) return bad(res, 'Rider does not belong to this restaurant');
  order.rider = req.body.riderId;
  await order.save();
  res.json(order);
}));

// Track one order: owner, restaurant, admin, or guest with the same phone number
router.get('/:id', optionalAuth, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Bad id');
  const order = await Order.findById(req.params.id).populate('restaurant', 'name phone owner');
  if (!order) return bad(res, 'Order not found', 404);

  const u = req.user;
  const isCustomer = (u && String(order.customer) === u.id) || cleanPhone(req.query.phone) === order.customerPhone;
  const isRestaurant = u && (u.role === 'admin' || String(order.restaurant.owner) === u.id);
  if (!isCustomer && !isRestaurant) return bad(res, 'Not allowed', 403);

  const out = order.toObject();
  delete out.restaurant.owner;
  if (!isCustomer && u.role !== 'admin') delete out.pickupCode;
  res.json(out);
}));

// Restaurant moves the order forward
router.patch('/:id/status', requireAuth('restaurant', 'admin', 'rider'), wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Bad id');
  const order = await Order.findById(req.params.id);
  if (!order) return bad(res, 'Order not found', 404);
  const r = await Restaurant.findById(order.restaurant);
  if (req.user.role === 'rider') { // a rider can only pick up and deliver his own order
    if (String(order.rider) !== req.user.id || !['out_for_delivery', 'delivered'].includes(req.body.status)) return bad(res, 'Not allowed', 403);
  } else if (req.user.role !== 'admin' && String(r.owner) !== req.user.id) {
    return bad(res, 'Not your restaurant', 403);
  }

  const { status, readyInMinutes, pickupCode } = req.body;
  const flow = {
    placed: ['accepted', 'cancelled'],
    accepted: ['preparing', 'cancelled'],
    preparing: ['ready', 'cancelled'],
    ready: [order.fulfilmentType === 'pickup' ? 'delivered' : 'out_for_delivery'],
    out_for_delivery: ['delivered'],
  };
  if (!(flow[order.status] || []).includes(status)) {
    return bad(res, `Cannot go from ${order.status} to ${status}`);
  }
  if (status === 'accepted' && readyInMinutes !== undefined) {
    const m = Number(readyInMinutes);
    if (!Number.isInteger(m) || m < 1 || m > 180) return bad(res, 'readyInMinutes must be 1 to 180');
    order.readyInMinutes = m;
  }
  if (status === 'delivered') {
    if (order.fulfilmentType === 'pickup' && String(pickupCode) !== order.pickupCode) return bad(res, 'Wrong pickup code');
    if (order.payment.method === 'cod') order.payment.status = 'paid';
  }
  order.status = status;
  if (status === 'delivered' && order.rider) order.riderPayout = r.riderPayout;
  await order.save();
  if (status === 'cancelled') await releaseKhata(order);

  const payload = { orderId: order._id, status: order.status, readyInMinutes: order.readyInMinutes };
  const io = req.app.get('io');
  io.to(`order:${order._id}`).emit('order:update', payload);
  io.to(`restaurant:${order.restaurant}`).emit('order:update', payload);
  res.json(order);
}));

module.exports = router;
