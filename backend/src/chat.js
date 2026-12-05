import { query } from './db.js';
import { verifyAgentToken } from './auth.js';
import { generateBotReply, contactAsk, contactThanks, contactReminder } from './bot.js';
import { cleanAttribution } from './attribution.js';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { clientIp, parseUserAgent, lookupIp } from './visitorinfo.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?\d[\d\s().-]{6,}\d)/;
const SKIP_RE = /^\s*(skip|no|nope|no thanks|not now|later|n\/a|na|maybe later|prefer not|no thank you)\b/i;

/** Email / phone typed into a chat message, if any. */
function extractContact(text) {
  const t = String(text || '');
  const email = t.match(EMAIL_RE)?.[0]?.toLowerCase() || null;
  const withoutEmail = email ? t.replace(EMAIL_RE, ' ') : t;
  const rawPhone = withoutEmail.match(PHONE_RE)?.[0] || null;
  const digits = rawPhone ? rawPhone.replace(/\D/g, '') : '';
  const phone = digits.length >= 7 && digits.length <= 15 ? rawPhone.trim() : null;
  return { email, phone };
}
const room = (id) => `session:${id}`;
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

// A visitor drops off the live list this long after their last heartbeat. Background tabs are given longer,
// because browsers slow their timers to about once a minute.
const VISITOR_TTL_MS = 45_000;
const HIDDEN_VISITOR_TTL_MS = 180_000;
const INVITE_TTL_MS = 30 * 60_000; // an unanswered "Start chat" invite waits this long for the visitor to come back

