import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { getUser, logout } from './api';
import { useT } from './i18n.jsx';
import Home from './pages/Home.jsx';
import Menu from './pages/Menu.jsx';
import Track from './pages/Track.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Khata from './pages/Khata.jsx';
import Rider from './pages/Rider.jsx';

export default function App() {
  const { t, lang, setLang } = useT();
  const nav = useNavigate();
  const user = getUser();
  return (
    <>
      <header className="top">
        <Link to="/" className="brand">{t('app')}</Link>
        <nav>
          {user && ['restaurant', 'admin'].includes(user.role) && <Link to="/dashboard">{t('dashboard')}</Link>}
          {user?.role === 'customer' && <Link to="/khata">{t('khataTab')}</Link>}
          {user?.role === 'rider' && <Link to="/rider">{t('myDeliveries')}</Link>}
          {user
            ? <button className="link" onClick={() => { logout(); nav('/'); }}>{t('logout')}</button>
            : <Link to="/login">{t('login')}</Link>}
          <button className="link" onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}>{lang === 'hi' ? 'EN' : 'हिं'}</button>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/m/:slug" element={<Menu />} />
          <Route path="/track/:id" element={<Track />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/khata" element={<Khata />} />
          <Route path="/rider" element={<Rider />} />
        </Routes>
      </main>
    </>
  );
}
