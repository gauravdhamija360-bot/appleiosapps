import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, ArrowUp, Sparkles, UserRound } from 'lucide-react';
import { brand } from '../data.js';
import { track, getAttribution, getVisitorId, pageEngagement } from '../analytics.js';

const STORAGE_KEY = 'studio_chat_session';
const HEARTBEAT_MS = 15000;
const visitorId = getVisitorId;
const deviceType = () => (window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1100 ? 'tablet' : 'desktop');
const quickReplies = ['I need an e-commerce app', 'Add an AI chatbot to my app', 'Hire a dedicated iOS developer', 'How much does an app cost?'];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [started, setStarted] = useState(Boolean(localStorage.getItem(STORAGE_KEY)));
  const [details, setDetails] = useState({ name: '', email: '', phone: '' });
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState('bot');
  const [agentName, setAgentName] = useState(null);
  const [agentsOnline, setAgentsOnline] = useState(0);
  const [typing, setTyping] = useState(null);
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const [joined, setJoined] = useState(false); // the server has opened this conversation
  const [slow, setSlow] = useState(false); // still connecting after a few seconds
  const joinedRef = useRef(false);
  const pendingRef = useRef([]); // messages typed before the chat was ready
  const [invite, setInvite] = useState(null); // a team member started a chat with this visitor
  const socketRef = useRef(null);
  const bodyRef = useRef(null);
  const openRef = useRef(open);
  openRef.current = open;

  // Open from buttons elsewhere on the page.
  useEffect(() => {
    const handler = () => { if (!openRef.current) track('chat_open', { chat_trigger: 'page_button' }); setOpen(true); setTeaser(false); setInvite(null); };
    window.addEventListener('open-chat', handler);
    const t = setTimeout(() => { if (!openRef.current) { setTeaser(true); track('chat_teaser_shown'); } }, 6000);
    return () => { window.removeEventListener('open-chat', handler); clearTimeout(t); };
  }, []);

  // Live presence: tells the team console which page this visitor is on, and picks up chat invites from the team.
  const startedRef = useRef(started);
  startedRef.current = started;
  useEffect(() => {
    const id = visitorId();
    if (!id) return;
    let lastPath = null;
    let stopped = false;
    const beat = async () => {
      lastPath = window.location.pathname;
      try {
        const res = await fetch('/api/presence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId: id,
            path: window.location.pathname + window.location.hash,
            title: document.title,
            device: deviceType(),
            screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
            language: navigator.language,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            visible: document.visibilityState === 'visible',
            attribution: getAttribution(),
            chatSessionId: localStorage.getItem(STORAGE_KEY),
            engagedSeconds: pageEngagement().seconds,
            scroll: pageEngagement().scroll,
          }),
        });
        const data = res.ok ? await res.json() : null;
        if (!stopped && data?.invite) acceptInvite(data.invite);
      } catch { /* offline: try again on the next beat */ }
    };
    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    const pathWatch = setInterval(() => { if (window.location.pathname !== lastPath) beat(); }, 2000);
    const onVisible = () => { if (document.visibilityState === 'visible') beat(); };
    const onLeave = () => {
      try {
        const e = pageEngagement();
        navigator.sendBeacon('/api/presence/leave', new Blob([JSON.stringify({ visitorId: id, engagedSeconds: e.seconds, scroll: e.scroll })], { type: 'application/json' }));
      } catch { /* ignore */ }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onLeave);
    return () => {
      stopped = true; clearInterval(timer); clearInterval(pathWatch);
      document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pagehide', onLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function acceptInvite(inv) {
    track('chat_agent_invite_received');
    const switching = localStorage.getItem(STORAGE_KEY) !== inv.sessionId;
    localStorage.setItem(STORAGE_KEY, inv.sessionId);
    setMode('agent');
    setAgentName(inv.agentName);
    if (!openRef.current) { setInvite(inv); setTeaser(false); }
    if (!startedRef.current) { setStarted(true); return; }
    if (switching && socketRef.current?.connected) joinRef.current?.();
  }
  const joinRef = useRef(null);

  // Connect once the visitor has started a conversation.
  useEffect(() => {
    if (!started || socketRef.current) return;
    let cancelled = false;
    let socket;
    // socket.io is loaded only when a chat starts, keeping the first page load small.
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return;
      socket = io({ transports: ['polling', 'websocket'], reconnectionDelayMax: 4000 });
      socketRef.current = socket;
      wire(socket);
    });
    function wire(socket) {
      const join = () => {
        setConnected(true);
        socket.emit('visitor:start', { sessionId: localStorage.getItem(STORAGE_KEY), ...details, attribution: getAttribution(), visitorId: visitorId() }, (res) => {
          if (res?.error) return;
          localStorage.setItem(STORAGE_KEY, res.sessionId);
          setMessages((prev) => [...res.messages, ...prev.filter((m) => m.pending)]);
          setMode(res.mode);
          setAgentName(res.agentName);
          joinedRef.current = true;
          setJoined(true);
          setSlow(false);
          // Send anything typed while we were connecting, in order.
          const queued = pendingRef.current.splice(0);
          queued.forEach((body) => socket.emit('visitor:message', { body }));
        });
      };
      joinRef.current = join;
      socket.on('connect', join);
      socket.on('disconnect', () => { setConnected(false); joinedRef.current = false; setJoined(false); });
      socket.on('presence', ({ agentsOnline: n }) => setAgentsOnline(n));
      socket.on('message', (m) => {
        setMessages((prev) => {
          if (prev.some((x) => x.id === m.id)) return prev;
          // Replace the matching "sending…" bubble with the saved message.
          const i = m.sender === 'visitor' ? prev.findIndex((x) => x.pending && x.body === m.body) : -1;
          if (i >= 0) { const next = [...prev]; next[i] = m; return next; }
          return [...prev, m];
        });
        if (!openRef.current && m.sender !== 'visitor') setUnread((u) => u + 1);
        if (m.sender === 'agent') track('chat_agent_reply_received');
      });
      socket.on('session:state', (s) => {
        setMode(s.mode); setAgentName(s.agentName);
        if (s.mode === 'agent') track('chat_agent_joined');
      });
      socket.on('typing', (t) => setTyping(t.typing ? t : null));
    }
    return () => { cancelled = true; socket?.disconnect(); socketRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  useEffect(() => {
    if (!started || joined) return undefined;
    const t = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(t);
  }, [started, joined]);

  useEffect(() => {
    if (open) setUnread(0);
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing, open]);

  const sentRef = useRef(0);
  const send = (text) => {
    const body = (text ?? draft).trim();
    if (!body) return;
    sentRef.current += 1;
    track('chat_message_sent', {
      chat_mode: mode,
      message_number: sentRef.current,
      quick_reply: text !== undefined ? text : undefined,
    });
    if (sentRef.current === 1) track('chat_engaged', { chat_mode: mode });
    if (sentRef.current === 3) track('generate_lead', { lead_source: 'live_chat', chat_mode: mode });
    if (joinedRef.current && socketRef.current.connected) {
      socketRef.current.emit('visitor:message', { body });
    } else {
      pendingRef.current.push(body);
    }
    // Show it straight away; it turns into the saved message when the server confirms it.
    setMessages((prev) => [...prev, { id: `pending-${Date.now()}-${sentRef.current}`, sender: 'visitor', body, pending: true }]);
    setDraft('');
  };

  const handoff = () => {
    track('chat_handoff_request', { agents_online: agentsOnline > 0 });
    socketRef.current?.emit('visitor:handoff', {});
  };

  const typingTimer = useRef(null);
  const onDraft = (e) => {
    setDraft(e.target.value);
    socketRef.current?.emit('visitor:typing', { typing: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socketRef.current?.emit('visitor:typing', { typing: false }), 1500);
  };

  const headerTitle = mode === 'agent' && agentName ? agentName : `${brand.short} Assistant`;
  const headerSub = mode === 'agent' ? 'Real person · Live now' : mode === 'waiting' ? 'Connecting you to the team…' : 'AI assistant · Replies instantly';
  const visitorMessages = messages.filter((m) => m.sender === 'visitor').length;

  return (
    <>
      {invite && !open && (
        <div className="chat-invite" role="status" onClick={() => { track('chat_open', { chat_trigger: 'agent_invite' }); setOpen(true); setInvite(null); }}>
          <button className="icon-btn" aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); setInvite(null); }}><X size={14} /></button>
          <div className="chat-invite-who"><span className="chat-avatar"><UserRound size={16} /></span><div><strong>{invite.agentName}</strong><small><span className="online-dot" />Real person · {brand.short} team</small></div></div>
          <p>{invite.body}</p>
          <span className="chat-invite-reply">Reply</span>
        </div>
      )}
      {teaser && !invite && !open && (
        <div className="chat-teaser" onClick={() => { track('chat_open', { chat_trigger: 'teaser' }); setOpen(true); setTeaser(false); }}>
          👋 Have an app idea? Ask us anything — we reply instantly.
        </div>
      )}
      <button className="chat-launcher" aria-label={open ? 'Close chat' : 'Open chat'} onClick={() => { track(open ? 'chat_close' : 'chat_open', open ? {} : { chat_trigger: 'launcher' }); setOpen(!open); setTeaser(false); setInvite(null); }}>
        {open ? <X size={26} /> : <MessageCircle size={26} />}
        {!open && unread > 0 && <span className="badge">{unread}</span>}
      </button>

      {open && (
        <div className="chat-panel" role="dialog" aria-label="Live chat">
          <div className="chat-head">
            <div className="chat-avatar">{mode === 'agent' ? <UserRound size={20} /> : <Sparkles size={20} />}</div>
            <div>
              <strong>{headerTitle}</strong>
              <small>
                <span className={agentsOnline ? 'online-dot' : 'offline-dot'} />
                {headerSub}
                {mode === 'bot' && ` · ${agentsOnline ? 'Team online' : 'Team away'}`}
              </small>
            </div>
            <button className="icon-btn" aria-label="Close chat" onClick={() => setOpen(false)}><X size={16} /></button>
          </div>

          {!started ? (
            <form className="chat-intro" onSubmit={(e) => {
              e.preventDefault();
              track('chat_start', { gave_name: Boolean(details.name.trim()), gave_email: Boolean(details.email.trim()), gave_phone: Boolean(details.phone.trim()) });
              setStarted(true);
            }}>
              <h3 style={{ margin: 0, fontSize: 22 }}>Hi there 👋</h3>
              <p>Tell us about the iOS app you want to build. Our AI assistant answers instantly, and our team can join anytime.</p>
              <input placeholder="Your name (optional)" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} />
              <input type="email" autoComplete="email" placeholder="Email (optional, so we can follow up)" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
              <input type="tel" autoComplete="tel" placeholder="Phone / WhatsApp (optional)" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
              <button className="btn btn-primary">Start chat</button>
            </form>
          ) : (
            <>
              <div className="chat-body" ref={bodyRef} aria-live="polite">
                {!joined && messages.filter((m) => !m.pending).length === 0 && <div className="msg system">Connecting…</div>}
                {!joined && slow && <div className="msg system">Still connecting. Your messages will be sent as soon as the chat is ready.</div>}
                {messages.map((m, i) => {
                  const prev = messages[i - 1];
                  const showMeta = m.sender === 'agent' && (prev?.sender !== 'agent' || prev?.agent_name !== m.agent_name);
                  return (
                    <div key={m.id} style={{ display: 'contents' }}>
                      {showMeta && <div className="msg-meta">{m.agent_name}</div>}
                      <div className={`msg ${m.sender}${m.pending ? ' pending' : ''}`}>{m.body}</div>
                      {m.pending && <div className="msg-meta right">Sending…</div>}
                    </div>
                  );
                })}
                {typing && <div className="typing" aria-label="typing"><i /><i /><i /></div>}
              </div>
              {visitorMessages === 0 && (
                <div className="quick-replies">
                  {quickReplies.map((q) => <button key={q} onClick={() => send(q)}>{q}</button>)}
                </div>
              )}
              <div className="chat-actions">
                {mode === 'bot' ? (
                  <button onClick={handoff}><UserRound size={13} /> Talk to a human</button>
                ) : <span style={{ color: mode === 'agent' ? '#1b7a35' : 'var(--ink-3)' }}>{mode === 'waiting' ? 'A team member will join shortly' : `You're chatting with ${agentName || 'our team'}, a real person`}</span>}
                <a href="#contact" onClick={() => { track('chat_quote_click'); setOpen(false); }}>Request a quote</a>
              </div>
              <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <textarea
                  rows={1}
                  placeholder="Type your message…"
                  value={draft}
                  maxLength={2000}
                  onChange={onDraft}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                />
                <button className="send-btn" aria-label="Send" disabled={!draft.trim()}><ArrowUp size={20} /></button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