/** Attaches live chat to socket.io and returns an Express router for visitor presence. */
export function attachChat(io) {
  const onlineAgents = new Map(); // socket.id -> { agent, available }
  // Live visitors, kept in memory only (anonymous random id from the browser, never written to the database).
  const visitors = new Map(); // visitorId -> { id, path, title, pages, device, source, firstSeen, lastSeen, chatSessionId }
  const invites = new Map(); // visitorId -> { sessionId, agentName, body }
  const visitorSockets = new Map(); // chat session id -> number of connected visitor sockets

  const availableAgents = () => [...onlineAgents.values()].filter((a) => a.available).length;
  const broadcastPresence = () => io.emit('presence', { agentsOnline: availableAgents() });

  async function visitorList() {
    const list = [...visitors.values()].sort((a, b) => b.lastSeen - a.lastSeen);
    const ids = list.map((v) => v.chatSessionId).filter(Boolean);
    const sessions = new Map();
    if (ids.length) {
      const { rows } = await query(
        `SELECT s.id, s.mode, s.status, s.visitor_name, s.visitor_email, a.name AS agent_name
           FROM chat_sessions s LEFT JOIN agents a ON a.id = s.agent_id WHERE s.id = ANY($1::uuid[])`,
        [ids],
      );
      for (const r of rows) sessions.set(r.id, r);
    }
    return list.map(({ userAgent, attribution, leaveTimer, inviteLock, pvId, pvBase, pvSeconds, ...v }) => ({ ...v, ...(v.geo || {}), chat: sessions.get(v.chatSessionId) || null, inChat: Boolean(visitorSockets.get(v.chatSessionId)), invitePending: invites.has(v.id) }));
  }

  // Tells open consoles that visitor records changed, at most every few seconds.
  let recordsTimer = null;
  const recordsChanged = () => {
    if (recordsTimer) return;
    recordsTimer = setTimeout(() => { recordsTimer = null; io.to('agents').emit('records:changed'); }, 4000);
  };

  let visitorsTimer = null;
  const broadcastVisitors = () => {
    if (visitorsTimer) return;
    visitorsTimer = setTimeout(async () => {
      visitorsTimer = null;
      try { io.to('agents').emit('visitors', await visitorList()); } catch (err) { console.error('[chat] visitors', err); }
    }, 1000);
  };

  setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [id, v] of visitors) {
      if (now - v.lastSeen > (v.visible ? VISITOR_TTL_MS : HIDDEN_VISITOR_TTL_MS)) { visitors.delete(id); changed = true; }
    }
    // Pending invites survive the visitor briefly dropping off the list, so they still see it when they come back.
    for (const [id, inv] of invites) if (now - inv.at > INVITE_TTL_MS) invites.delete(id);
    if (changed) broadcastVisitors();
  }, 10_000).unref();

  async function getSession(id) {
    const { rows } = await query(
      `SELECT s.*, a.name AS agent_name,
              v.country, v.country_code, v.region, v.city, v.postal, v.device, v.browser, v.os, v.timezone,
              COALESCE(s.ip, v.ip) AS ip
         FROM chat_sessions s LEFT JOIN agents a ON a.id = s.agent_id LEFT JOIN visitors v ON v.id = s.visitor_id
        WHERE s.id = $1`,
      [id],
    );
    return rows[0] || null;
  }

  async function pushSessionUpdate(id) {
    const session = await getSession(id);
    if (session) {
      io.to('agents').emit('session:update', session);
      io.to(room(id)).emit('session:state', { mode: session.mode, status: session.status, agentName: session.agent_name });
    }
    return session;
  }

  async function addMessage(sessionId, sender, body, agentName = null) {
    const { rows } = await query(
      `INSERT INTO chat_messages (session_id, sender, body, agent_name) VALUES ($1, $2, $3, $4) RETURNING *`,
      [sessionId, sender, body, agentName],
    );
    await query(
      `UPDATE chat_sessions SET last_message = $2, updated_at = now(),
         unread_count = unread_count + CASE WHEN $3 = 'visitor' THEN 1 ELSE 0 END
       WHERE id = $1`,
      [sessionId, body.slice(0, 200), sender],
    );
    const message = rows[0];
    io.to(room(sessionId)).emit('message', message);
    io.to('agents').emit('message', message);
    await pushSessionUpdate(sessionId);
    return message;
  }

  /** Saves an email / phone the visitor typed in the chat. Returns what was newly captured. */
  async function captureContact(sessionId, text) {
    const found = extractContact(text);
    if (!found.email && !found.phone) return null;
    const before = await getSession(sessionId);
    const email = found.email && found.email !== before?.visitor_email ? found.email : null;
    const phone = found.phone && found.phone !== before?.visitor_phone ? found.phone : null;
    if (!email && !phone) return null;
    await query('UPDATE chat_sessions SET visitor_email = COALESCE($2, visitor_email), visitor_phone = COALESCE($3, visitor_phone) WHERE id = $1',
      [sessionId, email, phone]);
    const after = await pushSessionUpdate(sessionId);
    io.to('agents').emit('contact:captured', { sessionId, name: after?.visitor_name, email: after?.visitor_email, phone: after?.visitor_phone });
    return { email, phone };
  }

  async function runBot(sessionId, captured = null) {
    const session = await getSession(sessionId);
    if (!session || session.mode !== 'bot' || session.status !== 'open') return;
    io.to(room(sessionId)).emit('typing', { from: 'bot', typing: true });
    try {
      const { rows: history } = await query(
        'SELECT sender, body FROM chat_messages WHERE session_id = $1 ORDER BY id DESC LIMIT 40',
        [sessionId],
      );
      history.reverse();
      const hasContact = Boolean(session.visitor_email || session.visitor_phone);
      const visitorMsgs = history.filter((m) => m.sender === 'visitor');
      const last = visitorMsgs[visitorMsgs.length - 1]?.body || '';
      const visitor = { name: session.visitor_name, email: session.visitor_email, phone: session.visitor_phone };
      let reply;

      if (!hasContact && session.contact_asked === 0) {
        // First thing: ask for an email and phone so the team can follow up, before answering.
        reply = contactAsk(session.visitor_name);
        await query('UPDATE chat_sessions SET contact_asked = 1 WHERE id = $1', [sessionId]);
      } else if (session.contact_asked === 1 && visitorMsgs.length >= 2 && (captured || SKIP_RE.test(last))) {
        // Reply to the ask: thank them (or accept the skip), then answer their earlier question.
        const firstQuestion = visitorMsgs[0]?.body || last;
        const answer = await generateBotReply(history, visitor, { answerText: firstQuestion, justShared: Boolean(captured) });
        reply = `${captured ? contactThanks(captured) : 'No problem, let’s carry on.'}\n\n${answer || ''}`.trim();
        await query('UPDATE chat_sessions SET contact_asked = 2 WHERE id = $1', [sessionId]);
      } else {
        reply = await generateBotReply(history, visitor, { justShared: Boolean(captured) });
        if (captured) reply = `${contactThanks(captured)}\n\n${reply || ''}`.trim();
        // One gentle reminder later in the chat if we still have no way to reach them.
        if (!hasContact && !captured && session.contact_asked < 3 && visitorMsgs.length >= 4) {
          reply = `${reply}\n\n${contactReminder()}`;
          await query('UPDATE chat_sessions SET contact_asked = 3 WHERE id = $1', [sessionId]);
        }
      }
      // A human may have joined while the AI was thinking — let them answer instead.
      const fresh = await getSession(sessionId);
      if (reply && fresh?.mode === 'bot') await addMessage(sessionId, 'bot', reply);
    } finally {
      io.to(room(sessionId)).emit('typing', { from: 'bot', typing: false });
    }
  }

  io.on('connection', (socket) => {
    const token = socket.handshake.auth?.token;
    const agent = token ? verifyAgentToken(token) : null;
    socket.emit('presence', { agentsOnline: onlineAgents.size });

    // Wrap handlers so a failing DB call never crashes the process.
    const on = (event, handler) =>
      socket.on(event, async (payload = {}, ack = () => {}) => {
        try {
          await handler(payload, typeof ack === 'function' ? ack : () => {});
        } catch (err) {
          console.error(`[chat] ${event} failed`, err);
          if (typeof ack === 'function') ack({ error: 'Something went wrong' });
        }
      });

    if (agent) {
      // ---------------- Agent sockets ----------------
      socket.join('agents');
      onlineAgents.set(socket.id, { agent, available: ![false, 'false'].includes(socket.handshake.auth?.available) });
      broadcastPresence();

      on('agent:availability', ({ available }, ack) => {
        const entry = onlineAgents.get(socket.id);
        if (entry) entry.available = Boolean(available);
        broadcastPresence();
        ack({ ok: true, agentsOnline: availableAgents() });
      });

      on('agent:visitors', async (_p, ack) => ack({ visitors: await visitorList() }));

      // Start (or join) a chat with someone browsing the site, as a human.
      on('agent:invite', async ({ visitorId, body }, ack) => {
        const text = clean(body, 4000);
        const v = visitors.get(String(visitorId));
        if (!v) return ack({ error: 'This visitor has left the site.' });
        if (!text) return ack({ error: 'Write a message first.' });
        // One invite at a time per visitor, so a double-click can't open two chats.
        while (v.inviteLock) await v.inviteLock;
        let release;
        v.inviteLock = new Promise((r) => { release = r; });
        try {
        let session = v.chatSessionId ? await getSession(v.chatSessionId) : null;
        if (!session) {
          // The visitor may have dropped off the list and come back: reuse their most recent open chat.
          const { rows: recent } = await query(
            `SELECT id FROM chat_sessions WHERE visitor_id = $1 AND status = 'open' AND created_at > now() - interval '7 days'
              ORDER BY updated_at DESC LIMIT 1`,
            [v.id],
          );
          if (recent[0]) { session = await getSession(recent[0].id); v.chatSessionId = session.id; }
        }
        if (session) {
          if (session.status === 'closed') await query(`UPDATE chat_sessions SET status = 'open' WHERE id = $1`, [session.id]);
          await joinSession(session.id);
        } else {
          const { rows } = await query(
            `INSERT INTO chat_sessions (mode, agent_id, attribution, visitor_id, ip) VALUES ('agent', $1, $2, $3, $4) RETURNING id`,
            [agent.sub, v.attribution || null, v.id, v.ip || null],
          );
          session = await getSession(rows[0].id);
          v.chatSessionId = session.id;
          await addMessage(session.id, 'system', `${agent.name} from our team has joined. You're now chatting with a real person.`);
        }
        await addMessage(session.id, 'agent', text, agent.name);
        invites.set(v.id, { sessionId: session.id, agentName: agent.name, body: text, at: Date.now() });
        broadcastVisitors();
        ack({ ok: true, sessionId: session.id, waiting: !v.visible });
        } finally {
          v.inviteLock = null;
          release();
        }
      });

      on('agent:watch', async ({ sessionId }, ack) => {
        if (!UUID_RE.test(sessionId)) return ack({ error: 'Invalid session' });
        for (const r of socket.rooms) if (r.startsWith('session:')) socket.leave(r);
        socket.join(room(sessionId));
        await query('UPDATE chat_sessions SET unread_count = 0 WHERE id = $1', [sessionId]);
        await pushSessionUpdate(sessionId);
        ack({ ok: true });
      });

      const joinSession = async (sessionId) => {
        const session = await getSession(sessionId);
        if (!session) return null;
        if (session.mode !== 'agent' || session.agent_id !== agent.sub) {
          await query(`UPDATE chat_sessions SET mode = 'agent', agent_id = $2, status = 'open' WHERE id = $1`, [
            sessionId,
            agent.sub,
          ]);
          await addMessage(sessionId, 'system', `${agent.name} from our team has joined. You're now chatting with a real person.`);
        }
        return getSession(sessionId);
      };

      on('agent:join', async ({ sessionId }, ack) => {
        const session = await joinSession(sessionId);
        ack(session ? { ok: true } : { error: 'Not found' });
      });

      on('agent:message', async ({ sessionId, body }, ack) => {
        const text = clean(body, 4000);
        if (!text || !UUID_RE.test(sessionId)) return ack({ error: 'Empty message' });
        const session = await joinSession(sessionId);
        if (!session) return ack({ error: 'Not found' });
        await addMessage(sessionId, 'agent', text, agent.name);
        ack({ ok: true });
      });

      on('agent:typing', ({ sessionId, typing }) => {
        socket.to(room(sessionId)).emit('typing', { from: 'agent', name: agent.name, typing: Boolean(typing) });
      });

      on('agent:handback', async ({ sessionId }, ack) => {
        await query(`UPDATE chat_sessions SET mode = 'bot', agent_id = NULL WHERE id = $1`, [sessionId]);
        await addMessage(sessionId, 'system', 'You are chatting with our AI assistant again.');
        ack({ ok: true });
      });

      on('agent:close', async ({ sessionId }, ack) => {
        await addMessage(sessionId, 'system', 'This conversation was closed. Thanks for reaching out!');
        await query(`UPDATE chat_sessions SET status = 'closed', updated_at = now() WHERE id = $1`, [sessionId]);
        await pushSessionUpdate(sessionId);
        ack({ ok: true });
      });

      socket.on('disconnect', () => {
        onlineAgents.delete(socket.id);
        broadcastPresence();
      });
      return;
    }

    // ---------------- Visitor sockets ----------------
    let sessionId = null;
    let lastMessageAt = 0;

    const socketIp = clientIp(socket.handshake.headers['x-forwarded-for'], socket.handshake.address);
    on('visitor:start', async ({ sessionId: requested, name, email, phone, attribution, visitorId: vid }, ack) => {
      let session = UUID_RE.test(requested || '') ? await getSession(requested) : null;
      const visitorRef = /^[0-9a-z-]{8,40}$/i.test(vid || '') ? vid : null;
      if (!session) {
        const { rows } = await query(
          'INSERT INTO chat_sessions (visitor_name, visitor_email, visitor_phone, attribution, visitor_id, ip) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
          [clean(name, 120) || null, extractContact(email).email, extractContact(phone).phone, cleanAttribution(attribution), visitorRef, socketIp || null],
        );
        session = await getSession(rows[0].id);
        io.to('agents').emit('chat:new', { sessionId: session.id, name: session.visitor_name, email: session.visitor_email, phone: session.visitor_phone });
        await addMessage(
          session.id,
          'bot',
          "Hi there 👋 I'm the studio's AI assistant. Tell me about the iOS app you have in mind — or press \"Talk to a human\" to reach our team.",
        );
      } else if (session.status === 'closed') {
        await query(`UPDATE chat_sessions SET status = 'open', mode = 'bot', agent_id = NULL WHERE id = $1`, [session.id]);
        session = await pushSessionUpdate(session.id);
      }
      if (sessionId !== session.id) {
        if (sessionId) { socket.leave(room(sessionId)); visitorSockets.set(sessionId, Math.max(0, (visitorSockets.get(sessionId) || 1) - 1)); }
        visitorSockets.set(session.id, (visitorSockets.get(session.id) || 0) + 1);
      }
      sessionId = session.id;
      socket.join(room(sessionId));
      broadcastVisitors();
      const { rows: messages } = await query('SELECT * FROM chat_messages WHERE session_id = $1 ORDER BY id', [sessionId]);
      ack({
        sessionId,
        mode: session.mode,
        agentName: session.agent_name,
        visitorName: session.visitor_name,
        visitorEmail: session.visitor_email,
        visitorPhone: session.visitor_phone,
        messages,
      });
    });

    on('visitor:message', async ({ body }, ack) => {
      if (!sessionId) return ack({ error: 'No session' });
      const text = clean(body, 2000);
      if (!text) return ack({ error: 'Empty message' });
      if (Date.now() - lastMessageAt < 400) return ack({ error: 'Slow down a little' });
      lastMessageAt = Date.now();
      await addMessage(sessionId, 'visitor', text);
      ack({ ok: true });
      const captured = await captureContact(sessionId, text);
      runBot(sessionId, captured).catch((err) => console.error('[chat] bot failed', err));
    });

    on('visitor:details', async ({ name, email, phone }, ack) => {
      if (!sessionId) return ack({ error: 'No session' });
      await query('UPDATE chat_sessions SET visitor_name = COALESCE($2, visitor_name), visitor_email = COALESCE($3, visitor_email), visitor_phone = COALESCE($4, visitor_phone) WHERE id = $1', [
        sessionId,
        clean(name, 120) || null,
        extractContact(email).email,
        extractContact(phone).phone,
      ]);
      await pushSessionUpdate(sessionId);
      ack({ ok: true });
    });

    on('visitor:handoff', async (_payload, ack) => {
      if (!sessionId) return ack({ error: 'No session' });
      const session = await getSession(sessionId);
      if (session.mode === 'agent') return ack({ ok: true });
      await query(`UPDATE chat_sessions SET mode = 'waiting' WHERE id = $1`, [sessionId]);
      const text = onlineAgents.size
        ? 'Connecting you with a team member — they will join this chat in a moment.'
        : "Our team is offline right now. Leave your email and project details here and we'll get back to you very shortly.";
      await addMessage(sessionId, 'system', text);
      io.to('agents').emit('session:waiting', { sessionId });
      ack({ ok: true });
    });

    on('visitor:typing', ({ typing }) => {
      if (sessionId) io.to('agents').emit('typing', { sessionId, from: 'visitor', typing: Boolean(typing) });
    });

    socket.on('disconnect', () => {
      if (!sessionId) return;
      visitorSockets.set(sessionId, Math.max(0, (visitorSockets.get(sessionId) || 1) - 1));
      broadcastVisitors();
    });
  });

  // ---------------- Visitor presence (HTTP heartbeat; no socket needed until a chat starts) ----------------
  const router = Router();
  const presenceLimiter = rateLimit({ windowMs: 60_000, limit: 120 });
  const VISITOR_RE = /^[0-9a-z-]{8,40}$/i;

  /** Saves the visitor record and a page view (kept in the database until deleted in the console). */
  async function recordVisit(v, pagePath, title, isNewPage, chatSessionId) {
    // After a server restart the visitor is new in memory but may still be on the same page load: continue that page view.
    if (isNewPage && !v.pvId) {
      const { rows: last } = await query(
        `SELECT id, path, duration_sec FROM visitor_pageviews WHERE visitor_id = $1 AND created_at > now() - interval '30 minutes' ORDER BY id DESC LIMIT 1`,
        [v.id],
      );
      if (last[0] && last[0].path === pagePath && (Number(v.engagedSeconds) || 0) >= last[0].duration_sec) {
        v.pvId = last[0].id;
        v.pvSeconds = last[0].duration_sec;
        v.pvBase = 0;
        isNewPage = false;
      }
    }
    await query(
      `INSERT INTO visitors (id, ip, country, country_code, region, city, postal, lat, lon, device, browser, os, screen, language,
                             timezone, user_agent, attribution, landing, page_views)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18, $19)
       ON CONFLICT (id) DO UPDATE SET
         visits = visitors.visits + CASE WHEN visitors.last_seen < now() - interval '30 minutes' THEN 1 ELSE 0 END,
         last_seen = now(),
         page_views = visitors.page_views + $19,
         ip = EXCLUDED.ip,
         country = COALESCE(EXCLUDED.country, visitors.country), country_code = COALESCE(EXCLUDED.country_code, visitors.country_code),
         region = COALESCE(EXCLUDED.region, visitors.region), city = COALESCE(EXCLUDED.city, visitors.city),
         postal = COALESCE(EXCLUDED.postal, visitors.postal), lat = COALESCE(EXCLUDED.lat, visitors.lat), lon = COALESCE(EXCLUDED.lon, visitors.lon),
         device = EXCLUDED.device, browser = EXCLUDED.browser, os = EXCLUDED.os, screen = EXCLUDED.screen,
         language = EXCLUDED.language, timezone = EXCLUDED.timezone, user_agent = EXCLUDED.user_agent,
         attribution = COALESCE(visitors.attribution, EXCLUDED.attribution)`,
      [v.id, v.ip, v.geo?.country, v.geo?.country_code, v.geo?.region, v.geo?.city, v.geo?.postal, v.geo?.lat, v.geo?.lon,
        v.device, v.browser, v.os, v.screen, v.language, v.timezone, v.userAgent, v.attribution, v.landing, isNewPage ? 1 : 0],
    );
    if (isNewPage) {
      recordsChanged();
      const { rows } = await query('INSERT INTO visitor_pageviews (visitor_id, path, title, ip) VALUES ($1, $2, $3, $4) RETURNING id', [v.id, pagePath, title || null, v.ip]);
      v.pvId = rows[0].id;
      v.pvSeconds = 0;
      // Time already shown by the browser before this page view row existed (e.g. a tab returning from the background).
      v.pvBase = Math.max(0, Number(v.engagedSeconds) || 0);
    }
    await saveEngagement(v);
    if (chatSessionId) {
      await query('UPDATE chat_sessions SET visitor_id = $2, ip = COALESCE(ip, $3) WHERE id = $1 AND visitor_id IS DISTINCT FROM $2', [chatSessionId, v.id, v.ip]);
    }
  }

  /** Adds newly engaged seconds to the current page view and the visitor's total. */
  async function saveEngagement(v) {
    if (!v.pvId) return;
    const secs = Math.max(0, Math.min((Number(v.engagedSeconds) || 0) - (v.pvBase || 0), 6 * 3600));
    const delta = Math.max(0, secs - (v.pvSeconds || 0));
    const scroll = Math.max(0, Math.min(Number(v.scroll) || 0, 100));
    if (!delta && !scroll) return;
    v.pvSeconds = Math.max(v.pvSeconds || 0, secs);
    await query('UPDATE visitor_pageviews SET duration_sec = GREATEST(duration_sec, $2), max_scroll = GREATEST(max_scroll, $3) WHERE id = $1', [v.pvId, secs, scroll]);
    if (delta) await query('UPDATE visitors SET engaged_sec = engaged_sec + $2 WHERE id = $1', [v.id, delta]);
  }

  router.post('/presence', presenceLimiter, async (req, res) => {
    const b = req.body || {};
    const id = String(b.visitorId || '');
    if (!VISITOR_RE.test(id)) return res.status(400).json({ error: 'Invalid visitor' });
    const ua = parseUserAgent(req.get('user-agent'));
    if (ua.bot) return res.json({ invite: null });
    const now = Date.now();
    const path = clean(b.path, 200) || '/';
    const pagePath = path.split('#')[0] || '/';
    const ip = clientIp(req.get('x-forwarded-for'), req.socket.remoteAddress);
    let v = visitors.get(id);
    if (!v) {
      const a = cleanAttribution(b.attribution);
      v = {
        id, firstSeen: now, pages: [], attribution: a, landing: pagePath,
        source: a ? [a.source, a.medium].filter(Boolean).join(' / ') + (a.campaign ? ` · ${a.campaign}` : '') : '(direct)',
      };
      visitors.set(id, v);
    }
    clearTimeout(v.leaveTimer);
    const isNewPage = v.pagePath !== pagePath;
    if (isNewPage) v.pages = [...v.pages, pagePath].slice(-20);
    if (v.ip !== ip) { v.ip = ip; v.geo = lookupIp(ip); }
    Object.assign(v, {
      path,
      pagePath,
      title: clean(b.title, 160),
      device: ['mobile', 'tablet', 'desktop'].includes(b.device) ? b.device : ua.device,
      browser: ua.browser,
      os: ua.os,
      screen: clean(b.screen, 20) || null,
      language: clean(b.language, 20) || null,
      timezone: clean(b.timezone, 60) || null,
      userAgent: clean(req.get('user-agent'), 400),
      visible: b.visible !== false,
      lastSeen: now,
    });
    v.engagedSeconds = Number(b.engagedSeconds) || 0;
    v.scroll = Number(b.scroll) || 0;
    if (UUID_RE.test(b.chatSessionId || '')) v.chatSessionId = b.chatSessionId;
    const pending = invites.get(id);
    const invite = pending ? { sessionId: pending.sessionId, agentName: pending.agentName, body: pending.body } : null;
    if (pending) invites.delete(id);
    broadcastVisitors();
    res.json({ invite });
    recordVisit(v, pagePath, v.title, isNewPage, v.chatSessionId).catch((err) => console.error('[visitors] save failed', err.message));
  });

  router.post('/presence/leave', presenceLimiter, async (req, res) => {
    const id = String(req.body?.visitorId || '');
    const v = visitors.get(id);
    res.status(204).end();
    if (!v) return;
    // Moving to another page also fires "leave": wait a moment so the journey continues if they're still here.
    clearTimeout(v.leaveTimer);
    v.leaveTimer = setTimeout(() => {
      if (visitors.get(id) === v && Date.now() - v.lastSeen >= 7000) { visitors.delete(id); broadcastVisitors(); }
    }, 8000);
    v.engagedSeconds = Number(req.body?.engagedSeconds) || v.engagedSeconds;
    v.scroll = Number(req.body?.scroll) || v.scroll;
    saveEngagement(v).catch((err) => console.error('[visitors] engagement save failed', err.message));
  });

  // On-site actions (button clicks, sections viewed, FAQ opens, form steps…) sent in small batches by the browser.
  const eventsLimiter = rateLimit({ windowMs: 60_000, limit: 60 });
  const EVENT_RE = /^[a-z_]{2,40}$/;
  router.post('/events', eventsLimiter, async (req, res) => {
    const id = String(req.body?.visitorId || '');
    const list = Array.isArray(req.body?.events) ? req.body.events.slice(0, 50) : [];
    if (!VISITOR_RE.test(id) || !list.length) return res.status(400).json({ error: 'Invalid' });
    if (parseUserAgent(req.get('user-agent')).bot) return res.status(204).end();
    res.status(204).end();
    try {
      await query('INSERT INTO visitors (id, ip) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [id, clientIp(req.get('x-forwarded-for'), req.socket.remoteAddress)]);
      for (const e of list) {
        if (!EVENT_RE.test(String(e?.event || ''))) continue;
        const params = {};
        if (e.params && typeof e.params === 'object') {
          for (const [k, val] of Object.entries(e.params).slice(0, 12)) {
            if (/^[a-z_]{1,40}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof val)) params[k] = typeof val === 'string' ? val.slice(0, 160) : val;
          }
        }
        const at = Date.parse(e.at);
        const when = Number.isFinite(at) && Math.abs(Date.now() - at) < 10 * 60_000 ? new Date(at) : new Date();
        recordsChanged();
        await query('INSERT INTO visitor_events (visitor_id, event, path, params, created_at) VALUES ($1, $2, $3, $4, $5)',
          [id, e.event, clean(e.path, 200) || null, Object.keys(params).length ? params : null, when]);
      }
    } catch (err) { console.error('[visitors] events save failed', err.message); }
  });

  return router;
}
