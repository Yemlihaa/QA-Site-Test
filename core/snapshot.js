const UA = 'TSoftTestAsistani/0.3 (+migration-check)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const decode = (s) => String(s || '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/\s+/g, ' ').trim();
const strip = (s) => decode(String(s || '').replace(/<[^>]*>/g, ' '));
const attr = (tag, name) => { const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i')); return m ? decode(m[2] ?? m[3]) : null; };

export function parseHtml(html) {
  const head = html.slice(0, 400000);
  const metas = head.match(/<meta\b[^>]*>/gi) || [];
  const meta = (key) => { for (const t of metas) { const n = (attr(t, 'name') || attr(t, 'property') || '').toLowerCase(); if (n === key) return attr(t, 'content'); } return null; };
  const links = head.match(/<link\b[^>]*>/gi) || [];
  const canonical = links.map((t) => ((attr(t, 'rel') || '').toLowerCase() === 'canonical' ? attr(t, 'href') : null)).find(Boolean) || null;
  const h1s = [...head.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => strip(m[1])).filter(Boolean);
  return {
    title: strip((head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]) || null,
    description: meta('description'),
    robots: meta('robots'),
    canonical,
    h1: h1s[0] || null,
    h1Count: h1s.length,
    ogTitle: meta('og:title'),
    images: (html.match(/<img\b/gi) || []).length,
  };
}

async function get(url, fetchImpl, { timeout = 20000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    return await fetchImpl(url, { redirect: 'manual', signal: ctl.signal, headers: { 'user-agent': UA, accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' } });
  } finally { clearTimeout(t); }
}

export async function inspect(url, fetchImpl) {
  const chain = [];
  let cur = url;
  for (let i = 0; i < 6; i++) {
    let res;
    try { res = await get(cur, fetchImpl); } catch (e) { return { chain, status: 0, finalUrl: cur, error: e.name === 'AbortError' ? 'Zaman aşımı' : String(e.message || e) }; }
    chain.push({ status: res.status, url: cur });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      cur = new URL(res.headers.get('location'), cur).toString();
      continue;
    }
    const type = res.headers.get('content-type') || '';
    const out = { chain, status: res.status, finalUrl: cur };
    if (res.status === 200 && type.includes('html')) Object.assign(out, parseHtml(await res.text()));
    else await res.body?.cancel?.().catch(() => {});
    return out;
  }
  return { chain, status: 0, finalUrl: cur, error: 'Çok fazla yönlendirme' };
}

async function text(url, fetchImpl) {
  let res = await get(url, fetchImpl);
  for (let i = 0; i < 3 && res.status >= 300 && res.status < 400 && res.headers.get('location'); i++) { url = new URL(res.headers.get('location'), url).toString(); res = await get(url, fetchImpl); }
  return res.status === 200 ? { body: await res.text(), type: res.headers.get('content-type') || '', url } : null;
}

const SKIP = /\.(jpe?g|png|gif|webp|svg|pdf|zip|css|js|ico|mp4|xml)(\?|$)|\/(srv|api|ajax|sepet|order|uye-|hesabim|logout|cikis|pay|odeme)\b|[?&](sort|filter|page|pg|q)=/i;

async function crawl(origin, fetchImpl, limit, isCancelled) {
  const host = new URL(origin).host;
  const found = new Set(['/']), queue = ['/'];
  let fetched = 0;
  while (queue.length && found.size < limit && fetched < limit) {
    if (isCancelled?.()) break;
    const path = queue.shift();
    fetched++;
    let r;
    try { r = await text(origin + path, fetchImpl); } catch { continue; }
    if (!r || !r.type.includes('html')) continue;
    for (const m of r.body.matchAll(/<a\b[^>]*\bhref\s*=\s*("([^"]*)"|'([^']*)')/gi)) {
      let u;
      try { u = new URL(decode(m[2] ?? m[3]), r.url); } catch { continue; }
      if (u.host !== host || !/^https?:$/.test(u.protocol)) continue;
      const pth = u.pathname + u.search;
      if (SKIP.test(pth) || found.has(pth)) continue;
      found.add(pth);
      queue.push(pth);
      if (found.size >= limit) break;
    }
    await sleep(120);
  }
  return [...found];
}

export async function collectUrls(origin, fetchImpl, { limit = 500, isCancelled } = {}) {
  const host = new URL(origin).host;
  const seen = new Set(), paths = new Set(), queue = [new URL('/sitemap.xml', origin).toString()];
  try {
    const rb = await text(new URL('/robots.txt', origin).toString(), fetchImpl);
    for (const m of (rb?.body || '').matchAll(/^\s*sitemap:\s*(\S+)/gim)) { try { queue.unshift(new URL(m[1], origin).toString()); } catch {} }
  } catch {}
  while (queue.length && seen.size < 60 && paths.size < limit) {
    const sm = queue.shift();
    if (seen.has(sm)) continue;
    seen.add(sm);
    let xml = '';
    try {
      let res = await get(sm, fetchImpl);
      for (let i = 0; i < 3 && res.status >= 300 && res.status < 400 && res.headers.get('location'); i++) res = await get(new URL(res.headers.get('location'), sm).toString(), fetchImpl);
      if (res.status !== 200) continue;
      xml = await res.text();
    } catch { continue; }
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decode(m[1]));
    const isIndex = /<sitemapindex/i.test(xml);
    for (const l of locs) {
      let u;
      try { u = new URL(l, origin); } catch { continue; }
      if (isIndex || /\.xml(\?|$)/i.test(u.pathname)) queue.push(u.toString());
      else if (u.host === host) { paths.add(u.pathname + u.search); if (paths.size >= limit) break; }
    }
  }
  if (!paths.size) return { paths: await crawl(new URL(origin).origin, fetchImpl, limit, isCancelled), sitemaps: [], source: 'crawl' };
  return { paths: [...paths], sitemaps: [...seen], source: 'sitemap' };
}

async function pool(items, n, fn, onProgress) {
  let i = 0, done = 0;
  const out = new Array(items.length);
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k], k);
      done++;
      onProgress?.(done, items.length);
      await sleep(120);
    }
  }));
  return out;
}

