import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { api, getToken, getUser, socketUrl } from '../api';
import { useT } from '../i18n.jsx';

export default function Dashboard() {
  const { t } = useT();
  const user = getUser();
  const [shops, setShops] = useState(null);
  const [shop, setShop] = useState(null);
  const [tab, setTab] = useState('orders');
  const isOwner = user && ['restaurant', 'admin'].includes(user.role);

  const loadShops = () => api('/restaurants/mine').then((l) => {
    setShops(l);
    setShop((s) => (s && l.find((x) => x._id === s._id)) || l[0] || null);
  });
  useEffect(() => { if (isOwner) loadShops(); }, []);

  if (!isOwner) return <Navigate to="/login" />;
  if (!shops) return <p className="note">...</p>;
  if (!shop) return <CreateShop onDone={loadShops} />;

  async function toggleOpen() {
    await api(`/restaurants/${shop._id}`, { method: 'PATCH', body: { isOpen: !shop.isOpen } });
    loadShops();
  }

  return (
    <>
      <div className="row">
        <h2>{shop.name}</h2>
        <button className={`badge ${shop.isOpen ? 'ok' : 'no'}`} onClick={toggleOpen}>{shop.isOpen ? t('shopOpen') : t('shopClosed')}</button>
      </div>
      <p className="sub">QR menu: <code>{window.location.origin}/m/{shop.qrSlug}</code></p>
      <div className="seg">
        {['orders', 'phoneOrder', 'menu', 'khataTab', 'riders', 'settings'].map((x) => <button key={x} className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>{t(x)}</button>)}
      </div>
      {tab === 'orders' && <Orders shop={shop} />}
      {tab === 'phoneOrder' && <PhoneOrder shop={shop} />}
      {tab === 'menu' && <MenuManager shop={shop} />}
      {tab === 'khataTab' && <KhataManager shop={shop} />}
      {tab === 'riders' && <RiderManager shop={shop} />}
      {tab === 'settings' && <Settings shop={shop} onSaved={loadShops} />}
    </>
  );
}

function CreateShop({ onDone }) {
  const { t } = useT();
  const [f, setF] = useState({ name: '', nameHi: '', phone: '', shopType: 'restaurant', village: '', landmark: '' });
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  async function save() {
    try {
      await api('/restaurants', { method: 'POST', body: { name: f.name, nameHi: f.nameHi, phone: f.phone, shopType: f.shopType, address: { village: f.village, landmark: f.landmark } } });
      onDone();
    } catch (e) { setErr(e.message); }
  }
  return (
    <section className="card form">
      <h2>{t('createShop')}</h2>
      <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
      <input className="in" placeholder={t('nameHi')} value={f.nameHi} onChange={(e) => set('nameHi', e.target.value)} />
      <input className="in" placeholder={t('phone')} value={f.phone} onChange={(e) => set('phone', e.target.value)} />
      <select className="in" value={f.shopType} onChange={(e) => set('shopType', e.target.value)}>
        {['restaurant', 'dhaba', 'sweets', 'kirana', 'sabzi', 'medical'].map((x) => <option key={x} value={x}>{t(x)}</option>)}
      </select>
      <input className="in" placeholder={t('village')} value={f.village} onChange={(e) => set('village', e.target.value)} />
      <input className="in" placeholder={t('landmark')} value={f.landmark} onChange={(e) => set('landmark', e.target.value)} />
      {err && <p className="err">{err}</p>}
      <button className="btn" onClick={save}>{t('save')}</button>
    </section>
  );
}

