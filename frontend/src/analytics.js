// Engagement tracking for Google Tag Manager / Google Analytics 4.
// Every event is pushed to window.dataLayer; GTM (see index.html) forwards them to GA4.
// The admin console (/admin) is never tracked.

const CONSENT_KEY = 'aia_consent';      // 'granted' | 'denied'
const ATTRIBUTION_KEY = 'aia_attribution';

export const isTrackedPage = () => !window.location.pathname.startsWith('/admin');

/** Push one event to the dataLayer. Parameters must never contain personal data (names, emails, phones, messages). */
export function track(event, params = {}) {
  if (!isTrackedPage()) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...params });
  sendToGA4(event, params);
  if (event === 'generate_lead') reportAdsConversion(params);
  queueSiteEvent(event, params);
}

// ---------- Our own visitor records (admin console analytics) ----------
const VISITOR_KEY = 'studio_visitor_id';

/** Anonymous random id for this browser, shared by the chat widget and the console's visitor records. */
export function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch { return null; }
}

const SKIP_EVENTS = new Set(['visitor_context', 'consent_update', 'engaged_time']);
let eventQueue = [];
let flushTimer = null;

function queueSiteEvent(event, params) {
  if (SKIP_EVENTS.has(event) || typeof window === 'undefined') return;
  eventQueue.push({ event, params, path: window.location.pathname, at: new Date().toISOString() });
  if (eventQueue.length >= 20) flushSiteEvents();
  else if (!flushTimer) flushTimer = setTimeout(flushSiteEvents, 4000);
}

function flushSiteEvents(useBeacon = false) {
  clearTimeout(flushTimer);
  flushTimer = null;
  if (!eventQueue.length) return;
  const visitorId = getVisitorId();
  const body = JSON.stringify({ visitorId, events: eventQueue.splice(0, 50) });
  if (!visitorId) return;
  try {
    if (useBeacon && navigator.sendBeacon) navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }));
    else fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* ignore */ }
}

// Engaged time and scroll depth for the page being viewed (sent with the chat widget's presence heartbeat).
// Time only counts while the tab is visible and the visitor has moved, scrolled, tapped or typed in the last minute.
const page = { path: null, seconds: 0, scroll: 0 };
let lastActivity = Date.now();

function resetPageIfMoved() {
  if (page.path !== window.location.pathname) Object.assign(page, { path: window.location.pathname, seconds: 0, scroll: 0 });
}

export function pageEngagement() {
  resetPageIfMoved();
  return { seconds: page.seconds, scroll: page.scroll };
}

function watchPageEngagement() {
  const mark = () => { lastActivity = Date.now(); };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel']) window.addEventListener(ev, mark, { passive: true });
  setInterval(() => {
    resetPageIfMoved();
    if (document.visibilityState === 'visible' && Date.now() - lastActivity < 60000) page.seconds += 1;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const pct = max <= 0 ? 100 : Math.min(100, Math.round((window.scrollY / max) * 100));
    if (pct > page.scroll) page.scroll = pct;
  }, 1000);
  window.addEventListener('pagehide', () => flushSiteEvents(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSiteEvents(true); });
}

// ---------- Google Analytics 4 ----------
// GA4 is loaded by the "Google tag" in GTM. The live GTM container has no GA4 *event* tags, so the site
// sends its own events straight to GA4 with gtag(). Don't also add GA4 event tags in GTM, or every event counts twice.
const GA4_ID = 'G-WG5Q539F4Q';

function sendToGA4(event, params) {
  if (typeof window.gtag !== 'function') return;
  window.gtag('event', event, { ...params, send_to: GA4_ID });
}

// ---------- Google Ads conversion ----------
// From Google Ads → Goals → Conversions → "Website lead" → Tag setup → "Install the tag yourself":
// the event snippet's send_to value is 'AW-17348865485/<label>'. Paste only the <label> part here.
const ADS_ID = 'AW-17348865485';
const ADS_LEAD_LABEL = 'a3xsCMyW1sMdEM3bytBA'; // "Submit lead form" conversion

function reportAdsConversion(params) {
  if (!ADS_LEAD_LABEL || typeof window.gtag !== 'function') return;
  window.gtag('event', 'conversion', {
    send_to: `${ADS_ID}/${ADS_LEAD_LABEL}`,
    value: 1.0,
    currency: 'INR', // the Google Ads account currency
    lead_source: params.lead_source,
  });
}

// ---------- Consent (Google Consent Mode v2) ----------

export function getConsent() {
  try { return localStorage.getItem(CONSENT_KEY); } catch { return null; }
}

