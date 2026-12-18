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
const CORE = new Set(['view', 'call', 'case', 'consult', 'form']);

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

// How the site was used: visits (one person's page views with no gap over 30
// minutes), where they started and ended, and per page the time spent, how far
// down people got, where they stopped and what they pressed. Visits and exits
// come from the page views alone; time, scrolling and presses come from the
// 'leave' and 'click' hits, which only exist from the day tracking began.
const GAP = 30 * 60000;
const avg = (a, f) => a.length ? a.reduce((x, y) => x + f(y), 0) / a.length : null;
function visitsOf(all){
  const by = new Map();
  all.filter(h => h.e === 'view').sort((a, b) => a.ms - b.ms).forEach(h => { (by.get(h.v) || by.set(h.v, []).get(h.v)).push(h); });
  const out = [];
  by.forEach(list => {
    let cur = null;
    list.forEach(h => { if(!cur || h.ms - cur.end > GAP){ cur = { v: h.v, start: h.ms, end: h.ms, pages: [], secs: 0, timed: false }; out.push(cur); } cur.end = h.ms; cur.pages.push(h.p); });
  });
  // A page view can report several times; keep its largest numbers, then give each to the visit it belongs to.
  const leaves = new Map();
  all.filter(h => h.e === 'leave').forEach(h => {
    const k = h.v + '|' + h.n, o = leaves.get(k);
    if(!o) leaves.set(k, Object.assign({}, h)); else { if(h.t > o.t) o.t = h.t; if(h.x >= o.x){ o.x = h.x; o.g = h.g; } }
  });
  const pageLeaves = [...leaves.values()];
  pageLeaves.forEach(l => {
    const mine = out.filter(x => x.v === l.v && x.start <= l.ms).pop();
    if(mine){ mine.secs += l.t; mine.timed = true; }
  });
  return { visits: out, leaves: pageLeaves };
}
function behavior(all, from){
  const { visits, leaves } = visitsOf(all);
  const cur = visits.filter(x => x.start >= from), prev = visits.filter(x => x.start < from);
  const sum = list => {
    const timed = list.filter(x => x.timed);
    return { n: list.length, pages: list.length ? list.reduce((a, x) => a + x.pages.length, 0) / list.length : 0,
      single: list.length ? list.filter(x => x.pages.length === 1).length / list.length : 0, secs: avg(timed, x => x.secs), timed: timed.length };
  };
  const views = {}, exits = {}, entries = {};
  cur.forEach(x => {
    x.pages.forEach(p => { views[p] = (views[p] || 0) + 1; });
    entries[x.pages[0]] = (entries[x.pages[0]] || 0) + 1;
    const last = x.pages[x.pages.length - 1]; exits[last] = (exits[last] || 0) + 1;
  });
  const lv = leaves.filter(l => l.ms >= from), cl = all.filter(h => h.e === 'click' && h.ms >= from);
  const rank = (list, f, n) => { const c = {}; list.forEach(h => { const k = f(h); if(k) c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n); };
  const pick = new Set([...Object.keys(views).sort((a, b) => views[b] - views[a]).slice(0, 12), ...Object.keys(exits).sort((a, b) => exits[b] - exits[a]).slice(0, 8)]);
  const pages = [...pick].map(p => {
    const l = lv.filter(x => x.p === p), reach = n => l.length ? l.filter(x => x.x >= n).length / l.length : null;
    return { p, views: views[p] || 0, exits: exits[p] || 0, entries: entries[p] || 0, n: l.length, secs: avg(l, x => x.t), scroll: avg(l, x => x.x),
      half: reach(50), end: reach(90), stops: rank(l, x => x.g, 3), clicks: rank(cl.filter(x => x.p === p), x => x.l || x.u, 3) };
  });
  const byLink = {};
  cl.forEach(h => { const k = h.l + '\u0001' + h.u, o = byLink[k] || (byLink[k] = { l: h.l, u: h.u, n: 0, pg: {} }); o.n++; o.pg[h.p] = (o.pg[h.p] || 0) + 1; });
  const clicks = Object.values(byLink).sort((a, b) => b.n - a.n).slice(0, 15).map(o => ({ l: o.l, u: o.u, n: o.n, p: Object.entries(o.pg).sort((a, b) => b[1] - a[1])[0][0] }));
  return { visits: sum(cur), prev: sum(prev), pages, clicks, tracked: lv.length, entries: Object.entries(entries).sort((a, b) => b[1] - a[1]).slice(0, 8) };
}

// The case review form: of the people who opened it, how many got as far as
// each step. Each attempt counts once, at the furthest step it reported.
function funnel(all){
  const far = new Map();
  all.filter(h => h.e === 'step').forEach(h => { const k = h.v + '|' + h.n; far.set(k, Math.max(far.get(k) || 0, h.k)); });
  const got = k => [...far.values()].filter(x => x >= k).length;
  // reached[0] is step 1 (everyone who opened it) ... reached[12] is the results.
  return { opened: far.size, started: got(1), reached: [far.size, ...Array.from({ length: 12 }, (_, i) => got(i + 2))], sent: got(14) };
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
  const all = [];
  for(let i = 0; i < dates.length; i += 15){
    await Promise.all(dates.slice(i, i + 15).map(async d => {
      for await (const page of store.list({ prefix: 'v/' + d + '/', paginate: true })){
        for(const b of page.blobs){
          const parts = b.key.split('/');
          const ms = Number(parts[2].split('-')[0]);
          if(ms < prevFrom || ms >= to) continue;
          try { all.push(Object.assign(JSON.parse(Buffer.from(parts[3], 'base64url').toString()), { ms })); } catch (e) {}
        }
      }
    }));
  }

  const hits = all.filter(h => CORE.has(h.e));
  const now = hits.filter(h => h.ms >= from), views = now.filter(h => h.e === 'view');
  // Calendar days and hours in the viewer's time zone. Each day carries its
  // page views, visitors and action counts; "hours" holds page views per hour.
  const perDay = {}, hours = {};
  now.forEach(h => {
    const lms = h.ms - tz * 60000, k = utcDay(lms);
    const p = perDay[k] || (perDay[k] = { view: 0, call: 0, case: 0, consult: 0, form: 0, v: new Set() });
    if(typeof p[h.e] === 'number') p[h.e]++;
    if(h.e === 'view'){ p.v.add(h.v); (hours[k] || (hours[k] = new Array(24).fill(0)))[new Date(lms).getUTCHours()]++; }
  });
  const firstOfVisitor = [...new Map(now.map(h => [h.v, h])).values()];
  // People on the site lately, when the range runs up to now.
  const nowMs = Date.now(), lately = to > nowMs ? now.filter(h => h.ms >= nowMs - 30 * 60000) : null;
  return Response.json({
    totals: summarize(now), prev: summarize(hits.filter(h => h.ms < from)),
    days: Object.fromEntries(Object.entries(perDay).map(([k, p]) => [k, { views: p.view, visitors: p.v.size, call: p.call, case: p.case, consult: p.consult, form: p.form }])),
    hours,
    recent: lately ? { minutes: 30, visitors: new Set(lately.map(h => h.v)).size, views: lately.filter(h => h.e === 'view').length } : null,
    actionPages: top(now.filter(h => h.e !== 'view'), 'p', 8),
    pages: top(views, 'p', 12), blogs: top(views.filter(h => /^\/blog-/.test(h.p)), 'p', 10), sources: top(views, 's', 8), sites: top(views, 'h', 8),
    devices: top(firstOfVisitor, 'd', 4), cities: top(firstOfVisitor, 'c', 10),
    behavior: behavior(all, from),
    form: funnel(all.filter(h => h.ms >= from)),
    languages: top(views.map(h => ({ l: /-es\.html$/.test(h.p) ? 'Spanish' : 'English' })), 'l', 2)
  }, { headers: { 'cache-control': 'no-store' } });
};
