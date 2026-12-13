import { createContext, useContext, useState } from 'react';

const T = {
  hi: {
    app: 'खाना ऑर्डर', find: 'अपना गाँव / शहर', all: 'सब', open: 'खुला', closed: 'बंद', add: 'जोड़ें',
    restaurant: 'रेस्टोरेंट', dhaba: 'ढाबा', sweets: 'मिठाई', kirana: 'किराना', sabzi: 'सब्ज़ी', medical: 'दवाई',
    cart: 'कार्ट', subtotal: 'खाने का दाम', fee: 'डिलीवरी शुल्क', total: 'कुल', free: 'मुफ़्त',
    delivery: 'होम डिलीवरी', pickup: 'खुद लेने आऊँगा', name: 'नाम', phone: 'फ़ोन नंबर', village: 'गाँव',
    line: 'घर / दुकान का पता', landmark: 'पहचान की जगह (जैसे मंदिर के सामने)', payment: 'भुगतान',
    cod: 'कैश (डिलीवरी / पिकअप पर)', khata: 'खाता (उधार)', prebook: 'बाद के लिए बुक करें (वैकल्पिक)',
    place: 'ऑर्डर करें', pickupCode: 'पिकअप कोड', cancel: 'ऑर्डर रद्द करें', orderPlaced: 'आपका ऑर्डर',
    login: 'लॉगिन', register: 'नया खाता', logout: 'लॉगआउट', password: 'पासवर्ड', iam: 'मैं हूँ',
    customer: 'ग्राहक', restaurantRole: 'दुकानदार', orders: 'ऑर्डर', menu: 'मेनू', phoneOrder: 'फोन ऑर्डर',
    dashboard: 'दुकान', home: 'होम', noOrders: 'अभी कोई ऑर्डर नहीं', accept: 'मंज़ूर करें', cancelBtn: 'रद्द',
    preparing: 'बनाना शुरू', ready: 'तैयार है', outForDelivery: 'डिलीवरी पर भेजा', delivered: 'दे दिया / पहुँच गया',
    askMinutes: 'कितने मिनट में तैयार होगा? (1-180)', enterCode: 'ग्राहक से पिकअप कोड पूछकर लिखें',
    createShop: 'अपनी दुकान जोड़ें', save: 'सेव करें', price: 'दाम', category: 'श्रेणी', nameHi: 'हिंदी नाम',
    veg: 'शाकाहारी', shopOpen: 'दुकान खुली है', shopClosed: 'दुकान बंद है', on: 'चालू', off: 'बंद',
    khataTab: 'खाता', settings: 'सेटिंग', limit: 'उधार की सीमा (₹)', balance: 'बाकी', paid: 'पैसे मिले',
    amountAsk: 'कितने रुपये मिले?', limitAsk: 'नई सीमा (₹)', addCustomer: 'ग्राहक को खाता दें', myKhata: 'मेरा खाता (उधार)',
    noKhata: 'कोई उधार बाकी नहीं', totalDue: 'कुल बाकी', zones: 'गाँव और डिलीवरी शुल्क', addVillage: 'गाँव जोड़ें',
    zonesHelp: 'खाली छोड़ें तो हर जगह डिलीवरी होगी', deliveryFee: 'डिलीवरी शुल्क (₹)', freeAbove: 'इतने से ऊपर डिलीवरी मुफ़्त (₹)',
    minOrder: 'न्यूनतम ऑर्डर (₹)', openTime: 'खुलने का समय', closeTime: 'बंद होने का समय', doDelivery: 'डिलीवरी करते हैं',
    doPickup: 'खुद लेने की सुविधा', saved: 'सेव हो गया ✅', remove: 'हटाएँ',
    riders: 'राइडर', addRider: 'राइडर जोड़ें', assignRider: 'राइडर चुनें', myDeliveries: 'मेरी डिलीवरी', pickedUp: 'उठा लिया',
    todayEarn: 'आज की कमाई', deliveriesDone: 'डिलीवरी हुई', cashDeposit: 'दुकान को जमा करने का कैश', collect: 'ग्राहक से लें',
    callBtn: 'फोन करें', noDeliveries: 'अभी कोई डिलीवरी नहीं', soundOn: 'नए ऑर्डर की आवाज़ चालू करें', soundActive: '🔔 आवाज़ चालू है',
    s_placed: 'ऑर्डर मिला', s_accepted: 'दुकान ने मान लिया', s_preparing: 'बन रहा है', s_ready: 'तैयार है',
    s_out_for_delivery: 'रास्ते में है', s_delivered: 'पहुँच गया', s_cancelled: 'रद्द हुआ',
  },
  en: {
    app: 'Food Order', find: 'Your village / town', all: 'All', open: 'Open', closed: 'Closed', add: 'Add',
    restaurant: 'Restaurant', dhaba: 'Dhaba', sweets: 'Sweets', kirana: 'Kirana', sabzi: 'Sabzi', medical: 'Medical',
    cart: 'Cart', subtotal: 'Food total', fee: 'Delivery fee', total: 'Total', free: 'Free',
    delivery: 'Home delivery', pickup: 'Self pickup', name: 'Name', phone: 'Phone number', village: 'Village',
    line: 'House / shop address', landmark: 'Landmark (e.g. opposite the temple)', payment: 'Payment',
    cod: 'Cash on delivery / pickup', khata: 'Khata (credit)', prebook: 'Pre-book for later (optional)',
    place: 'Place order', pickupCode: 'Pickup code', cancel: 'Cancel order', orderPlaced: 'Your order',
    login: 'Login', register: 'Register', logout: 'Logout', password: 'Password', iam: 'I am',
    customer: 'Customer', restaurantRole: 'Shop owner', orders: 'Orders', menu: 'Menu', phoneOrder: 'Phone order',
    dashboard: 'My shop', home: 'Home', noOrders: 'No orders yet', accept: 'Accept', cancelBtn: 'Cancel',
    preparing: 'Start preparing', ready: 'Ready', outForDelivery: 'Out for delivery', delivered: 'Handed over / delivered',
    askMinutes: 'Ready in how many minutes? (1-180)', enterCode: 'Ask the customer for the pickup code',
    createShop: 'Add your shop', save: 'Save', price: 'Price', category: 'Category', nameHi: 'Hindi name',
    veg: 'Veg', shopOpen: 'Shop is open', shopClosed: 'Shop is closed', on: 'On', off: 'Off',
    khataTab: 'Khata', settings: 'Settings', limit: 'Credit limit (₹)', balance: 'Balance due', paid: 'Payment received',
    amountAsk: 'How much was paid?', limitAsk: 'New limit (₹)', addCustomer: 'Give khata to a customer', myKhata: 'My khata (credit)',
    noKhata: 'No dues', totalDue: 'Total due', zones: 'Villages and delivery fee', addVillage: 'Add village',
    zonesHelp: 'Leave empty to deliver anywhere', deliveryFee: 'Delivery fee (₹)', freeAbove: 'Free delivery above (₹)',
    minOrder: 'Minimum order (₹)', openTime: 'Opens at', closeTime: 'Closes at', doDelivery: 'We deliver',
    doPickup: 'Self pickup allowed', saved: 'Saved ✅', remove: 'Remove',
    riders: 'Riders', addRider: 'Add rider', assignRider: 'Choose rider', myDeliveries: 'My deliveries', pickedUp: 'Picked up',
    todayEarn: "Today's earnings", deliveriesDone: 'Deliveries done', cashDeposit: 'Cash to hand over to the shop', collect: 'Collect from customer',
    callBtn: 'Call', noDeliveries: 'No deliveries right now', soundOn: 'Turn on new-order sound', soundActive: '🔔 Sound is on',
    s_placed: 'Order received', s_accepted: 'Accepted by shop', s_preparing: 'Being prepared', s_ready: 'Ready',
    s_out_for_delivery: 'On the way', s_delivered: 'Delivered', s_cancelled: 'Cancelled',
  },
};

const Ctx = createContext();

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(localStorage.getItem('lang') || 'hi');
  const setLang = (l) => { localStorage.setItem('lang', l); setLangState(l); };
  const t = (k) => T[lang][k] || T.en[k] || k;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);
