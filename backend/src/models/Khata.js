const mongoose = require('mongoose');

// Udhaar ledger: how much a customer (by phone) owes one shop, and the limit the shop allows
const khataSchema = new mongoose.Schema({
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  customerPhone: { type: String, required: true },
  customerName: String,
  creditLimit: { type: Number, default: 0, min: 0 }, // 0 = khata not enabled for this customer
  balance: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

khataSchema.index({ restaurant: 1, customerPhone: 1 }, { unique: true });

module.exports = mongoose.model('Khata', khataSchema);
