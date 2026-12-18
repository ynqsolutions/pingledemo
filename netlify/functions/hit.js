// First-party website stats: js/main.js posts one small hit per page view and
// per call / case review / consultation / form action. No IP address or cookie
// is stored; "visitor" is a one-way hash of IP + browser + day. Two more kinds
// describe how a page was used: 'leave' (seconds on the page, how far down,
// last heading reached), 'click' (name and destination of a link or button)
// and 'step' (furthest step reached in the case review form, never an answer).
//
// Each hit is one empty-bodied blob whose KEY holds the data, so the stats
// function only has to list keys, never open them:
//   v/<UTC date>/<ms>-<random>/<base64url JSON>
// ponytail: fine into the hundreds of thousands of hits; add a daily rollup if
// the admin page ever gets slow.
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';

const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor|uptime|curl|wget|python/i;
const EVENTS = new Set(['view', 'call', 'case', 'consult', 'form', 'leave', 'click', 'step']);
const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const whole = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0));

const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, '').slice(0, 40); } catch (e) { return ''; } };

// Where an arriving visitor came from; '' for moves between our own pages.
function source(host, tag){
  if(/cpc|ppc|paid|gclid/i.test(tag)) return 'Ads';
  if(/chatgpt|openai|perplexity|claude\.ai|copilot|gemini/i.test(host + ' ' + tag)) return 'AI assistants';
  if(host === 'pinglelaw.com') return '';
  if(/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|brave)\./.test(host)) return 'Search';
  if(/facebook|instagram|linkedin|twitter|^t\.co$|^x\.com$|youtube|tiktok|reddit|nextdoor/.test(host)) return 'Social';
  return host ? 'Other websites' : 'Direct';
}

export default async (req, context) => {
  const done = new Response(null, { status: 204 });
  const ua = req.headers.get('user-agent') || '';
  if(req.method !== 'POST' || !ua || BOT_RE.test(ua) || hostOf(req.headers.get('origin')) !== hostOf(req.url)) return done;
  let body; try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return done; }
  const path = String(body.p || '').slice(0, 120);
  if(!EVENTS.has(body.e) || !path.startsWith('/')) return done;

  const now = new Date(), day = now.toISOString().slice(0, 10);
  const ip = (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || '';
  const geo = (context && context.geo) || {};
  const host = hostOf(body.r);
  const rec = {
    e: body.e, p: path === '/index.html' ? '/' : path,
    s: body.e === 'view' ? source(host, String(body.q || '').slice(0, 40)) : '',
    h: host === 'pinglelaw.com' ? '' : host,
    d: /ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|iphone|android/i.test(ua) ? 'Phone' : 'Desktop',
    c: [(geo.city || '').slice(0, 40), (geo.subdivision && geo.subdivision.code) || ''].filter(Boolean).join(', '),
    v: createHash('sha256').update(ip + '|' + ua + '|' + day).digest('hex').slice(0, 10)
  };
  // Usage events stay small (no source or city) so their keys stay short.
  if(body.e === 'leave') Object.assign(rec, { s: undefined, h: undefined, c: undefined, n: text(body.n, 8), t: whole(body.t, 0, 1800), x: whole(body.s, 0, 100), g: text(body.g, 40) });
  else if(body.e === 'step') Object.assign(rec, { s: undefined, h: undefined, c: undefined, n: text(body.n, 8), k: whole(body.k, 0, 14) });
  else if(body.e === 'click'){
    if(!text(body.l, 40) && !text(body.u, 60)) return done;
    Object.assign(rec, { s: undefined, h: undefined, c: undefined, l: text(body.l, 40), u: text(body.u, 60) });
  }
  const key = `v/${day}/${now.getTime()}-${Math.random().toString(36).slice(2, 7)}/${Buffer.from(JSON.stringify(rec)).toString('base64url')}`;
  const pending = getStore('web-stats').set(key, '1').catch(err => console.log('[hit] ' + (err && err.message)));
  if(context && context.waitUntil) context.waitUntil(pending); else await pending;
  return done;
};

export const config = { path: '/api/hit' };