function Orders({ shop }) {
  const { t } = useT();
  const [orders, setOrders] = useState([]);
  const load = () => api(`/orders/restaurant/${shop._id}`).then(setOrders).catch(() => {});
  const [riders, setRiders] = useState([]);
  const [soundOn, setSoundOn] = useState(false);
  const audio = useRef(null);

  // Two beeps for a new order. Browsers need one tap first, so there is a button to turn the sound on.
  function beep() {
    const c = audio.current;
    if (!c) return;
    if (navigator.vibrate) navigator.vibrate(300);
    [0, 0.3].forEach((d) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.2, c.currentTime + d);
      o.start(c.currentTime + d); o.stop(c.currentTime + d + 0.2);
    });
  }
  function enableSound() {
    audio.current = new (window.AudioContext || window.webkitAudioContext)();
    setSoundOn(true);
    beep();
  }
  async function assign(o, riderId) {
    try { await api(`/orders/${o._id}/assign`, { method: 'PATCH', body: { riderId } }); load(); } catch (e) { alert(e.message); }
  }

  useEffect(() => {
    load();
    api(`/restaurants/${shop._id}/riders`).then(setRiders).catch(() => {});
    const s = io(socketUrl);
    s.emit('watch_restaurant', { restaurantId: shop._id, token: getToken() });
    s.on('order:new', () => { load(); beep(); });
    s.on('order:update', load);
    const iv = setInterval(load, 30000);
    return () => { s.disconnect(); clearInterval(iv); };
  }, [shop._id]);

  async function move(o, status) {
    const body = { status };
    if (status === 'accepted') body.readyInMinutes = Number(prompt(t('askMinutes'), '20'));
    if (status === 'delivered' && o.fulfilmentType === 'pickup') body.pickupCode = prompt(t('enterCode'));
    try { await api(`/orders/${o._id}/status`, { method: 'PATCH', body }); load(); } catch (e) { alert(e.message); }
  }

  const actions = (o) => ({
    placed: [['accepted', 'accept'], ['cancelled', 'cancelBtn']],
    accepted: [['preparing', 'preparing']],
    preparing: [['ready', 'ready']],
    ready: [o.fulfilmentType === 'pickup' ? ['delivered', 'delivered'] : ['out_for_delivery', 'outForDelivery']],
    out_for_delivery: [['delivered', 'delivered']],
  }[o.status] || []);

  const list = !orders.length ? <p className="note">{t('noOrders')}</p> : orders.map((o) => (
    <div key={o._id} className="card">
      <div className="row">
        <b>{o.customerName} · {o.customerPhone}</b>
        <span className="badge">{t(`s_${o.status}`)}</span>
      </div>
      <div className="sub">{o.channel.toUpperCase()} · {o.fulfilmentType === 'pickup' ? t('pickup') : t('delivery')} · {o.payment.method}</div>
      {o.fulfilmentType === 'delivery' && o.address && <div className="sub">📍 {[o.address.village, o.address.line, o.address.landmark].filter(Boolean).join(', ')}</div>}
      {o.scheduledFor && <div className="sub">🗓 {new Date(o.scheduledFor).toLocaleString()}</div>}
      {o.items.map((i) => <div key={i._id}>{i.qty} × {i.name}{i.note ? ` (${i.note})` : ''}</div>)}
      <b>{t('total')}: ₹{o.total}</b>
      {o.fulfilmentType === 'delivery' && ['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery'].includes(o.status) && riders.length > 0 && (
        <select className="in" value={o.rider || ''} onChange={(e) => e.target.value && assign(o, e.target.value)}>
          <option value="">{t('assignRider')}</option>
          {riders.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
        </select>
      )}
      <div className="row">{actions(o).map(([st, label]) => <button key={st} className="btn small" onClick={() => move(o, st)}>{t(label)}</button>)}</div>
    </div>
  ));
  return (
    <>
      {soundOn ? <p className="note">{t('soundActive')}</p> : <button className="btn small ghost" onClick={enableSound}>🔔 {t('soundOn')}</button>}
      {list}
    </>
  );
}

// Operator types in an order that came by phone call
function PhoneOrder({ shop }) {
  const { t } = useT();
  const [menu, setMenu] = useState([]);
  const [qty, setQty] = useState({});
  const [f, setF] = useState({ name: '', phone: '', fulfilment: 'delivery', village: '', line: '' });
  const [msg, setMsg] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => { api(`/restaurants/${shop._id}/menu`).then(setMenu); }, [shop._id]);

  async function submit() {
    setMsg('');
    try {
      const o = await api('/orders', { method: 'POST', body: {
        restaurantId: shop._id, channel: 'call', fulfilmentType: f.fulfilment, paymentMethod: 'cod',
        customerName: f.name, customerPhone: f.phone,
        address: f.fulfilment === 'delivery' ? { village: f.village, line: f.line } : undefined,
        items: Object.entries(qty).filter(([, q]) => q > 0).map(([menuItemId, q]) => ({ menuItemId, qty: Number(q) })),
      } });
      setMsg(`✅ ₹${o.total}${o.pickupCode ? ` · ${t('pickupCode')}: ${o.pickupCode}` : ''}`);
      setQty({});
    } catch (e) { setMsg(e.message); }
  }

  return (
    <section className="card form">
      {menu.map((m) => (
        <div key={m._id} className="row">
          <span>{m.name} · ₹{m.price}</span>
          <input className="in num" type="number" min="0" max="20" value={qty[m._id] || ''} onChange={(e) => setQty({ ...qty, [m._id]: e.target.value })} />
        </div>
      ))}
      <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
      <input className="in" placeholder={t('phone')} inputMode="numeric" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
      <div className="seg">
        <button className={f.fulfilment === 'delivery' ? 'on' : ''} onClick={() => set('fulfilment', 'delivery')}>{t('delivery')}</button>
        <button className={f.fulfilment === 'pickup' ? 'on' : ''} onClick={() => set('fulfilment', 'pickup')}>{t('pickup')}</button>
      </div>
      {f.fulfilment === 'delivery' && (
        <>
          <input className="in" placeholder={t('village')} value={f.village} onChange={(e) => set('village', e.target.value)} />
          <input className="in" placeholder={t('line')} value={f.line} onChange={(e) => set('line', e.target.value)} />
        </>
      )}
      {msg && <p className={msg.startsWith('✅') ? 'note' : 'err'}>{msg}</p>}
      <button className="btn" onClick={submit}>{t('place')}</button>
    </section>
  );
}

