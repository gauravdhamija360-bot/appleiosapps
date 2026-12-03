import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, ArrowUp, Sparkles, UserRound } from 'lucide-react';
import { brand } from '../data.js';
import { track, getAttribution } from '../analytics.js';

const STORAGE_KEY = 'studio_chat_session';
const quickReplies = ['I need an e-commerce app', 'Add an AI chatbot to my app', 'Hire a dedicated iOS developer', 'How much does an app cost?'];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [started, setStarted] = useState(Boolean(localStorage.getItem(STORAGE_KEY)));
  const [details, setDetails] = useState({ name: '', email: '' });
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState('bot');
  const [agentName, setAgentName] = useState(null);
  const [agentsOnline, setAgentsOnline] = useState(0);
  const [typing, setTyping] = useState(null);
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const bodyRef = useRef(null);
  const openRef = useRef(open);
  openRef.current = open;

  // Open from buttons elsewhere on the page.
  useEffect(() => {
    const handler = () => { if (!openRef.current) track('chat_open', { chat_trigger: 'page_button' }); setOpen(true); setTeaser(false); };
    window.addEventListener('open-chat', handler);
    const t = setTimeout(() => { if (!openRef.current) { setTeaser(true); track('chat_teaser_shown'); } }, 6000);
    return () => { window.removeEventListener('open-chat', handler); clearTimeout(t); };
  }, []);

  // Connect once the visitor has started a conversation.
  useEffect(() => {
    if (!started || socketRef.current) return;
    let cancelled = false;
    let socket;
    // socket.io is loaded only when a chat starts, keeping the first page load small.
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return;
      socket = io({ transports: ['websocket', 'polling'] });
      socketRef.current = socket;
      wire(socket);
    });
    function wire(socket) {
      const join = () => {
        setConnected(true);
        socket.emit('visitor:start', { sessionId: localStorage.getItem(STORAGE_KEY), ...details, attribution: getAttribution() }, (res) => {
          if (res?.error) return;
          localStorage.setItem(STORAGE_KEY, res.sessionId);
          setMessages(res.messages);
          setMode(res.mode);
          setAgentName(res.agentName);
        });
      };
      socket.on('connect', join);
      socket.on('disconnect', () => setConnected(false));
      socket.on('presence', ({ agentsOnline: n }) => setAgentsOnline(n));
      socket.on('message', (m) => {
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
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
    if (open) setUnread(0);
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing, open]);

  const sentRef = useRef(0);
  const send = (text) => {
    const body = (text ?? draft).trim();
    if (!body || !socketRef.current) return;
    sentRef.current += 1;
    track('chat_message_sent', {
      chat_mode: mode,
      message_number: sentRef.current,
      quick_reply: text !== undefined ? text : undefined,
    });
    if (sentRef.current === 1) track('chat_engaged', { chat_mode: mode });
    if (sentRef.current === 3) track('generate_lead', { lead_source: 'live_chat', chat_mode: mode });
    socketRef.current.emit('visitor:message', { body });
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
  const headerSub = mode === 'agent' ? 'Team member · Live' : mode === 'waiting' ? 'Connecting you to the team…' : 'AI assistant · Replies instantly';
  const visitorMessages = messages.filter((m) => m.sender === 'visitor').length;

  return (
    <>
      {teaser && !open && (
        <div className="chat-teaser" onClick={() => { track('chat_open', { chat_trigger: 'teaser' }); setOpen(true); setTeaser(false); }}>
          👋 Have an app idea? Ask us anything — we reply instantly.
        </div>
      )}
      <button className="chat-launcher" aria-label={open ? 'Close chat' : 'Open chat'} onClick={() => { track(open ? 'chat_close' : 'chat_open', open ? {} : { chat_trigger: 'launcher' }); setOpen(!open); setTeaser(false); }}>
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
              track('chat_start', { gave_name: Boolean(details.name.trim()), gave_email: Boolean(details.email.trim()) });
              setStarted(true);
            }}>
              <h3 style={{ margin: 0, fontSize: 22 }}>Hi there 👋</h3>
              <p>Tell us about the iOS app you want to build. Our AI assistant answers instantly, and our team can join anytime.</p>
              <input placeholder="Your name (optional)" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} />
              <input type="email" placeholder="Email (optional, so we can follow up)" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
              <button className="btn btn-primary">Start chat</button>
            </form>
          ) : (
            <>
              <div className="chat-body" ref={bodyRef} aria-live="polite">
                {!connected && messages.length === 0 && <div className="msg system">Connecting…</div>}
                {messages.map((m, i) => {
                  const prev = messages[i - 1];
                  const showMeta = m.sender === 'agent' && (prev?.sender !== 'agent' || prev?.agent_name !== m.agent_name);
                  return (
                    <div key={m.id} style={{ display: 'contents' }}>
                      {showMeta && <div className="msg-meta">{m.agent_name}</div>}
                      <div className={`msg ${m.sender}`}>{m.body}</div>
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
                ) : <span style={{ color: 'var(--ink-3)' }}>{mode === 'waiting' ? 'A team member will join shortly' : 'You are chatting with our team'}</span>}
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
                <button className="send-btn" aria-label="Send" disabled={!draft.trim() || !connected}><ArrowUp size={20} /></button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
