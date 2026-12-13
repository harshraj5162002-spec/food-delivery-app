const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // empty for guest / call / QR orders
  customerName: { type: String, required: true },
  customerPhone: { type: String, required: true },
  channel: { type: String, enum: ['app', 'whatsapp', 'call', 'ai_call', 'qr'], default: 'app' },
  fulfilmentType: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
  items: [{
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    name: String,
    price: Number,
    qty: Number,
    note: String, // e.g. "kam teekha"
  }],
  address: { line: String, landmark: String, village: String, pincode: String },
  payment: {
    method: { type: String, enum: ['cod', 'upi', 'khata'], default: 'cod' },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  },
  subtotal: Number,
  deliveryFee: { type: Number, default: 0 },
  total: Number,
  status: {
    type: String,
    enum: ['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'],
    default: 'placed',
  },
  readyInMinutes: Number,
  scheduledFor: Date, // pre-booked order (festival, shaadi, bulk)
  rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  riderPayout: Number,
  pickupCode: String, // only for self pickup orders
  note: String,
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
