// Admin API for short links (create, edit, delete, read stats). Gated behind
// Netlify Identity like the other admin functions: the admin page sends the
// signed-in user's JWT, verified against the site's own Identity endpoint.
//   GET    /.netlify/functions/links            -> all links with click totals
//   GET    /.netlify/functions/links?code=abc   -> one link with full click records
//   POST   /.netlify/functions/links            -> { code?, url, label?, disabled? } create/update
//   DELETE /.netlify/functions/links?code=abc   -> remove link and its click history
import { getStore } from '@netlify/blobs';

async function verifyUser(req){
  const auth = req.headers.get('authorization');
  if(!auth) return false;
  try {
    const res = await fetch(new URL(req.url).origin + '/.netlify/identity/user', { headers: { authorization: auth } });
    return res.ok;
  } catch (e) { return false; }
}
const json = (obj, status) => Response.json(obj, { status: status || 200, headers: { 'cache-control': 'no-store' } });
const CODE_RE = /^[a-z0-9][a-z0-9_-]{1,40}$/;
const RESERVED = new Set(['admin', 'api']);

async function listKeys(store, prefix){
  const out = [];
  for await (const page of store.list({ prefix, paginate: true })) for(const b of page.blobs) out.push(b.key);
  return out;
}
function randomCode(){
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; for(let i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}
// Accepts https/http addresses, or a site path like /case-review.html.
function cleanUrl(raw, origin){
  const s = String(raw || '').trim();
  if(!s) return null;
  if(s.startsWith('/') && !s.startsWith('//')) return origin + s;
  try {
    const u = new URL(s);
    if(u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.toString();
  } catch (e) { return null; }
}
async function readClicks(store, keys){
  const out = [];
  for(let i = 0; i < keys.length; i += 40){
    const chunk = keys.slice(i, i + 40);
    const docs = await Promise.all(chunk.map(k => store.get(k, { type: 'json' }).catch(() => null)));
    docs.forEach(d => { if(d) out.push(d); });
  }
  return out;
}

export default async (req) => {
  if(!(await verifyUser(req))) return json({ error: 'Sign in required.' }, 401);
  const url = new URL(req.url);
  const store = getStore({ name: 'short-links', consistency: 'strong' });
  const code = (url.searchParams.get('code') || '').toLowerCase();

  if(req.method === 'GET'){
    if(code){
      const link = await store.get('link/' + code, { type: 'json' }).catch(() => null);
      if(!link) return json({ error: 'Not found.' }, 404);
      const keys = (await listKeys(store, 'c/' + code + '/')).slice(-20000);
      const clicks = await readClicks(store, keys);
      return json({ link: Object.assign({ code }, link), clicks });
    }
    const linkKeys = await listKeys(store, 'link/');
    const links = [];
    for(const k of linkKeys){
      const l = await store.get(k, { type: 'json' }).catch(() => null);
      if(!l) continue;
      const c = k.slice(5);
      const ckeys = await listKeys(store, 'c/' + c + '/');
      // Count website clicks. Records from before the key suffix are opened to check.
      const site = ckeys.filter(x => x.endsWith('-w'));
      const old = ckeys.filter(x => x.split('/')[3].split('-').length < 3).slice(-2000);
      for(let i = 0; i < old.length; i += 40){
        await Promise.all(old.slice(i, i + 40).map(async x => {
          const d = await store.get(x, { type: 'json' }).catch(() => null);
          if(d && !d.bot && d.ref === 'pinglelaw.com') site.push(x);
        }));
      }
      site.sort();
      links.push(Object.assign({ code: c, siteCount: site.length, lastKey: site.length ? site[site.length - 1] : '' }, l));
    }
    return json({ links });
  }

  if(req.method === 'POST'){
    let body; try { body = await req.json(); } catch (e) { return json({ error: 'Invalid request.' }, 400); }
    const dest = cleanUrl(body.url, url.origin);
    if(!dest) return json({ error: 'Enter a full web address starting with https:// (or a site path starting with /).' }, 400);
    let c = String(body.code || '').trim().toLowerCase();
    const editing = !!body.editing;
    if(!c){ do { c = randomCode(); } while(await store.get('link/' + c).catch(() => null)); }
    if(!CODE_RE.test(c) || RESERVED.has(c)) return json({ error: 'Short code must be 2 to 41 letters, numbers, dashes or underscores.' }, 400);
    const existing = await store.get('link/' + c, { type: 'json' }).catch(() => null);
    if(existing && !editing) return json({ error: 'That short code is already used.' }, 409);
    if(editing && !existing) return json({ error: 'Link not found.' }, 404);
    const doc = {
      url: dest,
      label: String(body.label || '').trim().slice(0, 120),
      disabled: !!body.disabled,
      created: existing ? existing.created : new Date().toISOString()
    };
    await store.setJSON('link/' + c, doc);
    return json({ link: Object.assign({ code: c }, doc) });
  }

  if(req.method === 'DELETE'){
    if(!CODE_RE.test(code)) return json({ error: 'Missing code.' }, 400);
    const keys = await listKeys(store, 'c/' + code + '/');
    for(const k of keys) await store.delete(k).catch(() => {});
    await store.delete('link/' + code);
    return json({ ok: true });
  }

  return json({ error: 'Method not allowed.' }, 405);
};
