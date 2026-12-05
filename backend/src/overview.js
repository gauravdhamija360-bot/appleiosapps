// Console "Overview": today at a glance, what needs attention, chat and sales performance,
// site health, a feed of everything happening on the site, and CSV exports.
import { query } from './db.js';
import { requireAgent } from './auth.js';
import { config } from './config.js';

const startedAt = Date.now();

async function safeTz(raw) {
  const tz = String(raw || 'UTC').slice(0, 60);
  const { rows } = await query('SELECT 1 FROM pg_timezone_names WHERE name = $1', [tz]);
  return rows.length ? tz : 'UTC';
}

// Activity kinds shown in the feed, newest first. Each row: kind, at, title-ish fields, links.
const ACTIVITY_SQL = `
  SELECT * FROM (
    SELECT 'visitor' AS kind, v.first_seen AS at, v.id AS visitor_id, NULL::uuid AS session_id, NULL::int AS inquiry_id,
           v.landing AS path, NULL AS event, v.country, v.country_code, v.city, v.timezone, v.device, v.browser, v.os,
           COALESCE(NULLIF(concat_ws(' / ', v.attribution->>'source', v.attribution->>'medium'), ''), NULL) AS source,
           NULL AS name, NULL AS email, NULL AS detail
      FROM visitors v WHERE v.first_seen >= now() - $2::interval
    UNION ALL
    SELECT 'return', v.last_seen, v.id, NULL, NULL, v.landing, NULL, v.country, v.country_code, v.city, v.timezone, v.device, v.browser, v.os,
           NULL, NULL, NULL, v.visits::text
      FROM visitors v WHERE v.visits > 1 AND v.last_seen >= now() - $2::interval AND v.last_seen - v.first_seen > interval '30 minutes'
    UNION ALL
    SELECT 'chat', c.created_at, c.visitor_id, c.id, NULL, NULL, NULL, v.country, v.country_code, v.city, v.timezone, v.device, v.browser, v.os,
           NULL, c.visitor_name, c.visitor_email, c.last_message
      FROM chat_sessions c LEFT JOIN visitors v ON v.id = c.visitor_id
     WHERE c.created_at >= now() - $2::interval
       AND EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = c.id AND m.sender = 'visitor')
    UNION ALL
    SELECT 'quote', i.created_at, i.visitor_id, NULL, i.id, NULL, NULL, v.country, v.country_code, v.city, v.timezone, v.device, v.browser, v.os,
           NULL, i.name, i.email, concat_ws(' · ', i.app_type, NULLIF(i.budget, ''))
      FROM inquiries i LEFT JOIN visitors v ON v.id = i.visitor_id WHERE i.created_at >= now() - $2::interval
    UNION ALL
    SELECT 'event', e.created_at, e.visitor_id,
           (SELECT c.id FROM chat_sessions c WHERE c.visitor_id = e.visitor_id ORDER BY c.created_at DESC LIMIT 1), NULL,
           e.path, e.event, v.country, v.country_code, v.city, v.timezone, v.device, v.browser, v.os,
           NULL, NULL, NULL, COALESCE(e.params->>'cta_text', e.params->>'faq_question', e.params->>'nav_item', e.params->>'url')
      FROM visitor_events e JOIN visitors v ON v.id = e.visitor_id
     WHERE e.created_at >= now() - $2::interval
       AND e.event IN ('chat_handoff_request', 'form_start', 'generate_lead', 'contact_email_click', 'contact_phone_click',
                       'cta_click', 'chat_quote_click', 'faq_open', 'outbound_click', 'form_submit_error')
  ) a ORDER BY at DESC LIMIT $1`;

