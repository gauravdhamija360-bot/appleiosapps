import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { brand } from '../data.js';

export function Logo({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0a84ff" /><stop offset="1" stopColor="#bf5af2" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#lg)" />
      <path d="M20 47 32 17 44 47M24.5 37h15" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const links = [
  ['#apps', 'Apps We Build'],
  ['#ai', 'AI & Chatbots'],
  ['#hire', 'Hire Developers'],
  ['#process', 'Process'],
  ['/guides', 'Guides'],
  ['#contact', 'Contact'],
];

/** `home` is '/' on pages without the homepage sections (guides), so section links go back to the homepage. */
export default function Nav({ home = '' }) {
  const to = (href) => (href.startsWith('#') && href !== '#contact' ? `${home}${href}` : href);
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav className="nav" aria-label="Main">
        <div className="container nav-inner">
          <a href="/" className="nav-brand"><Logo /> {brand.name}</a>
          <ul className={`nav-links${open ? ' open' : ''}`}>
            {links.map(([href, label]) => (
              <li key={href}><a href={to(href)} onClick={() => setOpen(false)}>{label}</a></li>
            ))}
          </ul>
          <button className="nav-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>
      <div className="subnav">
        <div className="container">
          <span className="subnav-title"><i className="hx-live" /> Independent iOS app studio</span>
          <div className="subnav-right">
            <a href={to('#apps')}>Overview</a>
            <a href="/guides">Guides</a>
            <a href="#contact" className="btn hx-btn btn-sm">Get a free quote</a>
          </div>
        </div>
      </div>
    </>
  );
}
