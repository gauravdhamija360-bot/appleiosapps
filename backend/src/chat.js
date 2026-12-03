import { query } from './db.js';
import { verifyAgentToken } from './auth.js';
import { generateBotReply } from './bot.js';
import { cleanAttribution } from './attribution.js';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const room = (id) => `session:${id}`;
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

const VISITOR_TTL_MS = 45_000; // a visitor drops off the live list this long after their last heartbeat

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
    return list.map((v) => ({ ...v, chat: sessions.get(v.chatSessionId) || null, inChat: Boolean(visitorSockets.get(v.chatSessionId)) }));
  }

  let visitorsTimer = null;
  const broadcastVisitors = () => {
    if (visitorsTimer) return;
    visitorsTimer = setTimeout(async () => {
      visitorsTimer = null;
      try { io.to('agents').emit('visitors', await visitorList()); } catch (err) { console.error('[chat] visitors', err); }
    }, 1000);
  };

  setInterval(() => {
    const cutoff = Date.now() - VISITOR_TTL_MS;
    let changed = false;
    for (const [id, v] of visitors) if (v.lastSeen < cutoff) { visitors.delete(id); invites.delete(id); changed = true; }
    if (changed) broadcastVisitors();
  }, 10_000).unref();

  async function getSession(id) {
    const { rows } = await query(
      `SELECT s.*, a.name AS agent_name FROM chat_sessions s LEFT JOIN agents a ON a.id = s.agent_id WHERE s.id = $1`,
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

  async function runBot(sessionId) {
    const session = await getSession(sessionId);
    if (!session || session.mode !== 'bot' || session.status !== 'open') return;
    io.to(room(sessionId)).emit('typing', { from: 'bot', typing: true });
    try {
      const { rows: history } = await query(
        'SELECT sender, body FROM chat_messages WHERE session_id = $1 ORDER BY id DESC LIMIT 40',
        [sessionId],
      );
      const reply = await generateBotReply(history.reverse(), {
        name: session.visitor_name,
        email: session.visitor_email,
      });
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
      onlineAgents.set(socket.id, { agent, available: socket.handshake.auth?.available !== false });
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
        let session = v.chatSessionId ? await getSession(v.chatSessionId) : null;
        if (!session) {
          const { rows } = await query(
            `INSERT INTO chat_sessions (mode, agent_id, attribution) VALUES ('agent', $1, $2) RETURNING id`,
            [agent.sub, v.attribution || null],
          );
          session = await getSession(rows[0].id);
          v.chatSessionId = session.id;
          await addMessage(session.id, 'system', `${agent.name} from our team has joined. You're now chatting with a real person.`);
        } else {
          if (session.status === 'closed') await query(`UPDATE chat_sessions SET status = 'open' WHERE id = $1`, [session.id]);
          await joinSession(session.id);
        }
        await addMessage(session.id, 'agent', text, agent.name);
        invites.set(v.id, { sessionId: session.id, agentName: agent.name, body: text });
        broadcastVisitors();
        ack({ ok: true, sessionId: session.id });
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

    on('visitor:start', async ({ sessionId: requested, name, email, attribution }, ack) => {
      let session = UUID_RE.test(requested || '') ? await getSession(requested) : null;
      if (!session) {
        const { rows } = await query(
          'INSERT INTO chat_sessions (visitor_name, visitor_email, attribution) VALUES ($1, $2, $3) RETURNING id',
          [clean(name, 120) || null, clean(email, 200) || null, cleanAttribution(attribution)],
        );
        session = await getSession(rows[0].id);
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
      runBot(sessionId).catch((err) => console.error('[chat] bot failed', err));
    });

    on('visitor:details', async ({ name, email }, ack) => {
      if (!sessionId) return ack({ error: 'No session' });
      await query('UPDATE chat_sessions SET visitor_name = COALESCE($2, visitor_name), visitor_email = COALESCE($3, visitor_email) WHERE id = $1', [
        sessionId,
        clean(name, 120) || null,
        clean(email, 200) || null,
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

  router.post('/presence', presenceLimiter, (req, res) => {
    const b = req.body || {};
    const id = String(b.visitorId || '');
    if (!VISITOR_RE.test(id)) return res.status(400).json({ error: 'Invalid visitor' });
    const now = Date.now();
    const path = clean(b.path, 200) || '/';
    let v = visitors.get(id);
    if (!v) {
      const a = cleanAttribution(b.attribution);
      v = {
        id, firstSeen: now, pages: [], attribution: a,
        source: a ? [a.source, a.medium].filter(Boolean).join(' / ') + (a.campaign ? ` · ${a.campaign}` : '') : '(direct)',
      };
      visitors.set(id, v);
    }
    if (v.path !== path) v.pages = [...v.pages, path].slice(-20);
    Object.assign(v, {
      path,
      title: clean(b.title, 160),
      device: b.device === 'mobile' || b.device === 'tablet' ? b.device : 'desktop',
      visible: b.visible !== false,
      lastSeen: now,
    });
    if (UUID_RE.test(b.chatSessionId || '')) v.chatSessionId = b.chatSessionId;
    const invite = invites.get(id) || null;
    if (invite) invites.delete(id);
    broadcastVisitors();
    res.json({ invite });
  });

  router.post('/presence/leave', presenceLimiter, (req, res) => {
    const id = String(req.body?.visitorId || '');
    if (visitors.delete(id)) broadcastVisitors();
    res.status(204).end();
  });

  return router;
}