export function addOverviewRoutes(router) {
  router.get('/admin/overview', requireAgent, async (req, res) => {
    const tz = await safeTz(req.query.tz);
    // $1 tz. "today" and "yesterday" are the admin's own calendar days.
    const TODAY = `(now() AT TIME ZONE $1)::date`;
    const day = (col, offset = 0) => `(${col} AT TIME ZONE $1)::date = ${TODAY} - ${offset}`;
    const sameTime = (col) => `${day(col, 1)} AND (${col} AT TIME ZONE $1)::time <= (now() AT TIME ZONE $1)::time`;
    const kpis = (cond) => `
      SELECT (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews WHERE ${cond('created_at')})::int AS visitors,
             (SELECT count(*) FROM visitors WHERE ${cond('first_seen')})::int AS new_visitors,
             (SELECT count(*) FROM visitor_pageviews WHERE ${cond('created_at')})::int AS pageviews,
             (SELECT count(*) FROM chat_sessions c WHERE ${cond('c.created_at')}
                 AND EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = c.id AND m.sender = 'visitor'))::int AS chats,
             (SELECT count(*) FROM chat_sessions WHERE ${cond('created_at')} AND (visitor_email IS NOT NULL OR visitor_phone IS NOT NULL))::int AS contacts,
             (SELECT count(*) FROM inquiries WHERE ${cond('created_at')})::int AS quotes,
             (SELECT COALESCE(round(sum(duration_sec)::numeric / NULLIF(count(DISTINCT visitor_id), 0)), 0) FROM visitor_pageviews WHERE ${cond('created_at')})::int AS avg_engaged`;

    const [today, yesterday, sameTimeYesterday, hourly, attention, chats, replyTime, agents, pipeline, health, week] = await Promise.all([
      query(kpis((c) => day(c)), [tz]),
      query(kpis((c) => day(c, 1)), [tz]),
      query(kpis(sameTime), [tz]),
      query(`WITH h AS (SELECT generate_series(0, 23) AS hour)
             SELECT h.hour,
               (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews p WHERE ${day('p.created_at')} AND extract(hour FROM p.created_at AT TIME ZONE $1) = h.hour)::int AS today,
               (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews p WHERE ${day('p.created_at', 1)} AND extract(hour FROM p.created_at AT TIME ZONE $1) = h.hour)::int AS yesterday
             FROM h ORDER BY h.hour`, [tz]),
      query(`SELECT
               (SELECT count(*) FROM chat_sessions WHERE status = 'open' AND mode = 'waiting')::int AS waiting,
               (SELECT count(*) FROM chat_sessions s WHERE s.status = 'open' AND s.mode = 'agent'
                   AND (SELECT sender FROM chat_messages m WHERE m.session_id = s.id AND m.sender IN ('visitor', 'agent') ORDER BY id DESC LIMIT 1) = 'visitor')::int AS unanswered,
               (SELECT count(*) FROM inquiries WHERE status = 'new')::int AS new_quotes,
               (SELECT count(*) FROM inquiries WHERE status = 'new' AND created_at < now() - interval '24 hours')::int AS stale_quotes,
               (SELECT count(*) FROM chat_sessions s WHERE s.created_at >= now() - interval '7 days' AND (s.visitor_email IS NOT NULL OR s.visitor_phone IS NOT NULL)
                   AND NOT EXISTS (SELECT 1 FROM inquiries i WHERE lower(i.email) = lower(s.visitor_email))
                   AND NOT EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = s.id AND m.sender = 'agent'))::int AS uncontacted_leads`),
      // Chat performance over the last 30 days (only chats where the visitor wrote something).
      query(`WITH s AS (
               SELECT c.*, (SELECT count(*) FROM chat_messages m WHERE m.session_id = c.id AND m.sender = 'visitor') AS vmsg,
                      (SELECT count(*) FROM chat_messages m WHERE m.session_id = c.id) AS msgs,
                      EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = c.id AND m.sender = 'agent') AS team,
                      EXISTS (SELECT 1 FROM visitor_events e WHERE e.visitor_id = c.visitor_id AND e.event = 'chat_handoff_request'
                                AND e.created_at BETWEEN c.created_at AND c.updated_at + interval '1 minute') AS asked
                 FROM chat_sessions c WHERE c.created_at >= now() - interval '30 days')
             SELECT count(*) FILTER (WHERE vmsg > 0)::int AS total,
                    count(*) FILTER (WHERE vmsg > 0 AND NOT team)::int AS ai_only,
                    count(*) FILTER (WHERE team)::int AS with_team,
                    count(*) FILTER (WHERE asked OR mode = 'waiting')::int AS asked_for_person,
                    count(*) FILTER (WHERE vmsg > 0 AND (visitor_email IS NOT NULL OR visitor_phone IS NOT NULL))::int AS with_contact,
                    COALESCE(round(avg(msgs) FILTER (WHERE vmsg > 0), 1), 0)::float AS avg_messages,
                    count(*) FILTER (WHERE status = 'closed' AND vmsg > 0)::int AS closed
               FROM s`),
      // Time from a visitor's message to the team's first reply in that chat.
      query(`SELECT COALESCE(round(avg(secs)), 0)::int AS avg_sec, COALESCE(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY secs)), 0)::int AS median_sec, count(*)::int AS n
               FROM (SELECT extract(epoch FROM a.created_at - (SELECT max(v.created_at) FROM chat_messages v
                                WHERE v.session_id = a.session_id AND v.sender = 'visitor' AND v.created_at <= a.created_at)) AS secs
                       FROM (SELECT DISTINCT ON (session_id) session_id, created_at FROM chat_messages
                              WHERE sender = 'agent' AND created_at >= now() - interval '30 days' ORDER BY session_id, id) a) x
              WHERE secs IS NOT NULL AND secs >= 0`),
      query(`SELECT COALESCE(agent_name, 'Team') AS name, count(*)::int AS replies, count(DISTINCT session_id)::int AS chats, max(created_at) AS last_reply
               FROM chat_messages WHERE sender = 'agent' AND created_at >= now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 6`),
      query(`SELECT count(*)::int AS total,
                    count(*) FILTER (WHERE status = 'new')::int AS new, count(*) FILTER (WHERE status = 'contacted')::int AS contacted,
                    count(*) FILTER (WHERE status = 'quoted')::int AS quoted, count(*) FILTER (WHERE status = 'won')::int AS won,
                    count(*) FILTER (WHERE status = 'lost')::int AS lost,
                    count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS last30,
                    (SELECT json_agg(t) FROM (SELECT app_type AS label, count(*)::int AS value FROM inquiries GROUP BY 1 ORDER BY 2 DESC LIMIT 5) t) AS app_types,
                    (SELECT json_agg(t) FROM (SELECT COALESCE(NULLIF(budget, ''), 'Not given') AS label, count(*)::int AS value FROM inquiries GROUP BY 1 ORDER BY 2 DESC LIMIT 6) t) AS budgets
               FROM inquiries`),
      query(`SELECT pg_database_size(current_database())::bigint AS db_bytes,
                    (SELECT count(*) FROM visitors)::int AS visitors, (SELECT count(*) FROM visitor_pageviews)::int AS pageviews,
                    (SELECT count(*) FROM chat_sessions)::int AS chats, (SELECT count(*) FROM chat_messages)::int AS messages,
                    (SELECT count(*) FROM inquiries)::int AS quotes,
                    (SELECT max(created_at) FROM chat_messages WHERE sender = 'bot') AS last_ai_reply`),
      query(`WITH d AS (SELECT generate_series(${TODAY} - 6, ${TODAY}, '1 day')::date AS day)
             SELECT d.day,
               (SELECT count(DISTINCT visitor_id) FROM visitor_pageviews p WHERE (p.created_at AT TIME ZONE $1)::date = d.day)::int AS visitors,
               (SELECT count(*) FROM chat_sessions c WHERE (c.created_at AT TIME ZONE $1)::date = d.day
                   AND EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = c.id AND m.sender = 'visitor'))::int AS chats,
               (SELECT count(*) FROM inquiries i WHERE (i.created_at AT TIME ZONE $1)::date = d.day)::int AS quotes
             FROM d ORDER BY d.day`, [tz]),
    ]);

    res.json({
      tz,
      today: today.rows[0], yesterday: yesterday.rows[0], sameTimeYesterday: sameTimeYesterday.rows[0],
      hourly: hourly.rows, week: week.rows,
      attention: attention.rows[0],
      chats: { ...chats.rows[0], reply: replyTime.rows[0], agents: agents.rows },
      pipeline: pipeline.rows[0],
      health: {
        ...health.rows[0],
        ai: { enabled: config.aiEnabled, model: config.aiEnabled ? config.aiModel : null },
        uptime_sec: Math.round((Date.now() - startedAt) / 1000),
        server_time: new Date().toISOString(),
      },
    });
  });

  router.get('/admin/activity', requireAgent, async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 300);
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    const { rows } = await query(ACTIVITY_SQL, [limit, `${days} days`]);
    res.json(rows);
  });

  // ---------- CSV exports ----------
  const csvCell = (v) => {
    if (v === null || v === undefined) return '';
    let s = v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formulas
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const toCsv = (rows, cols) => [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');

  const EXPORTS = {
    quotes: {
      sql: `SELECT id, created_at, status, name, email, phone, company, app_type, engagement, budget, timeline, message, notes,
                   attribution->>'source' AS source, attribution->>'medium' AS medium, attribution->>'campaign' AS campaign
              FROM inquiries ORDER BY id DESC`,
    },
    visitors: {
      sql: `SELECT v.id, v.first_seen, v.last_seen, v.visits, v.page_views, v.engaged_sec, v.country, v.region, v.city, v.timezone,
                   v.device, v.browser, v.os, v.language, v.landing,
                   v.attribution->>'source' AS source, v.attribution->>'medium' AS medium, v.attribution->>'campaign' AS campaign,
                   (SELECT c.visitor_name FROM chat_sessions c WHERE c.visitor_id = v.id AND c.visitor_name IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS name,
                   (SELECT c.visitor_email FROM chat_sessions c WHERE c.visitor_id = v.id AND c.visitor_email IS NOT NULL ORDER BY c.created_at DESC LIMIT 1) AS email,
                   (SELECT count(*) FROM chat_sessions c WHERE c.visitor_id = v.id)::int AS chats,
                   (SELECT count(*) FROM inquiries i WHERE i.visitor_id = v.id)::int AS quotes
              FROM visitors v ORDER BY v.last_seen DESC LIMIT 50000`,
    },
    chats: {
      sql: `SELECT s.id, s.created_at, s.updated_at, s.status, s.mode, s.visitor_name, s.visitor_email, s.visitor_phone,
                   v.country, v.city, v.device,
                   (SELECT count(*) FROM chat_messages m WHERE m.session_id = s.id)::int AS messages,
                   (SELECT string_agg(to_char(m.created_at, 'YYYY-MM-DD HH24:MI') || ' ' ||
                       CASE m.sender WHEN 'visitor' THEN COALESCE(s.visitor_name, 'Visitor') WHEN 'agent' THEN COALESCE(m.agent_name, 'Team')
                                     WHEN 'bot' THEN 'AI' ELSE 'System' END || ': ' || m.body, E'\n' ORDER BY m.id)
                      FROM chat_messages m WHERE m.session_id = s.id) AS transcript
              FROM chat_sessions s LEFT JOIN visitors v ON v.id = s.visitor_id
             WHERE EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = s.id AND m.sender = 'visitor')
             ORDER BY s.created_at DESC LIMIT 20000`,
    },
  };

  router.get('/admin/export/:kind', requireAgent, async (req, res) => {
    const ex = EXPORTS[req.params.kind];
    if (!ex) return res.status(404).json({ error: 'Unknown export' });
    const result = await query(ex.sql);
    const cols = result.fields.map((f) => f.name);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="appleiosapps-${req.params.kind}-${stamp}.csv"`);
    res.send(`﻿${toCsv(result.rows, cols)}`);
  });
}
