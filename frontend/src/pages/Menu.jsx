import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, getUser } from '../api';
import { useT } from '../i18n.jsx';

const FOOD_PHOTOS = [
  { pattern: /sweet|dessert|mithai|cake|halwa|gulab|jalebi|rasgulla/i, src: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=320&q=80' },
  { pattern: /pizza|pasta|italian/i, src: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=320&q=80' },
  { pattern: /burger|sandwich|roll|wrap/i, src: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=320&q=80' },
  { pattern: /salad|chaat|fruit|veg|sabzi/i, src: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=320&q=80' },
  { pattern: /biryani|rice|pulao/i, src: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=320&q=80' },
];
const DEFAULT_FOOD_PHOTO = 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=320&q=80';

export default function Menu() {
  const { slug } = useParams();
  const { t, lang } = useT();
  const nav = useNavigate();
  const user = getUser();
  const [data, setData] = useState(null);
  const [cart, setCart] = useState({});
  const [f, setF] = useState({ fulfilment: 'delivery', name: user?.name || '', phone: user?.phone || '', village: '', line: '', landmark: '', pay: 'cod', when: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const cartRef = useRef(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => { api(`/restaurants/qr/${slug}`).then(setData).catch((e) => setErr(e.message)); }, [slug]);
  if (!data) return <p className="note">{err || '...'}</p>;

  const { restaurant: r, menu } = data;
  const nm = (x) => (lang === 'hi' && x.nameHi) || x.name;
  const subtotal = menu.reduce((s, m) => s + (cart[m._id] || 0) * m.price, 0);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const zone = r.deliveryZones?.find((z) => z.village === f.village);
  const baseFee = zone ? zone.fee : r.deliveryFee;
  const fee = f.fulfilment === 'pickup' || subtotal >= r.freeDeliveryAbove ? 0 : baseFee;
  const cats = [...new Set(menu.map((m) => m.category))];
  const visibleMenu = menu.filter((m) => {
    const searchable = [m.name, m.nameHi, m.category].filter(Boolean).join(' ').toLowerCase();
    return (!selectedCategory || m.category === selectedCategory)
      && (!vegOnly || m.isVeg)
      && (!search || searchable.includes(search.trim().toLowerCase()));
  });
  const change = (id, d) => setCart((c) => {
    const q = Math.max(0, (c[id] || 0) + d);
    const n = { ...c, [id]: q };
    if (!q) delete n[id];
    return n;
  });

  async function place() {
    setErr(''); setBusy(true);
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          restaurantId: r._id,
          channel: user?.role === 'customer' ? 'app' : 'qr', // guests order through the QR menu, no login needed
          fulfilmentType: f.fulfilment, paymentMethod: f.pay,
          customerName: f.name, customerPhone: f.phone,
          address: f.fulfilment === 'delivery' ? { village: f.village, line: f.line, landmark: f.landmark } : undefined,
          scheduledFor: f.when ? new Date(f.when).toISOString() : undefined,
          items: Object.entries(cart).map(([menuItemId, qty]) => ({ menuItemId, qty })),
        },
      });
      localStorage.setItem('lastOrder', JSON.stringify({ id: order._id, phone: f.phone }));
      nav(`/track/${order._id}?phone=${encodeURIComponent(f.phone)}`);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <>
      <h2>{nm(r)} <span className={`badge ${r.openNow ? 'ok' : 'no'}`}>{r.openNow ? t('open') : t('closed')}</span></h2>
      <div className="menu-tools">
        <input
          className="in"
          placeholder={lang === 'hi' ? 'मेनू में खोजें' : 'Search the menu'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="menu-categories" aria-label={lang === 'hi' ? 'मेनू श्रेणियाँ' : 'Menu categories'}>
        <button className={`filter-toggle ${!selectedCategory ? 'active' : ''}`} onClick={() => setSelectedCategory('')}>{t('all')}</button>
        {cats.map((c) => (
          <button key={c} className={`filter-toggle ${selectedCategory === c ? 'active' : ''}`} onClick={() => setSelectedCategory(selectedCategory === c ? '' : c)}>{c}</button>
        ))}
        <button className={`filter-toggle ${vegOnly ? 'active' : ''}`} aria-pressed={vegOnly} onClick={() => setVegOnly((value) => !value)}>
          {lang === 'hi' ? '🟢 सिर्फ़ शाकाहारी' : '🟢 Veg only'}
        </button>
      </div>
      {!visibleMenu.length && <p className="empty-menu">{lang === 'hi' ? 'इस खोज में कोई चीज़ नहीं मिली।' : 'No menu items match your search.'}</p>}
      {visibleMenu.map((m) => (
        <div key={m._id} className="card item menu-item">
          <img
            className="menu-photo"
            src={FOOD_PHOTOS.find(({ pattern }) => pattern.test(`${m.category} ${m.name}`))?.src || DEFAULT_FOOD_PHOTO}
            alt=""
            loading="lazy"
          />
          <div className="menu-details"><b>{nm(m)}</b> {m.isVeg ? '🟢' : '🔴'}<div className="sub">₹{m.price}</div></div>
          {cart[m._id]
            ? <div className="qty"><button onClick={() => change(m._id, -1)}>−</button><span>{cart[m._id]}</span><button onClick={() => change(m._id, 1)}>+</button></div>
            : <button className="btn small" onClick={() => change(m._id, 1)}>{t('add')}</button>}
        </div>
      ))}

      {count > 0 && (
        <section className="card form" ref={cartRef}>
          <h3>{t('cart')} ({count})</h3>
          <div className="seg">
            {r.supportsDelivery && <button className={f.fulfilment === 'delivery' ? 'on' : ''} onClick={() => set('fulfilment', 'delivery')}>{t('delivery')}</button>}
            {r.supportsPickup && <button className={f.fulfilment === 'pickup' ? 'on' : ''} onClick={() => set('fulfilment', 'pickup')}>{t('pickup')}</button>}
          </div>
          {user?.role !== 'customer' && (
            <>
              <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
              <input className="in" placeholder={t('phone')} inputMode="numeric" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
            </>
          )}
          {f.fulfilment === 'delivery' && (
            <>
              {r.deliveryZones?.length
                ? <select className="in" value={f.village} onChange={(e) => set('village', e.target.value)}>
                    <option value="">{t('village')}</option>
                    {r.deliveryZones.map((z) => <option key={z.village} value={z.village}>{z.village} (₹{z.fee})</option>)}
                  </select>
                : <input className="in" placeholder={t('village')} value={f.village} onChange={(e) => set('village', e.target.value)} />}
              <input className="in" placeholder={t('line')} value={f.line} onChange={(e) => set('line', e.target.value)} />
              <input className="in" placeholder={t('landmark')} value={f.landmark} onChange={(e) => set('landmark', e.target.value)} />
            </>
          )}
          <label className="sub">{t('payment')}</label>
          <select className="in" value={f.pay} onChange={(e) => set('pay', e.target.value)}>
            <option value="cod">{t('cod')}</option>
            {user?.role === 'customer' && <option value="khata">{t('khata')}</option>}
          </select>
          <label className="sub">{t('prebook')}</label>
          <input className="in" type="datetime-local" value={f.when} onChange={(e) => set('when', e.target.value)} />
          <div className="sum">
            <div>{t('subtotal')}: ₹{subtotal}</div>
            <div>{t('fee')}: {fee ? `₹${fee}` : t('free')}</div>
            <b>{t('total')}: ₹{subtotal + fee}</b>
          </div>
          {err && <p className="err">{err}</p>}
          <button className="btn" disabled={busy} onClick={place}>{t('place')}</button>
        </section>
      )}
      {count > 0 && (
        <button className="cart-dock" onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <span>{count} {lang === 'hi' ? 'आइटम' : count === 1 ? 'item' : 'items'} · {t('cart')}</span>
          <b>₹{subtotal + fee}</b>
          <span aria-hidden="true">↓</span>
        </button>
      )}
    </>
  );
}
