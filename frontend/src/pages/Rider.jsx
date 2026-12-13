import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api, getUser } from '../api';
import { useT } from '../i18n.jsx';

// Rider view: my deliveries, mark picked up / delivered, today's earnings and cash to hand over
export default function Rider() {
  const { t } = useT();
  const user = getUser();
  const [orders, setOrders] = useState([]);
  const [earn, setEarn] = useState(null);

  const load = () => {
    api('/orders/rider/mine').then(setOrders).catch(() => {});
    api('/orders/rider/earnings').then(setEarn).catch(() => {});
  };
  useEffect(() => {
    if (user?.role !== 'rider') return undefined;
    load();
    const iv = setInterval(load, 15000);
    return () => clearInterval(iv);
  }, []);

  if (user?.role !== 'rider') return <Navigate to="/login" />;

  async function move(o, status) {
    try { await api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status } }); load(); } catch (e) { alert(e.message); }
  }

  return (
    <>
      <h2>{t('myDeliveries')}</h2>
      {earn && (
        <div className="card">
          <div className="row"><span>{t('deliveriesDone')}</span><b>{earn.deliveries}</b></div>
          <div className="row"><span>{t('todayEarn')}</span><b>₹{earn.earnings}</b></div>
          <div className="row"><span>{t('cashDeposit')}</span><b>₹{earn.cashToDeposit}</b></div>
        </div>
      )}
      {!orders.length && <p className="note">{t('noDeliveries')}</p>}
      {orders.map((o) => (
        <div key={o._id} className="card">
          <div className="row"><b>{o.restaurant?.name}</b><span className="badge">{t(`s_${o.status}`)}</span></div>
          <div className="sub">{o.restaurant?.phone}</div>
          <div>{o.customerName} · <a href={`tel:${o.customerPhone}`}>{t('callBtn')} {o.customerPhone}</a></div>
          <div className="sub">📍 {[o.address?.village, o.address?.line, o.address?.landmark].filter(Boolean).join(', ')}</div>
          {o.items.map((i) => <div key={i._id}>{i.qty} × {i.name}</div>)}
          {o.payment.method === 'cod' && <b>{t('collect')}: ₹{o.total}</b>}
          <div className="row">
            {o.status === 'ready' && <button className="btn small" onClick={() => move(o, 'out_for_delivery')}>{t('pickedUp')}</button>}
            {o.status === 'out_for_delivery' && <button className="btn small" onClick={() => move(o, 'delivered')}>{t('delivered')}</button>}
          </div>
        </div>
      ))}
    </>
  );
}
