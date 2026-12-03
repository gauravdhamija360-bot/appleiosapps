import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { MessagesSquare, Inbox, LogOut, ArrowUp, UserPlus, XCircle, Bot, RefreshCw, Users, Smartphone, Monitor, Tablet, Send, MapPin, Search, Trash2, X } from 'lucide-react';
import { Logo } from '../components/Nav.jsx';
import { brand } from '../data.js';

const TOKEN_KEY = 'studio_agent_token';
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

/** "Mumbai, Maharashtra, India 400001" — or the browser time zone when no location database is installed. */
function place(x) {
  if (!x) return '—';
  const parts = [x.city, x.region, x.country].filter(Boolean);
  if (parts.length) return `${flag(x.country_code)} ${parts.join(', ')}${x.postal ? ` ${x.postal}` : ''}`.trim();
  return x.timezone ? `🕒 ${x.timezone.replace(/_/g, ' ')}` : '—';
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

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error || 'Login failed');
    localStorage.setItem(TOKEN_KEY, data.token);
    onLogin(data.token);
  };
  return (
    <div className="login">
      <form onSubmit={submit}>
        <Logo size={44} />
        <h1>Agent console</h1>
        <p style={{ margin: 0, color: 'var(--ink-2)' }}>Sign in to answer live chats and manage quote requests.</p>
        <div className="field"><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></div>
        <div className="field"><label>Password</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></div>
        {error && <div className="form-alert error">{error}</div>}
        <button className="btn btn-primary">Sign in</button>
        <a href="/" style={{ textAlign: 'center', fontSize: 14 }}>← Back to website</a>
      </form>
    </div>
  );
}

