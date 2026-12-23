import { migrationSummary } from './snapshot.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { ok: 'Aynı adreste', redirect: '301 ile yönleniyor', 'redirect-temp': 'Geçici yönlendirme', missing: 'Bulunamadı (404)', 'redirect-broken': 'Yönlendirme bozuk', error: 'Hata' };
const CLS = { ok: 'ok', redirect: 'ok', 'redirect-temp': 'stopped', missing: 'fail', 'redirect-broken': 'fail', error: 'fail' };

export function buildMigrationReport(cmp) {
  const s = migrationSummary(cmp);
  const bad = cmp.rows.filter((r) => ['missing', 'redirect-broken', 'error', 'redirect-temp'].includes(r.result));
  const seo = cmp.rows.filter((r) => r.status === 200 && r.issues.length);
  const row = (r) => `<tr><td><code>${esc(r.path)}</code></td><td><span class="b ${CLS[r.result]}">${LABEL[r.result]}</span>${r.status ? ` <small>${r.status}</small>` : ''}</td><td>${r.finalPath && r.finalPath !== r.path ? `<code>${esc(r.finalPath)}</code>` : '—'}</td><td>${r.suggestion ? `<code>${esc(r.suggestion.path)}</code> <small>%${r.suggestion.score}</small>` : '—'}</td><td class="iss">${r.issues.map(esc).join('<br>')}${r.error ? `<div>${esc(r.error)}</div>` : ''}</td></tr>`;
  const seoRow = (r) => `<tr><td><code>${esc(r.path)}</code></td><td class="iss">${r.issues.map(esc).join('<br>')}</td><td><small>Eski: ${esc(r.old.title)}</small><br><small>Yeni: ${esc(r.new.title)}</small></td><td><small>Eski: ${esc(r.old.h1)}</small><br><small>Yeni: ${esc(r.new.h1)}</small></td></tr>`;
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Geçiş Raporu · ${esc(cmp.newOrigin)}</title>
<style>
:root{--ok:#15803d;--fail:#b91c1c;--stop:#b45309;--line:#e5e7eb;--mute:#6b7280}*{box-sizing:border-box}
body{font:14px/1.5 system-ui,"Segoe UI",sans-serif;margin:0;color:#111827;background:#f9fafb}main{max-width:1280px;margin:0 auto;padding:32px 24px}
h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 12px}.meta{color:var(--mute)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:20px}.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.card b{display:block;font-size:26px;line-height:1.2}.card.fail b{color:var(--fail)}.card.ok b{color:var(--ok)}.card.stopped b{color:var(--stop)}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line)}th,td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{background:#f3f4f6;font-size:13px}code{font-size:12px;word-break:break-all}.b{display:inline-block;padding:1px 8px;border-radius:999px;color:#fff;font-size:12px;font-weight:600}
.b.ok{background:var(--ok)}.b.fail{background:var(--fail)}.b.stopped{background:var(--stop)}.iss{color:var(--fail);font-size:13px}small{color:var(--mute)}
.note{background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;margin-top:20px}
</style></head><body><main>
<h1>v5 → OS2 Geçiş Raporu</h1>
<div class="meta">Eski: <b>${esc(cmp.oldOrigin)}</b> (görüntü: ${esc(new Date(cmp.snapshotAt).toLocaleString('tr-TR'))}) → Yeni: <b>${esc(cmp.newOrigin)}</b> · ${esc(new Date(cmp.comparedAt).toLocaleString('tr-TR'))}</div>
<div class="cards">
<div class="card fail"><b>${s.missing + s['redirect-broken'] + s.error}</b>kaybolan URL</div>
<div class="card stopped"><b>${s['redirect-temp']}</b>geçici yönlendirme</div>
<div class="card ok"><b>${s.ok + s.redirect}</b>erişilebilir URL</div>
<div class="card stopped"><b>${s.seo}</b>SEO farkı olan sayfa</div>
<div class="card"><b>${s.total}</b>kontrol edilen eski URL</div>
</div>
<div class="note">Kaybolan URL'ler için "Önerilen yeni adres" sütunu, yeni sitedeki adreslerle kelime benzerliğine göre hesaplanır; 301 tanımlamadan önce kontrol edin. Liste CSV olarak da kaydedilir.${cmp.skippedOld ? ` Eski görüntüde 200 dönmeyen ${cmp.skippedOld} URL karşılaştırmaya alınmadı.` : ''}</div>
<h2>Kaybolan ve sorunlu URL'ler (${bad.length})</h2>
${bad.length ? `<table><tr><th>Eski URL</th><th>Sonuç</th><th>Gittiği adres</th><th>Önerilen yeni adres</th><th>Bulgu</th></tr>${bad.map(row).join('')}</table>` : '<p>Kaybolan URL yok.</p>'}
<h2>SEO farkları (${seo.length})</h2>
${seo.length ? `<table><tr><th>URL</th><th>Bulgu</th><th>Title</th><th>H1</th></tr>${seo.map(seoRow).join('')}</table>` : '<p>SEO farkı yok.</p>'}
<h2>Tüm URL'ler</h2>
<table><tr><th>Eski URL</th><th>Sonuç</th><th>Gittiği adres</th><th>Önerilen yeni adres</th><th>Bulgu</th></tr>${cmp.rows.map(row).join('')}</table>
</main></body></html>`;
}
