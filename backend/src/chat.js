import { query } from './db.js';
import { verifyAgentToken } from './auth.js';
import { generateBotReply } from './bot.js';
import { cleanAttribution } from './attribution.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const room = (id) => `session:${id}`;
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

export function attachChat(io) {
  const onlineAgents = new Map(); // socket.id -> agent

  const broadcastPresence = () => io.emit('presence', { agentsOnline: onlineAgents.size });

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
      onlineAgents.set(socket.id, agent);
      broadcastPresence();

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
          await addMessage(sessionId, 'system', `${agent.name} joined the chat`);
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
      sessionId = session.id;
      socket.join(room(sessionId));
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
  });
}
