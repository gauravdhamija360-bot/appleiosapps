import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { MessagesSquare, Inbox, LogOut, ArrowUp, UserPlus, XCircle, Bot, RefreshCw, Users, Smartphone, Monitor, Tablet, Send, MapPin, Search, Trash2, X, BarChart3, LayoutDashboard } from 'lucide-react';
import { Logo } from '../components/Nav.jsx';
import { brand } from '../data.js';
import Analytics, { dur, EVENT_NAMES } from './Analytics.jsx';
import Overview from './Overview.jsx';
import { TZ_COUNTRY } from '../tzCountries.js';
import { useLiveRefresh, LiveBadge } from './live.jsx';

const TOKEN_KEY = 'studio_agent_token';
// Present when the console runs inside the Android admin app (see android-admin/).
const nativeApp = () => (typeof window !== 'undefined' ? window.AdminApp : undefined);
const AVAILABLE_KEY = 'studio_agent_available';

/** The signed-in agent's name, read from the login token (display only). */
function agentNameFrom(token) {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).name || 'our team'; } catch { return 'our team'; }
}

/** One-tap questions for a human taking over a chat. */
const quickAsks = (name) => [
  `Hi! I'm ${name.split(' ')[0]} from ${brand.short} 👋 I'm a real person on our team. How can I help you today?`,
  'What kind of app are you planning to build?',
  'What can I assist you with right now?',
  'Do you already have an app, or is this a new idea?',
  'Could you share your email so we can send you a free quote?',
];

/** Emoji flag from a 2-letter country code. */
const flag = (cc) => (cc && /^[A-Z]{2}$/i.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '');

const regionNames = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const TZ_CITY_FIX = { Calcutta: 'Kolkata', Saigon: 'Ho Chi Minh City', Katmandu: 'Kathmandu', Rangoon: 'Yangon', Kiev: 'Kyiv' };

/** Country from the IP location (if installed) or else from the browser time zone. */
function countryOf(x) {
  const cc = String(x?.country_code || TZ_COUNTRY[x?.timezone] || '').toUpperCase();
  if (!cc) return null;
  return { cc, name: x?.country || regionNames?.of(cc) || cc, flag: flag(cc), fromTz: !x?.country_code };
}

/** "🇮🇳 India · Kolkata time", or the full IP location when the database is installed. */
function place(x) {
  if (!x) return '—';
  const parts = [x.city, x.region, x.country].filter(Boolean);
  if (parts.length) return `${flag(x.country_code)} ${parts.join(', ')}${x.postal ? ` ${x.postal}` : ''}`.trim();
  const c = countryOf(x);
  if (c) {
    const city = x.timezone?.split('/').pop().replace(/_/g, ' ');
    return `${c.flag} ${c.name}${city && city !== c.name ? ` · ${TZ_CITY_FIX[city] || city} time` : ''}`;
  }
  return x.timezone ? `🌐 Unknown (${x.timezone})` : '—';
}

