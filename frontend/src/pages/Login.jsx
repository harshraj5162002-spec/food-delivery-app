import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, saveAuth } from '../api';
import { useT } from '../i18n.jsx';

export default function Login() {
  const { t } = useT();
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', phone: '', password: '', role: 'customer' });
  const [err, setErr] = useState('');
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  async function submit() {
    setErr('');
    try {
      const body = mode === 'login' ? { phone: f.phone, password: f.password } : f;
      const { token, user } = await api(`/auth/${mode}`, { method: 'POST', body });
      saveAuth(token, user);
      nav(['restaurant', 'admin'].includes(user.role) ? '/dashboard' : user.role === 'rider' ? '/rider' : '/');
    } catch (e) { setErr(e.message); }
  }

  return (
    <section className="card form">
      <h2>{mode === 'login' ? t('login') : t('register')}</h2>
      {mode === 'register' && (
        <>
          <input className="in" placeholder={t('name')} value={f.name} onChange={(e) => set('name', e.target.value)} />
          <select className="in" value={f.role} onChange={(e) => set('role', e.target.value)}>
            <option value="customer">{t('customer')}</option>
            <option value="restaurant">{t('restaurantRole')}</option>
          </select>
        </>
      )}
      <input className="in" placeholder={t('phone')} inputMode="numeric" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
      <input className="in" type="password" placeholder={t('password')} value={f.password} onChange={(e) => set('password', e.target.value)} />
      {err && <p className="err">{err}</p>}
      <button className="btn" onClick={submit}>{mode === 'login' ? t('login') : t('register')}</button>
      <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? t('register') : t('login')}
      </button>
    </section>
  );
}
