import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from './db.js';
import { requireAgent, signAgentToken } from './auth.js';
import { cleanAttribution } from './attribution.js';
import { addOverviewRoutes } from './overview.js';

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
      `INSERT INTO inquiries (name, email, phone, company, app_type, engagement, budget, timeline, message, attribution, visitor_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [d.name, d.email.toLowerCase(), d.phone || null, d.company || null, d.appType, d.engagement || null,
        d.budget || null, d.timeline || null, d.message, cleanAttribution(req.body.attribution),
        /^[0-9a-z-]{8,40}$/i.test(String(req.body.visitorId || '')) ? String(req.body.visitorId) : null],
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
    res.json({ token: signAgentToken(agent, { app: req.body?.app === true }), agent: { id: agent.id, name: agent.name, email: agent.email } });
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
    const status = ['new', 'contacted', 'quoted', 'won', 'lost'].includes(req.query.status) ? req.query.status : null;
    // Without limit/offset the console gets a plain array (older clients); with them, { total, rows }.
    const paged = req.query.limit !== undefined;
    const limit = paged ? Math.min(Math.max(Number(req.query.limit) || 25, 1), 500) : 500;
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const params = [limit, offset];
    if (status) params.push(status);
    const { rows } = await query(
      `SELECT i.*, count(*) OVER()::int AS total, v.timezone, v.country, v.country_code, v.city, v.device, v.browser, v.os
         FROM inquiries i LEFT JOIN visitors v ON v.id = i.visitor_id
        ${status ? 'WHERE i.status = $3' : ''}
        ORDER BY i.created_at DESC LIMIT $1 OFFSET $2`,
      params,
    );
    if (!paged) return res.json(rows);
    res.json({ total: rows[0]?.total ?? 0, rows });
  });

  // Counts per status and a 14-day trend for the Quote requests header.
  router.get('/admin/inquiries/summary', requireAgent, async (req, res) => {
    const tzWanted = String(req.query.tz || 'UTC').slice(0, 60);
    const { rows: tzOk } = await query('SELECT 1 FROM pg_timezone_names WHERE name = $1', [tzWanted]);
    const tz = tzOk.length ? tzWanted : 'UTC';
    const [counts, trend] = await Promise.all([
      query(`SELECT count(*)::int AS total,
                    count(*) FILTER (WHERE status = 'new')::int AS new,
                    count(*) FILTER (WHERE status = 'contacted')::int AS contacted,
                    count(*) FILTER (WHERE status = 'quoted')::int AS quoted,
                    count(*) FILTER (WHERE status = 'won')::int AS won,
                    count(*) FILTER (WHERE status = 'lost')::int AS lost,
                    count(*) FILTER (WHERE (created_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date)::int AS today
               FROM inquiries`, [tz]),
      query(`WITH d AS (SELECT generate_series((now() AT TIME ZONE $1)::date - 13, (now() AT TIME ZONE $1)::date, '1 day')::date AS day)
             SELECT d.day, (SELECT count(*) FROM inquiries i WHERE (i.created_at AT TIME ZONE $1)::date = d.day)::int AS n
               FROM d ORDER BY d.day`, [tz]),
    ]);
    res.json({ ...counts.rows[0], trend: trend.rows.map((r) => r.n) });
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
    io.to('agents').emit('inquiry:update', { id: rows[0].id, status: rows[0].status });
    res.json(rows[0]);
  });

  router.get('/admin/chats', requireAgent, async (req, res) => {
    const status = req.query.status === 'closed' ? 'closed' : 'open';
    const { rows } = await query(
      `SELECT s.*, a.name AS agent_name,
              v.country, v.country_code, v.region, v.city, v.postal, v.device, v.browser, v.os, v.timezone,
              COALESCE(s.ip, v.ip) AS ip
              , (SELECT count(*)::int FROM chat_messages m WHERE m.session_id = s.id AND m.sender = 'visitor') AS visitor_messages
         FROM chat_sessions s
         LEFT JOIN agents a ON a.id = s.agent_id
         LEFT JOIN visitors v ON v.id = s.visitor_id
       WHERE s.status = $1 ORDER BY s.updated_at DESC LIMIT 1000`,
      [status],
    );
    res.json(rows);
  });

  router.get('/admin/chats/:id/messages', requireAgent, async (req, res) => {
    const { rows } = await query('SELECT * FROM chat_messages WHERE session_id = $1 ORDER BY id', [req.params.id]);
    res.json(rows);
  });

  const chatContact = z.object({
    visitor_name: z.string().trim().max(120).optional().nullable(),
    visitor_email: z.string().trim().max(200).optional().nullable(),
    visitor_phone: z.string().trim().max(40).optional().nullable(),
  });
  router.patch('/admin/chats/:id', requireAgent, async (req, res) => {
    const parsed = chatContact.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid details' });
    const d = parsed.data;
    const val = (v) => (v === undefined ? undefined : (v || null));
    const sets = []; const params = [req.params.id];
    for (const k of ['visitor_name', 'visitor_email', 'visitor_phone']) {
      if (val(d[k]) !== undefined) { params.push(val(d[k])); sets.push(`${k} = $${params.length}`); }
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    const { rows } = await query(`UPDATE chat_sessions SET ${sets.join(', ')} WHERE id = $1 RETURNING id`, params);
    if (!rows[0]) return res.status(404).json({ error: 'Not found' });
    const { rows: full } = await query(
      `SELECT s.*, a.name AS agent_name, v.country, v.country_code, v.region, v.city, v.postal, v.device, v.browser, v.os, v.timezone, COALESCE(s.ip, v.ip) AS ip
         FROM chat_sessions s LEFT JOIN agents a ON a.id = s.agent_id LEFT JOIN visitors v ON v.id = s.visitor_id WHERE s.id = $1`, [req.params.id]);
    io.to('agents').emit('session:update', full[0]);
    res.json(full[0]);
  });

  router.delete('/admin/chats/:id', requireAgent, async (req, res) => {
    const { rowCount } = await query('DELETE FROM chat_sessions WHERE id = $1', [req.params.id]);
    io.to('agents').emit('session:deleted', { id: req.params.id });
    res.status(rowCount ? 204 : 404).end();
  });

  // ---------- Analytics (visitor trends for the console dashboard) ----------
  const RANGES = {
    '24h': { interval: '24 hours', bucket: 'hour' },
    '7d': { interval: '7 days', bucket: 'day' },
    '30d': { interval: '30 days', bucket: 'day' },
    '90d': { interval: '90 days', bucket: 'day' },
    '12m': { interval: '12 months', bucket: 'week' },
    all: { interval: null, bucket: 'month' },
  };
  router.get('/admin/analytics', requireAgent, async (req, res) => {
    const range = RANGES[req.query.range] ? String(req.query.range) : '30d';
    const { bucket } = RANGES[range];
    // Charts are bucketed in the admin's own time zone.
    const tzWanted = String(req.query.tz || 'UTC').slice(0, 60);
    const { rows: tzOk } = await query('SELECT 1 FROM pg_timezone_names WHERE name = $1', [tzWanted]);
    const tz = tzOk.length ? tzWanted : 'UTC';

    let interval = RANGES[range].interval;
    if (!interval) {
      const { rows } = await query(`SELECT GREATEST(now() - LEAST(
          (SELECT min(created_at) FROM visitor_pageviews), (SELECT min(created_at) FROM chat_sessions),
          (SELECT min(created_at) FROM inquiries), now() - interval '30 days'), interval '30 days')::text AS i`);
      interval = rows[0].i;
    }
    const P = [interval, tz, bucket];
    // $1 interval, $2 tz, $3 bucket. Current window: [now - $1, now]; previous: [now - 2*$1, now - $1].
    const W = `created_at >= now() - $1::interval`;
    const ACTIVE = `SELECT DISTINCT visitor_id FROM visitor_pageviews WHERE ${W}`;

    const [series, totals, prev, sources, pages, landing, devices, browsers, oses, zones, heat, mix, funnel] = await Promise.all([
      query(`WITH b AS (
               SELECT generate_series(date_trunc($3, (now() - $1::interval) AT TIME ZONE $2), date_trunc($3, now() AT TIME ZONE $2), ('1 ' || $3)::interval) AS t)
             SELECT b.t AS bucket,
               (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews p WHERE date_trunc($3, p.created_at AT TIME ZONE $2) = b.t)::int AS visitors,
               (SELECT count(*) FROM visitor_pageviews p WHERE date_trunc($3, p.created_at AT TIME ZONE $2) = b.t)::int AS pageviews,
               (SELECT count(*) FROM visitors v WHERE date_trunc($3, v.first_seen AT TIME ZONE $2) = b.t)::int AS new_visitors,
               (SELECT count(*) FROM chat_sessions c WHERE date_trunc($3, c.created_at AT TIME ZONE $2) = b.t)::int AS chats,
               (SELECT count(*) FROM inquiries i WHERE date_trunc($3, i.created_at AT TIME ZONE $2) = b.t)::int AS quotes
             FROM b ORDER BY b.t`, P),
      query(`SELECT
               (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews WHERE ${W})::int AS visitors,
               (SELECT count(*) FROM visitors WHERE first_seen >= now() - $1::interval)::int AS new_visitors,
               (SELECT count(*) FROM visitor_pageviews WHERE ${W})::int AS pageviews,
               (SELECT count(*) FROM chat_sessions WHERE ${W})::int AS chats,
               (SELECT count(*) FROM inquiries WHERE ${W})::int AS quotes`, [interval]),
      query(`SELECT
               (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews WHERE created_at >= now() - 2 * $1::interval AND created_at < now() - $1::interval)::int AS visitors,
               (SELECT count(*) FROM visitors WHERE first_seen >= now() - 2 * $1::interval AND first_seen < now() - $1::interval)::int AS new_visitors,
               (SELECT count(*) FROM visitor_pageviews WHERE created_at >= now() - 2 * $1::interval AND created_at < now() - $1::interval)::int AS pageviews,
               (SELECT count(*) FROM chat_sessions WHERE created_at >= now() - 2 * $1::interval AND created_at < now() - $1::interval)::int AS chats,
               (SELECT count(*) FROM inquiries WHERE created_at >= now() - 2 * $1::interval AND created_at < now() - $1::interval)::int AS quotes`, [interval]),
      query(`SELECT COALESCE(NULLIF(concat_ws(' / ', attribution->>'source', attribution->>'medium'), ''), '(direct)') AS label, count(*)::int AS value
               FROM visitors WHERE id IN (${ACTIVE}) GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [interval]),
      query(`SELECT path AS label, max(title) AS title, count(*)::int AS value, count(DISTINCT visitor_id)::int AS visitors
               FROM visitor_pageviews WHERE ${W} GROUP BY path ORDER BY 3 DESC LIMIT 8`, [interval]),
      query(`SELECT COALESCE(landing, '/') AS label, count(*)::int AS value FROM visitors
               WHERE first_seen >= now() - $1::interval GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [interval]),
      query(`SELECT COALESCE(device, 'desktop') AS label, count(*)::int AS value FROM visitors WHERE id IN (${ACTIVE}) GROUP BY 1 ORDER BY 2 DESC`, [interval]),
      query(`SELECT COALESCE(browser, 'Other') AS label, count(*)::int AS value FROM visitors WHERE id IN (${ACTIVE}) GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [interval]),
      query(`SELECT COALESCE(os, 'Other') AS label, count(*)::int AS value FROM visitors WHERE id IN (${ACTIVE}) GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [interval]),
      query(`SELECT COALESCE(NULLIF(country, ''), replace(timezone, '_', ' '), 'Unknown') AS label, count(*)::int AS value
               FROM visitors WHERE id IN (${ACTIVE}) GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, [interval]),
      query(`SELECT extract(isodow FROM created_at AT TIME ZONE $2)::int AS dow, extract(hour FROM created_at AT TIME ZONE $2)::int AS hour, count(*)::int AS value
               FROM visitor_pageviews WHERE ${W} GROUP BY 1, 2`, [interval, tz]),
      query(`SELECT count(*) FILTER (WHERE first_seen >= now() - $1::interval)::int AS new,
                    count(*) FILTER (WHERE first_seen < now() - $1::interval)::int AS returning
               FROM visitors WHERE id IN (${ACTIVE})`, [interval]),
      query(`SELECT (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews WHERE ${W})::int AS visitors,
                    (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews WHERE ${W} AND path <> COALESCE((SELECT landing FROM visitors v WHERE v.id = visitor_id), ''))::int AS explored,
                    (SELECT count(DISTINCT visitor_id) FROM chat_sessions WHERE ${W} AND visitor_id IS NOT NULL)::int AS chats,
                    (SELECT count(DISTINCT COALESCE(visitor_id, email)) FROM inquiries WHERE ${W})::int AS quotes`, [interval]),
    ]);
    const [engage, spread, pageTime, actions, buttons, sections, scrollDist, engageSeries] = await Promise.all([
      query(`SELECT COALESCE(round(avg(t)), 0)::int AS avg_visitor_sec, COALESCE(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY t)), 0)::int AS median_visitor_sec,
                    (SELECT COALESCE(round(avg(duration_sec)), 0)::int FROM visitor_pageviews WHERE ${W}) AS avg_page_sec,
                    (SELECT COALESCE(round(avg(max_scroll)), 0)::int FROM visitor_pageviews WHERE ${W}) AS avg_scroll,
                    (SELECT count(*) FROM visitor_events WHERE ${W} AND event NOT IN ('scroll_depth', 'section_view'))::int AS actions
               FROM (SELECT visitor_id, sum(duration_sec) AS t FROM visitor_pageviews WHERE ${W} GROUP BY 1) x`, [interval]),
      query(`SELECT b AS label, count(*)::int AS value FROM (
               SELECT CASE WHEN t < 10 THEN '0–10 s' WHEN t < 30 THEN '10–30 s' WHEN t < 60 THEN '30–60 s'
                           WHEN t < 180 THEN '1–3 min' WHEN t < 600 THEN '3–10 min' ELSE '10 min +' END AS b,
                      CASE WHEN t < 10 THEN 1 WHEN t < 30 THEN 2 WHEN t < 60 THEN 3 WHEN t < 180 THEN 4 WHEN t < 600 THEN 5 ELSE 6 END AS o
                 FROM (SELECT visitor_id, sum(duration_sec) AS t FROM visitor_pageviews WHERE ${W} GROUP BY 1) x) y
             GROUP BY b, o ORDER BY o`, [interval]),
      query(`SELECT path AS label, max(title) AS title, round(avg(duration_sec))::int AS value, round(avg(max_scroll))::int AS scroll, count(*)::int AS views
               FROM visitor_pageviews WHERE ${W} GROUP BY path HAVING count(*) > 0 ORDER BY count(*) DESC LIMIT 8`, [interval]),
      query(`SELECT event AS label, count(*)::int AS value, count(DISTINCT visitor_id)::int AS visitors
               FROM visitor_events WHERE ${W} AND event NOT IN ('scroll_depth', 'section_view') GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, [interval]),
      query(`SELECT COALESCE(params->>'cta_text', params->>'nav_item', params->>'faq_question', 'Unknown') AS label, max(event) AS event, count(*)::int AS value
               FROM visitor_events WHERE ${W} AND event IN ('cta_click', 'nav_click', 'faq_open') GROUP BY 1 ORDER BY 3 DESC LIMIT 10`, [interval]),
      query(`SELECT params->>'section_id' AS label, count(DISTINCT visitor_id)::int AS value
               FROM visitor_events WHERE ${W} AND event = 'section_view' AND params ? 'section_id' GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, [interval]),
      query(`SELECT b AS label, count(*)::int AS value FROM (
               SELECT CASE WHEN max_scroll < 25 THEN 'Under 25%' WHEN max_scroll < 50 THEN '25–49%' WHEN max_scroll < 75 THEN '50–74%'
                           WHEN max_scroll < 90 THEN '75–89%' ELSE '90–100%' END AS b,
                      CASE WHEN max_scroll < 25 THEN 1 WHEN max_scroll < 50 THEN 2 WHEN max_scroll < 75 THEN 3 WHEN max_scroll < 90 THEN 4 ELSE 5 END AS o
                 FROM visitor_pageviews WHERE ${W}) y GROUP BY b, o ORDER BY o`, [interval]),
      query(`WITH b AS (
               SELECT generate_series(date_trunc($3, (now() - $1::interval) AT TIME ZONE $2), date_trunc($3, now() AT TIME ZONE $2), ('1 ' || $3)::interval) AS t)
             SELECT b.t AS bucket,
               COALESCE((SELECT round(sum(duration_sec)::numeric / NULLIF(count(DISTINCT visitor_id), 0))::int
                           FROM visitor_pageviews p WHERE date_trunc($3, p.created_at AT TIME ZONE $2) = b.t), 0) AS avg_engaged,
               (SELECT count(*) FROM visitor_events e WHERE date_trunc($3, e.created_at AT TIME ZONE $2) = b.t
                   AND e.event NOT IN ('scroll_depth', 'section_view'))::int AS actions
             FROM b ORDER BY b.t`, P),
    ]);
    res.json({
      engagement: engage.rows[0], engagedSpread: spread.rows, pageTime: pageTime.rows, actions: actions.rows,
      clicked: buttons.rows, sections: sections.rows, scrollDepth: scrollDist.rows, engageSeries: engageSeries.rows,
      range, bucket, tz,
      series: series.rows, totals: totals.rows[0], previous: prev.rows[0],
      sources: sources.rows, pages: pages.rows, landing: landing.rows, devices: devices.rows,
      browsers: browsers.rows, os: oses.rows, zones: zones.rows, heatmap: heat.rows,
      mix: mix.rows[0], funnel: funnel.rows[0],
    });
  });

  addOverviewRoutes(router);

  // ---------- Visitor records ----------
  // Segments shared by the visitor list and its counts.
  const SEGMENTS = {
    leads: `EXISTS (SELECT 1 FROM inquiries i WHERE i.visitor_id = v.id)`,
    chatted: `EXISTS (SELECT 1 FROM chat_sessions c JOIN chat_messages m ON m.session_id = c.id AND m.sender = 'visitor' WHERE c.visitor_id = v.id)`,
    returning: `v.visits > 1`,
    engaged: `v.engaged_sec >= 30`,
    bounced: `v.engaged_sec < 5 AND v.page_views <= 1`,
  };

  router.get('/admin/visitors', requireAgent, async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 500);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const params = [limit, offset];
    const where = [];
    if (q) {
      params.push(`%${q}%`);
      where.push(`(v.ip ILIKE $3 OR v.city ILIKE $3 OR v.country ILIKE $3 OR v.region ILIKE $3 OR v.postal ILIKE $3
               OR v.id ILIKE $3 OR v.timezone ILIKE $3 OR v.attribution::text ILIKE $3
               OR EXISTS (SELECT 1 FROM chat_sessions c WHERE c.visitor_id = v.id AND (c.visitor_name ILIKE $3 OR c.visitor_email ILIKE $3)))`);
    }
    if (SEGMENTS[req.query.segment]) where.push(SEGMENTS[req.query.segment]);
    if (['mobile', 'tablet', 'desktop'].includes(req.query.device)) { params.push(req.query.device); where.push(`v.device = $${params.length}`); }
    if (req.query.zones) {
      // Country filter: the client sends the time zones that belong to the chosen country.
      const list = String(req.query.zones).split(',').map((z) => z.trim()).filter((z) => /^[A-Za-z0-9_+\-/]{2,60}$/.test(z)).slice(0, 80);
      if (list.length) { params.push(list); where.push(`v.timezone = ANY($${params.length}::text[])`); }
    }
    const { rows } = await query(
      `SELECT v.*, count(*) OVER()::int AS total,
              (SELECT count(*)::int FROM chat_sessions c WHERE c.visitor_id = v.id) AS chats,
              EXISTS (SELECT 1 FROM chat_sessions c JOIN chat_messages m ON m.session_id = c.id AND m.sender = 'visitor' WHERE c.visitor_id = v.id) AS chatted,
              (SELECT count(*)::int FROM inquiries i WHERE i.visitor_id = v.id) AS quotes,
              (SELECT round(avg(max_scroll))::int FROM visitor_pageviews p WHERE p.visitor_id = v.id) AS avg_scroll,
              (SELECT c.visitor_name FROM chat_sessions c WHERE c.visitor_id = v.id AND c.visitor_name IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS name,
              (SELECT c.visitor_email FROM chat_sessions c WHERE c.visitor_id = v.id AND c.visitor_email IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS email
         FROM visitors v ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY v.last_seen DESC LIMIT $1 OFFSET $2`,
      params,
    );
    res.json({ total: rows[0]?.total || 0, rows });
  });

  // Headline numbers, 14-day trends, segment counts and top time zones for the Visitor records header.
  router.get('/admin/visitors/summary', requireAgent, async (req, res) => {
    const tzWanted = String(req.query.tz || 'UTC').slice(0, 60);
    const { rows: tzOk } = await query('SELECT 1 FROM pg_timezone_names WHERE name = $1', [tzWanted]);
    const tz = tzOk.length ? tzWanted : 'UTC';
    const seg = Object.entries(SEGMENTS).map(([k, cond]) => `(SELECT count(*) FROM visitors v WHERE ${cond})::int AS ${k}`).join(',\n');
    const [totals, trend, devices, zones] = await Promise.all([
      query(`SELECT (SELECT count(*) FROM visitors)::int AS total,
                    (SELECT count(*) FROM visitors WHERE (first_seen AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date)::int AS new_today,
                    (SELECT COALESCE(round(avg(engaged_sec) FILTER (WHERE engaged_sec > 0)), 0) FROM visitors)::int AS avg_engaged,
                    ${seg}`, [tz]),
      query(`WITH d AS (SELECT generate_series((now() AT TIME ZONE $1)::date - 13, (now() AT TIME ZONE $1)::date, '1 day')::date AS day)
             SELECT d.day,
               (SELECT count(*) FROM visitors v WHERE (v.first_seen AT TIME ZONE $1)::date = d.day)::int AS visitors,
               (SELECT count(DISTINCT p.visitor_id) FROM visitor_pageviews p WHERE (p.created_at AT TIME ZONE $1)::date = d.day
                   AND EXISTS (SELECT 1 FROM visitors v WHERE v.id = p.visitor_id AND (v.first_seen AT TIME ZONE $1)::date < d.day))::int AS returning,
               (SELECT COALESCE(round(avg(p.duration_sec) FILTER (WHERE p.duration_sec > 0)), 0) FROM visitor_pageviews p WHERE (p.created_at AT TIME ZONE $1)::date = d.day)::int AS engaged,
               (SELECT count(*) FROM inquiries i WHERE (i.created_at AT TIME ZONE $1)::date = d.day)::int AS leads,
               (SELECT count(DISTINCT c.visitor_id) FROM chat_sessions c JOIN chat_messages m ON m.session_id = c.id AND m.sender = 'visitor'
                  WHERE (c.created_at AT TIME ZONE $1)::date = d.day)::int AS chats
             FROM d ORDER BY d.day`, [tz]),
      query(`SELECT COALESCE(device, 'desktop') AS device, count(*)::int AS n FROM visitors GROUP BY 1`),
      query(`SELECT timezone, country_code, count(*)::int AS n FROM visitors GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 400`),
    ]);
    res.json({
      ...totals.rows[0],
      trend: trend.rows,
      devices: Object.fromEntries(devices.rows.map((r) => [r.device, r.n])),
      zones: zones.rows,
    });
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
    const [{ rows: pageviews }, { rows: chats }, { rows: events }] = await Promise.all([
      query('SELECT path, title, ip, duration_sec, max_scroll, created_at FROM visitor_pageviews WHERE visitor_id = $1 ORDER BY id DESC LIMIT 1000', [req.params.id]),
      query(`SELECT s.id, s.status, s.mode, s.visitor_name, s.visitor_email, s.last_message, s.created_at, s.updated_at,
                    (SELECT count(*)::int FROM chat_messages m WHERE m.session_id = s.id) AS messages
               FROM chat_sessions s WHERE s.visitor_id = $1 ORDER BY s.created_at DESC`, [req.params.id]),
      query(`SELECT event, path, params, created_at FROM visitor_events WHERE visitor_id = $1 AND event <> 'scroll_depth'
              ORDER BY id DESC LIMIT 1000`, [req.params.id]),
    ]);
    const { rows: quotes } = await query('SELECT id, name, email, app_type, status, created_at FROM inquiries WHERE visitor_id = $1 ORDER BY id DESC', [req.params.id]);
    res.json({ visitor: rows[0], pageviews, chats, events, quotes });
  });

  router.delete('/admin/visitors/:id', requireAgent, async (req, res) => {
    const withChats = req.query.chats === '1';
    if (withChats) await query('DELETE FROM chat_sessions WHERE visitor_id = $1', [req.params.id]);
    await query('UPDATE inquiries SET visitor_id = NULL WHERE visitor_id = $1', [req.params.id]);
    const { rowCount } = await query('DELETE FROM visitors WHERE id = $1', [req.params.id]);
    res.status(rowCount ? 204 : 404).end();
  });

  return router;
}
