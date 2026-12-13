import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api, getUser } from '../api';
import { useT } from '../i18n.jsx';

// Customer view: what I owe at each shop
export default function Khata() {
  const { t } = useT();
  const user = getUser();
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (user?.role === 'customer') api('/khata/my').then(setList).catch((e) => setErr(e.message));
  }, []);

  if (user?.role !== 'customer') return <Navigate to="/login" />;
  if (!list) return <p className="note">{err || '...'}</p>;

  return (
    <>
      <h2>{t('myKhata')}</h2>
      {!list.length && <p className="note">{t('noKhata')}</p>}
      {list.map((k) => (
        <div key={k._id} className="card row">
          <div>
            <b>{k.restaurant?.name}</b>
            <div className="sub">{k.restaurant?.phone}</div>
          </div>
          <div><b>₹{k.balance}</b><div className="sub">{t('limit')}: ₹{k.creditLimit}</div></div>
        </div>
      ))}
    </>
  );
}