function MenuManager({ shop }) {
  const { t } = useT();
  const [items, setItems] = useState([]);
  const [f, setF] = useState({ name: '', nameHi: '', price: '', category: '', isVeg: true });
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const load = () => api(`/restaurants/${shop._id}/menu/all`).then(setItems);
  useEffect(() => { load(); }, [shop._id]);

  async function add() {
    setErr('');
    try {
      await api(`/restaurants/${shop._id}/menu`, { method: 'POST', body: { ...f, price: Number(f.price), category: f.category || 'Other' } });
      setF({ name: '', nameHi: '', price: '', category: '', isVeg: true });
      load();
    } catch (e) { setErr(e.message); }
  }
  async function toggle(m) {
    await api(`/restaurants/${shop._id}/menu/${m._id}`, { method: 'PATCH', body: { isAvailable: !m.isAvailable } });
    load();
  }

  return (
    <>
      <section className="card form">
        <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
        <input className="in" placeholder={t('nameHi')} value={f.nameHi} onChange={(e) => set('nameHi', e.target.value)} />
        <input className="in" placeholder={t('price')} inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value)} />
        <input className="in" placeholder={t('category')} value={f.category} onChange={(e) => set('category', e.target.value)} />
        <label><input type="checkbox" checked={f.isVeg} onChange={(e) => set('isVeg', e.target.checked)} /> {t('veg')}</label>
        {err && <p className="err">{err}</p>}
        <button className="btn" onClick={add}>{t('add')}</button>
      </section>
      {items.map((m) => (
        <div key={m._id} className="card row">
          <span>{m.name} · ₹{m.price}</span>
          <button className={`badge ${m.isAvailable ? 'ok' : 'no'}`} onClick={() => toggle(m)}>{m.isAvailable ? t('on') : t('off')}</button>
        </div>
      ))}
    </>
  );
}

// Udhaar book: who owes how much, set limits, record payments
function KhataManager({ shop }) {
  const { t } = useT();
  const [list, setList] = useState([]);
  const [f, setF] = useState({ phone: '', name: '', limit: '' });
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const phone10 = (p) => String(p).replace(/\D/g, '').slice(-10);
  const load = () => api(`/khata/${shop._id}`).then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [shop._id]);

  async function save() {
    setErr('');
    if (phone10(f.phone).length !== 10) return setErr(t('phone'));
    try {
      await api(`/khata/${shop._id}/${phone10(f.phone)}`, { method: 'PUT', body: { creditLimit: Number(f.limit), customerName: f.name } });
      setF({ phone: '', name: '', limit: '' });
      load();
    } catch (e) { setErr(e.message); }
  }
  async function newLimit(k) {
    const v = prompt(t('limitAsk'), k.creditLimit);
    if (v === null) return;
    api(`/khata/${shop._id}/${k.customerPhone}`, { method: 'PUT', body: { creditLimit: Number(v) } }).then(load).catch((e) => alert(e.message));
  }
  async function settle(k) {
    const v = prompt(t('amountAsk'), k.balance);
    if (!v) return;
    api(`/khata/${shop._id}/${k.customerPhone}/settle`, { method: 'POST', body: { amount: Number(v) } }).then(load).catch((e) => alert(e.message));
  }

  return (
    <>
      <section className="card form">
        <h3>{t('addCustomer')}</h3>
        <input className="in" placeholder={t('phone')} inputMode="numeric" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
        <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
        <input className="in" placeholder={t('limit')} inputMode="numeric" value={f.limit} onChange={(e) => set('limit', e.target.value)} />
        {err && <p className="err">{err}</p>}
        <button className="btn" onClick={save}>{t('save')}</button>
      </section>
      <p className="sub">{t('totalDue')}: <b>₹{list.reduce((s, k) => s + k.balance, 0)}</b></p>
      {list.map((k) => (
        <div key={k._id} className="card">
          <div className="row"><b>{k.customerName || k.customerPhone}</b><span className="sub">{k.customerPhone}</span></div>
          <div className="row">
            <span>{t('balance')}: <b>₹{k.balance}</b></span>
            <span className="sub">{t('limit')}: ₹{k.creditLimit}</span>
          </div>
          <div className="row">
            <button className="btn small" disabled={!k.balance} onClick={() => settle(k)}>{t('paid')}</button>
            <button className="btn small ghost" onClick={() => newLimit(k)}>{t('limit')}</button>
          </div>
        </div>
      ))}
    </>
  );
}

