import { summarize } from './compare.js';
import { explainFail, explainSkip } from './explain.js';
import { LEG_NAMES, VIEWPORT_NAMES, STATUS_NAMES, DATA_NAMES, FIELD_NAMES, MONEY_KEYS, stepName } from './labels.js';
import { ICONS, esc, page } from './report-style.js';

const TECHNICAL = /^(Konsol hatası|Ağ hatası): \d+$/;
const host = (u) => String(u).replace(/https?:\/\//g, '');
const res = (r) => r.new || r.old;
const statusOf = (r) => (r.new ? r.new.status : 'fail');
const vpName = (v) => VIEWPORT_NAMES[v] || v;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ve ${a.at(-1)}`);
const legOf = (r) => r.leg || r.flow;
const name = (r) => stepName(r.flow, r.name);
const vpTag = (v) => `<span class="tag ${v}">${ICONS[v] || ''}${esc(vpName(v))}</span>`;
const mark = (s) => `<span class="st ${s}"><i class="dot ${s}"></i>${esc(STATUS_NAMES[s] || s)}</span>`;

function show(key, v) {
  if (v == null || v === '') return null;
  if (typeof v === 'boolean') return v ? 'Evet' : 'Hayır';
  if (typeof v === 'number') return MONEY_KEYS.includes(key) ? v.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) : String(v);
  if (Array.isArray(v)) return v.length ? v.map((x) => FIELD_NAMES[x] || x).join(', ') : null;
  if (typeof v === 'object') {
    const e = Object.entries(v);
    return e.every(([, x]) => typeof x === 'boolean') ? e.filter(([, x]) => x).map(([k]) => FIELD_NAMES[k] || k).join(', ') || null : e.map(([k, x]) => `${FIELD_NAMES[k] || k}: ${x}`).join(', ');
  }
  return String(v);
}

function detail(r, shotShown) {
  const data = Object.entries(r.data || {}).map(([k, v]) => [DATA_NAMES[k] || k, show(k, v)]).filter(([, v]) => v != null);
  if (r.error) data.unshift([r.status === 'fail' ? 'Hata kaydı' : 'Neden', r.error]);
  const shot = r.screenshot && !shotShown;
  if (!data.length && !shot) return '';
  return `<details><summary>Ayrıntı</summary>${data.length ? `<dl>${data.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${shot ? `<img src="${esc(r.screenshot)}" alt="Bu adımın ekran görüntüsü" loading="lazy">` : ''}</details>`;
}

function problems(rows) {
  const map = new Map();
  for (const r of rows) {
    const diffs = r.issues.filter((i) => !TECHNICAL.test(i) && i !== 'Adım başarısız');
    const failed = r.new?.status === 'fail';
    if (!failed && !diffs.length) continue;
    const ex = failed ? explainFail(r.new.error) : { what: r.new ? 'Yeni sitede sonuç eskisinden farklı.' : 'Bu adım yeni sitede çalışmadı.', todo: 'Farkın beklenen bir değişiklik olup olmadığını kontrol edin.' };
    const key = [legOf(r), r.flow, r.name, ex.what, diffs.join()].join('|');
    if (!map.has(key)) map.set(key, { ...ex, failed, diffs, leg: legOf(r), step: name(r), rows: [] });
    map.get(key).rows.push(r);
  }
  return [...map.values()].sort((a, b) => b.failed - a.failed);
}

function skips(rows) {
  const map = new Map();
  for (const r of rows) {
    if (res(r).status !== 'skipped') continue;
    const ex = explainSkip(res(r).error);
    if (!map.has(ex.what)) map.set(ex.what, { ...ex, n: 0, steps: new Set(), vps: new Set() });
    const g = map.get(ex.what);
    g.n++; g.steps.add(name(r)); g.vps.add(r.viewport);
  }
  return [...map.values()].sort((a, b) => b.n - a.n);
}

function sign(v, rows) {
  const s = { ok: 0, fail: 0, stopped: 0, skipped: 0 };
  for (const r of rows) s[statusOf(r)]++;
  const parts = [`${s.ok} adım geçti`, s.fail && `${s.fail} adım hata verdi`, s.stopped && `${s.stopped} adım güvenlik için durdu`, s.skipped && `${s.skipped} adım atlandı`].filter(Boolean);
  return `<div class="sign ${v}"><div class="top">${ICONS[v] || ''}<span>${esc(vpName(v))}</span><span class="res">${!rows.length ? 'Test edilmedi' : s.fail ? `${s.fail} hata` : s.ok ? 'Hata yok' : 'Sonuç yok'}</span></div>
<div class="bar">${Object.entries(s).filter(([, n]) => n).map(([k, n]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</div><p>${parts.join(', ')}.</p></div>`;
}

export function buildReport(meta, rows) {
  const s = summarize(rows);
  const compareMode = rows.some((r) => r.old);
  const viewports = [...new Set([...meta.viewports, ...rows.map((r) => r.viewport)])];
  const legs = [...new Set(rows.map(legOf))].map((leg) => {
    const steps = new Map();
    for (const r of rows) if (legOf(r) === leg) { const k = `${r.flow}|${r.name}`; if (!steps.has(k)) steps.set(k, { id: `a${steps.size}-${leg}`, name: name(r), by: {} }); steps.get(k).by[r.viewport] = r; }
    return { leg, name: LEG_NAMES[leg] || leg, steps: [...steps.values()] };
  });
  const probs = problems(rows);
  const failed = probs.filter((p) => p.failed);
  const skipped = skips(rows);
  const shown = new Set(probs.flatMap((p) => p.rows.map((r) => r.new)));
  const notes = (meta.notes || []).filter((n) => !/türünde uygun test ürünü bulunamadı/.test(n));
  const tech = new Map();
  for (const r of rows) for (const m of [...(res(r).consoleErrors || []), ...(res(r).networkErrors || [])]) tech.set(m, (tech.get(m) || 0) + 1);

  const title = failed.length ? `${failed.length} sorun bulundu` : probs.length ? `${probs.length} fark bulundu` : s.ok ? 'Çalışan adımlarda sorun yok' : 'Test sonuç üretmedi';
  const worst = [...new Set(failed.map((p) => LEG_NAMES[p.leg] || p.leg))];
  const lead = [
    `Toplam ${rows.length} adımın ${s.ok} tanesi geçti.`,
    worst.length ? `Sorunlar şu bölümde: ${list(worst)}.` : '',
    s.skipped ? `${s.skipped} adım çalıştırılamadı, bu adımlar için sonuç yok.` : '',
    s.stopped ? 'Test, canlı mağazayı korumak için gerçek kayıt ve sipariş göndermeden durdu.' : '',
  ].filter(Boolean).join(' ');

  const map = `<div class="map"><div class="grid" style="grid-template-columns:104px ${legs.map((l) => `minmax(${l.steps.length * 18}px,${l.steps.length}fr)`).join(' ')}">
<span></span>${legs.map((l) => `<span class="leg">${esc(l.name)}</span>`).join('')}
${viewports.map((v) => `<span class="vp">${ICONS[v] || ''}${esc(vpName(v))}</span>${legs.map((l) => { const st = l.steps.filter((x) => x.by[v]); return st.length ? `<span class="track ${v}">${st.map((x) => { const k = statusOf(x.by[v]); const t = `${x.name}, ${vpName(v)}: ${STATUS_NAMES[k]}`; return `<a class="dot ${k}" href="#${x.id}" title="${esc(t)}" aria-label="${esc(t)}"></a>`; }).join('')}</span>` : '<span class="none">—</span>'; }).join('')}`).join('')}
</div><div class="key">${Object.entries(STATUS_NAMES).map(([k, n]) => `<span><i class="dot ${k}"></i>${esc(n)}</span>`).join('')}</div></div>`;

  const probHtml = probs.map((p, i) => {
    const shots = p.rows.filter((r) => r.new?.screenshot);
    return `<article class="prob"><span class="num${p.failed ? '' : ' w'}">${i + 1}</span><div><h3>${esc(p.step)}</h3><div class="tags">${p.rows.map((r) => vpTag(r.viewport)).join('')}<span class="tag">${esc(LEG_NAMES[p.leg] || p.leg)}</span></div>
<p>${esc(p.what)}</p>${p.diffs.map((d) => `<p class="diff">${esc(d)}</p>`).join('')}<p class="todo">Ne yapmalı: ${esc(p.todo)}</p></div>${shots.length ? `<div class="shots">${shots.map((r) => `<img src="${esc(r.new.screenshot)}" alt="${esc(`${p.step}, ${vpName(r.viewport)} ekran görüntüsü`)}">`).join('')}</div>` : ''}</article>`;
  }).join('');

  const cell = (r, site) => {
    const x = site === 'old' ? r?.old : r?.new;
    if (!x) return '<td class="none">—</td>';
    const diffs = site === 'old' ? [] : r.issues.filter((i) => !TECHNICAL.test(i) && i !== 'Adım başarısız');
    return `<td>${mark(x.status)}${diffs.map((d) => `<div class="diff">${esc(d)}</div>`).join('')}${detail(x, shown.has(x))}</td>`;
  };
  const legHtml = legs.map((l) => {
    const all = l.steps.flatMap((x) => Object.values(x.by));
    const bad = all.filter((r) => statusOf(r) === 'fail').length;
    const ok = all.filter((r) => statusOf(r) === 'ok').length;
    const cols = viewports.flatMap((v) => (compareMode ? [[v, 'old'], [v, 'new']] : [[v, 'new']]));
    return `<details class="legbox"${bad ? ' open' : ''}><summary>${esc(l.name)}<small class="${bad ? 'bad' : ''}">${bad ? `${bad} hata` : `${ok} / ${all.length} geçti`}</small></summary><div class="scroll"><table>
<tr><th>Adım</th>${cols.map(([v, k]) => `<th>${vpTag(v)}${compareMode ? `<span class="which">${k === 'old' ? 'Eski site' : 'Yeni site'}</span>` : ''}</th>`).join('')}</tr>
${l.steps.map((x) => `<tr id="${x.id}"><td>${esc(x.name)}</td>${cols.map(([v, k]) => cell(x.by[v], k)).join('')}</tr>`).join('\n')}</table></div></details>`;
  }).join('');

  return page(`${meta.product || 'T-Soft Test'} Raporu · ${meta.title}`, `
<header><p class="site">${esc(host(meta.title))}</p><h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p>
<div class="facts"><span>${esc(new Date(meta.startedAt).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }))}</span><span>${esc(compareMode ? `${meta.oldLabel} → ${meta.newLabel}` : meta.newLabel.replace(/^Site · /, 'Platform: '))}</span><span>${meta.environment === 'test' ? 'Test ortamı' : 'Canlı mağaza, sipariş onayından önce durur'}</span></div>
<div class="signs">${viewports.map((v) => sign(v, rows.filter((r) => r.viewport === v))).join('')}</div></header>
<h2>${probs.length ? 'Düzeltilmesi gerekenler' : 'Düzeltilecek bir şey çıkmadı'}</h2>${probHtml || `<div class="calm">${s.ok ? 'Çalıştırılan adımların hiçbiri hata vermedi.' : 'Hiçbir adım tamamlanmadı, bu yüzden değerlendirme yapılamıyor.'}</div>`}
${skipped.length || notes.length ? `<h2>Neler test edilemedi</h2><ul class="why">${skipped.map((g) => `<li><b>${g.steps.size} adım</b><span>${esc(g.what)}<small>${esc(g.todo)}</small><small>${esc([...g.steps].join(', '))} · ${esc(list([...g.vps].map(vpName)))}</small></span></li>`).join('')}${notes.map((n) => `<li><b>Not</b><span>${esc(n)}</span></li>`).join('')}</ul>` : ''}
<h2>Test hattı</h2><p class="sub">Her durak bir adımdır. Durağa tıklayınca o adımın sonucuna gidersiniz.</p>${map}
<h2>Adım adım sonuçlar</h2><p class="sub">Bölüme tıklayınca adımları, "Ayrıntı"ya tıklayınca ekran görüntüsünü görürsünüz.</p>${legHtml}
${tech.size ? `<details class="tech"><summary>Yazılım ekibi için teknik kayıtlar (${tech.size})</summary><p class="sub">Sayfalar açılırken tarayıcının kaydettiği uyarılar. Alışverişi engellemeyebilir.</p><ul>${[...tech].sort((a, b) => b[1] - a[1]).map(([m, n]) => `<li>${n} kez · ${esc(m)}</li>`).join('')}</ul></details>` : ''}`);
}