const AVATAR_GRADS = [
  ['#8b5cf6', '#ec4899'], ['#2563eb', '#06b6d4'], ['#f59e0b', '#ef4444'], ['#10b981', '#0ea5e9'],
  ['#ec4899', '#f97316'], ['#6366f1', '#a855f7'], ['#14b8a6', '#84cc16'], ['#0ea5e9', '#6366f1'],
];
function Avatar({ v, size = 38 }) {
  const seed = [...String(v.id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const [a, b] = AVATAR_GRADS[seed % AVATAR_GRADS.length];
  const label = (v.name || v.email || v.id).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
  return <span className="vr-avatar" style={{ width: size, height: size, background: `linear-gradient(135deg, ${a}, ${b})`, fontSize: size * 0.36 }}>{label}</span>;
}

/** Channel badge: paid, social, search, referral or direct. */
function sourceKind(a) {
  const src = String(a?.source || '').toLowerCase();
  const med = String(a?.medium || '').toLowerCase();
  if (/cpc|ppc|paid|display|cpm/.test(med) || a?.gclid) return ['paid', '💰 Paid'];
  if (/social/.test(med) || /facebook|instagram|linkedin|t\.co|twitter|x\.com|youtube|reddit|tiktok|pinterest/.test(src)) return ['social', '💬 Social'];
  if (/organic/.test(med) || /google|bing|duckduckgo|yahoo|ecosia|baidu|yandex/.test(src)) return ['search', '🔍 Search'];
  if (/referral/.test(med)) return ['referral', '🔗 Referral'];
  return ['direct', '➡️ Direct'];
}
function SourceBadge({ a }) {
  const [kind, label] = sourceKind(a);
  return <span className={`vr-src ${kind}`} title={sourceLabel(a)}>{label}<small>{a?.source && a.source !== '(direct)' ? a.source.replace(/^www\./, '') : ''}</small></span>;
}

function EngageMeter({ sec }) {
  const s = Number(sec) || 0;
  const tier = s < 5 ? 'cold' : s < 30 ? 'warm' : s < 120 ? 'good' : 'hot';
  return (
    <div className={`vr-meter ${tier}`} title={`${dur(s)} active`}>
      <span><i style={{ width: `${Math.max(4, Math.min(100, (s / 300) * 100))}%` }} /></span>
      <small>{s ? dur(s) : '0s'}</small>
    </div>
  );
}

function StatusBadges({ v, live }) {
  return (
    <span className="vr-badges">
      {live && <span className="vr-badge live"><i className="pulse" /> Live</span>}
      {v.quotes > 0 && <span className="vr-badge lead">🎯 Lead</span>}
      {v.chatted && <span className="vr-badge chat">💬 Chatted</span>}
      {v.visits > 1 && <span className="vr-badge ret">🔁 Returning</span>}
      {v.engaged_sec < 5 && v.page_views <= 1 && !v.quotes && <span className="vr-badge bounce">💤 Bounced</span>}
    </span>
  );
}

/** Colour headline tile used across the console. */
export const GRADS = {
  violet: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
  teal: 'linear-gradient(135deg, #0f766e, #0284c7)',
  pink: 'linear-gradient(135deg, #be185d, #7c3aed)',
  blue: 'linear-gradient(135deg, #1d4ed8, #7c3aed)',
  green: 'linear-gradient(135deg, #047857, #0f766e)',
  amber: 'linear-gradient(135deg, #b45309, #be123c)',
  slate: 'linear-gradient(135deg, #334155, #1e293b)',
  sky: 'linear-gradient(135deg, #0369a1, #4f46e5)',
};
function GradTile({ icon, label, value, sub, spark, grad = 'violet', note, active, onClick, pulse }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`vr-tile${onClick ? ' clickable' : ''}${active ? ' active' : ''}`} style={{ background: GRADS[grad] || grad }} onClick={onClick}>
      <span className="vr-tile-label">{pulse ? <i className="pulse" /> : <span aria-hidden="true">{icon}</span>} {label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
      {spark && <Spark values={spark} />}
      {note && <span className="vr-tile-note">{note}</span>}
    </Tag>
  );
}

/** Tiny trend line for the colour tiles (white on the gradient). */
function Spark({ values }) {
  const w = 120; const h = 36;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - 3 - (v / max) * (h - 6)}`).join(' ');
  return (
    <svg className="vr-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill="rgba(255,255,255,0.18)" />
      <polyline points={pts} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const deviceLine = (x) => [x?.device, x?.browser, x?.os].filter(Boolean).join(' · ');

const ago = (ms) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
};

async function api(path, token, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...options.headers },
  });
  if (res.status === 401) throw Object.assign(new Error('Session expired'), { status: 401 });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed');
  return res.status === 204 ? null : res.json();
}

const time = (d) => new Date(d).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** "google / cpc · spring_sale" style label for where a lead came from. */
function sourceLabel(a) {
  if (!a) return '—';
  const main = [a.source, a.medium].filter(Boolean).join(' / ');
  return a.campaign ? `${main} · ${a.campaign}` : main || '—';
}

/** Rows-per-page choice, remembered per list. */
function usePageSize(key, initial = 25) {
  const [size, setSize] = useState(() => Number(localStorage.getItem(`studio_page_${key}`)) || initial);
  const update = (n) => { setSize(n); localStorage.setItem(`studio_page_${key}`, String(n)); };
  return [size, update];
}

/** Pagination bar: "Showing 1–25 of 240", rows-per-page picker and page buttons. */
function Pager({ total, page, size, onPage, onSize, sizes = [10, 25, 50, 100], noun = 'records', compact }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= Math.min(...sizes) && page === 0) return null;
  const from = total ? page * size + 1 : 0;
  const to = Math.min(total, (page + 1) * size);
  const start = Math.max(0, Math.min(page - 2, pages - 5));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  return (
    <div className={`pager${compact ? ' compact' : ''}`}>
      <span className="pager-info">{from}–{to} of {total.toLocaleString()} {noun}</span>
      <label className="pager-size">
        {!compact && 'Rows per page'}
        <select value={size} onChange={(e) => { onSize(Number(e.target.value)); onPage(0); }} aria-label="Rows per page">
          {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <div className="pager-nav">
        <button onClick={() => onPage(0)} disabled={page === 0} aria-label="First page">«</button>
        <button onClick={() => onPage(page - 1)} disabled={page === 0} aria-label="Previous page">‹</button>
        {!compact && nums.map((n) => <button key={n} className={n === page ? 'active' : ''} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}>{n + 1}</button>)}
        {compact && <span className="pager-of">{page + 1}/{pages}</span>}
        <button onClick={() => onPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page">›</button>
        <button onClick={() => onPage(pages - 1)} disabled={page >= pages - 1} aria-label="Last page">»</button>
      </div>
    </div>
  );
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, app: Boolean(nativeApp()) }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || 'Login failed');
    localStorage.setItem(TOKEN_KEY, data.token);
    try { nativeApp()?.onToken(data.token, data.agent?.name || ''); } catch { /* not in the app */ }
    onLogin(data.token);
  };
  return (
    <div className="login">
      <form onSubmit={submit}>
        <Logo size={44} />
        <h1>Agent console</h1>
        <p style={{ margin: 0, color: 'var(--ink-2)' }}>Sign in to answer live chats and manage quote requests.</p>
        <div className="field"><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></div>
        <div className="field"><label>Password</label>
          <div className="pw-wrap">
            <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? '🙈' : '👁️'}</button>
          </div>
        </div>
        {error && <div className="form-alert error">{error}</div>}
        <button className="btn btn-primary login-go" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {!nativeApp() && <a href="/" style={{ textAlign: 'center', fontSize: 14 }}>← Back to website</a>}
        {nativeApp() && <small className="login-note">🔔 After signing in you'll get alerts for visitors, chats and leads, even when the app is closed.</small>}
      </form>
    </div>
  );
}

function Chats({ token, socket, focusId, agentName, onlineSessions }) {
  const [filter, setFilter] = useState('open');
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  useEffect(() => {
    try { nativeApp()?.onView?.('chats', activeId || ''); } catch { /* not in the app */ }
    return () => { try { nativeApp()?.onView?.('', ''); } catch { /* not in the app */ } };
  }, [activeId]);
  const inboxRef = useRef(null);
  // On a phone the open conversation takes the whole panel; bring it into view.
  useEffect(() => {
    if (activeId && window.matchMedia('(max-width: 900px)').matches) inboxRef.current?.scrollIntoView({ block: 'start' });
  }, [activeId]);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [visitorTyping, setVisitorTyping] = useState(false);
  const [chatPage, setChatPage] = useState(0);
  const [chatSize, setChatSize] = usePageSize('chats', 25);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // { visitor_name, visitor_email, visitor_phone } while editing contact details
  const bodyRef = useRef(null);
  const activeRef = useRef(null);
  activeRef.current = activeId;

  const load = useCallback(() => api(`/admin/chats?status=${filter}`, token).then(setSessions), [filter, token]);
  useEffect(() => { load(); }, [load]);
  const [chatsAt] = useLiveRefresh(load, { socket, events: ['chat:new', 'contact:captured'], interval: 20000 });

  // Opened from the Live visitors tab.
  useEffect(() => {
    if (!focusId?.id) return;
    const status = focusId.status === 'closed' ? 'closed' : 'open';
    setFilter(status);
    setActiveId(focusId.id);
    api(`/admin/chats?status=${status}`, token).then(setSessions);
  }, [focusId, token]);

  useEffect(() => {
    if (!socket) return;
    const onUpdate = (s) => setSessions((prev) => {
      const rest = prev.filter((x) => x.id !== s.id);
      if (s.status !== filter) return rest;
      return [s, ...rest].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    });
    const onMessage = (m) => { if (m.session_id === activeRef.current) setMessages((p) => (p.some((x) => x.id === m.id) ? p : [...p, m])); };
    const onTyping = (t) => { if (t.sessionId === activeRef.current && t.from === 'visitor') setVisitorTyping(t.typing); };
    const onWaiting = () => {
      if (window.Notification?.permission === 'granted') new window.Notification('A visitor is asking for a human');
    };
    const onDeleted = ({ id }) => setSessions((p) => p.filter((x) => x.id !== id));
    socket.on('session:deleted', onDeleted);
    socket.on('session:update', onUpdate);
    socket.on('message', onMessage);
    socket.on('typing', onTyping);
    socket.on('session:waiting', onWaiting);
    return () => { socket.off('session:deleted', onDeleted); socket.off('session:update', onUpdate); socket.off('message', onMessage); socket.off('typing', onTyping); socket.off('session:waiting', onWaiting); };
  }, [socket, filter]);

  useEffect(() => {
    if (!activeId) return;
    setEditing(null);
    setVisitorTyping(false);
    api(`/admin/chats/${activeId}/messages`, token).then(setMessages);
    socket?.emit('agent:watch', { sessionId: activeId });
  }, [activeId, token, socket]);

  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }); }, [messages, visitorTyping]);

  const active = sessions.find((s) => s.id === activeId);
  const term = search.trim().toLowerCase();
  const shown = term
    ? sessions.filter((s) => [s.visitor_name, s.visitor_email, s.visitor_phone, s.last_message, s.timezone, countryOf(s)?.name].some((x) => String(x || '').toLowerCase().includes(term)))
    : sessions;
  const saveContact = async () => {
    const updated = await api(`/admin/chats/${active.id}`, token, { method: 'PATCH', body: JSON.stringify(editing) });
    setSessions((p) => p.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
    setEditing(null);
  };
  const transcriptText = () => [
    `Chat with ${active.visitor_name || 'visitor'} · ${active.visitor_email || 'no email'} · ${active.visitor_phone || 'no phone'}`,
    `Started ${new Date(active.created_at).toLocaleString()} · ${place(active)}`,
    '',
    ...messages.map((m) => `[${new Date(m.created_at).toLocaleString()}] ${m.sender === 'visitor' ? (active.visitor_name || 'Visitor') : m.sender === 'bot' ? 'AI assistant' : m.sender === 'system' ? 'System' : m.agent_name}: ${m.body}`),
  ].join('\n');
  const downloadTranscript = () => {
    if (nativeApp()) { nativeApp().shareText(transcriptText(), `Chat with ${active.visitor_name || 'visitor'}`); return; }
    const url = URL.createObjectURL(new Blob([transcriptText()], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `chat-${(active.visitor_name || active.id.slice(0, 8)).replace(/\W+/g, '-')}.txt` });
    a.click(); URL.revokeObjectURL(url);
  };
  const send = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    socket.emit('agent:message', { sessionId: activeId, body: draft.trim() });
    setDraft('');
  };
  const emit = (event) => socket.emit(event, { sessionId: activeId });

  return (
    <div className={`inbox${active ? ' has-active' : ''}`} ref={inboxRef}>
      <div className="inbox-list">
        <div className="ci-head"><strong>Conversations</strong><LiveBadge at={chatsAt} /></div>
        <div className="ci-search"><Search size={14} /><input placeholder="Search name, email, phone, message…" value={search} onChange={(e) => { setSearch(e.target.value); setChatPage(0); }} /></div>
        <div className="inbox-filter">
          {['open', 'closed'].map((f) => <button key={f} className={`chip${filter === f ? ' active' : ''}`} onClick={() => { setFilter(f); setChatPage(0); }}>{f === 'open' ? 'Open' : 'Closed'}</button>)}
          <button className="chip" onClick={load} aria-label="Refresh" style={{ marginLeft: 'auto' }}><RefreshCw size={14} /></button>
        </div>
        {shown.length === 0 && <div className="empty" style={{ height: 200 }}>{term ? 'No chats match your search.' : `No ${filter} conversations yet.`}</div>}
        {shown.slice(chatPage * chatSize, (chatPage + 1) * chatSize).map((s) => (
          <div key={s.id} className={`inbox-item ci${s.id === activeId ? ' active' : ''}${s.mode === 'waiting' ? ' waiting' : ''}`} onClick={() => setActiveId(s.id)}>
            <Avatar v={{ id: s.visitor_id || s.id, name: s.visitor_name || s.visitor_email }} size={40} />
            <div className="ci-main">
              <div className="row">
                <strong>{s.visitor_name || s.visitor_email || `Visitor ${s.id.slice(0, 5)}`}</strong>
                <small>{time(s.updated_at)}</small>
              </div>
              <p>{s.last_message}</p>
              {(s.visitor_email || s.visitor_phone) && (
                <div className="ci-contact">{s.visitor_email && <span>✉️ {s.visitor_email}</span>}{s.visitor_phone && <span>📞 {s.visitor_phone}</span>}</div>
              )}
              <div className="row">
                <span className="ci-meta">{countryOf(s)?.flag || '🌐'} {onlineSessions?.has(s.id) ? <b className="ci-on"><i className="pulse" /> On site</b> : countryOf(s)?.name || ''}</span>
                <span className="ci-right">
                  <span className={`mode ${s.mode}`}>{s.mode === 'bot' ? '🤖 AI' : s.mode === 'waiting' ? '🙋 Needs human' : `👤 ${s.agent_name || 'Agent'}`}</span>
                  {s.visitor_messages > 0 && <span className="ci-n" title="Messages from the visitor">{s.visitor_messages}✉</span>}
                  {s.unread_count > 0 && s.id !== activeId && <span className="count">{s.unread_count}</span>}
                </span>
              </div>
            </div>
          </div>
        ))}
        <Pager compact total={shown.length} page={Math.min(chatPage, Math.max(0, Math.ceil(shown.length / chatSize) - 1))} size={chatSize} onPage={setChatPage} onSize={setChatSize} noun="chats" />
      </div>
      <div className="convo">
        {!active ? (
          <div className="empty cv-empty"><div><span className="cv-empty-icon">💬</span><strong>Select a conversation</strong><br />The AI assistant answers visitors until you join.</div></div>
        ) : (
          <>
            <div className="convo-head cv-hero">
              <button type="button" className="cv-back" onClick={() => setActiveId(null)}>← Chats</button>
              <Avatar v={{ id: active.visitor_id || active.id, name: active.visitor_name || active.visitor_email }} size={48} />
              <div className="cv-who">
                <strong>{active.visitor_name || 'Anonymous visitor'} <span className={`mode ${active.mode}`}>{active.mode === 'bot' ? '🤖 AI is replying' : active.mode === 'waiting' ? '🙋 Wants a human' : `👤 ${active.agent_name || 'Team'} is chatting`}</span></strong>
                <span>{place(active)}</span>
                {editing ? (
                  <span className="cv-edit">
                    <input placeholder="Name" value={editing.visitor_name || ''} onChange={(e) => setEditing({ ...editing, visitor_name: e.target.value })} />
                    <input placeholder="Email" value={editing.visitor_email || ''} onChange={(e) => setEditing({ ...editing, visitor_email: e.target.value })} />
                    <input placeholder="Phone" value={editing.visitor_phone || ''} onChange={(e) => setEditing({ ...editing, visitor_phone: e.target.value })} />
                    <button type="button" onClick={saveContact}>Save</button>
                    <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
                  </span>
                ) : (
                  <span className="cv-contact">
                    {active.visitor_email ? <a href={`mailto:${active.visitor_email}`}>✉️ {active.visitor_email}</a> : <span className="missing">✉️ No email yet</span>}
                    {active.visitor_phone ? <a href={`tel:${active.visitor_phone.replace(/[^+\d]/g, '')}`}>📞 {active.visitor_phone}</a> : <span className="missing">📞 No phone yet</span>}
                    <button type="button" onClick={() => setEditing({ visitor_name: active.visitor_name || '', visitor_email: active.visitor_email || '', visitor_phone: active.visitor_phone || '' })}>Edit</button>
                  </span>
                )}
                <span className="cv-facts">
                  <SourceBadge a={active.attribution} />
                  {deviceLine(active) && <span className="cv-fact"><DeviceIcon d={active.device} /> {deviceLine(active)}</span>}
                  {active.ip && <span className="cv-fact">IP {active.ip}</span>}
                  <span className="cv-fact">Started {time(active.created_at)}</span>
                </span>
              </div>
              <span className="spacer" />
              {active.mode !== 'agent' && active.status === 'open' && <button className="btn btn-primary btn-sm" onClick={() => emit('agent:join')}><UserPlus size={14} /> Join chat</button>}
              {active.mode === 'agent' && <button className="btn btn-secondary btn-sm" onClick={() => emit('agent:handback')}><Bot size={14} /> Hand back to AI</button>}
              {active.status === 'open' && <button className="btn btn-sm" style={{ background: '#f2f2f7' }} onClick={() => emit('agent:close')}><XCircle size={14} /> Close</button>}
              <button className="btn btn-sm" title="Copy the full conversation" onClick={() => navigator.clipboard?.writeText(transcriptText())}>Copy</button>
              <button className="btn btn-sm" title="Download the full conversation as a text file" onClick={downloadTranscript}>Download</button>
              <button className="btn btn-sm" style={{ background: '#fff0f0', color: '#d70015' }} onClick={async () => {
                if (!window.confirm('Delete this conversation permanently? This cannot be undone.')) return;
                await api(`/admin/chats/${active.id}`, token, { method: 'DELETE' }).catch(() => {});
                setSessions((p) => p.filter((x) => x.id !== active.id)); setActiveId(null);
              }}><Trash2 size={14} /> Delete</button>
            </div>
            <div className="chat-body" ref={bodyRef}>
              {messages.map((m, i) => (
                <div key={m.id} style={{ display: 'contents' }}>
                  {(i === 0 || new Date(m.created_at).toDateString() !== new Date(messages[i - 1].created_at).toDateString()) && (
                    <div className="cv-day"><span>{new Date(m.created_at).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
                  )}
                  {m.sender !== 'system' && <div className={`msg-meta${m.sender === 'visitor' ? '' : ' right'}`}>{m.sender === 'visitor' ? (active.visitor_name || 'Visitor') : m.sender === 'bot' ? 'AI assistant' : m.agent_name} · {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                  {/* In the console, team/AI messages sit on the right, visitor on the left. */}
                  <div className={`msg ${m.sender === 'visitor' ? 'agent' : m.sender === 'system' ? 'system' : 'visitor'} by-${m.sender}`}>{m.body}</div>
                </div>
              ))}
              {visitorTyping && <div className="typing"><i /><i /><i /></div>}
            </div>
            {active.status === 'open' && (
              <div className="quick-asks">
                {quickAsks(agentName).map((q) => <button key={q} type="button" title={q} onClick={() => setDraft(q)}>{q.length > 42 ? `${q.slice(0, 40)}…` : q}</button>)}
              </div>
            )}
            <form className="chat-input" onSubmit={send}>
              <textarea rows={1} value={draft} placeholder={active.mode === 'agent' ? 'Reply to the visitor…' : 'Type to join and reply…'}
                onChange={(e) => { setDraft(e.target.value); socket.emit('agent:typing', { sessionId: activeId, typing: true }); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }} />
              <button className="send-btn" disabled={!draft.trim()} aria-label="Send"><ArrowUp size={20} /></button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function chatBadge(v) {
  if (!v.chat) return <small>Browsing</small>;
  if (v.chat.status === 'closed') return <span className="mode">Chat closed</span>;
  if (v.chat.mode === 'bot') return <span className="mode bot">Chatting with AI</span>;
  if (v.chat.mode === 'waiting') return <span className="mode waiting">Asked for a human</span>;
  return <span className="mode agent">With {v.chat.agent_name || 'team'}</span>;
}

const DeviceIcon = ({ d }) => (d === 'mobile' ? <Smartphone size={15} /> : d === 'tablet' ? <Tablet size={15} /> : <Monitor size={15} />);

function Visitors({ socket, visitors, agentName, onOpenChat }) {
  const [inviting, setInviting] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);

  const startInvite = (v) => { setInviting(v.id); setError(''); setDraft(quickAsks(agentName)[0]); };
  const sendInvite = (v) => {
    socket.emit('agent:invite', { visitorId: v.id, body: draft }, (res) => {
      if (res?.error) return setError(res.error);
      setInviting(null);
      onOpenChat(res.sessionId);
    });
  };
  const [livePage, setLivePage] = useState(0);
  const [liveSize, setLiveSize] = usePageSize('live', 25);
  const lastPage = Math.max(0, Math.ceil(visitors.length / liveSize) - 1);
  const shownPage = Math.min(livePage, lastPage);

  const count = (fn) => visitors.filter(fn).length;
  const devices = ['mobile', 'desktop', 'tablet'].map((d) => ({ d, n: count((v) => v.device === d) }));
  const topPages = Object.entries(visitors.reduce((m, v) => { const k = v.title?.split(' | ')[0] || v.pagePath || v.path; m[k] = (m[k] || 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 4);
  const DEV_COLORS = { mobile: '#257de0', desktop: '#f47230', tablet: '#00b894' };

  return (
    <div className="live">
      <div className="live-hero">
        <div className="live-count">
          <span><i className="pulse" /> On the site right now · live</span>
          <strong>{visitors.length}</strong>
          <small>{count((v) => v.visible)} looking at it now · {count((v) => !v.visible)} in a background tab</small>
        </div>
        <div className="live-block">
          <span className="live-label">📲 Devices</span>
          {visitors.length ? (
            <>
              <div className="live-seg">{devices.filter((x) => x.n).map((x) => <i key={x.d} style={{ flexGrow: x.n, background: DEV_COLORS[x.d] }} title={`${x.d}: ${x.n}`} />)}</div>
              <div className="an-legend">{devices.map((x) => <span key={x.d}><i style={{ background: DEV_COLORS[x.d] }} />{x.d[0].toUpperCase() + x.d.slice(1)} · {x.n}</span>)}</div>
            </>
          ) : <small className="muted">—</small>}
        </div>
        <div className="live-block live-chat-tile">
          <span className="live-label">💬 Chat right now</span>
          <div className="live-chips">
            <span className="mode bot">{count((v) => v.chat?.mode === 'bot' && v.chat?.status === 'open')} with AI</span>
            <span className="mode waiting">{count((v) => v.chat?.mode === 'waiting')} want a human</span>
            <span className="mode agent">{count((v) => v.chat?.mode === 'agent')} with the team</span>
          </div>
        </div>
        <div className="live-block">
          <span className="live-label">🔥 Top pages right now</span>
          {topPages.length ? <ol className="live-top">{topPages.map(([t, n]) => <li key={t}><span>{t}</span><strong>{n}</strong></li>)}</ol> : <small className="muted">—</small>}
        </div>
      </div>

      {visitors.length === 0 ? (
        <div className="live-empty"><Users size={36} /><strong>Nobody is on the website right now</strong><span>Visitors appear here within a few seconds of opening any page.</span></div>
      ) : (
        <>
        <div className="live-grid">
          {visitors.slice(shownPage * liveSize, (shownPage + 1) * liveSize).map((v) => (
            <article key={v.id} className={`live-card${v.chat?.mode === 'waiting' ? ' needs' : ''}${v.visible ? '' : ' idle'}`}>
              <header>
                <span className="live-av"><Avatar v={{ id: v.id, name: v.chat?.visitor_name || v.chat?.visitor_email }} size={42} /><span className={`live-dev ${v.device}`}><DeviceIcon d={v.device} /></span></span>
                <div className="live-who">
                  <strong>{v.chat?.visitor_name || v.chat?.visitor_email || `Visitor ${v.id.slice(0, 5)}`}</strong>
                  <small><i className={v.visible ? 'pulse' : 'dot-idle'} />{v.visible ? 'Active now' : 'Background tab'} · {ago(v.firstSeen)} on site</small>
                </div>
                {chatBadge(v)}
              </header>
              <div className="live-page">
                <small>Viewing</small>
                <strong title={v.title}>{v.title?.split(' | ')[0] || v.path}</strong>
                <span>{v.path}</span>
                <div className="live-meter" title={`Scrolled ${v.scroll || 0}% of this page`}><i style={{ width: `${Math.max(2, v.scroll || 0)}%` }} /></div>
                <small className="muted">{v.engagedSeconds ? `${ago(Date.now() - v.engagedSeconds * 1000)} active on this page` : 'Just arrived'} · scrolled {v.scroll || 0}%</small>
              </div>
              {v.pages.length > 1 && (
                <div className="live-journey" title="Pages this visit, in order">
                  {v.pages.slice(-5).map((pg, i, arr) => <span key={i} className={i === arr.length - 1 ? 'now' : ''}>{pg === '/' ? 'Home' : pg.replace(/^\//, '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bIos\b/g, 'iOS')}</span>)}
                </div>
              )}
              <dl className="live-facts">
                <div><dt>Location</dt><dd>{place(v)}</dd></div>
                <div><dt>Source</dt><dd><SourceBadge a={v.attribution || { source: (v.source || '').split(' / ')[0], medium: (v.source || '').split(' / ')[1] }} /></dd></div>
                <div><dt>Device</dt><dd>{[v.browser, v.os].filter(Boolean).join(' · ') || '—'}</dd></div>
                <div><dt>IP</dt><dd>{v.ip || '—'}</dd></div>
              </dl>
              <footer>
                {inviting === v.id ? (
                  <div className="invite-box">
                    <textarea rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <div className="quick-asks" style={{ padding: 0 }}>
                      {quickAsks(agentName).slice(1).map((q) => <button key={q} type="button" onClick={() => setDraft(q)}>{q.length > 34 ? `${q.slice(0, 32)}…` : q}</button>)}
                    </div>
                    {error && <small style={{ color: '#d70015' }}>{error}</small>}
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-primary btn-sm" disabled={!draft.trim()} onClick={() => sendInvite(v)}><Send size={13} /> Send as {agentName.split(' ')[0]}</button>
                      <button className="btn btn-sm" style={{ background: '#f2f2f7' }} onClick={() => setInviting(null)}>Cancel</button>
                    </div>
                  </div>
                ) : v.chat && v.chat.status === 'open' ? (
                  <div className="live-actions">
                    <button className="btn btn-primary btn-sm" onClick={() => onOpenChat(v.chat.id)}><MessagesSquare size={13} /> Open chat</button>
                    {v.invitePending && <small className="invite-wait">⏳ Invite waiting. They'll see it when they {v.visible ? 'load the next page' : 'return to the tab'}.</small>}
                  </div>
                ) : (
                  <button className="btn btn-secondary btn-sm" onClick={() => startInvite(v)}><UserPlus size={13} /> Start chat as a human</button>
                )}
              </footer>
            </article>
          ))}
        </div>
        <Pager total={visitors.length} page={shownPage} size={liveSize} onPage={setLivePage} onSize={setLiveSize} sizes={[10, 25, 50, 100]} noun="visitors on site" />
        </>
      )}
    </div>
  );
}

/** World map of where visitors came from (needs the optional IP location database). Leaflet loads only in the console. */
function VisitorMap({ token }) {
  const ref = useRef(null);
  const [points, setPoints] = useState(null);
  useEffect(() => { api('/admin/visitors/map', token).then(setPoints).catch(() => setPoints([])); }, [token]);
  useEffect(() => {
    if (!points || !ref.current) return;
    let map;
    let cancelled = false;
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([{ default: L }]) => {
      if (cancelled) return;
      map = L.map(ref.current, { worldCopyJump: true, scrollWheelZoom: false }).setView([25, 10], 2);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 12, attribution: '© OpenStreetMap contributors' }).addTo(map);
      const max = Math.max(1, ...points.map((p) => p.visitors));
      for (const p of points) {
        L.circleMarker([p.lat, p.lon], { radius: 5 + 14 * Math.sqrt(p.visitors / max), color: '#0071e3', weight: 1, fillColor: '#0071e3', fillOpacity: 0.45 })
          .bindTooltip(`${[p.city, p.region, p.country].filter(Boolean).join(', ')} — ${p.visitors} visitor${p.visitors === 1 ? '' : 's'}`)
          .addTo(map);
      }
      if (points.length) map.fitBounds(points.map((p) => [p.lat, p.lon]), { maxZoom: 5, padding: [30, 30] });
    });
    return () => { cancelled = true; map?.remove(); };
  }, [points]);
  // Without the optional IP location database there are no coordinates, so the map stays hidden.
  if (!points || points.length === 0) return null;
  return (
    <div className="visitor-map">
      <div ref={ref} className="visitor-map-canvas" />
    </div>
  );
}

/** Page views and actions merged, newest first. */
const timeline = (d) => [...d.pageviews.map((p) => ({ kind: 'page', at: p.created_at, p })), ...d.events.map((e) => ({ kind: 'event', at: e.created_at, e }))]
  .sort((a, b) => new Date(b.at) - new Date(a.at));

/** The useful detail of an action, e.g. which button or FAQ. */
function eventDetail(e) {
  const p = e.params || {};
  return p.cta_text || p.nav_item || p.footer_item || p.faq_question || p.section_id || p.link_url || p.quick_reply || p.category || p.app_category || p.lead_source || '';
}

function VisitorDetail({ token, socket, id, onClose, onDeleted, onOpenChat, live }) {
  const [data, setData] = useState(null);
  const [tlPage, setTlPage] = useState(0);
  const [tlSize, setTlSize] = usePageSize('timeline', 25);
  useEffect(() => setTlPage(0), [id]);
  useEffect(() => { setData(null); api(`/admin/visitors/${id}`, token).then(setData); }, [id, token]);
  useLiveRefresh(() => api(`/admin/visitors/${id}`, token).then(setData), { socket, events: ['records:changed', 'contact:captured', 'chat:new'], interval: 15000 });
  const remove = async () => {
    const withChats = data?.chats.length > 0 && window.confirm(`Also delete this visitor's ${data.chats.length} chat conversation(s)? Press Cancel to keep the chats.`);
    if (!window.confirm('Delete this visitor record and page history permanently? This cannot be undone.')) return;
    await api(`/admin/visitors/${id}${withChats ? '?chats=1' : ''}`, token, { method: 'DELETE' });
    onDeleted(id);
  };
  const v = data?.visitor;
  const row = (label, value) => value ? <><dt>{label}</dt><dd>{value}</dd></> : null;
  return (
    <div className="visitor-detail">
      <div className="vd-hero">
        <div className="vd-top">
          <span className="spacer" />
          <button className="btn btn-sm vd-del" onClick={remove} disabled={!v}><Trash2 size={14} /> Delete</button>
          <button className="icon-btn vd-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {v ? (
          <>
            <div className="vd-id">
              <Avatar v={{ ...v, name: data.chats.find((c) => c.visitor_name)?.visitor_name }} size={56} />
              <div>
                <strong>{data.chats.find((c) => c.visitor_name)?.visitor_name || `Visitor ${v.id.slice(0, 8)}`}</strong>
                <span>{place(v)}</span>
              </div>
            </div>
            <StatusBadges v={{ ...v, quotes: data.quotes?.length || 0, chatted: data.chats.some((c) => c.messages > 0) }} live={live} />
            <div className="vd-stats">
              <div><b>{v.visits}</b><small>Visits</small></div>
              <div><b>{v.page_views}</b><small>Pages</small></div>
              <div><b>{dur(v.engaged_sec || 0)}</b><small>Engaged</small></div>
              <div><b>{data.pageviews.length ? Math.round(data.pageviews.reduce((a, p) => a + (p.max_scroll || 0), 0) / data.pageviews.length) : 0}%</b><small>Avg scroll</small></div>
            </div>
          </>
        ) : <div className="vd-loading">Loading…</div>}
      </div>
      {v && (
        <div className="visitor-detail-body">
          <dl>
            {row('Location', place(v))}
            {row('Coordinates', v.lat != null ? `${v.lat.toFixed(3)}, ${v.lon.toFixed(3)} (approx.)` : null)}
            {row('IP address', v.ip)}
            {row('Device', deviceLine(v))}
            {row('Screen', v.screen)}
            {row('Language', v.language)}
            {row('Time zone', v.timezone)}
            {row('Source', sourceLabel(v.attribution))}
            {row('Referrer', v.attribution?.referrer)}
            {row('Landing page', v.landing)}
            {row('First seen', time(v.first_seen))}
            {row('Last seen', time(v.last_seen))}
            {row('Visits', String(v.visits))}
            {row('Page views', String(v.page_views))}
            {row('Engaged time', dur(v.engaged_sec || 0))}
            {row('Browser', v.user_agent)}
          </dl>
          <h4>Chats ({data.chats.length})</h4>
          {data.chats.length === 0 && <p className="muted">No chats.</p>}
          {data.chats.map((c) => (
            <div key={c.id} className="detail-chat">
              <div><strong>{c.visitor_name || c.visitor_email || 'Chat'}</strong> <small>{time(c.created_at)} · {c.messages} messages · {c.status}</small><br /><small>{c.last_message}</small></div>
              <button className="btn btn-secondary btn-sm" onClick={() => onOpenChat(c.id, c.status)}>Open</button>
            </div>
          ))}
          {data.quotes?.length > 0 && (
            <>
              <h4>Quote requests ({data.quotes.length})</h4>
              {data.quotes.map((q) => (
                <div key={q.id} className="detail-chat">
                  <div><strong>{q.name}</strong> <small>{time(q.created_at)} · {q.status}</small><br /><small>{q.email} · {q.app_type}</small></div>
                </div>
              ))}
            </>
          )}
          <h4>Activity timeline</h4>
          <ol className="timeline">
            {timeline(data).slice(tlPage * tlSize, (tlPage + 1) * tlSize)
              .map((x, i) => x.kind === 'page' ? (
                <li key={i} className="tl-page">
                  <span>Opened <strong>{x.p.title?.split(' | ')[0] || x.p.path}</strong></span>
                  <small>{time(x.at)} · {x.p.path} · {dur(x.p.duration_sec)} active · scrolled {x.p.max_scroll}%</small>
                </li>
              ) : (
                <li key={i} className="tl-event">
                  <span>{EVENT_NAMES[x.e.event] || x.e.event.replace(/_/g, ' ')}{eventDetail(x.e) && <> — <em>{eventDetail(x.e)}</em></>}</span>
                  <small>{time(x.at)} · {x.e.path}</small>
                </li>
              ))}
          </ol>
          <Pager compact total={timeline(data).length} page={tlPage} size={tlSize} onPage={setTlPage} onSize={setTlSize} noun="entries" />
        </div>
      )}
    </div>
  );
}

