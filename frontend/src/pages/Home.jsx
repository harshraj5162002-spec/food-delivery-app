import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useT } from '../i18n.jsx';

const TYPES = ['restaurant', 'dhaba', 'sweets', 'kirana', 'sabzi', 'medical'];
const HERO_IMAGE = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1400&q=85';
const TYPE_IMAGES = {
  restaurant: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80',
  dhaba: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=600&q=80',
  sweets: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80',
  kirana: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80',
  sabzi: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80',
  medical: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80',
};

function readSavedShopIds() {
  try {
    const saved = JSON.parse(localStorage.getItem('savedShops') || '[]');
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export default function Home() {
  const { t, lang } = useT();
  const [list, setList] = useState([]);
  const [village, setVillage] = useState(localStorage.getItem('village') || '');
  const [type, setType] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState(readSavedShopIds);

  useEffect(() => {
    const q = new URLSearchParams();
    if (village) q.set('village', village);
    if (type) q.set('shopType', type);
    setErr('');
    setLoading(true);
    api(`/restaurants?${q}`)
      .then(setList)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [village, type]);

  const visibleList = list.filter((r) => {
    const searchable = [r.name, r.nameHi, r.address?.village, r.address?.landmark].filter(Boolean).join(' ').toLowerCase();
    return (!search || searchable.includes(search.trim().toLowerCase()))
      && (!openOnly || r.openNow)
      && (!savedOnly || savedIds.includes(r._id));
  });

  function toggleSaved(id) {
    const next = savedIds.includes(id) ? savedIds.filter((savedId) => savedId !== id) : [...savedIds, id];
    setSavedIds(next);
    localStorage.setItem('savedShops', JSON.stringify(next));
  }

  return (
    <div className="home">
      <section className="hero">
        <img className="hero-photo" src={HERO_IMAGE} alt="" />
        <div className="hero-shade" />
        <div className="hero-copy">
          <span className="hero-kicker">{lang === 'hi' ? 'आपके आस-पास का स्वाद' : 'A little taste of home'}</span>
          <h1>{lang === 'hi' ? 'आज क्या खाने का मन है?' : 'What are you craving today?'}</h1>
          <p>{lang === 'hi' ? 'अपने गाँव की पसंदीदा दुकानों से ताज़ा खाना मँगाएँ।' : 'Fresh food and local favourites, delivered from nearby shops.'}</p>
        </div>
      </section>

      <label className="search-box">
        <span aria-hidden="true">⌕</span>
        <input
          className="in"
          placeholder={t('find')}
          value={village}
          onChange={(e) => { setVillage(e.target.value); localStorage.setItem('village', e.target.value); }}
        />
      </label>

      <section className="category-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{lang === 'hi' ? 'कुछ अच्छा चुनें' : 'MADE FOR YOUR MOOD'}</span>
            <h2>{lang === 'hi' ? 'क्या पसंद है?' : 'Browse categories'}</h2>
          </div>
          <button className={`all-categories ${!type ? 'selected' : ''}`} onClick={() => setType('')}>{t('all')}</button>
        </div>
        <div className="category-grid">
          {TYPES.map((x) => (
            <button key={x} className={`category-card ${type === x ? 'selected' : ''}`} onClick={() => setType(type === x ? '' : x)}>
              <img src={TYPE_IMAGES[x]} alt="" loading="lazy" />
              <span>{t(x)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="shops-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">{lang === 'hi' ? 'पास की दुकानें' : 'NEAR YOUR VILLAGE'}</span>
            <h2>{lang === 'hi' ? 'लोकल पसंदीदा' : 'Local favourites'}</h2>
          </div>
        </div>
        <div className="shop-tools">
          <input
            className="in shop-search"
            placeholder={lang === 'hi' ? 'दुकान या जगह खोजें' : 'Search shops or places'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="filter-row">
            <button className={`filter-toggle ${openOnly ? 'active' : ''}`} aria-pressed={openOnly} onClick={() => setOpenOnly((value) => !value)}>
              {lang === 'hi' ? 'अभी खुली' : 'Open now'}
            </button>
            <button className={`filter-toggle ${savedOnly ? 'active' : ''}`} aria-pressed={savedOnly} onClick={() => setSavedOnly((value) => !value)}>
              {lang === 'hi' ? '♥ पसंदीदा' : '♥ Saved'}
            </button>
            {list.length > 0 && <span className="results-count">{visibleList.length} {lang === 'hi' ? 'दुकानें' : 'shops'}</span>}
          </div>
        </div>
        {err && <p className="err">{err}</p>}
        {loading && <p className="note">{lang === 'hi' ? 'दुकानें ढूँढ रहे हैं…' : 'Finding nearby shops…'}</p>}
        {!loading && !err && !list.length && (
          <div className="empty-shops">
            <span className="empty-icon" aria-hidden="true">🍲</span>
            <h3>{lang === 'hi' ? 'अभी कोई दुकान नहीं मिली' : 'No shops found just yet'}</h3>
            <p>{lang === 'hi' ? 'दूसरा गाँव खोजें या अपनी दुकान जोड़कर शुरुआत करें।' : 'Try another village, or add your shop to get started.'}</p>
            <Link className="btn empty-link" to="/login">{lang === 'hi' ? 'दुकान जोड़ें' : 'Add your shop'}</Link>
          </div>
        )}
        {!loading && !err && list.length > 0 && !visibleList.length && (
          <div className="empty-shops filter-empty">
            <h3>{lang === 'hi' ? 'कोई दुकान नहीं मिली' : 'No matching shops'}</h3>
            <p>{lang === 'hi' ? 'खोज या फ़िल्टर बदलकर देखें।' : 'Try changing your search or filters.'}</p>
            <button className="filter-reset" onClick={() => { setSearch(''); setOpenOnly(false); setSavedOnly(false); setType(''); }}>
              {lang === 'hi' ? 'फ़िल्टर हटाएँ' : 'Clear filters'}
            </button>
          </div>
        )}
        {visibleList.map((r) => {
          const isSaved = savedIds.includes(r._id);
          return (
            <div key={r._id} className="shop-card">
              <Link to={`/m/${r.qrSlug}`} className="shop-card-link">
                <img className="shop-photo" src={TYPE_IMAGES[r.shopType] || TYPE_IMAGES.restaurant} alt="" loading="lazy" />
                <div className="shop-info">
                  <div className="shop-title-row">
                    <b>{(lang === 'hi' && r.nameHi) || r.name}</b>
                    <span className={`badge ${r.openNow ? 'ok' : 'no'}`}>{r.openNow ? t('open') : t('closed')}</span>
                  </div>
                  <div className="sub">{t(r.shopType)} · {[r.address?.village, r.address?.landmark].filter(Boolean).join(', ')}</div>
                  <div className="shop-services">
                    {r.supportsDelivery && <span>{lang === 'hi' ? '🛵 होम डिलीवरी' : '🛵 Delivery'}</span>}
                    {r.supportsPickup && <span>{lang === 'hi' ? '🏃 पिकअप' : '🏃 Pickup'}</span>}
                  </div>
                </div>
              </Link>
              <button
                className={`shop-save ${isSaved ? 'saved' : ''}`}
                type="button"
                aria-label={isSaved
                  ? (lang === 'hi' ? 'पसंदीदा से हटाएँ' : 'Remove from saved shops')
                  : (lang === 'hi' ? 'पसंदीदा में जोड़ें' : 'Save shop')}
                aria-pressed={isSaved}
                onClick={() => toggleSaved(r._id)}
              >
                {isSaved ? '♥' : '♡'}
              </button>
            </div>
          );
        })}
      </section>

      <section className="how-section">
        <span className="eyebrow">{lang === 'hi' ? 'बस तीन आसान कदम' : 'THREE EASY STEPS'}</span>
        <h2>{lang === 'hi' ? 'ऑर्डर करना हुआ आसान' : 'Ordering made easy'}</h2>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-icon" aria-hidden="true">🏪</span>
            <span className="step-number">01</span>
            <h3>{lang === 'hi' ? 'दुकान चुनें' : 'Pick a shop'}</h3>
            <p>{lang === 'hi' ? 'अपने गाँव की दुकानें और मेनू देखें।' : 'Explore nearby shops and their menus.'}</p>
          </article>
          <article className="step-card">
            <span className="step-icon" aria-hidden="true">🍽️</span>
            <span className="step-number">02</span>
            <h3>{lang === 'hi' ? 'पसंदीदा चीज़ें जोड़ें' : 'Add your favourites'}</h3>
            <p>{lang === 'hi' ? 'मेनू से चीज़ें चुनें और कार्ट में जोड़ें।' : 'Choose what you like and add it to your cart.'}</p>
          </article>
          <article className="step-card">
            <span className="step-icon" aria-hidden="true">🛵</span>
            <span className="step-number">03</span>
            <h3>{lang === 'hi' ? 'ऑर्डर पूरा करें' : 'Choose how to get it'}</h3>
            <p>{lang === 'hi' ? 'डिलीवरी या पिकअप चुनकर ऑर्डर करें।' : 'Place your order for delivery or pickup.'}</p>
          </article>
        </div>
      </section>
    </div>
  );
}
