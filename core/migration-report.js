import { migrationSummary } from './snapshot.js';
import { esc, page } from './report-style.js';

const LABEL = { ok: 'Aynı adreste', redirect: '301 ile yönleniyor', 'redirect-temp': 'Geçici yönlendirme', missing: 'Bulunamadı (404)', 'redirect-broken': 'Yönlendirme bozuk', error: 'Açılmadı' };
const CLS = { ok: 'ok', redirect: 'ok', 'redirect-temp': 'warn', missing: 'fail', 'redirect-broken': 'fail', error: 'fail' };
const host = (u) => String(u).replace(/^https?:\/\//, '');

export function buildMigrationReport(cmp) {
  const s = migrationSummary(cmp);
  const lost = s.missing + s['redirect-broken'] + s.error;
  const good = s.ok + s.redirect;
  const bad = cmp.rows.filter((r) => CLS[r.result] !== 'ok');
  const seo = cmp.rows.filter((r) => r.status === 200 && r.issues.length);
  const code = (v) => `<code>${esc(v)}</code>`;
  const row = (r) => `<tr><td>${code(r.path)}</td><td><span class="pill ${CLS[r.result]}">${LABEL[r.result]}</span></td><td>${r.finalPath && r.finalPath !== r.path ? code(r.finalPath) : '<span class="none">—</span>'}</td><td>${r.suggestion ? `${code(r.suggestion.path)} <span class="none">%${r.suggestion.score} benzer</span>` : '<span class="none">—</span>'}</td><td>${[...r.issues, r.error].filter(Boolean).map(esc).join('<br>')}</td></tr>`;
  const table = (rows) => `<div class="scroll"><table><tr><th>Eski adres</th><th>Sonuç</th><th>Gittiği adres</th><th>Önerilen yeni adres</th><th>Bulgu</th></tr>${rows.map(row).join('')}</table></div>`;
  const was = (a, b) => `<dl><dt>Eski</dt><dd>${esc(a || '—')}</dd><dt>Yeni</dt><dd>${esc(b || '—')}</dd></dl>`;
  const todo = [
    lost && ['fail', `${lost} eski adres yeni sitede açılmıyor`, 'Google\'dan veya eski bağlantılardan gelen ziyaretçi hata sayfası görür.', 'Aşağıdaki listeye bakıp her adres için yeni adrese 301 yönlendirmesi tanımlayın.'],
    s['redirect-temp'] && ['w', `${s['redirect-temp']} adres geçici yönlendirmeyle açılıyor`, 'Arama motorları geçici yönlendirmede eski adresi tutmaya devam edebilir.', 'Bu yönlendirmeleri 301 (kalıcı) olarak değiştirin.'],
    s.seo && ['w', `${s.seo} sayfada SEO bilgisi değişmiş`, 'Başlık, açıklama, H1 veya canonical eski siteden farklı.', 'Değişiklik bilinçli değilse eski metinleri yeni siteye taşıyın.'],
  ].filter(Boolean);
  const parts = [['ok', good], ['stopped', s['redirect-temp']], ['fail', lost]].filter(([, n]) => n);
  return page(`Geçiş Raporu · ${cmp.newOrigin}`, `
<header><p class="site">${esc(host(cmp.oldOrigin))} → ${esc(host(cmp.newOrigin))}</p>
<h1>${lost ? `${lost} adres kayboldu` : s.total ? 'Kaybolan adres yok' : 'Karşılaştırılacak adres bulunamadı'}</h1>
<p class="lead">Eski sitedeki ${s.total} adresin ${good} tanesi yeni sitede sorunsuz açılıyor.</p>
<div class="facts"><span>Karşılaştırma: ${esc(new Date(cmp.comparedAt).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }))}</span><span>Eski sitenin görüntüsü: ${esc(new Date(cmp.snapshotAt).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }))}</span></div>
<div class="signs"><div class="sign"><div class="top"><span>v5 → OS2 geçişi</span><span class="res">${s.total ? `%${Math.floor((good / s.total) * 100)} sorunsuz` : ''}</span></div>
<div class="bar">${parts.map(([k, n]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</div>
<p>${s.ok} adres aynı yerde, ${s.redirect} adres 301 ile yönleniyor, ${s['redirect-temp']} adres geçici yönlendirmede, ${lost} adres kayıp.</p></div></div></header>
<h2>${todo.length ? 'Yapılması gerekenler' : 'Yapılacak bir şey çıkmadı'}</h2>
${todo.map(([c, t, why, how], i) => `<article class="prob"><span class="num ${c}">${i + 1}</span><div><h3>${esc(t)}</h3><p>${esc(why)}</p><p class="todo">Ne yapmalı: ${esc(how)}</p></div></article>`).join('') || `<div class="calm">${s.total ? 'Eski adreslerin hepsi açılıyor ve SEO bilgileri aynı.' : 'Eski görüntüde açılan sayfa olmadığı için değerlendirme yapılamadı.'}</div>`}
${bad.length ? `<h2>Kaybolan ve sorunlu adresler</h2><p class="sub">Önerilen adres, kelime benzerliğine göre hesaplanır. Yönlendirmeden önce kontrol edin. Liste CSV olarak da kaydedilir.</p><details class="legbox" open><summary>${bad.length} adres</summary>${table(bad)}</details>` : ''}
${seo.length ? `<h2>SEO farkları</h2><details class="legbox"><summary>${seo.length} sayfa</summary><div class="scroll"><table><tr><th>Adres</th><th>Bulgu</th><th>Sayfa başlığı (title)</th><th>H1</th></tr>${seo.map((r) => `<tr><td>${code(r.path)}</td><td>${r.issues.map(esc).join('<br>')}</td><td>${was(r.old.title, r.new.title)}</td><td>${was(r.old.h1, r.new.h1)}</td></tr>`).join('')}</table></div></details>` : ''}
<h2>Kontrol edilen bütün adresler</h2>${cmp.skippedOld ? `<p class="sub">Eski sitede de açılmayan ${cmp.skippedOld} adres karşılaştırmaya alınmadı.</p>` : ''}<details class="legbox"><summary>${cmp.rows.length} adres</summary>${table(cmp.rows)}</details>`);
}
