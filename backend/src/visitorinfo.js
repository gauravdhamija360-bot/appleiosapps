import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import maxmind from 'maxmind';

const here = path.dirname(fileURLToPath(import.meta.url));
const GEO_DB = process.env.GEO_DB_PATH || path.join(here, '..', 'geo', 'dbip-city-lite.mmdb');
const TRUST = Number(process.env.TRUST_PROXY || 1);

/** Client IP behind our proxies (same rule Express uses with `trust proxy`). */
export function clientIp(xff, remote) {
  const chain = [...String(xff || '').split(',').map((s) => s.trim()).filter(Boolean), remote].filter(Boolean);
  const ip = chain[Math.max(0, chain.length - 1 - TRUST)] || '';
  return ip.replace(/^::ffff:/, '');
}

/** Device type, browser and OS from the User-Agent header. */
export function parseUserAgent(ua = '') {
  const s = String(ua);
  const os =
    /iPhone/.test(s) ? 'iOS' : /iPad/.test(s) ? 'iPadOS' : /Android ([\d.]+)/.test(s) ? `Android ${s.match(/Android ([\d.]+)/)[1].split('.')[0]}` :
    /Windows NT 10/.test(s) ? 'Windows' : /Windows/.test(s) ? 'Windows' : /CrOS/.test(s) ? 'ChromeOS' :
    /Mac OS X/.test(s) ? 'macOS' : /Linux/.test(s) ? 'Linux' : 'Other';
  const browser =
    /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /SamsungBrowser/.test(s) ? 'Samsung Internet' :
    /FBAN|FBAV|FB_IAB/.test(s) ? 'Facebook app' : /Instagram/.test(s) ? 'Instagram app' :
    /CriOS|Chrome\//.test(s) ? 'Chrome' : /FxiOS|Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : 'Other';
  const bot = /bot|crawl|spider|slurp|headless|lighthouse/i.test(s);
  const device = /iPad|Tablet/.test(s) ? 'tablet' : /Mobi|iPhone|Android/.test(s) ? 'mobile' : 'desktop';
  return { os, browser, device, bot };
}

let reader = null;
const cache = new Map();
try {
  if (fs.existsSync(GEO_DB)) {
    reader = await maxmind.open(GEO_DB);
    console.log(`[geo] IP location database loaded (${path.basename(GEO_DB)})`);
  } else {
    console.log('[geo] no IP location database — country/city lookups are off (see backend/geo/README.md)');
  }
} catch (err) {
  console.error('[geo] could not open IP location database', err.message);
}

export const geoEnabled = () => Boolean(reader);

/** Country / region / city / postal / coordinates for an IP, or null. Runs locally, nothing is sent out. */
export function lookupIp(ip) {
  if (!reader || !ip) return null;
  if (cache.has(ip)) return cache.get(ip);
  let out = null;
  try {
    const r = reader.get(ip);
    if (r) {
      out = {
        country: r.country?.names?.en || null,
        country_code: r.country?.iso_code || null,
        region: r.subdivisions?.[0]?.names?.en || null,
        city: r.city?.names?.en || null,
        postal: r.postal?.code || null,
        lat: r.location?.latitude ?? null,
        lon: r.location?.longitude ?? null,
      };
    }
  } catch { /* invalid IP */ }
  if (cache.size > 5000) cache.clear();
  cache.set(ip, out);
  return out;
}
