import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from './db.js';
import { requireAgent, signAgentToken } from './auth.js';
import { cleanAttribution } from './attribution.js';

export function createRouter(io) {
  const router = Router();

  router.get('/health', async (_req, res) => {
    await query('SELECT 1');
    res.json({ ok: true });
  });

  // ---------- Public: project inquiries / quote requests ----------
  const inquiryLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
  const inquirySchema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    phone: z.string().trim().max(40).optional().or(z.literal('')),
    company: z.string().trim().max(160).optional().or(z.literal('')),
    appType: z.string().trim().min(2).max(80),
    engagement: z.string().trim().max(80).optional().or(z.literal('')),
    budget: z.string().trim().max(80).optional().or(z.literal('')),
    timeline: z.string().trim().max(80).optional().or(z.literal('')),
    message: z.string().trim().min(10).max(5000),
  });

  router.post('/inquiries', inquiryLimiter, async (req, res) => {
    const parsed = inquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please check the highlighted fields.', issues: parsed.error.issues });
    }
    const d = parsed.data;
    const { rows } = await query(
      `INSERT INTO inquiries (name, email, phone, company, app_type, engagement, budget, timeline, message, attribution)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [d.name, d.email.toLowerCase(), d.phone || null, d.company || null, d.appType, d.engagement || null,
        d.budget || null, d.timeline || null, d.message, cleanAttribution(req.body.attribution)],
    );
    io.to('agents').emit('inquiry:new', rows[0]);
    res.status(201).json({ id: rows[0].id });
  });

  // ---------- Agent auth ----------
  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });
  router.post('/admin/login', loginLimiter, async (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const password = String(req.body?.password || '');
    const { rows } = await query('SELECT * FROM agents WHERE email = $1', [email]);
    const agent = rows[0];
    if (!agent || !(await bcrypt.compare(password, agent.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.json({ token: signAgentToken(agent), agent: { id: agent.id, name: agent.name, email: agent.email } });
  });

  // ---------- Agent console ----------
  router.get('/admin/stats', requireAgent, async (_req, res) => {
    const { rows } = await query(`
      SELECT
        (SELECT count(*) FROM inquiries)::int                                   AS total_inquiries,
        (SELECT count(*) FROM inquiries WHERE status = 'new')::int              AS new_inquiries,
        (SELECT count(*) FROM chat_sessions WHERE status = 'open')::int         AS open_chats,
        (SELECT count(*) FROM chat_sessions WHERE mode = 'waiting' AND status = 'open')::int AS waiting_chats
    `);
    res.json(rows[0]);
  });

  router.get('/admin/inquiries', requireAgent, async (req, res) => {
    const status = req.query.status;
    const { rows } = status
      ? await query('SELECT * FROM inquiries WHERE status = $1 ORDER BY created_at DESC LIMIT 500', [status])
      : await query('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 500');
    res.json(rows);
  });

  const inquiryUpdate = z.object({
    status: z.enum(['new', 'contacted', 'quoted', 'won', 'lost']).optional(),
    notes: z.string().max(5000).optional(),
  });
  router.patch('/admin/inquiries/:id', requireAgent, async (req, res) => {
    const parsed = inquiryUpdate.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid update' });
    const { status, notes } = parsed.data;
    const { rows } = await query(
      `UPDATE inquiries SET status = COALESCE($2, status), notes = COALESCE($3, notes), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [req.params.id, status ?? null, notes ?? null],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  });

  router.get('/admin/chats', requireAgent, async (req, res) => {
    const status = req.query.status === 'closed' ? 'closed' : 'open';
    const { rows } = await query(
      `SELECT s.*, a.name AS agent_name,
              v.country, v.country_code, v.region, v.city, v.postal, v.device, v.browser, v.os, v.timezone,
              COALESCE(s.ip, v.ip) AS ip
         FROM chat_sessions s
         LEFT JOIN agents a ON a.id = s.agent_id
         LEFT JOIN visitors v ON v.id = s.visitor_id
       WHERE s.status = $1 ORDER BY s.updated_at DESC LIMIT 200`,
      [status],
    );
    res.json(rows);
  });

  router.get('/admin/chats/:id/messages', requireAgent, async (req, res) => {
    const { rows } = await query('SELECT * FROM chat_messages WHERE session_id = $1 ORDER BY id', [req.params.id]);
    res.json(rows);
  });

  router.delete('/admin/chats/:id', requireAgent, async (req, res) => {
    const { rowCount } = await query('DELETE FROM chat_sessions WHERE id = $1', [req.params.id]);
    io.to('agents').emit('session:deleted', { id: req.params.id });
    res.status(rowCount ? 204 : 404).end();
  });

  // ---------- Visitor records ----------
  router.get('/admin/visitors', requireAgent, async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const params = [limit, offset];
    let where = '';
    if (q) {
      params.push(`%${q}%`);
      where = `WHERE v.ip ILIKE $3 OR v.city ILIKE $3 OR v.country ILIKE $3 OR v.region ILIKE $3 OR v.postal ILIKE $3
               OR v.id ILIKE $3 OR v.timezone ILIKE $3 OR v.attribution::text ILIKE $3
               OR EXISTS (SELECT 1 FROM chat_sessions c WHERE c.visitor_id = v.id AND (c.visitor_name ILIKE $3 OR c.visitor_email ILIKE $3))`;
    }
    const { rows } = await query(
      `SELECT v.*, count(*) OVER()::int AS total,
              (SELECT count(*)::int FROM chat_sessions c WHERE c.visitor_id = v.id) AS chats,
              (SELECT c.visitor_name FROM chat_sessions c WHERE c.visitor_id = v.id AND c.visitor_name IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS name,
              (SELECT c.visitor_email FROM chat_sessions c WHERE c.visitor_id = v.id AND c.visitor_email IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS email
         FROM visitors v ${where}
        ORDER BY v.last_seen DESC LIMIT $1 OFFSET $2`,
      params,
    );
    res.json({ total: rows[0]?.total || 0, rows });
  });

  router.get('/admin/visitors/map', requireAgent, async (_req, res) => {
    const { rows } = await query(
      `SELECT round(lat::numeric, 2)::float AS lat, round(lon::numeric, 2)::float AS lon,
              max(city) AS city, max(region) AS region, max(country) AS country, count(*)::int AS visitors
         FROM visitors WHERE lat IS NOT NULL AND lon IS NOT NULL
        GROUP BY 1, 2 ORDER BY visitors DESC LIMIT 2000`,
    );
    res.json(rows);
  });

  router.get('/admin/visitors/:id', requireAgent, async (req, res) => {
    const { rows } = await query('SELECT * FROM visitors WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Not found' });
    const [{ rows: pageviews }, { rows: chats }] = await Promise.all([
      query('SELECT path, title, ip, created_at FROM visitor_pageviews WHERE visitor_id = $1 ORDER BY id DESC LIMIT 1000', [req.params.id]),
      query(`SELECT s.id, s.status, s.mode, s.visitor_name, s.visitor_email, s.last_message, s.created_at, s.updated_at,
                    (SELECT count(*)::int FROM chat_messages m WHERE m.session_id = s.id) AS messages
               FROM chat_sessions s WHERE s.visitor_id = $1 ORDER BY s.created_at DESC`, [req.params.id]),
    ]);
    res.json({ visitor: rows[0], pageviews, chats });
  });

  router.delete('/admin/visitors/:id', requireAgent, async (req, res) => {
    const withChats = req.query.chats === '1';
    if (withChats) await query('DELETE FROM chat_sessions WHERE visitor_id = $1', [req.params.id]);
    const { rowCount } = await query('DELETE FROM visitors WHERE id = $1', [req.params.id]);
    res.status(rowCount ? 204 : 404).end();
  });

  return router;
}
