// Admin only: Google Search Console numbers for the Website Stats page, using
// the same service account as the sitemap button (google-sitemap.js).
//   GET ?from=YYYY-MM-DD&to=YYYY-MM-DD
import { accessToken, seen } from './google-sitemap.js';

async function verifyUser(req){
  const auth = req.headers.get('authorization');
  if(!auth) return false;
  try {
    const res = await fetch(new URL(req.url).origin + '/.netlify/identity/user', { headers: { authorization: auth } });
    return res.ok;
  } catch (e) { return false; }
}

export default async (req) => {
  if(!(await verifyUser(req))) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const q = new URL(req.url).searchParams, from = q.get('from') || '', to = q.get('to') || '';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return Response.json({ error: 'Missing dates.' }, { status: 400 });
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if(!raw) return Response.json({ configured: false, error: 'The live site can’t see GOOGLE_SERVICE_ACCOUNT_JSON. ' + seen() });
  try {
    const token = await accessToken(JSON.parse(raw));
    const sites = process.env.GSC_SITE_URL ? [process.env.GSC_SITE_URL] : ['sc-domain:pinglelaw.com', 'https://www.pinglelaw.com/', 'https://pinglelaw.com/'];
    let site = null, refused = 0;
    const query = async (dimensions, rowLimit, range) => {
      const r = await fetch('https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(site) + '/searchAnalytics/query', {
        method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: JSON.stringify({ startDate: range ? range[0] : from, endDate: range ? range[1] : to, dimensions, rowLimit, dataState: 'all' })
      });
      const j = await r.json().catch(() => ({}));
      if(!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'status ' + r.status), { status: r.status });
      return j.rows || [];
    };
    let totals;
    for(const s of sites){
      site = s;
      try { totals = await query([], 1); break; }
      catch (e) { if(e.status !== 403 && e.status !== 404) throw e; refused = e.status; site = null; }
    }
    if(!site) return Response.json({ error: 'Google refused (' + refused + '): add the service account as a user of pinglelaw.com in Search Console.' }, { status: 502 });
    // The same number of days just before "from", for the change figures.
    const day = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const span = Math.round((new Date(to + 'T12:00:00Z') - new Date(from + 'T12:00:00Z')) / 86400000) + 1;
    const [days, queries, pages, before] = await Promise.all([query(['date'], 400), query(['query'], 15), query(['page'], 12),
      span > 0 ? query([], 1, [day(from, -span), day(from, -1)]).catch(() => []) : []]);
    return Response.json({ configured: true, totals: totals[0] || null, prev: before[0] || null, days, queries, pages }, { headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    return Response.json({ error: 'Search Console: ' + String((err && err.message) || err).slice(0, 200) }, { status: 502 });
  }
};