export function setConsent(choice) {
  try { localStorage.setItem(CONSENT_KEY, choice); } catch { /* private mode */ }
  const state = choice === 'granted' ? 'granted' : 'denied';
  window.gtag?.('consent', 'update', {
    analytics_storage: state,
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
  });
  track('consent_update', { consent_choice: choice });
}

// ---------- First-touch attribution (stored with leads so the admin sees where they came from) ----------

function captureAttribution() {
  try {
    if (localStorage.getItem(ATTRIBUTION_KEY)) return;
    const q = new URLSearchParams(window.location.search);
    let referrer = '';
    try {
      const ref = document.referrer && new URL(document.referrer);
      if (ref && ref.hostname !== window.location.hostname) referrer = ref.hostname;
    } catch { /* bad referrer */ }
    const data = {
      source: q.get('utm_source') || (q.get('gclid') ? 'google' : referrer || '(direct)'),
      medium: q.get('utm_medium') || (q.get('gclid') ? 'cpc' : referrer ? 'referral' : '(none)'),
      campaign: q.get('utm_campaign') || '',
      term: q.get('utm_term') || '',
      content: q.get('utm_content') || '',
      referrer,
      landing: window.location.pathname,
      gclid: q.get('gclid') ? 'yes' : '',
      first_seen: new Date().toISOString(),
    };
    localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(data));
  } catch { /* storage blocked */ }
}

export function getAttribution() {
  try { return JSON.parse(localStorage.getItem(ATTRIBUTION_KEY)) || null; } catch { return null; }
}

// ---------- Automatic engagement tracking ----------

const sectionOf = (el) => el.closest('section[id]')?.id || (el.closest('nav, .subnav') ? 'nav' : el.closest('footer') ? 'footer' : el.closest('.chat-panel') ? 'chat' : 'page');
const labelOf = (el) => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);

function onClick(e) {
  const el = e.target.closest('a, button, summary');
  // Cookie banner and form submit buttons have their own events.
  if (!el || el.closest('.consent') || (el.tagName === 'BUTTON' && el.closest('form'))) return;
  const location = sectionOf(el);
  const label = labelOf(el);

  if (el.tagName === 'SUMMARY') {
    // FAQ: the <details> is still closed while the click is handled, so this is an "open".
    if (!el.parentElement.open) track('faq_open', { faq_question: label });
    return;
  }

  const href = el.getAttribute('href') || '';
  if (href.startsWith('mailto:')) return track('contact_email_click', { link_location: location });
  if (href.startsWith('tel:')) return track('contact_phone_click', { link_location: location });
  if (/^https?:/.test(href) && !href.includes(window.location.hostname)) {
    return track('outbound_click', { link_url: href, link_location: location });
  }

  if (el.classList.contains('btn') || el.classList.contains('link-arrow') || el.closest('.subnav-right')) {
    track('cta_click', { cta_text: label, cta_location: location, cta_target: href || 'button' });
  } else if (href.startsWith('#') && location === 'nav') {
    track('nav_click', { nav_item: label, nav_target: href });
  } else if (href.startsWith('#') && location === 'footer') {
    track('footer_click', { footer_item: label, footer_target: href });
  }
}

function watchSections() {
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const id = entry.target.id;
      if (entry.isIntersecting && !seen.has(id)) {
        seen.add(id);
        track('section_view', { section_id: id, sections_seen: seen.size });
      }
    }
  }, { threshold: 0.35 });
  // Sections render after React mounts.
  const observe = () => document.querySelectorAll('section[id]').forEach((s) => io.observe(s));
  requestAnimationFrame(observe);
}

function watchScrollDepth() {
  const marks = [25, 50, 75, 90, 100];
  const hit = new Set();
  let ticking = false;
  const check = () => {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    if (max <= 0) return;
    const pct = Math.round((window.scrollY / max) * 100);
    for (const m of marks) {
      if (pct >= m && !hit.has(m)) { hit.add(m); track('scroll_depth', { percent_scrolled: m }); }
    }
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
}

function watchEngagedTime() {
  // Reports active (visible-tab) time at 30 s, 1, 2, 5 and 10 minutes.
  const marks = [30, 60, 120, 300, 600];
  let active = 0;
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    active += 5;
    if (marks.includes(active)) track('engaged_time', { engaged_seconds: active });
  }, 5000);
}

export function initAnalytics() {
  if (!isTrackedPage()) return;
  captureAttribution();
  const a = getAttribution();
  track('visitor_context', {
    first_touch_source: a?.source,
    first_touch_medium: a?.medium,
    first_touch_campaign: a?.campaign || undefined,
    returning_visitor: Boolean(a && Date.now() - Date.parse(a.first_seen) > 30 * 60 * 1000),
  });
  document.addEventListener('click', onClick, true);
  watchPageEngagement();
  watchSections();
  watchScrollDepth();
  watchEngagedTime();
}
