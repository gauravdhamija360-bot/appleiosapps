import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Keeps a console section up to date without reloading the page.
 * Runs `refresh` when one of the socket `events` arrives (debounced), every `interval` ms as a safety net,
 * and as soon as the tab becomes visible again. Paused while the tab is hidden.
 * Returns [updatedAt, markUpdated] for the Live badge.
 */
export function useLiveRefresh(refresh, { socket, events = [], interval = 15000 } = {}) {
  const [updatedAt, setUpdatedAt] = useState(() => Date.now());
  const fnRef = useRef(refresh);
  fnRef.current = refresh;
  const eventKey = events.join(',');

  useEffect(() => {
    let busy = false;
    let debounce = null;
    const run = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try { await fnRef.current(); setUpdatedAt(Date.now()); } catch { /* keep showing the last data */ } finally { busy = false; }
    };
    const soon = () => { clearTimeout(debounce); debounce = setTimeout(run, 1200); };
    const timer = setInterval(run, interval);
    const onVisible = () => { if (document.visibilityState === 'visible') run(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const names = eventKey ? eventKey.split(',') : [];
    names.forEach((e) => socket?.on(e, soon));
    return () => {
      clearInterval(timer);
      clearTimeout(debounce);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      names.forEach((e) => socket?.off(e, soon));
    };
  }, [socket, interval, eventKey]);

  const markUpdated = useCallback(() => setUpdatedAt(Date.now()), []);
  return [updatedAt, markUpdated];
}

/** "● Live · updated 5s ago" */
export function LiveBadge({ at, label = 'Live' }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  const secs = at ? Math.max(0, Math.round((Date.now() - at) / 1000)) : null;
  const ago = secs === null ? '' : secs < 5 ? 'just now' : secs < 60 ? `${secs}s ago` : `${Math.round(secs / 60)}m ago`;
  return (
    <span className="live-badge" title="Updates automatically, no need to reload">
      <i className="pulse" /> {label}{ago && <small> · updated {ago}</small>}
    </span>
  );
}
