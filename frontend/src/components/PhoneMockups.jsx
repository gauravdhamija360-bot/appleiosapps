import { Home, Search, ShoppingBag, User, MessageCircle, Heart, Sparkles, Bell, Star, Phone as PhoneIcon, Check, Bike, MapPin } from 'lucide-react';

function Phone({ dark, children }) {
  return (
    <div className={`phone${dark ? ' dark' : ''}`} aria-hidden="true">
      <div className="phone-screen">
        <div className="phone-island" />
        <div className="phone-status"><span>9:41</span><span>●●● 100%</span></div>
        {children}
      </div>
    </div>
  );
}

const Tabbar = ({ icons }) => (
  <div className="tabbar">
    {icons.map((Icon, i) => <Icon key={i} size={20} className={i === 0 ? 'active' : ''} />)}
  </div>
);

export function ShopPhone() {
  const products = [
    ['linear-gradient(135deg,#ffd60a,#ff9f0a)', 'Sneakers', '$129'],
    ['linear-gradient(135deg,#64d2ff,#0a84ff)', 'Headphones', '$249'],
    ['linear-gradient(135deg,#ff375f,#bf5af2)', 'Backpack', '$89'],
    ['linear-gradient(135deg,#30d158,#64d2ff)', 'Bottle', '$29'],
  ];
  return (
    <Phone>
      <div className="phone-body">
        <div className="phone-title">Discover</div>
        <div className="phone-card" style={{ background: 'linear-gradient(135deg,#0a84ff,#5e5ce6)', color: '#fff' }}>
          <strong style={{ fontSize: 15 }}>Summer Sale</strong>
          <div style={{ opacity: 0.85 }}>Up to 40% off · Pay with Apple Pay</div>
        </div>
        <div className="mini-grid">
          {products.map(([bg, name, price]) => (
            <div className="mini-product" key={name}>
              <div className="img" style={{ background: bg }} />
              <strong>{name}</strong>
              <div style={{ color: '#6e6e73' }}>{price}</div>
            </div>
          ))}
        </div>
      </div>
      <Tabbar icons={[Home, Search, ShoppingBag, User]} />
    </Phone>
  );
}

export function ChatPhone() {
  return (
    <Phone dark>
      <div className="phone-body">
        <div className="phone-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={20} color="#bf5af2" /> Assistant
        </div>
        <div className="bubble them">Hi! I can help you track orders, find products or book a call.</div>
        <div className="bubble me">Where is my order #4821?</div>
        <div className="bubble them">It shipped this morning 🚚 and arrives tomorrow before 6 PM. Want live tracking on your Lock Screen?</div>
        <div className="bubble me">Yes please!</div>
        <div className="bubble them">Done — a Live Activity is now running. ✅</div>
      </div>
      <Tabbar icons={[MessageCircle, Search, Bell, User]} />
    </Phone>
  );
}

export function SocialPhone() {
  return (
    <Phone>
      <div className="phone-body">
        <div className="phone-title">Moments</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['#ff375f', '#ff9f0a', '#30d158', '#0a84ff', '#bf5af2'].map((c) => (
            <div key={c} style={{ width: 40, height: 40, borderRadius: '50%', padding: 2, background: `conic-gradient(${c}, #ffd60a, ${c})` }}>
              <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: '2px solid #fff', background: '#e5e5ea' }} />
            </div>
          ))}
        </div>
        <div className="phone-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ height: 160, background: 'linear-gradient(160deg,#ff9f0a,#ff375f 60%,#5e5ce6)' }} />
          <div style={{ padding: 10, display: 'flex', gap: 10, alignItems: 'center' }}>
            <Heart size={16} color="#ff375f" fill="#ff375f" /> <strong>2,481</strong>
            <MessageCircle size={16} /> 128
            <Star size={16} style={{ marginLeft: 'auto' }} />
          </div>
        </div>
      </div>
      <Tabbar icons={[Home, Search, Heart, User]} />
    </Phone>
  );
}

/* Live delivery tracker: map with an animated route, a courier moving along it,
   a Dynamic Island-style ETA pill and a driver sheet. Pure SVG/CSS, no images. */
const ROUTE = 'M 30 228 C 60 200, 70 170, 104 160 S 150 120, 140 88 S 170 40, 196 36';

export function DeliveryPhone() {
  return (
    <div className="phone deliv" aria-hidden="true">
      <div className="phone-screen">
        <div className="deliv-island"><Bike size={13} /><span>On the way</span><b>8 min</b></div>
        <div className="phone-status"><span>9:41</span><span>●●● 100%</span></div>
        <div className="deliv-map">
          <svg width="228" height="262" viewBox="0 0 228 262">
            <rect width="228" height="262" fill="#eef2f7" />
            <path d="M0 70 Q 60 60 120 80 T 228 70 L228 0 L0 0Z" fill="#dbeafe" />
            <rect x="150" y="150" width="70" height="56" rx="10" fill="#dcfce7" />
            <rect x="12" y="20" width="58" height="40" rx="8" fill="#dcfce7" />
            {['M0 120 H228', 'M0 196 H228', 'M48 0 V262', 'M118 0 V262', 'M182 0 V262', 'M0 250 L228 130'].map((d) => (
              <path key={d} d={d} stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" />
            ))}
            <path d={ROUTE} stroke="#c7d2fe" strokeWidth="7" fill="none" strokeLinecap="round" />
            <path d={ROUTE} className="deliv-route" stroke="url(#dgrad)" strokeWidth="5" fill="none" strokeLinecap="round" />
            <defs>
              <linearGradient id="dgrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#8b5cf6" /><stop offset="0.55" stopColor="#ec4899" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
            </defs>
            <circle cx="30" cy="228" r="6" fill="#fff" stroke="#8b5cf6" strokeWidth="3" />
          </svg>
          <div className="deliv-home"><MapPin size={16} /></div>
          <div className="deliv-courier"><Bike size={13} /></div>
          <div className="deliv-eta-chip">🏠 Home · 2.1 km</div>
        </div>
        <div className="deliv-sheet">
          <div className="deliv-head">
            <div><small>Arriving in</small><strong>8 min</strong></div>
            <span className="deliv-live"><i /> Live</span>
          </div>
          <div className="deliv-steps">
            <span className="done"><Check size={10} /></span><i className="done" />
            <span className="done"><Check size={10} /></span><i className="now" />
            <span className="now" />
          </div>
          <div className="deliv-step-labels"><span>Ordered</span><span>Picked up</span><span>On the way</span></div>
          <div className="deliv-driver">
            <span className="deliv-avatar">MJ</span>
            <div><strong>Maya</strong><small><Star size={10} fill="#f59e0b" color="#f59e0b" /> 4.9 · Scooter</small></div>
            <button tabIndex={-1}><MessageCircle size={14} /></button>
            <button tabIndex={-1} className="call"><PhoneIcon size={14} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
