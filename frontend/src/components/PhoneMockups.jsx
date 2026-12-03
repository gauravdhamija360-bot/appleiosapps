import { Home, Search, ShoppingBag, User, MessageCircle, Heart, Sparkles, Bell, Star } from 'lucide-react';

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
