import { useEffect, useRef, useState } from 'react';
import {
  ChevronRight, Check, CheckCircle2, Plus, MessageCircle, ArrowRight,
  LayoutGrid, ShoppingCart, MessagesSquare, BrainCircuit, TreePine, ChartColumn,
} from 'lucide-react';
import {
  brand, platforms, appTypes, aiFeatures, engagements, process, techStack, highlights, faqs, upgrade, upgradeOption,
} from '../data.js';
import { ShopPhone, ChatPhone, SocialPhone, DeliveryPhone } from './PhoneMockups.jsx';
import { Logo } from './Nav.jsx';
import { track } from '../analytics.js';
import { pages, landingPaths } from '../seo.js';

/** Fade elements in as they scroll into view. */
export function Reveal({ children, className = '', delay = 0, as: Tag = 'div', ...rest }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal${visible ? ' in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

export const UPGRADE_PATH = '/ios-27-app-upgrade';

const openChat = () => window.dispatchEvent(new CustomEvent('open-chat'));

/** Quick-start choices in the hero: one tap opens the quote form with the app type already chosen. */
const heroStarts = [
  ['🛍️', 'Shopping app', 'E-commerce & Shopping'],
  ['💬', 'Social / chat app', 'Social Media & Communities'],
  ['🤖', 'AI chatbot app', 'AI Chatbots & Assistants'],
  ['💳', 'Fintech app', 'Fintech & Payments'],
  ['🚀', 'Upgrade my app', upgradeOption],
  ['✨', 'Something else', 'Something else'],
];

function startQuote(e, appType, source) {
  e.preventDefault(); // the form scrolls itself into view
  track('hero_quote_start', { app_type: appType || '(none)', start_source: source });
  window.dispatchEvent(new CustomEvent('quote-prefill', { detail: { appType } }));
}

export function Hero({ page }) {
  const display = page.display || ['Build your', 'iPhone app', 'with us.'];
  return (
    <header className="hx" id="top">
      <div className="hx-bg" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" /><i className="grid" /></div>
      <div className="container hx-inner">
        {/* Not wrapped in <Reveal>: the hero must be visible in the prerendered HTML (fast LCP, SEO). */}
        <div className="hx-copy">
          <span className="hx-badge"><i className="hx-live" /> {page.badge}</span>
          <h1>
            <span className="hx-display">{display[0]} <span className="hx-grad">{display[1]}</span> {display[2]}</span>
            <span className="hx-kw">{page.h1[0]} {page.h1[1]}</span>
          </h1>
          <p className="hx-intro">{page.intro}</p>

          <div className="hx-start">
            <p className="hx-start-label">What do you want to build? <span>Tap one to start your free quote</span></p>
            <div className="hx-chips">
              {heroStarts.map(([emoji, label, value]) => (
                <a key={label} href="#contact" className="hx-chip" onClick={(e) => startQuote(e, value, 'chip')}>
                  <span aria-hidden="true">{emoji}</span> {label}
                </a>
              ))}
            </div>
            <div className="hx-ctas">
              <a href="#contact" className="btn hx-btn" onClick={(e) => startQuote(e, '', 'button')}>Get my free quote <ArrowRight size={18} /></a>
              <button className="btn hx-btn-ghost" onClick={openChat}><MessageCircle size={17} /> Chat with us now</button>
            </div>
          </div>

          <ul className="hx-trust">
            <li><Check size={15} /> Reply within 24 hours</li>
            <li><Check size={15} /> Free, no-obligation quote</li>
            <li><Check size={15} /> NDA on request</li>
            <li><Check size={15} /> You own 100% of the code</li>
          </ul>
        </div>

        <div className="hx-visual" aria-hidden="true">
          <div className="hx-ring" />
          <DeliveryPhone />
          <div className="hx-float f1"><span>✅</span><div><strong>Approved</strong><small>App Store review</small></div></div>
          <div className="hx-float f2"><span>⚡</span><div><strong>Build ready</strong><small>Weekly TestFlight</small></div></div>
          <div className="hx-float f3"><span>📍</span><div><strong>Live Activity</strong><small>ETA on the Lock Screen</small></div></div>
        </div>
      </div>
      <p className="hx-note container">Apple iOS Apps is an independent development studio, not affiliated with Apple Inc.</p>
    </header>
  );
}

/** The three-phone showcase (shopping, AI chat, social) shown right under the hero. */
export function Showcase() {
  return (
    <section className="showcase" aria-label="Examples of apps we build">
      <div className="container center">
        <p className="eyebrow">Shopping · AI chat · Social</p>
        <h2 className="title">Apps your customers will love to open.</h2>
      </div>
      <div className="container">
        <div className="hero-devices" aria-hidden="true">
          <div className="hero-glow" />
          <ShopPhone />
          <ChatPhone />
          <SocialPhone />
        </div>
      </div>
    </section>
  );
}

export function Platforms() {
  return (
    <section className="section tight">
      <div className="container center">
        <Reveal>
          <p className="eyebrow">One studio. Every Apple platform.</p>
          <h2 className="title">Native apps for every screen <br />your customers use.</h2>
        </Reveal>
        <div className="platforms">
          {platforms.map(({ icon: Icon, name, tech }, i) => (
            <Reveal className="platform" key={name} delay={i * 60}>
              <Icon size={44} strokeWidth={1.3} />
              <strong>{name}</strong>
              <span>{tech}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const categories = {
  All: null,
  Commerce: ['E-commerce & Shopping', 'Fintech & Payments', 'On-demand & Delivery', 'Real Estate & Property', 'Travel & Hospitality'],
  'Social & Chat': ['Social Media & Communities', 'Chat & Messaging', 'Streaming & Media', 'Games'],
  AI: ['AI Chatbots & Assistants', 'AI Integrations', 'On-device ML'],
  Lifestyle: ['Health & Fitness', 'Education & E-learning', 'Smart Home & IoT', 'AR & Spatial Computing'],
  Business: ['Enterprise & Productivity', 'Widgets, App Clips & Watch', 'Fintech & Payments'],
};

/** Look of each category tile: icon, short line and three gradient colours. */
const categoryLook = {
  All: { icon: LayoutGrid, line: 'Every kind of app', colors: ['#0a84ff', '#bf5af2', '#ff375f'] },
  Commerce: { icon: ShoppingCart, line: 'Shops, payments & bookings', colors: ['#ff9f0a', '#ff375f', '#ffd60a'] },
  'Social & Chat': { icon: MessagesSquare, line: 'Feeds, chat & media', colors: ['#30d158', '#64d2ff', '#0a84ff'] },
  AI: { icon: BrainCircuit, line: 'Chatbots & smart features', colors: ['#bf5af2', '#5e5ce6', '#64d2ff'] },
  Lifestyle: { icon: TreePine, line: 'Health, learning & home', colors: ['#34c759', '#30b0c7', '#c8e64a'] },
  Business: { icon: ChartColumn, line: 'Enterprise & productivity', colors: ['#0a84ff', '#5e5ce6', '#ffd60a'] },
};

export function AppTypes() {
  const [filter, setFilter] = useState('All');
  const list = categories[filter] ? appTypes.filter((a) => categories[filter].includes(a.title)) : appTypes;
  return (
    <section className="section bg-gray" id="apps">
      <div className="container center">
        <Reveal>
          <p className="eyebrow">Apps we build</p>
          <h2 className="title">Future-ready apps for the next <br />generation of Apple devices.</h2>
          <p className="subtitle">From your first MVP to apps used by millions — here are the kinds of products our developers ship every day.</p>
        </Reveal>
        <div className="cat-tiles" role="tablist" aria-label="Filter apps by category">
          {Object.keys(categories).map((c, i) => {
            const { icon: Icon, line, colors } = categoryLook[c];
            const count = categories[c] ? categories[c].length : appTypes.length;
            return (
              <button
                key={c} role="tab" aria-selected={filter === c}
                className={`cat-tile${filter === c ? ' active' : ''}`}
                style={{ '--c1': colors[0], '--c2': colors[1], '--c3': colors[2], '--d': `${i * -1.7}s` }}
                onClick={() => { setFilter(c); track('app_category_filter', { app_category: c }); }}
              >
                <span className="cat-blob b1" aria-hidden="true" />
                <span className="cat-blob b2" aria-hidden="true" />
                <span className="cat-blob b3" aria-hidden="true" />
                <span className="cat-icon" aria-hidden="true"><Icon size={26} strokeWidth={1.8} /></span>
                <span className="cat-text">
                  <strong>{c}</strong>
                  <span>{line}</span>
                  <em>{count} app types</em>
                </span>
                {filter === c && <span className="cat-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
              </button>
            );
          })}
        </div>
        <div className="grid grid-3" style={{ textAlign: 'left' }}>
          {list.map(({ icon: Icon, title, text, tags, color }, i) => (
            // Plain div, not <Reveal>: these cards must always be visible, including right after a filter change.
            <div className="card card-pop" key={`${filter}-${title}`} style={{ animationDelay: `${(i % 6) * 50}ms` }}>
              <div className="card-icon" style={{ background: color }}><Icon size={26} /></div>
              <h3>{title}</h3>
              <p>{text}</p>
              <div className="tags">{tags.map((t) => <span className="tag" key={t}>{t}</span>)}</div>
            </div>
          ))}
        </div>
        <div className="btn-row">
          <a href="#contact" className="link-arrow">Don’t see your idea? Tell us about it <ChevronRight size={18} /></a>
        </div>
      </div>
    </section>
  );
}

/** "Upgrade to iOS 27 & Apple silicon" service for existing apps. */
export function UpgradeSection() {
  return (
    <section className="section bg-black" id="upgrade">
      <div className="container">
        <div className="ai-hero">
          <Reveal>
            <p className="eyebrow">{upgrade.eyebrow}</p>
            <h2 className="title">{upgrade.title[0]} <br /><span className="gradient-text">{upgrade.title[1]}</span></h2>
            <p className="subtitle" style={{ margin: 0 }}>{upgrade.intro}</p>
            <ul className="ai-list upgrade-why">
              {upgrade.why.map((w) => <li key={w}><CheckCircle2 size={20} /> {w}</li>)}
            </ul>
            <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
              <a href="#contact" className="btn btn-primary">{upgrade.cta}</a>
              <button className="btn btn-secondary" onClick={openChat}>Ask about my app</button>
            </div>
          </Reveal>
          <Reveal delay={150} className="chip-visual" aria-hidden="true">
            <div className="silicon-chip">
              <span className="chip-os">iOS 27</span>
              <span className="chip-sub">Apple silicon ready</span>
            </div>
            <div className="chip-tags"><span>A-series</span><span>M-series</span><span>Swift 6</span></div>
          </Reveal>
        </div>
        <div className="grid grid-2" style={{ marginTop: 80 }}>
          {upgrade.steps.map(({ icon: Icon, title, text }, i) => (
            <Reveal className="dark-card" key={title} delay={(i % 2) * 80}>
              <span className="step-num">STEP {String(i + 1).padStart(2, '0')}</span>
              <h3><Icon size={22} strokeWidth={1.8} /> {title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
        <div className="grid grid-2 upgrade-gains">
          {upgrade.gains.map(({ icon: Icon, title, text }, i) => (
            <Reveal className="gain" key={title} delay={(i % 2) * 80}>
              <Icon size={26} strokeWidth={1.6} />
              <div><h3>{title}</h3><p>{text}</p></div>
            </Reveal>
          ))}
        </div>
        <p className="upgrade-note">
          Apple sets App Store and SDK requirements and can change them at any time. We follow Apple’s announcements and tell you
          what applies to your app in your audit.
        </p>
      </div>
    </section>
  );
}

export function AISection() {
  return (
    <section className="section bg-black" id="ai">
      <div className="container">
        <div className="ai-hero">
          <Reveal>
            <p className="eyebrow">AI & Chatbots</p>
            <h2 className="title">Intelligence, <br /><span className="gradient-text">built right in.</span></h2>
            <p className="subtitle" style={{ margin: 0 }}>
              We integrate large language models, AI chatbots and on-device machine learning into iOS apps —
              securely, with real business results.
            </p>
            <ul className="ai-list">
              <li><CheckCircle2 size={20} /> Customer-support and sales chatbots with human hand-off</li>
              <li><CheckCircle2 size={20} /> LLM features: summaries, smart search, recommendations</li>
              <li><CheckCircle2 size={20} /> Core ML, Vision and Speech for private, offline AI</li>
              <li><CheckCircle2 size={20} /> Secure backends so API keys never ship inside your app</li>
            </ul>
            <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
              <button className="btn btn-primary" onClick={openChat}>Try our AI assistant</button>
              <a href="#contact" className="btn btn-secondary">Add AI to my app</a>
            </div>
          </Reveal>
          <Reveal delay={150}><ChatPhone /></Reveal>
        </div>
        <div className="grid grid-3" style={{ marginTop: 80 }}>
          {aiFeatures.map(({ icon: Icon, title, text }, i) => (
            <Reveal className="dark-card" key={title} delay={(i % 3) * 80}>
              <Icon size={30} strokeWidth={1.6} />
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Engagements() {
  return (
    <section className="section bg-gray" id="hire">
      <div className="container center">
        <Reveal>
          <p className="eyebrow">Dedicated development</p>
          <h2 className="title">Hire the way that <br />fits your project.</h2>
          <p className="subtitle">Dedicated engineers, a complete team, or a fixed-scope build. Every option includes a tailored quote based on your requirements.</p>
        </Reveal>
        <div className="grid grid-3" style={{ marginTop: 50, textAlign: 'left' }}>
          {engagements.map(({ icon: Icon, name, tagline, points, cta, featured }, i) => (
            <Reveal className={`plan${featured ? ' featured' : ''}`} key={name} delay={i * 90}>
              {featured && <span className="badge">Most popular</span>}
              <Icon size={34} strokeWidth={1.5} color="#0071e3" />
              <h3>{name}</h3>
              <p className="tagline">{tagline}</p>
              <div className="price">Custom quote within 24 hours</div>
              <ul>{points.map((p) => <li key={p}><Check size={18} /> {p}</li>)}</ul>
              <a href="#contact" className={`btn ${featured ? 'btn-primary' : 'btn-secondary'}`}>{cta}</a>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Process() {
  return (
    <section className="section" id="process">
      <div className="container">
        <Reveal className="center">
          <p className="eyebrow">How we work</p>
          <h2 className="title">From idea to App Store, <br />in record time.</h2>
          <p className="subtitle">A clear, transparent process with a working build in your hands every single week.</p>
        </Reveal>
        <div className="steps">
          {process.map(({ icon: Icon, title, text }, i) => (
            <Reveal className="step" key={title} delay={(i % 3) * 80}>
              <span className="step-num">STEP {String(i + 1).padStart(2, '0')}</span>
              <h3><Icon size={22} strokeWidth={1.8} /> {title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
        <div className="stats">
          {highlights.map(({ value, label }, i) => (
            <Reveal className="stat" key={label} delay={i * 70}>
              <strong className="gradient-text">{value}</strong>
              <span>{label}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TechStack() {
  const items = [...techStack, ...techStack];
  return (
    <section className="section tight bg-gray">
      <div className="container center">
        <Reveal>
          <p className="eyebrow">Our toolkit</p>
          <h2 className="title">Modern Swift. Proven tools.</h2>
        </Reveal>
      </div>
      <div className="marquee">
        <div className="marquee-track">
          {items.map((t, i) => <span className="pill" key={i}>{t}</span>)}
        </div>
      </div>
    </section>
  );
}

/** Keyword-rich explanation of the service, plus links to the other landing pages. */
export function SeoContent({ page }) {
  const { content } = page;
  return (
    <section className="section" id="about">
      <div className="container">
        <Reveal className="center">
          <p className="eyebrow">{content.eyebrow}</p>
          <h2 className="title">{content.title}</h2>
        </Reveal>
        <div className="grid grid-3 seo-blocks">
          {content.blocks.map(({ h, p }, i) => (
            <Reveal className="card" key={h} delay={i * 70}>
              <h3>{h}</h3>
              <p>{p}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="seo-bullets">
          <ul>{content.bullets.map((b) => <li key={b}><Check size={18} /> {b}</li>)}</ul>
        </Reveal>
        <nav className="explore-links" aria-label="Our services">
          {['/', ...landingPaths].filter((p) => p !== page.path).map((p) => (
            <a key={p} href={p}>{pages[p].nav} <ChevronRight size={16} /></a>
          ))}
        </nav>
      </div>
    </section>
  );
}

export function FAQ({ items = faqs, eyebrow = 'Questions', title = 'Good to know.' }) {
  return (
    <section className="section" id="faq">
      <div className="container">
        <Reveal className="center">
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="title">{title}</h2>
        </Reveal>
        <div className="faq">
          {items.map(({ q, a }) => (
            <details key={q}>
              <summary>{q} <Plus size={22} /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CTABand() {
  return (
    <section className="section bg-black cta-band">
      <div className="container">
        <Reveal>
          <h2 className="headline">Let’s build your app.<br /><span className="gradient-text">Starting today.</span></h2>
          <p className="subtitle" style={{ marginTop: 18 }}>Leave a message and our team will reach out very shortly with ideas, a plan and a quote.</p>
          <div className="btn-row">
            <a href="#contact" className="btn btn-primary">Get a free quote <ArrowRight size={18} /></a>
            <button className="btn btn-secondary" onClick={openChat}>Start a live chat</button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer({ home = '' }) {
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <div className="container">
        <p className="legal">
          Apple, iPhone, iPad, Apple Watch, Mac, Apple TV, Apple Vision Pro, iOS, iPadOS, watchOS, macOS, tvOS, visionOS, Swift,
          SwiftUI, App Store and TestFlight are trademarks of Apple Inc., registered in the U.S. and other countries.
          {` ${brand.name}`} (appleiosapps.com) is an independent app development company. It is not Apple Inc. and is not affiliated with, sponsored by or endorsed by Apple Inc.
        </p>
        <div className="footer-grid">
          <div>
            <h4>Apps We Build</h4>
            <ul>{['E-commerce', 'Social Media', 'Chat & Messaging', 'AI Chatbots', 'Health & Fitness'].map((x) => <li key={x}><a href={`${home}#apps`}>{x}</a></li>)}</ul>
          </div>
          <div>
            <h4>Services</h4>
            <ul>{['Dedicated Developer', 'Dedicated Team', 'Fixed-scope MVP', 'AI Integration', 'App Maintenance'].map((x) => <li key={x}><a href={`${home}#hire`}>{x}</a></li>)}</ul>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>{['/', ...landingPaths].map((p) => <li key={p}><a href={p}>{pages[p].nav}</a></li>)}</ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              <li><a href={`${home}#process`}>Process</a></li>
              <li><a href="/guides">Guides</a></li>
              <li><a href={`${home}#faq`}>FAQ</a></li>
              <li><a href="#contact">Contact</a></li>
              <li><a href="/admin" rel="nofollow">Team login</a></li>
            </ul>
          </div>
          <div>
            <h4>Get in touch</h4>
            <ul>
              <li><a href={`mailto:${brand.email}`}>{brand.email}</a></li>
              {brand.phone && <li><a href={`tel:${brand.phone.replace(/[^+\d]/g, '')}`}>{brand.phone}</a></li>}
              <li>{brand.city}</li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Logo size={16} /> Copyright © <span suppressHydrationWarning>{year}</span> {brand.name}. All rights reserved.</span>
          <span>Privacy Policy · Terms of Use</span>
        </div>
      </div>
    </footer>
  );
}
