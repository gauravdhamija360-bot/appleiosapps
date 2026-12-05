import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Table2, LineChart } from 'lucide-react';
import { useLiveRefresh, LiveBadge } from './live.jsx';

/* Visitor analytics dashboard for the agent console.
   Charts are plain SVG/HTML (no chart library). Palette: validated categorical slots
   1–3 (blue, orange, aqua) + one-hue blue ramp for magnitude. */

const C = { blue: '#257de0', orange: '#f47230', aqua: '#00b894' };
const RAMP = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
const FUNNEL = ['#84b9f3', '#519ced', '#2370cd', '#1757ac']; // ordinal steps, all clear 2:1 on white

const RANGES = [
  ['24h', 'Last 24 hours'],
  ['7d', 'Last 7 days'],
  ['30d', 'Last 30 days'],
  ['90d', 'Last 90 days'],
  ['12m', 'Last 12 months'],
  ['all', 'All time'],
];

export const fmt = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : Number(n || 0).toLocaleString());
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
/** 75 → "1m 15s" */
export const dur = (sec) => {
  const s = Math.round(Number(sec) || 0);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

/** Friendly names for tracked on-site actions. */
export const EVENT_NAMES = {
  cta_click: 'Clicked a button', nav_click: 'Used the menu', footer_click: 'Clicked a footer link', outbound_click: 'Opened an outside link',
  faq_open: 'Opened an FAQ', app_category_filter: 'Filtered app types', contact_email_click: 'Clicked the email address',
  contact_phone_click: 'Clicked the phone number', form_start: 'Started the quote form', form_validation_error: 'Quote form had an error',
  form_submit_error: 'Quote form failed to send', generate_lead: 'Became a lead', chat_open: 'Opened the chat', chat_start: 'Started a chat',
  chat_message_sent: 'Sent a chat message', chat_engaged: 'Chatted (first message)', chat_handoff_request: 'Asked for a human',
  chat_quote_click: 'Clicked “Request a quote” in chat', chat_teaser_shown: 'Saw the chat greeting', chat_agent_joined: 'Team member joined chat',
  chat_agent_reply_received: 'Got a reply from the team', chat_agent_invite_received: 'Got a chat invite from the team', chat_close: 'Closed the chat',
  section_view: 'Viewed a section', scroll_depth: 'Scrolled',
};
const SECTION_NAMES = { about: 'About', apps: 'Apps we build', ai: 'AI & chatbots', hire: 'Hire developers', process: 'Process', faq: 'FAQ', contact: 'Quote form', upgrade: 'iOS 27 upgrade' };

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function bucketLabel(d, bucket, long = false) {
  const t = new Date(d);
  if (bucket === 'hour') return t.toLocaleString([], long ? { weekday: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit' });
  if (bucket === 'month') return t.toLocaleString([], { month: 'short', year: long ? 'numeric' : '2-digit' });
  if (bucket === 'week') return `${long ? 'Week of ' : ''}${t.toLocaleString([], { month: 'short', day: 'numeric' })}`;
  return t.toLocaleString([], long ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
}

/** Clean axis maximum + ticks (0 / 5 / 10 …). */
function niceTicks(max) {
  if (max <= 4) return [0, 1, 2, 3, 4].slice(0, Math.max(2, max + 1));
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const ticks = [];
  for (let v = 0; v <= max + step * 0.999; v += step) ticks.push(Math.round(v));
  return ticks;
}

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/* ---------- Stat tile ---------- */
export const TILE_GRADS = {
  violet: 'linear-gradient(135deg, #7c3aed, #4f46e5)', teal: 'linear-gradient(135deg, #0f766e, #0284c7)',
  pink: 'linear-gradient(135deg, #be185d, #7c3aed)', blue: 'linear-gradient(135deg, #1d4ed8, #7c3aed)',
  green: 'linear-gradient(135deg, #047857, #0f766e)', amber: 'linear-gradient(135deg, #b45309, #be123c)',
  sky: 'linear-gradient(135deg, #0369a1, #4f46e5)', slate: 'linear-gradient(135deg, #334155, #1e293b)',
};

/** Little white trend line for a colour tile. */
function TileSpark({ values = [] }) {
  if (values.length < 2) return null;
  const w = 120; const h = 34;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - (v / max) * (h - 6)}`).join(' ');
  return (
    <svg className="vr-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill="rgba(255,255,255,0.18)" />
      <polyline points={pts} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ---------- Colour stat tile ---------- */
export function Stat({ label, value, prev, format = fmt, note, icon, grad = 'violet', spark, vs = 'previous period' }) {
  const delta = prev ? Math.round(((value - prev) / prev) * 100) : null;
  return (
    <div className="vr-tile an-tile" style={{ background: TILE_GRADS[grad] }}>
      <span className="vr-tile-label"><span aria-hidden="true">{icon}</span> {label}</span>
      <strong>{format(value)}</strong>
      {delta !== null && delta !== 0 && (
        <small className="an-delta">{delta > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{delta > 0 ? '+' : '−'}{Math.abs(delta)}% vs {vs}</small>
      )}
      {note ? <small>{note}</small> : (delta === 0 || delta === null) && <small>{prev ? `Same as ${vs}` : 'No earlier data to compare'}</small>}
      <TileSpark values={spark} />
    </div>
  );
}

/* ---------- Line / area trend with crosshair tooltip ---------- */
export function Trend({ data, series, bucket, height = 240, format = fmt, axisFormat = format }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const pad = { l: 40, r: 14, t: 12, b: 26 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key])));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const x = (i) => pad.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v) => pad.t + ih - (v / top) * ih;
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 70))));

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const i = data.length <= 1 ? 0 : Math.round(((px - pad.l) / iw) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  };

  return (
    <div className="an-trend" ref={ref}>
      <div className="an-card-tools">
        {series.length > 1 && (
          <div className="an-legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} className="line" />{s.label}</span>)}</div>
        )}
        <button className="an-toggle" onClick={() => setTable(!table)} aria-pressed={table}>
          {table ? <><LineChart size={13} /> Chart</> : <><Table2 size={13} /> Table</>}
        </button>
      </div>
      {table ? (
        <div className="an-table">
          <table>
            <thead><tr><th>{bucket === 'hour' ? 'Hour' : bucket === 'month' ? 'Month' : bucket === 'week' ? 'Week' : 'Day'}</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}</tr></thead>
            <tbody>{[...data].reverse().map((d) => <tr key={d.bucket}><td>{bucketLabel(d.bucket, bucket, true)}</td>{series.map((s) => <td key={s.key}>{format(d[s.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div style={{ position: 'relative' }}>
          <svg width={width} height={height} role="img" aria-label={`${series.map((s) => s.label).join(' and ')} over time`}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: 'block', touchAction: 'pan-y' }}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="#ececec" />
                <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="an-axis">{axisFormat(t)}</text>
              </g>
            ))}
            {data.map((d, i) => (i % every === 0 || i === data.length - 1) && (
              <text key={d.bucket} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} className="an-axis">{bucketLabel(d.bucket, bucket)}</text>
            ))}
            {series.map((s, si) => {
              const pts = data.map((d, i) => `${x(i)},${y(d[s.key])}`).join(' ');
              return (
                <g key={s.key}>
                  {si === 0 && data.length > 1 && <polygon points={`${x(0)},${y(0)} ${pts} ${x(data.length - 1)},${y(0)}`} fill={s.color} opacity="0.1" />}
                  <polyline points={pts} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  {data.length > 0 && <circle cx={x(data.length - 1)} cy={y(data[data.length - 1][s.key])} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />}
                </g>
              );
            })}
            {hover !== null && data[hover] && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="#c7c7cc" />
                {series.map((s) => <circle key={s.key} cx={x(hover)} cy={y(data[hover][s.key])} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />)}
              </g>
            )}
          </svg>
          {hover !== null && data[hover] && (
            <div className="an-tip" style={{ left: Math.min(width - 170, Math.max(0, x(hover) + 12)), top: 8 }}>
              <small>{bucketLabel(data[hover].bucket, bucket, true)}</small>
              {series.map((s) => <div key={s.key}><i style={{ background: s.color }} className="line" /><strong>{format(data[hover][s.key])}</strong> {s.label}</div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Ranked horizontal bars ---------- */
export function BarList({ rows, empty = 'No data yet', labelOf = (r) => r.label, sub, format = fmt }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="an-empty">{empty}</p>;
  return (
    <ul className="an-bars">
      {rows.map((r) => (
        <li key={r.label} tabIndex={0} title={`${labelOf(r)}: ${format(r.value)}`}>
          <div className="an-bar-row"><span className="an-bar-label">{labelOf(r)}</span><strong>{format(r.value)}</strong></div>
          {sub && <small className="an-bar-sub">{sub(r)}</small>}
          <div className="an-bar-track"><div className="an-bar" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Tall segmented bar (one whole, split into parts) ---------- */
function Segmented({ parts }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (!total) return <p className="an-empty">No visitors in this period</p>;
  return (
    <div>
      <div className="an-seg" role="img" aria-label={parts.map((p) => `${p.label} ${pct(p.value, total)}%`).join(', ')}>
        {parts.filter((p) => p.value > 0).map((p) => {
          const share = pct(p.value, total);
          return (
            <div key={p.label} style={{ flexGrow: p.value, background: p.color }} title={`${p.label}: ${p.value} (${share}%)`}>
              {share >= 12 && <span>{share}%</span>}
            </div>
          );
        })}
      </div>
      <div className="an-legend" style={{ marginTop: 10 }}>
        {parts.map((p) => <span key={p.label}><i style={{ background: p.color }} />{p.label} · {p.value.toLocaleString()}{pct(p.value, total) < 12 && p.value > 0 ? ` (${pct(p.value, total)}%)` : ''}</span>)}
      </div>
    </div>
  );
}

/* ---------- Day × hour heatmap (sequential blue) ---------- */
function Heatmap({ cells }) {
  const [tip, setTip] = useState(null);
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const c of cells) grid[c.dow - 1][c.hour] = c.value;
  const max = Math.max(0, ...cells.map((c) => c.value));
  const color = (v) => (v === 0 ? '#f5f5f7' : RAMP[Math.min(RAMP.length - 1, 2 + Math.floor((v / max) * (RAMP.length - 3)))]);
  return (
    <div className="an-heat" onPointerLeave={() => setTip(null)}>
      <div className="an-heat-grid">
        <span />
        {Array.from({ length: 24 }, (_, h) => <span key={h} className="an-axis">{h % 3 === 0 ? h : ''}</span>)}
        {grid.map((row, d) => (
          <div key={d} style={{ display: 'contents' }}>
            <span className="an-axis">{DAYS[d]}</span>
            {row.map((v, h) => (
              <i key={h} tabIndex={0} style={{ background: color(v) }}
                onPointerEnter={() => setTip({ d, h, v })} onFocus={() => setTip({ d, h, v })}
                aria-label={`${DAYS[d]} ${h}:00, ${v} page views`} />
            ))}
          </div>
        ))}
      </div>
      <div className="an-heat-foot">
        <span>{tip ? <><strong>{tip.v}</strong> page views · {DAYS[tip.d]} {String(tip.h).padStart(2, '0')}:00–{String(tip.h).padStart(2, '0')}:59</> : 'Hover a cell to see page views'}</span>
        <span className="an-scale">Fewer {RAMP.slice(2).filter((_, i) => i % 2 === 0).map((c) => <i key={c} style={{ background: c }} />)} More</span>
      </div>
    </div>
  );
}

/* ---------- Funnel (ordinal blue steps) ---------- */
export function Funnel({ steps }) {
  const top = Math.max(1, steps[0].value);
  return (
    <ul className="an-funnel">
      {steps.map((s, i) => (
        <li key={s.label} title={`${s.label}: ${s.value}`}>
          <div className="an-bar-row"><span>{s.label}</span><strong>{fmt(s.value)}{i > 0 && <small> · {Math.min(100, pct(s.value, top))}% of visitors</small>}</strong></div>
          <div className="an-bar-track"><div className="an-bar" style={{ width: `${Math.min(100, Math.max(1.5, (s.value / top) * 100))}%`, background: FUNNEL[i] }} /></div>
        </li>
      ))}
    </ul>
  );
}

const CARD_ICONS = {
  'Visitors over time': '📈', 'Page views over time': '📄', 'Chats and quote requests': '💬', 'Visitor journey': '🧭', Devices: '📲',
  'Where visitors come from': '🧲', 'Most viewed pages': '🔥', 'Landing pages': '🛬', 'Visitor regions': '🌍', Browsers: '🧭',
  'Operating systems': '💻', 'Busiest days and hours': '🗓️', 'Engaged time over time': '⚡', 'Actions over time': '👆',
  'How long visitors stay': '⏳', 'How far visitors scroll': '📜', 'Time spent on each page': '⏱️', 'What visitors do': '🎬',
  'Most clicked buttons, menu items and FAQs': '🖱️', 'Sections reached': '🧩',
};
export const Card = ({ title, subtitle, children, wide, icon, tools }) => (
  <section className={`an-card${wide ? ' wide' : ''}`}>
    <header><h3><span className="an-ico" aria-hidden="true">{icon || CARD_ICONS[title] || '📊'}</span>{title}{tools}</h3>{subtitle && <p>{subtitle}</p>}</header>
    {children}
  </section>
);

export default function Analytics({ token, api, socket, liveCount }) {
  const [range, setRange] = useState(() => localStorage.getItem('studio_analytics_range') || '30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    let alive = true;
    const load = () => {
      setLoading(true);
      api(`/admin/analytics?range=${range}&tz=${encodeURIComponent(tz)}`, token)
        .then((d) => { if (alive) { setData(d); setError(''); } })
        .catch((e) => alive && setError(e.message))
        .finally(() => alive && setLoading(false));
    };
    load();
    return () => { alive = false; };
  }, [range, token, api, tz]);
  // Live: refresh quietly (no fading) when visitors, chats or quote requests change, and every 20 seconds.
  const [liveAt] = useLiveRefresh(
    () => api(`/admin/analytics?range=${range}&tz=${encodeURIComponent(tz)}`, token).then(setData),
    { socket, events: ['records:changed', 'chat:new', 'inquiry:new', 'contact:captured'], interval: 20000 },
  );

  const pick = (r) => { setRange(r); localStorage.setItem('studio_analytics_range', r); };
  const t = data?.totals;
  const p = data?.previous;
  const devColor = { mobile: C.blue, desktop: C.orange, tablet: C.aqua };

  return (
    <div className={`analytics${loading && data ? ' refreshing' : ''}`}>
      <div className="an-filters">
        {RANGES.map(([k, label]) => <button key={k} className={`chip${range === k ? ' active' : ''}`} onClick={() => pick(k)}>{label}</button>)}
        <small>Times in {tz.replace(/_/g, ' ')}</small><LiveBadge at={liveAt} />
      </div>
      {error && <div className="form-alert error">{error}</div>}
      {!data ? <div className="an-loading">Loading analytics…</div> : (
        <>
          <div className="an-stats">
            <div className="vr-tile an-tile" style={{ background: TILE_GRADS.green }}><span className="vr-tile-label"><i className="pulse" /> On the site right now</span><strong>{liveCount}</strong><small>Live, updates every few seconds</small></div>
            <Stat icon="👥" label="Visitors" value={t.visitors} prev={p.visitors} grad="violet" spark={data.series.map((d) => d.visitors)} />
            <Stat icon="✨" label="New visitors" value={t.new_visitors} prev={p.new_visitors} grad="sky" spark={data.series.map((d) => d.new_visitors)} />
            <Stat icon="📄" label="Page views" value={t.pageviews} prev={p.pageviews} grad="teal" spark={data.series.map((d) => d.pageviews)} />
            <Stat icon="💬" label="Chats started" value={t.chats} prev={p.chats} grad="blue" spark={data.series.map((d) => d.chats)} />
            <Stat icon="🎯" label="Quote requests" value={t.quotes} prev={p.quotes} grad="pink" spark={data.series.map((d) => d.quotes)} />
          </div>

          <div className="an-grid">
            <Card title="Visitors over time" subtitle="Unique visitors and first-time visitors in each period" wide>
              <Trend data={data.series} bucket={data.bucket} series={[{ key: 'visitors', label: 'Visitors', color: C.blue }, { key: 'new_visitors', label: 'New visitors', color: C.orange }]} />
            </Card>
            <Card title="Page views over time" subtitle="Every page opened on the site">
              <Trend data={data.series} bucket={data.bucket} height={200} series={[{ key: 'pageviews', label: 'Page views', color: C.blue }]} />
            </Card>
            <Card title="Chats and quote requests" subtitle="Conversations started and quote forms sent">
              <Trend data={data.series} bucket={data.bucket} height={200} series={[{ key: 'chats', label: 'Chats', color: C.blue }, { key: 'quotes', label: 'Quote requests', color: C.orange }]} />
            </Card>

            <Card title="Visitor journey" subtitle="How far visitors go, from first page to a quote">
              <Funnel steps={[
                { label: 'Visited the site', value: data.funnel.visitors },
                { label: 'Viewed more than one page', value: data.funnel.explored },
                { label: 'Started a chat', value: data.funnel.chats },
                { label: 'Sent a quote request', value: data.funnel.quotes },
              ]} />
            </Card>
            <Card title="Devices" subtitle="What visitors use to browse">
              <Segmented parts={['mobile', 'desktop', 'tablet'].map((k) => ({ label: k[0].toUpperCase() + k.slice(1), value: data.devices.find((d) => d.label === k)?.value || 0, color: devColor[k] }))} />
              <div style={{ height: 18 }} />
              <h4 className="an-sub">New vs returning</h4>
              <Segmented parts={[{ label: 'New', value: data.mix.new || 0, color: C.blue }, { label: 'Returning', value: data.mix.returning || 0, color: C.orange }]} />
            </Card>

            <Card title="Where visitors come from" subtitle="First source: ad, search, social or direct">
              <BarList rows={data.sources} />
            </Card>
            <Card title="Most viewed pages">
              <BarList rows={data.pages} labelOf={(r) => r.title?.split(' | ')[0] || r.label} sub={(r) => `${r.label} · ${r.visitors} visitor${r.visitors === 1 ? '' : 's'}`} />
            </Card>
            <Card title="Landing pages" subtitle="The first page new visitors open">
              <BarList rows={data.landing} />
            </Card>
            <Card title="Visitor regions" subtitle="From the visitor's time zone">
              <BarList rows={data.zones} />
            </Card>
            <Card title="Browsers">
              <BarList rows={data.browsers} />
            </Card>
            <Card title="Operating systems">
              <BarList rows={data.os} />
            </Card>
            <Card title="Busiest days and hours" subtitle={`Page views by weekday and hour (${tz.replace(/_/g, ' ')})`} wide>
              <Heatmap cells={data.heatmap} />
            </Card>
          </div>

          <h2 className="an-section-title">Engagement & actions</h2>
          <p className="an-section-sub">Time counts only while the page is open in front of the visitor and they are active (moving, scrolling, tapping or typing in the last minute).</p>
          <div className="an-stats">
            <Stat icon="⚡" label="Avg. engaged time per visitor" value={data.engagement.avg_visitor_sec} format={dur} grad="pink" note={`Median ${dur(data.engagement.median_visitor_sec)}`} spark={data.engageSeries.map((d) => d.avg_engaged)} />
            <Stat icon="⏱️" label="Avg. time on a page" value={data.engagement.avg_page_sec} format={dur} grad="violet" note="Per page view" />
            <Stat icon="📜" label="Avg. scroll depth" value={data.engagement.avg_scroll} format={(v) => `${v}%`} grad="teal" note="How far down pages are read" />
            <Stat icon="👆" label="Actions taken" value={data.engagement.actions} grad="amber" note="Clicks, chats, forms, FAQ opens…" spark={data.engageSeries.map((d) => d.actions)} />
          </div>
          <div className="an-grid">
            <Card title="Engaged time over time" subtitle="Average active time per visitor in each period">
              <Trend data={data.engageSeries} bucket={data.bucket} height={200} format={dur} axisFormat={(v) => (v < 60 ? `${v}s` : v < 3600 ? `${Math.round(v / 60)}m` : `${Math.round(v / 360) / 10}h`)} series={[{ key: 'avg_engaged', label: 'Avg. engaged time', color: C.blue }]} />
            </Card>
            <Card title="Actions over time" subtitle="Clicks, chats, form steps and other actions">
              <Trend data={data.engageSeries} bucket={data.bucket} height={200} series={[{ key: 'actions', label: 'Actions', color: C.blue }]} />
            </Card>
            <Card title="How long visitors stay" subtitle="Visitors grouped by total engaged time">
              <BarList rows={data.engagedSpread} empty="No engaged time recorded yet" />
            </Card>
            <Card title="How far visitors scroll" subtitle="Page views grouped by deepest scroll point">
              <BarList rows={data.scrollDepth} empty="No scroll data yet" />
            </Card>
            <Card title="Time spent on each page" subtitle="Average engaged time per view (most viewed pages)">
              <BarList rows={data.pageTime} format={dur} labelOf={(r) => r.title?.split(' | ')[0] || r.label}
                sub={(r) => `${r.label} · ${r.views} views · ${r.scroll}% avg. scroll`} empty="No page time recorded yet" />
            </Card>
            <Card title="What visitors do" subtitle="On-site actions, most common first">
              <BarList rows={data.actions} labelOf={(r) => EVENT_NAMES[r.label] || r.label.replace(/_/g, ' ')}
                sub={(r) => `${r.visitors} visitor${r.visitors === 1 ? '' : 's'}`} empty="No actions recorded yet" />
            </Card>
            <Card title="Most clicked buttons, menu items and FAQs">
              <BarList rows={data.clicked} sub={(r) => EVENT_NAMES[r.event] || r.event} empty="No clicks recorded yet" />
            </Card>
            <Card title="Sections reached" subtitle="Visitors who scrolled each homepage section into view">
              <BarList rows={data.sections} labelOf={(r) => SECTION_NAMES[r.label] || r.label} empty="No section views yet" />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
