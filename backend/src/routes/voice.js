// AI call assistant. A customer with any phone calls one number and orders by talking.
// Twilio webhooks: set "A call comes in" to POST <PUBLIC_URL>/api/voice/incoming
const router = require('express').Router();
const twilio = require('twilio');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const CallSession = require('../models/CallSession');
const { pickRestaurant, parseOrder } = require('../services/voiceNlp');

const VoiceResponse = twilio.twiml.VoiceResponse;
const SAY = { voice: 'Polly.Aditi', language: 'hi-IN' };
const NU = 'माफ़ कीजिए, समझ नहीं आया। ';
const ASK_RESTAURANT = 'जिस रेस्टोरेंट से खाना मंगवाना है, उसका नाम बोलिए। रेस्टोरेंट की लिस्ट सुनने के लिए 1 दबाइए।';
const ASK_ITEMS = 'क्या-क्या मंगवाना है? जैसे, दो पनीर टिक्का और एक बटर नान। मेनू सुनने के लिए 1 दबाइए।';
const ASK_FULFIL = 'होम डिलीवरी के लिए 1 दबाइए। खुद दुकान से लेने के लिए 2 दबाइए। ऑर्डर बदलने के लिए 3 दबाइए।';
const ASK_ADDRESS = 'अपना पता बोलिए, और कोई पहचान की जगह भी, जैसे हनुमान मंदिर के सामने।';

const send = (res, t) => res.type('text/xml').send(t.toString());
const joinItems = (items) => items.map((i) => `${i.qty} ${i.name}`).join(', ');

// Only Twilio may call these URLs (otherwise anyone could place fake orders)
function verifyTwilio(req, res, next) {
  if (process.env.VOICE_SKIP_SIGNATURE === 'true') return next();
  const sig = req.headers['x-twilio-signature'];
  if (!process.env.PUBLIC_URL || !process.env.TWILIO_AUTH_TOKEN) return res.status(500).send('Voice assistant not configured');
  try {
    if (sig && twilio.validateRequest(process.env.TWILIO_AUTH_TOKEN, sig, `${process.env.PUBLIC_URL}${req.originalUrl}`, req.body)) return next();
  } catch (e) { /* fall through */ }
  return res.status(403).send('Invalid signature');
}
router.use(verifyTwilio);

const safe = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    console.error(e);
    const t = new VoiceResponse();
    t.say(SAY, 'माफ़ कीजिए, कुछ गड़बड़ हो गई। कृपया थोड़ी देर बाद फिर कोशिश कीजिए।');
    t.hangup();
    send(res, t);
  }
};

async function getSession(req, res) {
  const s = await CallSession.findOne({ callSid: req.body.CallSid });
  if (!s) {
    const t = new VoiceResponse();
    t.say(SAY, 'माफ़ कीजिए, कृपया फिर से फोन कीजिए।');
    t.hangup();
    send(res, t);
    return null;
  }
  return s;
}

// Ask a question and listen. numDigits = also accept one key press.
function ask(t, text, action, numDigits) {
  const g = t.gather({
    input: numDigits ? 'speech dtmf' : 'speech', language: 'hi-IN', speechTimeout: 'auto',
    action, method: 'POST', actionOnEmptyResult: true, ...(numDigits ? { numDigits } : {}),
  });
  g.say(SAY, text);
}

// Ask again, hang up politely after 3 failed tries
async function retry(res, t, s, text, action, numDigits) {
  s.attempts += 1;
  await s.save();
  if (s.attempts >= 3) {
    t.say(SAY, 'माफ़ कीजिए, मैं समझ नहीं पा रही। कृपया थोड़ी देर बाद फिर कोशिश कीजिए।');
    t.hangup();
  } else {
    ask(t, text, action, numDigits);
  }
  return send(res, t);
}

function confirmPrompt(t, s) {
  const where = s.fulfilmentType === 'pickup' ? 'आप खुद दुकान से ले जाएँगे।' : `डिलीवरी का पता: ${s.address.line}।`;
  ask(t, `आपका ऑर्डर: ${joinItems(s.items)}। ${where} पक्का करने के लिए 1 दबाइए, रद्द करने के लिए 2 दबाइए।`, '/api/voice/confirm', 1);
}