// Fees, minimum order, timings and village-wise delivery
function Settings({ shop, onSaved }) {
  const { t } = useT();
  const [f, setF] = useState({
    deliveryFee: shop.deliveryFee, freeDeliveryAbove: shop.freeDeliveryAbove, minOrder: shop.minOrder,
    openTime: shop.openTime, closeTime: shop.closeTime, supportsDelivery: shop.supportsDelivery, supportsPickup: shop.supportsPickup,
  });
  const [zones, setZones] = useState((shop.deliveryZones || []).map((z) => ({ village: z.village, fee: z.fee })));
  const [msg, setMsg] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setZone = (i, k, v) => setZones((z) => z.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function save() {
    setMsg('');
    try {
      await api(`/restaurants/${shop._id}`, { method: 'PATCH', body: {
        deliveryFee: Number(f.deliveryFee), freeDeliveryAbove: Number(f.freeDeliveryAbove), minOrder: Number(f.minOrder),
        openTime: f.openTime, closeTime: f.closeTime, supportsDelivery: f.supportsDelivery, supportsPickup: f.supportsPickup,
        deliveryZones: zones.filter((z) => z.village && z.village.trim()).map((z) => ({ village: z.village.trim(), fee: Number(z.fee) || 0 })),
      } });
      setMsg(t('saved'));
      onSaved();
    } catch (e) { setMsg(e.message); }
  }

  return (
    <section className="card form">
      <label className="sub">{t('deliveryFee')}</label>
      <input className="in" type="number" min="0" value={f.deliveryFee} onChange={(e) => set('deliveryFee', e.target.value)} />
      <label className="sub">{t('freeAbove')}</label>
      <input className="in" type="number" min="0" value={f.freeDeliveryAbove} onChange={(e) => set('freeDeliveryAbove', e.target.value)} />
      <label className="sub">{t('minOrder')}</label>
      <input className="in" type="number" min="0" value={f.minOrder} onChange={(e) => set('minOrder', e.target.value)} />
      <div className="row">
        <div><label className="sub">{t('openTime')}</label><input className="in" type="time" value={f.openTime} onChange={(e) => set('openTime', e.target.value)} /></div>
        <div><label className="sub">{t('closeTime')}</label><input className="in" type="time" value={f.closeTime} onChange={(e) => set('closeTime', e.target.value)} /></div>
      </div>
      <label><input type="checkbox" checked={f.supportsDelivery} onChange={(e) => set('supportsDelivery', e.target.checked)} /> {t('doDelivery')}</label>
      <label><input type="checkbox" checked={f.supportsPickup} onChange={(e) => set('supportsPickup', e.target.checked)} /> {t('doPickup')}</label>

      <h3>{t('zones')}</h3>
      <p className="sub">{t('zonesHelp')}</p>
      {zones.map((z, i) => (
        <div key={i} className="row">
          <input className="in" style={{ flex: 2 }} placeholder={t('village')} value={z.village} onChange={(e) => setZone(i, 'village', e.target.value)} />
          <input className="in" style={{ flex: 1 }} type="number" min="0" placeholder="₹" value={z.fee} onChange={(e) => setZone(i, 'fee', e.target.value)} />
          <button className="link" onClick={() => setZones((zs) => zs.filter((_, j) => j !== i))}>{t('remove')}</button>
        </div>
      ))}
      <button className="btn small ghost" onClick={() => setZones((zs) => [...zs, { village: '', fee: 20 }])}>+ {t('addVillage')}</button>
      {msg && <p className={msg === t('saved') ? 'note' : 'err'}>{msg}</p>}
      <button className="btn" onClick={save}>{t('save')}</button>
    </section>
  );
}

// Create rider accounts for this shop (riders log in with phone and password)
function RiderManager({ shop }) {
  const { t } = useT();
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const load = () => api(`/restaurants/${shop._id}/riders`).then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [shop._id]);

  async function add() {
    setErr('');
    try {
      await api(`/restaurants/${shop._id}/riders`, { method: 'POST', body: f });
      setF({ name: '', phone: '', password: '' });
      load();
    } catch (e) { setErr(e.message); }
  }

  return (
    <>
      <section className="card form">
        <h3>{t('addRider')}</h3>
        <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
        <input className="in" placeholder={t('phone')} inputMode="numeric" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
        <input className="in" type="password" placeholder={t('password')} value={f.password} onChange={(e) => set('password', e.target.value)} />
        {err && <p className="err">{err}</p>}
        <button className="btn" onClick={add}>{t('add')}</button>
      </section>
      {list.map((r) => <div key={r._id} className="card row"><b>{r.name}</b><span className="sub">{r.phone}</span></div>)}
    </>
  );
}