export async function takeSnapshot(origin, fetchImpl, { limit = 500, concurrency = 4, onProgress, isCancelled } = {}) {
  const base = new URL(origin).origin;
  const { paths, sitemaps, source } = await collectUrls(base, fetchImpl, { limit, isCancelled });
  if (!paths.length) throw new Error('Sitede taranacak URL bulunamadı');
  const pages = await pool(paths, concurrency, async (path) => {
    if (isCancelled?.()) throw new Error('İşlem durduruldu');
    return { path, ...(await inspect(base + path, fetchImpl)) };
  }, onProgress);
  return { origin: base, takenAt: new Date().toISOString(), source, sitemaps, limit, pages };
}

const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const tokens = (p) => new Set(decodeURIComponent(p).toLocaleLowerCase('tr').split(/[^a-z0-9ğüşıöç]+/i).filter((t) => t.length > 1));
function similarity(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

export function suggest(path, candidates) {
  let best = null, score = 0;
  for (const c of candidates) { const s = similarity(path, c); if (s > score) { score = s; best = c; } }
  return score >= 0.4 ? { path: best, score: Math.round(score * 100) } : null;
}

export async function compareSnapshot(snap, newOrigin, fetchImpl, { concurrency = 4, onProgress, isCancelled } = {}) {
  const base = new URL(newOrigin).origin;
  const { paths: newPaths } = await collectUrls(base, fetchImpl, { limit: Math.max(1000, snap.pages.length * 2), isCancelled }).catch(() => ({ paths: [] }));
  const newSet = new Set(newPaths);
  const olds = snap.pages.filter((p) => p.status === 200);
  const rows = await pool(olds, concurrency, async (o) => {
    if (isCancelled?.()) throw new Error('İşlem durduruldu');
    const n = await inspect(base + o.path, fetchImpl);
    const finalPath = (() => { try { const u = new URL(n.finalUrl); return u.host === new URL(base).host ? u.pathname + u.search : n.finalUrl; } catch { return n.finalUrl; } })();
    const redirected = n.chain.length > 1;
    const perm = n.chain.slice(0, -1).every((c) => c.status === 301 || c.status === 308);
    const oldFinal = (() => { try { const u = new URL(o.finalUrl); return u.pathname + u.search; } catch { return null; } })();
    const sameAsBefore = redirected && (o.chain?.length || 0) > 1 && oldFinal === finalPath;
    let result;
    if (n.status === 200 && (!redirected || sameAsBefore)) result = 'ok';
    else if (n.status === 200 && redirected) result = perm ? 'redirect' : 'redirect-temp';
    else if (n.status === 404 || n.status === 410) result = 'missing';
    else if (redirected) result = 'redirect-broken';
    else result = 'error';
    const issues = [];
    if (result === 'redirect' && finalPath === '/') issues.push('Ana sayfaya yönleniyor');
    if (result === 'redirect-temp') issues.push(`Geçici yönlendirme (${n.chain.map((c) => c.status).join(' → ')}); 301 olmalı`);
    if (n.chain.length > 2) issues.push(`Yönlendirme zinciri: ${n.chain.length - 1} adım`);
    if (n.status === 200) {
      if (o.title && norm(o.title) !== norm(n.title)) issues.push('Title değişti');
      if (o.description && norm(o.description) !== norm(n.description)) issues.push(n.description ? 'Description değişti' : 'Description yok');
      if (o.h1 && norm(o.h1) !== norm(n.h1)) issues.push(n.h1 ? 'H1 değişti' : 'H1 yok');
      if (n.h1Count > 1 && n.h1Count !== o.h1Count) issues.push(`${n.h1Count} adet H1`);
      if (/noindex/i.test(n.robots || '') && !/noindex/i.test(o.robots || '')) issues.push('Yeni sayfa noindex');
      if (n.canonical) { try { const at = (v, b) => { const u = new URL(v, b); return u.pathname + u.search; }; const c = at(n.canonical, base); if (c !== finalPath && !(o.canonical && at(o.canonical, snap.origin) === c)) issues.push(`Canonical farklı: ${c}`); } catch {} }
    }
    const suggestion = result === 'missing' || result === 'redirect-broken' || (result === 'redirect' && finalPath === '/') ? suggest(o.path, newPaths) : null;
    return { path: o.path, result, status: n.status, finalPath, chain: n.chain, inNewSitemap: newSet.has(o.path) || newSet.has(finalPath), old: { title: o.title, description: o.description, h1: o.h1 }, new: { title: n.title || null, description: n.description || null, h1: n.h1 || null }, issues, suggestion, error: n.error || null };
  }, onProgress);
  const oldSet = new Set(olds.map((o) => o.path));
  return { oldOrigin: snap.origin, newOrigin: base, snapshotAt: snap.takenAt, comparedAt: new Date().toISOString(), rows, newOnly: newPaths.filter((p) => !oldSet.has(p)).length, skippedOld: snap.pages.length - olds.length };
}

export function migrationSummary(cmp) {
  const s = { total: cmp.rows.length, ok: 0, redirect: 0, 'redirect-temp': 0, missing: 0, 'redirect-broken': 0, error: 0, seo: 0 };
  for (const r of cmp.rows) { s[r.result]++; if (r.status === 200 && r.issues.length) s.seo++; }
  return s;
}

export function toCsv(cmp) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['eski_url', 'sonuc', 'durum_kodu', 'gittigi_url', 'onerilen_yeni_url', 'benzerlik', 'bulgular'];
  const lines = cmp.rows.map((r) => [r.path, r.result, r.status, r.finalPath, r.suggestion?.path || '', r.suggestion?.score ?? '', r.issues.join(' | ')].map(q).join(';'));
  return '\uFEFF' + [head.join(';'), ...lines].join('\r\n');
}
