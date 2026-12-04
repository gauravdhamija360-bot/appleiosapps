import { useState } from 'react';
import { ArrowRight, Clock, ChevronRight, BookOpen, Check } from 'lucide-react';
import { guides, guidePath, GUIDES_UPDATED } from '../guides.js';
import { track } from '../analytics.js';

const updatedLabel = new Date(`${GUIDES_UPDATED}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const anchor = (h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function startQuote(e, appType, source) {
  e.preventDefault();
  track('guide_quote_start', { app_type: appType || '(none)', start_source: source });
  window.dispatchEvent(new CustomEvent('quote-prefill', { detail: { appType } }));
}

function GuideCard({ g, compact }) {
  return (
    <a className={`guide-card${compact ? ' compact' : ''}`} href={guidePath(g)}>
      <span className="guide-emoji" aria-hidden="true">{g.emoji}</span>
      <span className="guide-cat">{g.category}</span>
      <strong>{g.title}</strong>
      {!compact && <p>{g.description}</p>}
      <span className="guide-meta"><Clock size={13} /> {g.readMins} min read <ArrowRight size={15} className="guide-arrow" /></span>
    </a>
  );
}

/** "Free guides" strip shown on the service pages: internal links that help visitors and search engines find the guides. */
export function GuidesTeaser() {
  return (
    <section className="section tight guides-teaser" aria-labelledby="guides-teaser-title">
      <div className="container">
        <div className="guides-teaser-head">
          <div>
            <p className="eyebrow">Free guides</p>
            <h2 className="title" id="guides-teaser-title">Plan your app with confidence.</h2>
          </div>
          <a className="btn hx-btn-ghost guides-all" href="/guides">All guides <ArrowRight size={16} /></a>
        </div>
        <div className="guide-grid">
          {guides.slice(0, 3).map((g) => <GuideCard key={g.slug} g={g} />)}
        </div>
      </div>
    </section>
  );
}

const categories = [...new Set(guides.map((g) => g.category))];

export function GuidesIndex() {
  const [cat, setCat] = useState('All');
  return (
    <>
      <header className="guides-hero">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><ChevronRight size={14} /><span>Guides</span></nav>
          <span className="hx-badge"><BookOpen size={14} /> Free guides · Updated {updatedLabel}</span>
          <h1><span className="hx-display">Plan your <span className="hx-grad">iPhone app</span> the smart way.</span></h1>
          <p className="hx-intro">Straight answers to the questions founders and businesses ask before building an iOS app: what it costs, which technology to choose, how to hire, and how to get through App Store review.</p>
        </div>
      </header>
      <section className="section tight">
        <div className="container">
          <div className="guide-filters" role="group" aria-label="Filter guides by topic">
            {['All', ...categories].map((c) => (
              <button key={c} className={`chip${cat === c ? ' active' : ''}`} aria-pressed={cat === c} onClick={() => { setCat(c); track('guide_filter', { guide_category: c }); }}>{c}</button>
            ))}
          </div>
          <div className="guide-grid">
            {guides.filter((g) => cat === 'All' || g.category === cat).map((g) => <GuideCard key={g.slug} g={g} />)}
          </div>
        </div>
      </section>
    </>
  );
}

function Table({ table }) {
  return (
    <div className="guide-table">
      <table>
        <thead><tr>{table.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

function QuoteBox({ g, source }) {
  return (
    <aside className="guide-cta">
      <div>
        <strong>{g.cta.text}</strong>
        <ul><li><Check size={14} /> Reply within 24 hours</li><li><Check size={14} /> Free, no obligation</li><li><Check size={14} /> NDA on request</li></ul>
      </div>
      <a href="#contact" className="btn hx-btn" onClick={(e) => startQuote(e, g.cta.appType, source)}>Get my free quote <ArrowRight size={17} /></a>
    </aside>
  );
}

export function GuideArticle({ guide: g }) {
  // Same topic first, then the rest, so readers find the next useful guide.
  const others = guides.filter((x) => x.slug !== g.slug);
  const related = [...others.filter((x) => x.category === g.category), ...others.filter((x) => x.category !== g.category)].slice(0, 3);
  return (
    <>
      <header className="guides-hero article">
        <div className="container guide-narrow">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href="/">Home</a><ChevronRight size={14} /><a href="/guides">Guides</a><ChevronRight size={14} /><span>{g.category}</span>
          </nav>
          <span className="hx-badge"><span aria-hidden="true">{g.emoji}</span> {g.category}</span>
          <h1 className="guide-h1">{g.title}</h1>
          <p className="hx-intro">{g.intro}</p>
          <p className="guide-byline"><Clock size={14} /> {g.readMins} min read · Updated {updatedLabel} · By the Apple iOS Apps team</p>
        </div>
      </header>

      <div className="container guide-layout">
        <aside className="guide-toc" aria-label="On this page">
          <strong>On this page</strong>
          <ol>{g.sections.map((s) => <li key={s.h}><a href={`#${anchor(s.h)}`}>{s.h}</a></li>)}<li><a href="#guide-faq">Questions</a></li></ol>
        </aside>
        <article className="guide-body">
          {g.sections.map((s, i) => (
            <section key={s.h} id={anchor(s.h)}>
              <h2>{s.h}</h2>
              {s.p?.map((t, k) => <p key={k}>{t}</p>)}
              {s.list && <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
              {s.table && <Table table={s.table} />}
              {i === 1 && <QuoteBox g={g} source="guide_mid" />}
            </section>
          ))}
          <section id="guide-faq" className="guide-faq">
            <h2>Questions people also ask</h2>
            {g.faqs.map(({ q, a }) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </section>
          <QuoteBox g={g} source="guide_end" />
          <p className="guide-note">Figures in our guides are typical market ranges for planning, not fixed prices. Apple, iPhone, iOS, Swift and App Store are trademarks of Apple Inc. Apple iOS Apps is an independent studio, not affiliated with Apple Inc.</p>
        </article>
      </div>

      <section className="section tight guides-related">
        <div className="container">
          <h2 className="title">More guides</h2>
          <div className="guide-grid">{related.map((x) => <GuideCard key={x.slug} g={x} compact />)}</div>
        </div>
      </section>
    </>
  );
}