router.post('/incoming', safe(async (req, res) => {
  const t = new VoiceResponse();
  const phone = String(req.body.From || '').replace(/\D/g, '').slice(-10);
  const open = (await Restaurant.find({ isOpen: true })).filter((r) => r.isOpenNow());
  if (phone.length !== 10) {
    t.say(SAY, 'माफ़ कीजिए, आपका नंबर दिख नहीं रहा। कृपया नंबर दिखाकर फोन कीजिए।');
    t.hangup();
    return send(res, t);
  }
  if (!open.length) {
    t.say(SAY, 'माफ़ कीजिए, अभी कोई रेस्टोरेंट खुला नहीं है। कृपया बाद में फोन कीजिए।');
    t.hangup();
    return send(res, t);
  }
  await CallSession.findOneAndUpdate(
    { callSid: req.body.CallSid },
    { callSid: req.body.CallSid, callerPhone: phone, step: 'restaurant', attempts: 0, items: [] },
    { upsert: true, setDefaultsOnInsert: true });
  ask(t, `नमस्ते! खाना ऑर्डर करने के लिए आपका स्वागत है। ${ASK_RESTAURANT}`, '/api/voice/restaurant', 1);
  send(res, t);
}));

router.post('/restaurant', safe(async (req, res) => {
  const s = await getSession(req, res); if (!s) return;
  const t = new VoiceResponse();
  const speech = (req.body.SpeechResult || '').trim();
  const all = await Restaurant.find({ isOpen: true });

  if (req.body.Digits === '1') { // read the list of open restaurants
    const names = all.filter((r) => r.isOpenNow()).slice(0, 6).map((r) => r.name).join('। ');
    ask(t, `अभी खुले रेस्टोरेंट: ${names}। अब नाम बोलिए।`, '/api/voice/restaurant', 1);
    return send(res, t);
  }
  if (!speech) return retry(res, t, s, NU + ASK_RESTAURANT, '/api/voice/restaurant', 1);

  const id = await pickRestaurant(speech, all);
  const r = all.find((x) => String(x._id) === id);
  if (!r) return retry(res, t, s, NU + ASK_RESTAURANT, '/api/voice/restaurant', 1);
  if (!r.isOpenNow()) return retry(res, t, s, `${r.name} अभी बंद है। कृपया किसी और रेस्टोरेंट का नाम बोलिए।`, '/api/voice/restaurant', 1);

  s.restaurantId = r._id; s.step = 'items'; s.attempts = 0;
  await s.save();
  ask(t, `${r.name} मिल गया। ${ASK_ITEMS}`, '/api/voice/items', 1);
  send(res, t);
}));

router.post('/items', safe(async (req, res) => {
  const s = await getSession(req, res); if (!s) return;
  const t = new VoiceResponse();
  const speech = (req.body.SpeechResult || '').trim();
  const menu = await MenuItem.find({ restaurant: s.restaurantId, isAvailable: true });

  if (req.body.Digits === '1') { // read the menu
    const list = menu.slice(0, 8).map((m) => `${m.name}, ${m.price} रुपये`).join('। ');
    ask(t, `मेनू: ${list}। अब बोलिए क्या मंगवाना है।`, '/api/voice/items', 1);
    return send(res, t);
  }
  const items = speech ? await parseOrder(speech, menu) : [];
  if (!items.length) return retry(res, t, s, NU + ASK_ITEMS, '/api/voice/items', 1);

  s.items = items; s.attempts = 0; s.step = 'fulfilment';
  await s.save();
  ask(t, `आपने मंगाया: ${joinItems(items)}। ${ASK_FULFIL}`, '/api/voice/fulfilment', 1);
  send(res, t);
}));

