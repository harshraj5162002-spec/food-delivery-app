const mongoose = require('mongoose');

// State of one phone call while the AI assistant is taking the order. Auto-deleted after 2 hours.
const callSessionSchema = new mongoose.Schema({
  callSid: { type: String, required: true, unique: true },
  callerPhone: String,
  step: String,
  attempts: { type: Number, default: 0 },
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant' },
  items: [{ menuItemId: String, name: String, qty: Number, note: String }],
  fulfilmentType: String,
  address: { line: String, landmark: String, village: String },
  createdAt: { type: Date, default: Date.now, expires: 7200 },
});

module.exports = mongoose.model('CallSession', callSessionSchema);
