// Admin only: totals from the hits netlify/functions/hit.js records.
//   GET ?from=<ms>&to=<ms>&tz=<getTimezoneOffset minutes>
// Also returns the same totals for the period of equal length just before.
import { getStore } from '@netlify/blobs';

async function verifyUser(req){
  const auth = req.headers.get('authorization');
  if(!auth) return false;
  try {
    const res = await fetch(new URL(req.url).origin + '/.netlify/identity/user', { headers: { authorization: auth } });
    return res.ok;
  } catch (e) { return false; }
}
const DAY = 86400000;
const utcDay = ms => new Date(ms).toISOString().slice(0, 10);

function summarize(hits){
  const t = { visitors: 0, view: 0, call: 0, case: 0, consult: 0, form: 0 }, seen = new Set();
  hits.forEach(h => { t[h.e]++; seen.add(h.v); });
  t.visitors = seen.size;
  return t;
}
function top(hits, field, limit){
  const c = {};
  hits.forEach(h => { if(h[field]) c[h[field]] = (c[h[field]] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, limit);
}

export default async (req) => {
  if(!(await verifyUser(req))) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const from = Number(q.get('from')), to = Number(q.get('to')), tz = Number(q.get('tz')) || 0;
  if(!from || !to || to <= from || to - from > 370 * DAY) return Response.json({ error: 'Choose a date range of up to a year.' }, { status: 400 });
  const prevFrom = from - (to - from);

  const store = getStore({ name: 'web-stats', consistency: 'strong' });
  const dates = [];
  for(let d = utcDay(prevFrom); d <= utcDay(to - 1); d = utcDay(Date.parse(d) + DAY)) dates.push(d);
  const hits = [];
  for(let i = 0; i < dates.length; i += 15){
    await Promise.all(dates.slice(i, i + 15).map(async d => {
      for await (const page of store.list({ prefix: 'v/' + d + '/', paginate: true })){
        for(const b of page.blobs){
          const parts = b.key.split('/');
          const ms = Number(parts[2].split('-')[0]);
          if(ms < prevFrom || ms >= to) continue;
          try { hits.push(Object.assign(JSON.parse(Buffer.from(parts[3], 'base64url').toString()), { ms })); } catch (e) {}
        }
      }
    }));
  }

  const now = hits.filter(h => h.ms >= from), views = now.filter(h => h.e === 'view');
  // Calendar days in the viewer's time zone.
  const local = ms => utcDay(ms - tz * 60000);
  const perDay = {};
  views.forEach(h => { const k = local(h.ms); const p = perDay[k] || (perDay[k] = { view: 0, v: new Set() }); p.view++; p.v.add(h.v); });
  const firstOfVisitor = [...new Map(now.map(h => [h.v, h])).values()];
  return Response.json({
    totals: summarize(now), prev: summarize(hits.filter(h => h.ms < from)),
    days: Object.fromEntries(Object.entries(perDay).map(([k, p]) => [k, { views: p.view, visitors: p.v.size }])),
    pages: top(views, 'p', 12), sources: top(views, 's', 8), sites: top(views, 'h', 8),
    devices: top(firstOfVisitor, 'd', 4), cities: top(firstOfVisitor, 'c', 10),
    languages: top(views.map(h => ({ l: /-es\.html$/.test(h.p) ? 'Spanish' : 'English' })), 'l', 2)
  }, { headers: { 'cache-control': 'no-store' } });
};
