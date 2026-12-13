const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  nameHi: { type: String, trim: true }, // Hindi name, used by the AI call assistant
  phone: { type: String, required: true },
  address: {
    line: String,
    landmark: String, // "Hanuman mandir ke saamne"
    village: String,
    pincode: String,
  },
  qrSlug: { type: String, unique: true }, // used in the QR menu link
  isOpen: { type: Boolean, default: true },
  supportsDelivery: { type: Boolean, default: true },
  supportsPickup: { type: Boolean, default: true },
  deliveryFee: { type: Number, default: 25 },
  freeDeliveryAbove: { type: Number, default: 300 },
  minOrder: { type: Number, default: 0 },
  shopType: { type: String, enum: ['restaurant', 'dhaba', 'sweets', 'kirana', 'sabzi', 'medical'], default: 'restaurant' },
  openTime: { type: String, default: '00:00' },  // "HH:MM" in IST
  closeTime: { type: String, default: '23:59' }, // can be past midnight, e.g. open 18:00 close 02:00
  deliveryZones: [{ village: String, fee: Number }], // village-wise delivery fee; empty = deliver anywhere
  riderPayout: { type: Number, default: 25 },        // paid to rider per delivery
  riders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  commissionPercent: { type: Number, default: 10 },
}, { timestamps: true });

restaurantSchema.methods.isOpenNow = function () {
  const hm = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(11, 16); // IST
  const { openTime, closeTime } = this;
  const inHours = openTime <= closeTime ? (hm >= openTime && hm <= closeTime) : (hm >= openTime || hm <= closeTime);
  return this.isOpen && inHours;
};

module.exports = mongoose.model('Restaurant', restaurantSchema);