const SEGMENT_CHIPS = [
  ['', 'All visitors', 'total'],
  ['leads', '🎯 Leads', 'leads'],
  ['chatted', '💬 Chatted', 'chatted'],
  ['returning', '🔁 Returning', 'returning'],
  ['engaged', '⚡ Engaged 30s+', 'engaged'],
  ['bounced', '💤 Bounced', 'bounced'],
];
const DEVICE_LOOK = { mobile: ['📱 Mobile', '#257de0'], desktop: ['💻 Desktop', '#f47230'], tablet: ['📟 Tablet', '#00b894'] };

function RecordsSummary({ sum, onCountry, country }) {
  if (!sum) return <div className="vr-tiles loading" />;
  const t = sum.trend || [];
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  // Group the time zones we have seen into countries.
  const byCountry = {};
  for (const z of sum.zones || []) {
    const c = countryOf(z);
    const key = c?.cc || '??';
    byCountry[key] ||= { cc: key, name: c?.name || 'Unknown', flag: c?.flag || '🌐', n: 0, zones: [] };
    byCountry[key].n += z.n;
    if (z.timezone) byCountry[key].zones.push(z.timezone);
  }
  const countries = Object.values(byCountry).sort((a, b) => b.n - a.n).slice(0, 8);
  const topN = Math.max(1, ...countries.map((c) => c.n));
  const devTotal = Object.values(sum.devices || {}).reduce((a, b) => a + b, 0);
  const tiles = [
    { label: 'Total visitors', value: sum.total.toLocaleString(), sub: `+${sum.new_today} new today`, spark: t.map((d) => d.visitors), grad: 'linear-gradient(135deg, #7c3aed, #4f46e5)', icon: '👥' },
    { label: 'Returning visitors', value: sum.returning.toLocaleString(), sub: `${pct(sum.returning, sum.total)}% came back`, spark: t.map((d) => d.returning), grad: 'linear-gradient(135deg, #0f766e, #0284c7)', icon: '🔁' },
    { label: 'Avg. engaged time', value: dur(sum.avg_engaged), sub: `${sum.engaged.toLocaleString()} engaged 30s+`, spark: t.map((d) => d.engaged), grad: 'linear-gradient(135deg, #be185d, #7c3aed)', icon: '⚡' },
    { label: 'Chatted with you', value: sum.chatted.toLocaleString(), sub: `${pct(sum.chatted, sum.total)}% of visitors`, spark: t.map((d) => d.chats), grad: 'linear-gradient(135deg, #1d4ed8, #7c3aed)', icon: '💬' },
    { label: 'Leads', value: sum.leads.toLocaleString(), sub: `${pct(sum.leads, sum.total)}% conversion`, spark: t.map((d) => d.leads), grad: 'linear-gradient(135deg, #047857, #0f766e)', icon: '🎯' },
  ];
  return (
    <>
      <div className="vr-tiles">
        {tiles.map((x) => (
          <div key={x.label} className="vr-tile" style={{ background: x.grad }}>
            <span className="vr-tile-label"><span aria-hidden="true">{x.icon}</span> {x.label}</span>
            <strong>{x.value}</strong>
            <small>{x.sub}</small>
            <Spark values={x.spark} />
            <span className="vr-tile-note">Last 14 days</span>
          </div>
        ))}
      </div>
      <div className="vr-panels">
        <section className="vr-panel">
          <header><h3>🌍 Top countries</h3><small>From each visitor&apos;s browser time zone · tap to filter</small></header>
          <ul className="vr-countries">
            {countries.map((c) => (
              <li key={c.cc}>
                <button className={country?.cc === c.cc ? 'active' : ''} onClick={() => onCountry(country?.cc === c.cc ? null : c)}>
                  <span className="vr-flag">{c.flag}</span>
                  <span className="vr-cname">{c.name}</span>
                  <span className="vr-cbar"><i style={{ width: `${(c.n / topN) * 100}%` }} /></span>
                  <strong>{c.n}</strong>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="vr-panel">
          <header><h3>📲 Devices</h3><small>All recorded visitors</small></header>
          <div className="vr-devbar">
            {Object.entries(DEVICE_LOOK).filter(([k]) => sum.devices?.[k]).map(([k, [, color]]) => (
              <i key={k} style={{ flexGrow: sum.devices[k], background: color }} title={`${k}: ${sum.devices[k]}`}>{pct(sum.devices[k], devTotal) >= 12 && `${pct(sum.devices[k], devTotal)}%`}</i>
            ))}
          </div>
          <ul className="vr-devlist">
            {Object.entries(DEVICE_LOOK).map(([k, [label, color]]) => (
              <li key={k}><i style={{ background: color }} />{label}<strong>{(sum.devices?.[k] || 0).toLocaleString()}</strong></li>
            ))}
          </ul>
          <div className="vr-quality">
            <span>Visitor quality</span>
            <div>
              <i className="q-good" style={{ flexGrow: sum.engaged || 0.001 }} title={`Engaged 30s+: ${sum.engaged}`} />
              <i className="q-mid" style={{ flexGrow: Math.max(0, sum.total - sum.engaged - sum.bounced) || 0.001 }} title="Browsed briefly" />
              <i className="q-bad" style={{ flexGrow: sum.bounced || 0.001 }} title={`Bounced: ${sum.bounced}`} />
            </div>
            <ul><li><i className="q-good" />Engaged {sum.engaged}</li><li><i className="q-mid" />Browsed {Math.max(0, sum.total - sum.engaged - sum.bounced)}</li><li><i className="q-bad" />Bounced {sum.bounced}</li></ul>
          </div>
        </section>
      </div>
    </>
  );
}

function Records({ token, socket, onOpenChat, liveIds, openVisitor }) {
  const [q, setQ] = useState('');
  const [segment, setSegment] = useState('');
  const [device, setDevice] = useState('');
  const [country, setCountry] = useState(null);
  const [sum, setSum] = useState(null);
  const [data, setData] = useState({ total: 0, rows: [] });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(openVisitor?.id ?? null);
  useEffect(() => {
    if (!openVisitor?.id) return undefined;
    setSelected(openVisitor.id);
    const t = setTimeout(() => { const el = document.querySelector(window.innerWidth <= 1100 ? '.visitor-detail' : '.records'); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' }); }, 500);
    return () => clearTimeout(t);
  }, [openVisitor]);
  const [PAGE, setPageSize] = usePageSize('records', 25);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const loadSum = useCallback(() => api(`/admin/visitors/summary?tz=${encodeURIComponent(tz)}`, token).then(setSum).catch(() => {}), [token, tz]);
  useEffect(() => { loadSum(); }, [loadSum]);
  const load = useCallback(() => {
    const qs = new URLSearchParams({ limit: PAGE, offset: page * PAGE, q });
    if (segment) qs.set('segment', segment);
    if (device) qs.set('device', device);
    if (country?.zones?.length) qs.set('zones', country.zones.join(','));
    return api(`/admin/visitors?${qs}`, token).then((d) => {
      if (!d.rows.length && page > 0) return setPage(page - 1);
      setData(d);
    });
  }, [token, page, q, PAGE, segment, device, country]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  // Live: new visitors, page views, chats and leads appear without reloading the page.
  const [recordsAt] = useLiveRefresh(() => Promise.all([loadSum(), load()]), { socket, events: ['records:changed', 'chat:new', 'contact:captured', 'inquiry:new'], interval: 15000 });
  const reset = (fn) => (val) => { fn(val); setPage(0); };

  return (
    <div className="vr">
      <RecordsSummary sum={sum} country={country} onCountry={reset(setCountry)} />
      <VisitorMap token={token} />
      <div className="records">
        <div className="records-list vr-list">
          <div className="vr-toolbar">
            <div className="vr-searchrow"><LiveBadge at={recordsAt} /><div className="vr-search"><Search size={15} /><input placeholder="Search IP, country, source, name or email…" value={q} onChange={(e) => reset(setQ)(e.target.value)} /></div></div>
            <div className="vr-chips">
              {SEGMENT_CHIPS.map(([key, label, countKey]) => (
                <button key={key || 'all'} className={`vr-chip${segment === key ? ' active' : ''}`} onClick={() => reset(setSegment)(key)}>
                  {label}{sum && <b>{(sum[countKey] ?? 0).toLocaleString()}</b>}
                </button>
              ))}
              <span className="vr-sep" />
              {Object.entries(DEVICE_LOOK).map(([k, [label]]) => (
                <button key={k} className={`vr-chip${device === k ? ' active' : ''}`} onClick={() => reset(setDevice)(device === k ? '' : k)}>{label}</button>
              ))}
              {country && <button className="vr-chip active" onClick={() => reset(setCountry)(null)}>{country.flag} {country.name} ✕</button>}
            </div>
          </div>
          <div className="vr-rows" role="list">
            {data.rows.length === 0 && <div className="empty" style={{ height: 160 }}>No visitors match these filters.</div>}
            {data.rows.map((v) => {
              const live = liveIds?.has(v.id);
              return (
                <button key={v.id} role="listitem" className={`vr-row${selected === v.id ? ' selected' : ''}${v.quotes ? ' is-lead' : ''}`} onClick={() => setSelected(v.id)}>
                  <span className="vr-who">
                    <Avatar v={v} />
                    <span><strong>{v.name || v.email || `Visitor ${v.id.slice(0, 5)}`}</strong><small>{v.name && v.email ? v.email : `Last seen ${time(v.last_seen)}`}</small></span>
                  </span>
                  <span className="vr-loc" title={v.timezone || ''}>{place(v)}<small>{v.ip || ''}</small></span>
                  <SourceBadge a={v.attribution} />
                  <span className="vr-dev"><DeviceIcon d={v.device} /><small>{[v.browser, v.os].filter(Boolean).join(' · ')}</small></span>
                  <EngageMeter sec={v.engaged_sec} />
                  <span className="vr-act"><b>{v.visits}</b> visit{v.visits === 1 ? '' : 's'}<small>{v.page_views} page{v.page_views === 1 ? '' : 's'}{v.avg_scroll != null ? ` · ${v.avg_scroll}% scroll` : ''}</small></span>
                  <StatusBadges v={v} live={live} />
                </button>
              );
            })}
          </div>
          <Pager total={data.total} page={page} size={PAGE} onPage={setPage} onSize={setPageSize} noun="visitors" />
        </div>
        {selected && (
          <VisitorDetail token={token} socket={socket} id={selected} live={liveIds?.has(selected)} onClose={() => setSelected(null)} onOpenChat={onOpenChat}
            onDeleted={(id) => { setSelected(null); setData((d) => ({ total: d.total - 1, rows: d.rows.filter((r) => r.id !== id) })); }} />
        )}
      </div>
    </div>
  );
}

const STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];
const STATUS_LOOK = {
  new: ['🆕 New', 'blue'], contacted: ['📞 Contacted', 'teal'], quoted: ['📄 Quoted', 'pink'], won: ['🏆 Won', 'green'], lost: ['✖ Lost', 'slate'],
};

function Inquiries({ token, socket }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [sum, setSum] = useState(null);
  const [open, setOpen] = useState(null);
  const [size, setSize] = usePageSize('quotes', 25);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const loadSum = useCallback(() => api(`/admin/inquiries/summary?tz=${encodeURIComponent(tz)}`, token).then(setSum).catch(() => {}), [token, tz]);
  useEffect(() => { loadSum(); }, [loadSum]);
  const loadList = useCallback(() => api(`/admin/inquiries?limit=${size}&offset=${page * size}${status ? `&status=${status}` : ''}`, token).then((d) => {
    if (!d.rows.length && page > 0) return setPage(page - 1);
    setRows(d.rows); setTotal(d.total);
  }), [token, page, size, status]);
  useEffect(() => { loadList(); }, [loadList]);
  // Live: new quote requests and status changes (from any admin) appear without reloading.
  const [quotesAt] = useLiveRefresh(() => Promise.all([loadSum(), loadList()]), { socket, events: ['inquiry:new', 'inquiry:update'], interval: 20000 });

  const update = async (id, next) => {
    const updated = await api(`/admin/inquiries/${id}`, token, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...updated } : r)));
    loadSum();
  };
  const pick = (k) => { setStatus(k); setPage(0); };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  return (
    <div className="vr">
      <div className="vr-tiles q-tiles">
        <GradTile icon="📥" label="All quote requests" value={sum?.total ?? '–'} sub={`+${sum?.today ?? 0} today`} spark={sum?.trend} grad="violet" note="Last 14 days" active={!status} onClick={() => pick('')} />
        {STATUSES.map((k) => (
          <GradTile key={k} icon={STATUS_LOOK[k][0].split(' ')[0]} label={STATUS_LOOK[k][0].replace(/^\S+\s/, '')} value={sum?.[k] ?? '–'}
            sub={k === 'won' ? `${pct(sum?.won, sum?.total)}% win rate` : `${pct(sum?.[k], sum?.total)}% of all`} grad={STATUS_LOOK[k][1]}
            active={status === k} onClick={() => pick(status === k ? '' : k)} />
        ))}
      </div>
      <div className="vr-list">
        <div className="vr-toolbar q-toolbar">
          <strong>{status ? STATUS_LOOK[status][0] : '📥 All quote requests'} <LiveBadge at={quotesAt} /></strong>
          <small>{total} {total === 1 ? 'request' : 'requests'}{status && <button className="q-clear" onClick={() => pick('')}>Show all ✕</button>}</small>
        </div>
        <div className="q-list">
          {rows.length === 0 && <div className="empty" style={{ height: 160 }}>No quote requests here yet.</div>}
          {rows.map((r) => {
            const c = countryOf(r);
            return (
              <article key={r.id} className={`q-card st-${r.status}`}>
                <div className="q-head">
                  <Avatar v={{ id: r.visitor_id || String(r.id), name: r.name }} size={44} />
                  <div className="q-who">
                    <strong>{r.name}{r.company && <span> · {r.company}</span>}</strong>
                    <span><a href={`mailto:${r.email}`}>{r.email}</a>{r.phone && <> · <a href={`tel:${r.phone.replace(/[^+\d]/g, '')}`}>{r.phone}</a></>}</span>
                  </div>
                  <div className="q-status">
                    <select className={`q-pill st-${r.status}`} value={r.status} onChange={(e) => update(r.id, e.target.value)} aria-label="Status">
                      {STATUSES.map((k) => <option key={k} value={k}>{STATUS_LOOK[k][0]}</option>)}
                    </select>
                    <small>{time(r.created_at)}</small>
                  </div>
                </div>
                <div className="q-chips">
                  <span className="q-chip app">📱 {r.app_type}</span>
                  {r.budget && <span className="q-chip">💵 {r.budget}</span>}
                  {r.timeline && <span className="q-chip">⏱ {r.timeline}</span>}
                  {r.engagement && <span className="q-chip">🤝 {r.engagement}</span>}
                  <SourceBadge a={r.attribution} />
                  {c && <span className="q-chip">{c.flag} {c.name}</span>}
                  {r.device && <span className="q-chip"><DeviceIcon d={r.device} /> {r.device}</span>}
                </div>
                <p className={`q-msg${open === r.id ? ' open' : ''}`} onClick={() => setOpen(open === r.id ? null : r.id)} title="Click to expand">{r.message}</p>
              </article>
            );
          })}
        </div>
        <Pager total={total} page={page} size={size} onPage={setPage} onSize={setSize} noun="quote requests" />
      </div>
    </div>
  );
}

const ADMIN_TABS = ['overview', 'analytics', 'chats', 'visitors', 'records', 'inquiries'];
const TAB_KEY = 'studio_admin_tab';
/** Section to open: from the address first, then the last one used, else Analytics. */
function initialTab() {
  const fromHash = window.location.hash.slice(1);
  if (ADMIN_TABS.includes(fromHash)) return fromHash;
  try { const saved = localStorage.getItem(TAB_KEY); if (ADMIN_TABS.includes(saved)) return saved; } catch { /* private mode */ }
  return 'overview';
}

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [startChat] = useState(() => (window.location.hash.match(/^#chat\/([0-9a-f-]{36})$/i) || [])[1]);
  // The open section lives in the address (#records, #chats…) so a reload or the Back button keeps your place.
  const [tab, setTabState] = useState(initialTab);
  const setTab = useCallback((next) => {
    setTabState(next);
    try { localStorage.setItem(TAB_KEY, next); } catch { /* private mode */ }
    if (window.location.hash !== `#${next}`) window.history.pushState(null, '', `#${next}`);
  }, []);
  useEffect(() => {
    if (window.location.hash !== `#${tab}`) window.history.replaceState(null, '', `#${tab}`);
    const onNav = () => { const h = window.location.hash.slice(1); if (ADMIN_TABS.includes(h)) setTabState(h); };
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => { window.removeEventListener('popstate', onNav); window.removeEventListener('hashchange', onNav); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Tell the Android app which section is on screen (it skips alerts for the chat you're reading).
  useEffect(() => { if (tab !== 'chats') { try { nativeApp()?.onView?.(tab, ''); } catch { /* not in the app */ } } }, [tab]);
  // Keep the open section's button in view in the scrolling tab row (phones).
  useEffect(() => { document.querySelector('.admin-bar .tabs button.active')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [tab]);
  const [socket, setSocket] = useState(null);
  const [stats, setStats] = useState(null);
  const [available, setAvailable] = useState(() => localStorage.getItem(AVAILABLE_KEY) !== 'false');
  const [visitors, setVisitors] = useState([]);
  const [focusChat, setFocusChat] = useState(null);
  const [openVisitor, setOpenVisitor] = useState(null);
  const [toast, setToast] = useState(null);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 7000); return () => clearTimeout(t); }, [toast]);
  const agentName = token ? agentNameFrom(token) : '';
  const openChat = (id, status = 'open') => { setFocusChat({ id, status, at: Date.now() }); setTab('chats'); };
  const toggleAvailable = () => {
    const next = !available;
    setAvailable(next);
    localStorage.setItem(AVAILABLE_KEY, String(next));
    socket?.emit('agent:availability', { available: next });
  };

  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setToken(null); try { nativeApp()?.onLogout(); } catch { /* not in the app */ } }, []);
  useEffect(() => {
    window.adminOpenChat = (id) => openChat(id);
    window.adminOpenTab = (t) => ADMIN_TABS.includes(t) && setTab(t);
    if (startChat) openChat(startChat);
    return () => { delete window.adminOpenChat; delete window.adminOpenTab; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Keep the app's background notifications signed in with the same account.
  useEffect(() => { if (token) { try { nativeApp()?.onToken(token, agentNameFrom(token)); } catch { /* not in the app */ } } }, [token]);

  useEffect(() => {
    if (!token) return;
    document.title = `Agent console — ${brand.name}`;
    const s = io({ auth: { token, available: localStorage.getItem(AVAILABLE_KEY) !== 'false' }, transports: ['polling', 'websocket'], reconnectionDelayMax: 4000 });
    setSocket(s);
    const loadVisitors = () => s.emit('agent:visitors', {}, (res) => res?.visitors && setVisitors(res.visitors));
    s.on('connect', loadVisitors);
    s.on('visitors', setVisitors);
    const notify = (title, body) => {
      setToast({ title, body, at: Date.now() });
      if (window.Notification?.permission === 'granted' && document.visibilityState !== 'visible') new window.Notification(title, { body });
    };
    s.on('chat:new', (c) => notify('💬 New chat started', [c.name, c.email, c.phone].filter(Boolean).join(' · ') || 'A visitor opened the chat'));
    s.on('contact:captured', (c) => notify('✅ Visitor shared contact details', [c.name, c.email, c.phone].filter(Boolean).join(' · ')));
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    return () => s.disconnect();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const refresh = () => api('/admin/stats', token).then(setStats).catch((e) => e.status === 401 && logout());
    refresh();
    const t = setInterval(refresh, 15000);
    socket?.on('session:update', refresh);
    socket?.on('inquiry:new', refresh);
    return () => { clearInterval(t); socket?.off('session:update', refresh); socket?.off('inquiry:new', refresh); };
  }, [token, socket, logout]);

  if (!token) return <Login onLogin={setToken} />;

  return (
    <div className="admin">
      <div className="admin-bar">
        <a href="/" className="nav-brand" style={{ color: 'var(--ink)' }}><Logo /> Console</a>
        <div className="tabs">
          <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>
            <LayoutDashboard size={15} /> Overview
          </button>
          <button className={tab === 'analytics' ? 'active' : ''} onClick={() => setTab('analytics')}>
            <BarChart3 size={15} /> Analytics
          </button>
          <button className={tab === 'chats' ? 'active' : ''} onClick={() => setTab('chats')}>
            <MessagesSquare size={15} /> Live chats {stats?.waiting_chats > 0 && <span className="count">{stats.waiting_chats}</span>}
          </button>
          <button className={tab === 'visitors' ? 'active' : ''} onClick={() => setTab('visitors')}>
            <Users size={15} /> Live visitors {visitors.length > 0 && <span className="count" style={{ background: '#34c759' }}>{visitors.length}</span>}
          </button>
          <button className={tab === 'records' ? 'active' : ''} onClick={() => setTab('records')}>
            <MapPin size={15} /> Visitor records
          </button>
          <button className={tab === 'inquiries' ? 'active' : ''} onClick={() => setTab('inquiries')}>
            <Inbox size={15} /> Quote requests {stats?.new_inquiries > 0 && <span className="count">{stats.new_inquiries}</span>}
          </button>
        </div>
        <span className="spacer" />
        <button className={`avail ${available ? 'on' : 'off'}`} onClick={toggleAvailable} title="Visitors see whether the team is online, and are offered a human when you are available">
          <i /> {available ? 'Available for chat' : 'Away'}
        </button>
        {nativeApp() && <button className="btn btn-sm bar-btn" onClick={() => nativeApp().openSettings()}>🔔 Alerts</button>}
        <button className="btn btn-sm bar-btn" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={14} /><span className="hide-phone"> Sign out</span></button>
      </div>
      {toast && (
        <button className="admin-toast" onClick={() => { setTab('chats'); setToast(null); }}>
          <strong>{toast.title}</strong><span>{toast.body}</span><small>Open Live chats →</small>
        </button>
      )}
      <main className="admin-main">
        {tab === 'chats' && (
          <div className="vr-tiles c-tiles">
            <GradTile pulse label="On the site now" value={visitors.length} sub={`${visitors.filter((v) => v.inChat).length} in a chat right now`} grad="green" />
            <GradTile icon="💬" label="Open chats" value={stats?.open_chats ?? '–'} sub="AI or team replying" grad="violet" />
            <GradTile icon="🙋" label="Waiting for a human" value={stats?.waiting_chats ?? '–'} sub={stats?.waiting_chats ? 'Join them now' : 'Nobody waiting'} grad={stats?.waiting_chats ? 'amber' : 'slate'} />
            <GradTile icon="📥" label="New quote requests" value={stats?.new_inquiries ?? '–'} sub={`${stats?.total_inquiries ?? 0} in total`} grad="sky" onClick={() => setTab('inquiries')} />
          </div>
        )}
        {tab === 'overview' && (
          <Overview token={token} api={api} socket={socket} liveCount={visitors.length} inChatCount={visitors.filter((v) => v.inChat).length} agentName={agentName}
            onTab={setTab} onOpenChat={openChat} onOpenVisitor={(id) => { setOpenVisitor({ id, at: Date.now() }); setTab('records'); }} />
        )}
        {tab === 'analytics' && <Analytics token={token} api={api} socket={socket} liveCount={visitors.length} />}
        {tab === 'chats' && <Chats token={token} socket={socket} focusId={focusChat} agentName={agentName} onlineSessions={new Set(visitors.filter((v) => v.inChat).map((v) => v.chatSessionId))} />}
        {tab === 'visitors' && <Visitors socket={socket} visitors={visitors} agentName={agentName} onOpenChat={openChat} />}
        {tab === 'records' && <Records token={token} socket={socket} onOpenChat={openChat} liveIds={new Set(visitors.map((x) => x.id))} openVisitor={openVisitor} />}
        {tab === 'inquiries' && <Inquiries token={token} socket={socket} />}
      </main>
    </div>
  );
}
