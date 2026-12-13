const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  name: { type: String, required: true, trim: true },
  nameHi: { type: String, trim: true }, // Hindi name, helps search and Hindi UI
  price: { type: Number, required: true, min: 0 },
  category: { type: String, default: 'Other' },
  isVeg: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('MenuItem', menuItemSchema);