function Chats({ token, socket, focusId, agentName, onlineSessions }) {
  const [filter, setFilter] = useState('open');
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [visitorTyping, setVisitorTyping] = useState(false);
  const bodyRef = useRef(null);
  const activeRef = useRef(null);
  activeRef.current = activeId;

  const load = useCallback(() => api(`/admin/chats?status=${filter}`, token).then(setSessions), [filter, token]);
  useEffect(() => { load(); }, [load]);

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
    setVisitorTyping(false);
    api(`/admin/chats/${activeId}/messages`, token).then(setMessages);
    socket?.emit('agent:watch', { sessionId: activeId });
  }, [activeId, token, socket]);

  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }); }, [messages, visitorTyping]);

  const active = sessions.find((s) => s.id === activeId);
  const send = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    socket.emit('agent:message', { sessionId: activeId, body: draft.trim() });
    setDraft('');
  };
  const emit = (event) => socket.emit(event, { sessionId: activeId });

  return (
    <div className="inbox">
      <div className="inbox-list">
        <div className="inbox-filter">
          {['open', 'closed'].map((f) => <button key={f} className={`chip${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>{f === 'open' ? 'Open' : 'Closed'}</button>)}
          <button className="chip" onClick={load} aria-label="Refresh" style={{ marginLeft: 'auto' }}><RefreshCw size={14} /></button>
        </div>
        {sessions.length === 0 && <div className="empty" style={{ height: 200 }}>No {filter} conversations yet.</div>}
        {sessions.map((s) => (
          <div key={s.id} className={`inbox-item${s.id === activeId ? ' active' : ''}`} onClick={() => setActiveId(s.id)}>
            <div className="row">
              <strong>{s.visitor_name || s.visitor_email || `Visitor ${s.id.slice(0, 5)}`}{onlineSessions?.has(s.id) && <span className="online-tag"> · on site</span>}</strong>
              <span className={`mode ${s.mode}`}>{s.mode === 'bot' ? 'AI' : s.mode === 'waiting' ? 'Needs human' : s.agent_name || 'Agent'}</span>
            </div>
            <p>{s.last_message}</p>
            <div className="row">
              <small>{time(s.updated_at)}</small>
              {s.unread_count > 0 && s.id !== activeId && <span className="count">{s.unread_count}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="convo">
        {!active ? (
          <div className="empty"><div><MessagesSquare size={40} style={{ margin: '0 auto 10px' }} />Select a conversation to view it.<br />The AI assistant answers visitors until you join.</div></div>
        ) : (
          <>
            <div className="convo-head">
              <div>
                <strong>{active.visitor_name || 'Anonymous visitor'}</strong>
                <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{active.visitor_email || 'No email yet'} · started {time(active.created_at)} · source: {sourceLabel(active.attribution)}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-2)' }}><MapPin size={12} style={{ display: "inline", verticalAlign: -1 }} /> {place(active)}{active.ip && ` · IP ${active.ip}`}{deviceLine(active) && ` · ${deviceLine(active)}`}</div>
              </div>
              <span className="spacer" />
              {active.mode !== 'agent' && active.status === 'open' && <button className="btn btn-primary btn-sm" onClick={() => emit('agent:join')}><UserPlus size={14} /> Join chat</button>}
              {active.mode === 'agent' && <button className="btn btn-secondary btn-sm" onClick={() => emit('agent:handback')}><Bot size={14} /> Hand back to AI</button>}
              {active.status === 'open' && <button className="btn btn-sm" style={{ background: '#f2f2f7' }} onClick={() => emit('agent:close')}><XCircle size={14} /> Close</button>}
              <button className="btn btn-sm" style={{ background: '#fff0f0', color: '#d70015' }} onClick={async () => {
                if (!window.confirm('Delete this conversation permanently? This cannot be undone.')) return;
                await api(`/admin/chats/${active.id}`, token, { method: 'DELETE' }).catch(() => {});
                setSessions((p) => p.filter((x) => x.id !== active.id)); setActiveId(null);
              }}><Trash2 size={14} /> Delete</button>
            </div>
            <div className="chat-body" ref={bodyRef}>
              {messages.map((m) => (
                <div key={m.id} style={{ display: 'contents' }}>
                  {m.sender !== 'system' && <div className={`msg-meta${m.sender === 'visitor' ? '' : ' right'}`}>{m.sender === 'visitor' ? 'Visitor' : m.sender === 'bot' ? 'AI assistant' : m.agent_name}</div>}
                  {/* In the console, team/AI messages sit on the right, visitor on the left. */}
                  <div className={`msg ${m.sender === 'visitor' ? 'agent' : m.sender === 'system' ? 'system' : 'visitor'}`} style={m.sender === 'bot' ? { background: '#8944ab' } : undefined}>{m.body}</div>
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

  return (
    <div className="table-wrap">
      <table className="visitors">
        <thead><tr><th>Visitor</th><th>Location</th><th>Viewing now</th><th>Pages</th><th>Source</th><th>Device</th><th>On site</th><th>Chat</th><th /></tr></thead>
        <tbody>
          {visitors.length === 0 && <tr><td colSpan={9} className="empty" style={{ height: 160 }}>Nobody is on the website right now. Visitors appear here live.</td></tr>}
          {visitors.map((v) => (
            <tr key={v.id}>
              <td>
                <span className={`live${v.visible ? '' : ' idle'}`} title={v.visible ? 'Looking at the site' : 'Site is in a background tab'} />
                <strong>{v.chat?.visitor_name || v.chat?.visitor_email || `Visitor ${v.id.slice(0, 5)}`}</strong>
                {v.chat?.visitor_email && v.chat?.visitor_name && <><br /><small>{v.chat.visitor_email}</small></>}
              </td>
              <td>{place(v)}<br /><small>IP {v.ip || '—'}</small></td>
              <td><span className="page-title" title={v.title}>{v.title?.split(' | ')[0] || v.path}</span><small>{v.path}</small></td>
              <td>{v.pages.length}</td>
              <td>{v.source || '—'}</td>
              <td title={[v.screen, v.language].filter(Boolean).join(' · ')}><DeviceIcon d={v.device} /> <small>{[v.browser, v.os].filter(Boolean).join(' · ')}</small></td>
              <td style={{ whiteSpace: 'nowrap' }}>{ago(v.firstSeen)}</td>
              <td>{chatBadge(v)}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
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
                  <button className="btn btn-primary btn-sm" onClick={() => onOpenChat(v.chat.id)}><MessagesSquare size={13} /> Open chat</button>
                ) : (
                  <button className="btn btn-secondary btn-sm" onClick={() => startInvite(v)}><UserPlus size={13} /> Start chat</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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

function VisitorDetail({ token, id, onClose, onDeleted, onOpenChat }) {
  const [data, setData] = useState(null);
  useEffect(() => { setData(null); api(`/admin/visitors/${id}`, token).then(setData); }, [id, token]);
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
      <div className="convo-head">
        <strong>{v ? `Visitor ${v.id.slice(0, 8)}` : 'Loading…'}</strong>
        <span className="spacer" />
        <button className="btn btn-sm" style={{ background: '#fff0f0', color: '#d70015' }} onClick={remove} disabled={!v}><Trash2 size={14} /> Delete</button>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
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
          <h4>Pages viewed ({data.pageviews.length})</h4>
          <ol className="pv-list">
            {data.pageviews.map((p, i) => <li key={i}><span>{p.title?.split(' | ')[0] || p.path}</span><small>{p.path} · {time(p.created_at)}</small></li>)}
          </ol>
        </div>
      )}
    </div>
  );
}

function Records({ token, onOpenChat }) {
  const [q, setQ] = useState('');
  const [data, setData] = useState({ total: 0, rows: [] });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const PAGE = 100;
  const load = useCallback(() => api(`/admin/visitors?limit=${PAGE}&offset=${page * PAGE}&q=${encodeURIComponent(q)}`, token).then(setData), [token, page, q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <VisitorMap token={token} />
      <div className="records">
        <div className="records-list table-wrap">
          <div className="records-tools">
            <Search size={15} />
            <input placeholder="Search IP, city, country, source, name or email…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
            <small>{data.total} visitors</small>
          </div>
          <table className="visitors">
            <thead><tr><th>Last seen</th><th>Visitor</th><th>Location</th><th>IP</th><th>Device</th><th>Source</th><th>Visits</th><th>Pages</th><th>Chats</th></tr></thead>
            <tbody>
              {data.rows.length === 0 && <tr><td colSpan={9} className="empty" style={{ height: 140 }}>No visitor records yet.</td></tr>}
              {data.rows.map((v) => (
                <tr key={v.id} className={`clickable${selected === v.id ? ' selected' : ''}`} onClick={() => setSelected(v.id)}>
                  <td style={{ whiteSpace: 'nowrap' }}>{time(v.last_seen)}</td>
                  <td><strong>{v.name || v.email || `Visitor ${v.id.slice(0, 5)}`}</strong>{v.name && v.email && <><br /><small>{v.email}</small></>}</td>
                  <td>{place(v)}</td>
                  <td><small>{v.ip || '—'}</small></td>
                  <td><DeviceIcon d={v.device} /> <small>{[v.browser, v.os].filter(Boolean).join(' · ')}</small></td>
                  <td>{sourceLabel(v.attribution)}</td>
                  <td>{v.visits}</td>
                  <td>{v.page_views}</td>
                  <td>{v.chats || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.total > PAGE && (
            <div className="records-tools" style={{ justifyContent: 'center' }}>
              <button className="chip" disabled={page === 0} onClick={() => setPage(page - 1)}>← Newer</button>
              <small>Page {page + 1} of {Math.ceil(data.total / PAGE)}</small>
              <button className="chip" disabled={(page + 1) * PAGE >= data.total} onClick={() => setPage(page + 1)}>Older →</button>
            </div>
          )}
        </div>
        {selected && (
          <VisitorDetail token={token} id={selected} onClose={() => setSelected(null)} onOpenChat={onOpenChat}
            onDeleted={(id) => { setSelected(null); setData((d) => ({ total: d.total - 1, rows: d.rows.filter((r) => r.id !== id) })); }} />
        )}
      </div>
    </div>
  );
}

const STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];

function Inquiries({ token, socket }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/admin/inquiries', token).then(setRows); }, [token]);
  useEffect(() => {
    if (!socket) return;
    const onNew = (r) => setRows((p) => [r, ...p]);
    socket.on('inquiry:new', onNew);
    return () => socket.off('inquiry:new', onNew);
  }, [socket]);

  const update = async (id, status) => {
    const updated = await api(`/admin/inquiries/${id}`, token, { method: 'PATCH', body: JSON.stringify({ status }) });
    setRows((p) => p.map((r) => (r.id === id ? updated : r)));
  };

  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Received</th><th>Client</th><th>App</th><th>Engagement / budget / timeline</th><th>Message</th><th>Source</th><th>Status</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={7} className="empty" style={{ height: 160 }}>No inquiries yet.</td></tr>}
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={{ whiteSpace: 'nowrap' }}>{time(r.created_at)}</td>
              <td><strong>{r.name}</strong><br /><a href={`mailto:${r.email}`}>{r.email}</a>{r.phone && <><br />{r.phone}</>}{r.company && <><br /><small>{r.company}</small></>}</td>
              <td>{r.app_type}</td>
              <td>{[r.engagement, r.budget, r.timeline].filter(Boolean).join(' · ') || '—'}</td>
              <td><div className="msgcell">{r.message}</div></td>
              <td title={r.attribution?.referrer || ''}>{sourceLabel(r.attribution)}</td>
              <td><select value={r.status} onChange={(e) => update(r.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [tab, setTab] = useState('chats');
  const [socket, setSocket] = useState(null);
  const [stats, setStats] = useState(null);
  const [available, setAvailable] = useState(() => localStorage.getItem(AVAILABLE_KEY) !== 'false');
  const [visitors, setVisitors] = useState([]);
  const [focusChat, setFocusChat] = useState(null);
  const agentName = token ? agentNameFrom(token) : '';
  const openChat = (id, status = 'open') => { setFocusChat({ id, status, at: Date.now() }); setTab('chats'); };
  const toggleAvailable = () => {
    const next = !available;
    setAvailable(next);
    localStorage.setItem(AVAILABLE_KEY, String(next));
    socket?.emit('agent:availability', { available: next });
  };

  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setToken(null); }, []);

  useEffect(() => {
    if (!token) return;
    document.title = `Agent console — ${brand.name}`;
    const s = io({ auth: { token, available: localStorage.getItem(AVAILABLE_KEY) !== 'false' }, transports: ['websocket', 'polling'] });
    setSocket(s);
    const loadVisitors = () => s.emit('agent:visitors', {}, (res) => res?.visitors && setVisitors(res.visitors));
    s.on('connect', loadVisitors);
    s.on('visitors', setVisitors);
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
        <button className="btn btn-sm" style={{ background: '#f2f2f7' }} onClick={logout}><LogOut size={14} /> Sign out</button>
      </div>
      <main className="admin-main">
        <div className="admin-stats">
          <div className="admin-stat"><span>Visitors on site now</span><strong>{visitors.length}</strong></div>
          <div className="admin-stat"><span>Open chats</span><strong>{stats?.open_chats ?? '–'}</strong></div>
          <div className="admin-stat"><span>Waiting for a human</span><strong>{stats?.waiting_chats ?? '–'}</strong></div>
          <div className="admin-stat"><span>New quote requests</span><strong>{stats?.new_inquiries ?? '–'}</strong></div>
          <div className="admin-stat"><span>Total quote requests</span><strong>{stats?.total_inquiries ?? '–'}</strong></div>
        </div>
        {tab === 'chats' && <Chats token={token} socket={socket} focusId={focusChat} agentName={agentName} onlineSessions={new Set(visitors.filter((v) => v.inChat).map((v) => v.chatSessionId))} />}
        {tab === 'visitors' && <Visitors socket={socket} visitors={visitors} agentName={agentName} onOpenChat={openChat} />}
        {tab === 'records' && <Records token={token} onOpenChat={openChat} />}
        {tab === 'inquiries' && <Inquiries token={token} socket={socket} />}
      </main>
    </div>
  );
}
