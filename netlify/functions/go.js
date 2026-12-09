// Short links: https://www.pinglelaw.com/go/<code> redirects to a saved
// destination and records the click. No third-party service involved.
//
// Storage (Netlify Blobs, store "short-links"):
//   link/<code>                         one JSON doc per link (url, label, created, disabled)
//   c/<code>/<UTC date>/<ms>-<random>   one tiny JSON record per click
// One record per click (never a shared counter), so simultaneous clicks can't
// overwrite each other. Visitor identity is a one-way hash of IP + browser +
// day, so "unique visitors" can be counted without storing IP addresses.
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';

const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|linkedinbot|embedly|quora|pinterest|curl|wget|python|go-http|headless|monitor|uptime|lighthouse/i;

function device(ua){
  if(/ipad|tablet/i.test(ua)) return 'Tablet';
  if(/mobi|iphone|android/i.test(ua)) return 'Mobile';
  return 'Desktop';
}
function browser(ua){
  if(/edg\//i.test(ua)) return 'Edge';
  if(/opr\/|opera/i.test(ua)) return 'Opera';
  if(/samsungbrowser/i.test(ua)) return 'Samsung Internet';
  if(/fban|fbav|instagram/i.test(ua)) return 'Facebook/Instagram app';
  if(/linkedinapp/i.test(ua)) return 'LinkedIn app';
  if(/chrome|crios/i.test(ua)) return 'Chrome';
  if(/firefox|fxios/i.test(ua)) return 'Firefox';
  if(/safari/i.test(ua)) return 'Safari';
  return 'Other';
}
function os(ua){
  if(/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if(/android/i.test(ua)) return 'Android';
  if(/windows/i.test(ua)) return 'Windows';
  if(/mac os|macintosh/i.test(ua)) return 'macOS';
  if(/cros/i.test(ua)) return 'ChromeOS';
  if(/linux/i.test(ua)) return 'Linux';
  return 'Other';
}
function refHost(ref){
  if(!ref) return '';
  try { return new URL(ref).hostname.replace(/^www\./, '').slice(0, 80); } catch (e) { return ''; }
}

export default async (req, context) => {
  const url = new URL(req.url);
  const code = decodeURIComponent(url.pathname.replace(/^\/go\/?/, '')).replace(/\/+$/, '').toLowerCase();
  const home = new Response(null, { status: 302, headers: { location: '/', 'cache-control': 'no-store' } });
  if(!code || !/^[a-z0-9][a-z0-9_-]{0,40}$/.test(code)) return home;

  const store = getStore({ name: 'short-links', consistency: 'strong' });
  const link = await store.get('link/' + code, { type: 'json' }).catch(() => null);
  if(!link || link.disabled || !link.url) return home;

  const ua = req.headers.get('user-agent') || '';
  const ip = (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || '';
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const geo = (context && context.geo) || {};
  const rec = {
    t: now.getTime(),
    ref: refHost(req.headers.get('referer')),
    src: (url.searchParams.get('s') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24),
    dev: device(ua), br: browser(ua), os: os(ua),
    cc: (geo.country && geo.country.code) || '',
    rg: (geo.subdivision && geo.subdivision.code) || '',
    city: (geo.city || '').slice(0, 60),
    v: createHash('sha256').update(ip + '|' + ua + '|' + day).digest('hex').slice(0, 12)
  };
  if(!ua || BOT_RE.test(ua)) rec.bot = 1;

  const key = `c/${code}/${day}/${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
  const pending = store.setJSON(key, rec).catch(err => console.log('[go] log error: ' + (err && err.message)));
  if(context && typeof context.waitUntil === 'function') context.waitUntil(pending); else await pending;

  return new Response(null, { status: 302, headers: { location: link.url, 'cache-control': 'no-store' } });
};

export const config = { path: '/go/*' };
