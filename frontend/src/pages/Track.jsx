import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { api, socketUrl } from '../api';
import { useT } from '../i18n.jsx';

export default function Track() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const phone = sp.get('phone') || '';
  const { t } = useT();
  const [o, setO] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api(`/orders/${id}?phone=${encodeURIComponent(phone)}`).then(setO).catch((e) => setErr(e.message));

  useEffect(() => {
    load();
    const s = io(socketUrl);
    s.emit('track', id);
    s.on('order:update', load);
    const iv = setInterval(load, 20000); // backup if the connection is weak
    return () => { s.disconnect(); clearInterval(iv); };
  }, [id]);

  async function cancel() {
    try { await api(`/orders/${id}/cancel`, { method: 'POST', body: { phone } }); load(); } catch (e) { setErr(e.message); }
  }

  if (!o) return <p className="note">{err || '...'}</p>;
  const steps = ['placed', 'accepted', 'preparing', 'ready', ...(o.fulfilmentType === 'delivery' ? ['out_for_delivery'] : []), 'delivered'];
  const at = steps.indexOf(o.status);

  return (
    <>
      <h2>{t('orderPlaced')} · {o.restaurant?.name}</h2>
      {o.status === 'cancelled'
        ? <p className="badge no">{t('s_cancelled')}</p>
        : <ol className="steps">{steps.map((s, i) => <li key={s} className={i <= at ? 'done' : ''}>{t(`s_${s}`)}</li>)}</ol>}
      {o.readyInMinutes && o.status !== 'delivered' && <p>⏱ ~{o.readyInMinutes} min</p>}
      {o.pickupCode && <p className="code">{t('pickupCode')}: <b>{o.pickupCode}</b></p>}
      <div className="card">
        {o.items.map((i) => <div key={i._id}>{i.qty} × {i.name}{i.note ? ` (${i.note})` : ''} — ₹{i.price * i.qty}</div>)}
        <div className="sum"><div>{t('fee')}: ₹{o.deliveryFee}</div><b>{t('total')}: ₹{o.total}</b></div>
      </div>
      {err && <p className="err">{err}</p>}
      {o.status === 'placed' && <button className="btn ghost" onClick={cancel}>{t('cancel')}</button>}
    </>
  );
}
