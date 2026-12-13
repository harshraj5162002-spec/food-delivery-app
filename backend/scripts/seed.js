// Fills the database with a demo setup. Safe to run again (it skips what already exists).
// Run:  npm run seed      All demo passwords: demo123
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const Restaurant = require('../src/models/Restaurant');
const MenuItem = require('../src/models/MenuItem');
const Khata = require('../src/models/Khata');

async function user(name, phone, role) {
  return (await User.findOne({ phone })) || User.create({ name, phone, role, password: await bcrypt.hash('demo123', 10) });
}

async function shop(owner, fields, menu) {
  let r = await Restaurant.findOne({ owner: owner._id, name: fields.name });
  if (!r) r = await Restaurant.create({ owner: owner._id, ...fields });
  if (!(await MenuItem.countDocuments({ restaurant: r._id }))) {
    await MenuItem.insertMany(menu.map(([name, nameHi, price, category, isVeg = true]) => ({ restaurant: r._id, name, nameHi, price, category, isVeg })));
  }
  return r;
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const owner = await user('Ramesh Sharma', '9000000001', 'restaurant');
  const customer = await user('Sunita Devi', '9000000002', 'customer');
  const rider = await user('Mohan (rider)', '9000000003', 'rider');
  const owner2 = await user('Gupta Ji', '9000000004', 'restaurant');

  const dhaba = await shop(owner, {
    name: 'Sharma Dhaba', nameHi: 'शर्मा ढाबा', phone: '9000000001', shopType: 'dhaba', qrSlug: 'sharma-dhaba-demo',
    address: { village: 'Ramnagar', landmark: 'Hanuman mandir ke saamne' },
    deliveryZones: [{ village: 'Ramnagar', fee: 20 }, { village: 'Chandpura', fee: 30 }],
    minOrder: 80, freeDeliveryAbove: 300, riders: [rider._id],
  }, [
    ['Paneer Tikka', 'पनीर टिक्का', 180, 'Starters'], ['Dal Tadka', 'दाल तड़का', 120, 'Main'],
    ['Jeera Rice', 'जीरा राइस', 90, 'Main'], ['Chicken Curry', 'चिकन करी', 220, 'Main', false],
    ['Butter Naan', 'बटर नान', 40, 'Breads'], ['Tandoori Roti', 'तंदूरी रोटी', 15, 'Breads'],
    ['Gulab Jamun', 'गुलाब जामुन', 50, 'Sweets'], ['Masala Chai', 'मसाला चाय', 15, 'Drinks'],
  ]);

  await shop(owner2, {
    name: 'Gupta Kirana', nameHi: 'गुप्ता किराना', phone: '9000000004', shopType: 'kirana', qrSlug: 'gupta-kirana-demo',
    address: { village: 'Ramnagar', landmark: 'Bus stand ke paas' }, deliveryFee: 15, freeDeliveryAbove: 500,
  }, [
    ['Atta 5 kg', 'आटा 5 किलो', 240, 'Grocery'], ['Sugar 1 kg', 'चीनी 1 किलो', 45, 'Grocery'],
    ['Tea powder 250 g', 'चायपत्ती 250 ग्राम', 110, 'Grocery'], ['Biscuit packet', 'बिस्कुट पैकेट', 10, 'Snacks'],
  ]);

  await Khata.findOneAndUpdate({ restaurant: dhaba._id, customerPhone: customer.phone },
    { $set: { customerName: customer.name, creditLimit: 500 } }, { upsert: true, setDefaultsOnInsert: true });

  console.log('Demo data ready. Password for all: demo123');
  console.log('  Shop owner (dhaba) : 9000000001');
  console.log('  Customer (khata 500): 9000000002');
  console.log('  Rider              : 9000000003');
  console.log('  Shop owner (kirana): 9000000004');
  console.log('  QR menu links      : /m/sharma-dhaba-demo   /m/gupta-kirana-demo');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
