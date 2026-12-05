import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Card, Stat, Trend, BarList, TILE_GRADS, fmt, dur, EVENT_NAMES } from './Analytics.jsx';
import { useLiveRefresh, LiveBadge } from './live.jsx';
import { TZ_COUNTRY } from '../tzCountries.js';

/* Console home: today at a glance, what needs attention, chat and sales performance,
   site health, everything happening on the site, and exports. */

const C = { blue: '#257de0', orange: '#f47230', aqua: '#00b894' };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const nativeApp = () => (typeof window !== 'undefined' ? window.AdminApp : undefined);

const flag = (cc) => (cc && /^[A-Z]{2}$/i.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '');
const regionNames = typeof Intl !== 'undefined' && Intl.DisplayNames ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
function where(a) {
  const cc = String(a.country_code || TZ_COUNTRY[a.timezone] || '').toUpperCase();
  let name = a.country || '';
  if (!name && cc) { try { name = regionNames?.of(cc) || cc; } catch { name = cc; } }
  return [flag(cc), [a.city, name].filter(Boolean).join(', ')].filter(Boolean).join(' ');
}
const device = (a) => [a.device && a.device[0].toUpperCase() + a.device.slice(1), a.os, a.browser].filter(Boolean).join(' · ');

function since(d) {
  const s = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(d).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
const bytes = (n) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);
const uptime = (s) => (s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 86400)} days ${Math.floor((s % 86400) / 3600)} h`);

const KIND = {
  visitor: { icon: '🟢', group: 'visitors', title: () => 'New visitor arrived' },
  return: { icon: '🔁', group: 'visitors', title: (a) => `Returning visitor (visit ${a.detail})` },
  chat: { icon: '💬', group: 'chats', title: (a) => `Chat started${a.name ? ` by ${a.name}` : ''}` },
  quote: { icon: '⭐', group: 'leads', title: (a) => `Quote request from ${a.name}` },
};
const EVENT_ICON = {
  chat_handoff_request: '🙋', form_start: '📝', generate_lead: '🎯', contact_email_click: '✉️', contact_phone_click: '📞',
  cta_click: '👆', chat_quote_click: '💡', faq_open: '❓', outbound_click: '↗️', form_submit_error: '⚠️',
};
const EVENT_GROUP = { chat_handoff_request: 'chats', generate_lead: 'leads', contact_email_click: 'leads', contact_phone_click: 'leads' };
const FILTERS = [['all', 'Everything'], ['visitors', '🟢 Visitors'], ['chats', '💬 Chats'], ['leads', '⭐ Leads'], ['actions', '👆 Actions']];

function describe(a) {
  if (a.kind !== 'event') return { ...KIND[a.kind], title: KIND[a.kind].title(a) };
  return {
    icon: EVENT_ICON[a.event] || '👆',
    group: EVENT_GROUP[a.event] || 'actions',
    title: `${EVENT_NAMES[a.event] || a.event}${a.detail ? `: “${a.detail.slice(0, 60)}”` : ''}`,
  };
}

/** Save a CSV: through the Android app when inside it, otherwise as a browser download. */
async function downloadCsv(kind, token) {
  const res = await fetch(`/api/admin/export/${kind}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Export failed');
  const name = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || `${kind}.csv`;
  const text = await res.text();
  if (nativeApp()?.saveFile) { nativeApp().saveFile(name, text, 'text/csv'); return; }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function AttentionItem({ icon, count, label, sub, onClick, tone = 'amber' }) {
  if (!count) return null;
  return (
    <button className={`ov-attn ${tone}`} onClick={onClick}>
      <span className="ov-attn-ico" aria-hidden="true">{icon}</span>
      <span><strong>{count} {label}</strong><small>{sub}</small></span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

function Metric({ label, value, sub }) {
  return <div className="ov-metric"><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div>;
}

export default function Overview({ token, api, socket, liveCount, inChatCount, agentName, onTab, onOpenChat, onOpenVisitor }) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [data, setData] = useState(null);
  const [feed, setFeed] = useState([]);
  const [filter, setFilter] = useState('all');
  const [feedSize, setFeedSize] = useState(40);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');

  const load = useCallback(() => Promise.all([
    api(`/admin/overview?tz=${encodeURIComponent(tz)}`, token).then(setData),
    api('/admin/activity?limit=150&days=14', token).then(setFeed),
  ]).then(() => setError('')).catch((e) => setError(e.message)), [api, token, tz]);
  useEffect(() => { load(); }, [load]);
  const [liveAt] = useLiveRefresh(load, {
    socket, events: ['records:changed', 'chat:new', 'inquiry:new', 'inquiry:update', 'contact:captured', 'session:waiting', 'session:update'], interval: 20000,
  });

  const exportCsv = async (kind) => {
    setExporting(kind);
    try { await downloadCsv(kind, token); } catch (e) { setError(e.message); } finally { setExporting(''); }
  };

  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Working late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });

  if (!data) {
    return <div className="analytics">{error ? <div className="form-alert error">{error}</div> : <div className="an-loading">Loading overview…</div>}</div>;
  }

  const t = data.today; const y = data.sameTimeYesterday; const at = data.attention; const ch = data.chats; const pl = data.pipeline; const h = data.health;
  const attnTotal = at.waiting + at.unanswered + at.new_quotes + at.uncontacted_leads;
  const base = new Date(); base.setMinutes(0, 0, 0);
  const hourly = data.hourly.filter((r) => r.hour <= hour).map((r) => ({ ...r, bucket: new Date(base).setHours(r.hour) }));
  const week = data.week.map((r) => ({ ...r, bucket: `${r.day.slice(0, 10)}T12:00:00` }));
  const closedDeals = pl.won + pl.lost;
  const shown = feed.filter((a) => filter === 'all' || describe(a).group === filter);

  const open = (a) => {
    if (a.kind === 'quote') return onTab('inquiries');
    if ((a.kind === 'chat' || a.event === 'chat_handoff_request') && a.session_id) return onOpenChat(a.session_id);
    if (a.visitor_id) return onOpenVisitor(a.visitor_id);
    return undefined;
  };

  return (
    <div className="analytics overview">
      <div className="ov-hello">
        <div>
          <h2>{hello}{agentName ? `, ${agentName.split(' ')[0]}` : ''} 👋</h2>
          <p>{today} · times in {tz.replace(/_/g, ' ')}</p>
        </div>
        <LiveBadge at={liveAt} />
      </div>
      {error && <div className="form-alert error">{error}</div>}

      <section className={`ov-attention${attnTotal ? '' : ' clear'}`}>
        <h3>{attnTotal ? '⚡ Needs you now' : '✅ All clear: nobody is waiting and every quote request has been looked at'}</h3>
        {attnTotal > 0 && (
          <div className="ov-attn-list">
            <AttentionItem icon="🙋" count={at.waiting} label={at.waiting === 1 ? 'visitor wants a person' : 'visitors want a person'} sub="Join the chat now" tone="red" onClick={() => onTab('chats')} />
            <AttentionItem icon="💬" count={at.unanswered} label={at.unanswered === 1 ? 'chat waiting for your reply' : 'chats waiting for your reply'} sub="You joined, the visitor wrote last" onClick={() => onTab('chats')} />
            <AttentionItem icon="📥" count={at.new_quotes} label={at.new_quotes === 1 ? 'new quote request' : 'new quote requests'} sub={at.stale_quotes ? `${at.stale_quotes} older than 24 hours` : 'Not contacted yet'} tone={at.stale_quotes ? 'red' : 'amber'} onClick={() => onTab('inquiries')} />
            <AttentionItem icon="📇" count={at.uncontacted_leads} label={at.uncontacted_leads === 1 ? 'chat lead to follow up' : 'chat leads to follow up'} sub="Shared contact details this week, no team reply or quote yet" tone="violet" onClick={() => onTab('chats')} />
          </div>
        )}
      </section>

      <div className="an-stats">
        <div className="vr-tile an-tile" style={{ background: TILE_GRADS.green }}>
          <span className="vr-tile-label"><i className="pulse" /> On the site right now</span><strong>{liveCount}</strong>
          <small>{inChatCount ? `${inChatCount} in a chat` : 'Live, updates every few seconds'}</small>
        </div>
        <Stat icon="👥" label="Visitors today" value={t.visitors} prev={y.visitors} vs="this time yesterday" grad="violet" spark={data.week.map((d) => d.visitors)} />
        <Stat icon="✨" label="New visitors today" value={t.new_visitors} prev={y.new_visitors} vs="this time yesterday" grad="sky" />
        <Stat icon="📄" label="Page views today" value={t.pageviews} prev={y.pageviews} vs="this time yesterday" grad="teal" />
        <Stat icon="💬" label="Chats today" value={t.chats} prev={y.chats} vs="this time yesterday" grad="blue" spark={data.week.map((d) => d.chats)} />
        <Stat icon="📇" label="Contacts shared today" value={t.contacts} prev={y.contacts} vs="this time yesterday" grad="amber" />
        <Stat icon="🎯" label="Quote requests today" value={t.quotes} prev={y.quotes} vs="this time yesterday" grad="pink" spark={data.week.map((d) => d.quotes)} />
        <Stat icon="⏱️" label="Avg. time per visitor" value={t.avg_engaged} prev={y.avg_engaged} vs="this time yesterday" format={dur} grad="slate" />
      </div>

      <div className="an-grid">
        <Card title="Today, hour by hour" icon="🕒" subtitle="Visitors each hour today, compared with yesterday">
          <Trend data={hourly} bucket="hour" height={200} series={[{ key: 'today', label: 'Today', color: C.blue }, { key: 'yesterday', label: 'Yesterday', color: C.orange }]} />
        </Card>
        <Card title="Last 7 days" icon="📅" subtitle="Visitors, chats and quote requests each day">
          <Trend data={week} bucket="day" height={200} series={[{ key: 'visitors', label: 'Visitors', color: C.blue }, { key: 'chats', label: 'Chats', color: C.orange }, { key: 'quotes', label: 'Quotes', color: C.aqua }]} />
        </Card>

        <Card title="Live chat performance" icon="🤖" subtitle="Last 30 days, chats where the visitor wrote something">
          <div className="ov-metrics">
            <Metric label="Chats" value={fmt(ch.total)} sub={`${ch.closed} closed`} />
            <Metric label="Handled by the AI alone" value={`${pct(ch.ai_only, ch.total)}%`} sub={`${ch.ai_only} chats`} />
            <Metric label="Team joined" value={fmt(ch.with_team)} sub={`${ch.asked_for_person} asked for a person`} />
            <Metric label="Contact details captured" value={`${pct(ch.with_contact, ch.total)}%`} sub={`${ch.with_contact} chats`} />
            <Metric label="Team reply time" value={ch.reply.n ? dur(ch.reply.median_sec) : '–'} sub={ch.reply.n ? `median · average ${dur(ch.reply.avg_sec)}` : 'No team replies yet'} />
            <Metric label="Messages per chat" value={ch.avg_messages || '–'} sub="average" />
          </div>
          {ch.agents.length > 0 && (
            <>
              <h4 className="an-sub">Team replies</h4>
              <BarList rows={ch.agents.map((a) => ({ label: a.name, value: a.replies, chats: a.chats, last: a.last_reply }))} sub={(r) => `${r.chats} chat${r.chats === 1 ? '' : 's'} · last ${since(r.last)}`} />
            </>
          )}
        </Card>

        <Card title="Sales pipeline" icon="💼" subtitle={`All quote requests · ${pl.last30} in the last 30 days`}>
          <div className="ov-pipe">
            {[['new', 'New', '#257de0'], ['contacted', 'Contacted', '#7c3aed'], ['quoted', 'Quoted', '#f47230'], ['won', 'Won', '#00a37a'], ['lost', 'Lost', '#94a3b8']].map(([k, label, color]) => (
              <button key={k} onClick={() => onTab('inquiries')} style={{ '--c': color }}><strong>{pl[k]}</strong><span>{label}</span></button>
            ))}
          </div>
          <div className="ov-metrics two">
            <Metric label="Win rate" value={closedDeals ? `${pct(pl.won, closedDeals)}%` : '–'} sub={closedDeals ? `${pl.won} won of ${closedDeals} decided` : 'No decided quotes yet'} />
            <Metric label="Still open" value={fmt(pl.new + pl.contacted + pl.quoted)} sub="new, contacted or quoted" />
          </div>
          {pl.app_types?.length > 0 && <><h4 className="an-sub">Most requested apps</h4><BarList rows={pl.app_types} /></>}
          {pl.budgets?.length > 0 && <><h4 className="an-sub">Budgets</h4><BarList rows={pl.budgets} /></>}
        </Card>

        <Card title="Everything happening on the site" icon="📡" subtitle="Newest first, last 14 days. Tap a row to open the visitor, chat or quote." wide>
          <div className="ov-filters">
            {FILTERS.map(([k, label]) => (
              <button key={k} className={`chip${filter === k ? ' active' : ''}`} onClick={() => setFilter(k)}>
                {label}{k !== 'all' && <b>{feed.filter((a) => describe(a).group === k).length}</b>}
              </button>
            ))}
          </div>
          {shown.length === 0 ? <p className="an-empty">Nothing yet. New visitors, chats and quote requests show up here as they happen.</p> : (
            <ul className="ov-feed">
              {shown.slice(0, feedSize).map((a, i) => {
                const d = describe(a);
                return (
                  <li key={`${a.kind}-${a.at}-${i}`}>
                    <button onClick={() => open(a)}>
                      <span className="ov-feed-ico" aria-hidden="true">{d.icon}</span>
                      <span className="ov-feed-main">
                        <strong>{d.title}</strong>
                        <small>{[where(a), device(a), a.kind === 'visitor' && a.source && a.source !== '(direct) / (none)' ? `from ${a.source}` : '', a.path && a.kind !== 'chat' ? a.path : '', a.kind === 'quote' ? a.detail : '', a.email].filter(Boolean).join(' · ')}</small>
                      </span>
                      <time dateTime={a.at}>{since(a.at)}</time>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {shown.length > feedSize && <button className="btn btn-sm ov-more" onClick={() => setFeedSize((n) => n + 40)}>Show more</button>}
        </Card>

        <Card title="Site health" icon="🩺" subtitle="Server, AI assistant and stored data">
          <ul className="ov-health">
            <li><i className="ok" /> Website and server are running<small>up {uptime(h.uptime_sec)} since the last update</small></li>
            <li><i className={h.ai.enabled ? 'ok' : 'warn'} /> {h.ai.enabled ? `AI assistant is on (${h.ai.model})` : 'AI assistant is off: simple automatic replies only'}
              <small>{h.ai.enabled ? (h.last_ai_reply ? `last AI reply ${since(h.last_ai_reply)}` : 'no AI replies yet') : 'Add ANTHROPIC_API_KEY to the server settings and redeploy to switch it on'}</small></li>
            <li><i className="ok" /> Database {bytes(Number(h.db_bytes))}<small>{fmt(h.visitors)} visitors · {fmt(h.pageviews)} page views · {fmt(h.chats)} chats · {fmt(h.messages)} messages · {fmt(h.quotes)} quotes</small></li>
          </ul>
        </Card>

        <Card title="Export data" icon="📤" subtitle="Spreadsheet files (CSV) you can open in Excel, Numbers or Google Sheets">
          <div className="ov-exports">
            {[['quotes', '⭐ Quote requests', 'Every request with contact details, status and notes'],
              ['chats', '💬 Chats with transcripts', 'Every conversation, with the full message history'],
              ['visitors', '👥 Visitor records', 'Location, device, source, visits and engagement']].map(([k, label, sub]) => (
              <button key={k} className="ov-export" onClick={() => exportCsv(k)} disabled={Boolean(exporting)}>
                <span><strong>{label}</strong><small>{sub}</small></span>
                <span className="ov-export-go">{exporting === k ? '…' : <Download size={16} />}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
