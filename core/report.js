import { summarize } from './compare.js';
import { FLOWS } from './runner.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = { ok: 'Geçti', fail: 'Hata', stopped: 'Güvenlik durdu', skipped: 'Atlandı' };
const flowName = (f) => ({ 'uye-giris': 'Üye girişi', sepet: 'Sepet', kupon: 'Kupon / kampanya', 'siparis-misafir': 'Sipariş (misafir)', 'siparis-uye': 'Sipariş (üye)', kayit: 'Üye kayıt', 'giris-yontemleri': 'Giriş yöntemleri', hesap: 'Hesap' }[f] || FLOWS[f] || f);

function cell(r) {
  if (!r) return '<td class="na">—</td>';
  const data = r.data && Object.keys(r.data).length ? `<pre>${esc(JSON.stringify(r.data, null, 1))}</pre>` : '';
  const shot = r.screenshot ? `<details><summary>Ekran görüntüsü</summary><img src="${esc(r.screenshot)}" alt=""></details>` : '';
  const errs = [...(r.consoleErrors || []), ...(r.networkErrors || [])];
  const logs = errs.length ? `<details><summary>${errs.length} konsol/ağ kaydı</summary><pre>${esc(errs.join('\n'))}</pre></details>` : '';
  return `<td><span class="b ${r.status}">${LABEL[r.status] || r.status}</span>${r.error ? `<div class="err">${esc(r.error)}</div>` : ''}${data}${shot}${logs}</td>`;
}

export function buildReport(meta, rows) {
  const s = summarize(rows);
  const compareMode = rows.some((r) => r.old);
  const byFlow = {};
  for (const r of rows) {
    const f = flowName(r.flow);
    byFlow[f] ??= { ok: 0, fail: 0, stopped: 0, skipped: 0, issues: 0 };
    byFlow[f][(r.new || r.old).status]++;
    if (r.issues.length) byFlow[f].issues++;
  }
  const findings = rows.filter((r) => r.issues.length);
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(meta.product || 'T-Soft Test')} Raporu · ${esc(meta.title)}</title>
<style>
:root{--ok:#15803d;--fail:#b91c1c;--stop:#b45309;--skip:#6b7280;--line:#e5e7eb;--mute:#6b7280}
*{box-sizing:border-box}body{font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;margin:0;color:#111827;background:#f9fafb}
main{max-width:1280px;margin:0 auto;padding:32px 24px}h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 12px}
.meta{color:var(--mute)}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:20px}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 16px}.card b{display:block;font-size:26px;line-height:1.2}
.card.fail b{color:var(--fail)}.card.ok b{color:var(--ok)}.card.stopped b{color:var(--stop)}.card.skipped b{color:var(--skip)}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden}
th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{background:#f3f4f6;font-weight:600;font-size:13px}
.b{display:inline-block;padding:1px 8px;border-radius:999px;color:#fff;font-size:12px;font-weight:600}
.b.ok{background:var(--ok)}.b.fail{background:var(--fail)}.b.stopped{background:var(--stop)}.b.skipped{background:var(--skip)}
.err{color:var(--fail);font-size:12px;margin-top:4px}.iss{color:var(--fail)}pre{margin:6px 0 0;font-size:11px;white-space:pre-wrap;max-width:440px;color:#374151}
details summary{cursor:pointer;color:#1d4ed8;font-size:12px;margin-top:4px}details img{max-width:420px;border:1px solid var(--line);margin-top:6px;border-radius:6px}
tr.has td:first-child{box-shadow:inset 4px 0 var(--fail)}.na{color:var(--mute)}.note{background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;margin-top:20px}
</style></head><body><main>
<h1>${esc(meta.product || 'T-Soft Test')} Raporu</h1>
<div class="meta">${esc(meta.title)} · ${esc(new Date(meta.startedAt).toLocaleString('tr-TR'))} · ortam: <b>${meta.environment === 'test' ? 'Test' : 'Canlı (sipariş onayından önce durur)'}</b> · görünüm: ${esc(meta.viewports.join(', '))}</div>
<div class="cards">
<div class="card fail"><b>${s.issues}</b>bulgu</div>
<div class="card ok"><b>${s.ok}</b>geçen adım</div>
<div class="card fail"><b>${s.fail}</b>hatalı adım</div>
<div class="card stopped"><b>${s.stopped}</b>güvenlik gereği durdu</div>
<div class="card skipped"><b>${s.skipped}</b>atlandı</div>
</div>
${meta.notes?.length ? `<div class="note">${meta.notes.map(esc).join('<br>')}</div>` : ''}
<h2>Akış özeti</h2>
<table><tr><th>Akış</th><th>Geçti</th><th>Hata</th><th>Güvenlik durdu</th><th>Atlandı</th><th>Bulgu</th></tr>
${Object.entries(byFlow).map(([f, c]) => `<tr><td>${esc(f)}</td><td>${c.ok}</td><td>${c.fail}</td><td>${c.stopped}</td><td>${c.skipped}</td><td class="${c.issues ? 'iss' : ''}">${c.issues}</td></tr>`).join('')}
</table>
${findings.length ? `<h2>Bulgular</h2><table><tr><th>Görünüm</th><th>Akış</th><th>Adım</th><th>Bulgu</th></tr>${findings.map((r) => `<tr class="has"><td>${esc(r.viewport)}</td><td>${esc(flowName(r.flow))}</td><td>${esc(r.name)}</td><td class="iss">${r.issues.map(esc).join('<br>')}${(r.new || r.old)?.error ? `<div class="err">${esc((r.new || r.old).error)}</div>` : ''}</td></tr>`).join('')}</table>` : ''}
<h2>Tüm adımlar</h2>
<table><tr><th>Görünüm</th><th>Akış</th><th>Adım</th>${compareMode ? `<th>${esc(meta.oldLabel)}</th>` : ''}<th>${esc(meta.newLabel)}</th><th>Bulgu</th></tr>
${rows.map((r) => `<tr class="${r.issues.length ? 'has' : ''}"><td>${esc(r.viewport)}</td><td>${esc(flowName(r.flow))}</td><td>${esc(r.name)}</td>${compareMode ? cell(r.old) : ''}${cell(r.new)}<td class="iss">${r.issues.map(esc).join('<br>')}</td></tr>`).join('\n')}
</table></main></body></html>`;
}