router.post('/fulfilment', safe(async (req, res) => {
  const s = await getSession(req, res); if (!s) return;
  const t = new VoiceResponse();
  const said = (req.body.SpeechResult || '').toLowerCase();
  const d = req.body.Digits;
  const r = await Restaurant.findById(s.restaurantId);

  let choice = null;
  if (d === '1' || /delivery|डिलीवरी|घर/.test(said)) choice = 'delivery';
  else if (d === '2' || /pickup|पिकअप|खुद|लेने/.test(said)) choice = 'pickup';
  else if (d === '3' || /change|बदल/.test(said)) choice = 'change';
  if (!choice) return retry(res, t, s, NU + ASK_FULFIL, '/api/voice/fulfilment', 1);

  if (choice === 'change') {
    s.items = []; s.attempts = 0; await s.save();
    ask(t, ASK_ITEMS, '/api/voice/items', 1);
    return send(res, t);
  }
  if (choice === 'delivery' && !r.supportsDelivery) return retry(res, t, s, `यह दुकान डिलीवरी नहीं करती। ${ASK_FULFIL}`, '/api/voice/fulfilment', 1);
  if (choice === 'pickup' && !r.supportsPickup) return retry(res, t, s, `यह दुकान खुद लेने की सुविधा नहीं देती। ${ASK_FULFIL}`, '/api/voice/fulfilment', 1);

  s.fulfilmentType = choice; s.attempts = 0;
  if (choice === 'pickup') {
    await s.save();
    confirmPrompt(t, s);
  } else if (r.deliveryZones.length) { // choose the village by pressing a key
    await s.save();
    const zones = r.deliveryZones.slice(0, 9).map((z, i) => `${z.village} के लिए ${i + 1}`).join(', ');
    ask(t, `आप किस गाँव में हैं? ${zones} दबाइए।`, '/api/voice/village', 1);
  } else {
    await s.save();
    ask(t, ASK_ADDRESS, '/api/voice/address');
  }
  send(res, t);
}));

router.post('/village', safe(async (req, res) => {
  const s = await getSession(req, res); if (!s) return;
  const t = new VoiceResponse();
  const r = await Restaurant.findById(s.restaurantId);
  const zone = r.deliveryZones[Number(req.body.Digits) - 1];
  if (!zone) {
    const zones = r.deliveryZones.slice(0, 9).map((z, i) => `${z.village} के लिए ${i + 1}`).join(', ');
    return retry(res, t, s, `${NU}${zones} दबाइए।`, '/api/voice/village', 1);
  }
  s.address = { village: zone.village }; s.attempts = 0;
  await s.save();
  ask(t, ASK_ADDRESS, '/api/voice/address');
  send(res, t);
}));

router.post('/address', safe(async (req, res) => {
  const s = await getSession(req, res); if (!s) return;
  const t = new VoiceResponse();
  const speech = (req.body.SpeechResult || '').trim().slice(0, 200);
  if (!speech) return retry(res, t, s, NU + ASK_ADDRESS, '/api/voice/address');
  s.address = { line: speech, landmark: speech, village: s.address && s.address.village };
  s.attempts = 0;
  await s.save();
  confirmPrompt(t, s);
  send(res, t);
}));

router.post('/confirm', safe(async (req, res) => {
  const s = await getSession(req, res); if (!s) return;
  const t = new VoiceResponse();
  const said = (req.body.SpeechResult || '').toLowerCase();

  if (req.body.Digits === '2' || /रद्द|cancel|नहीं/.test(said)) {
    await s.deleteOne();
    t.say(SAY, 'ठीक है, ऑर्डर रद्द किया गया। धन्यवाद।');
    t.hangup();
    return send(res, t);
  }
  if (req.body.Digits !== '1' && !/हाँ|हां|पक्का|confirm|yes/.test(said)) {
    return retry(res, t, s, `${NU}पक्का करने के लिए 1 दबाइए, रद्द करने के लिए 2।`, '/api/voice/confirm', 1);
  }

  // Place the order through the normal order API (same price checks, minimum order, zones)
  const body = {
    restaurantId: String(s.restaurantId), channel: 'ai_call', fulfilmentType: s.fulfilmentType, paymentMethod: 'cod',
    customerName: 'Phone customer', customerPhone: s.callerPhone, note: 'Placed by AI call assistant',
    items: s.items.map((i) => ({ menuItemId: i.menuItemId, qty: i.qty, note: i.note })),
    address: s.fulfilmentType === 'delivery' ? s.address.toObject() : undefined,
  };
  const r = await fetch(`http://127.0.0.1:${process.env.PORT || 5000}/api/orders`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bot-key': process.env.BOT_API_KEY || '' }, body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));

  if (!r.ok) {
    t.say(SAY, `माफ़ कीजिए, ऑर्डर नहीं हो पाया। ${data.error || ''}। कृपया फिर से कोशिश कीजिए।`);
  } else {
    let msg = `आपका ऑर्डर हो गया है। कुल ${data.total} रुपये, भुगतान कैश।`;
    if (data.pickupCode) msg += ` दुकान पर आपका पिकअप कोड है, ${data.pickupCode.split('').join(' ')}।`;
    t.say(SAY, `${msg} धन्यवाद!`);
  }
  await s.deleteOne();
  t.hangup();
  send(res, t);
}));

module.exports = router;
