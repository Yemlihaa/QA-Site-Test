const $ = (id) => document.getElementById(id);
const FIELDS = ['oldUrl', 'newUrl', 'pSimple', 'pVariant', 'pCampaign', 'email', 'password', 'coupon', 'identity', 'snapUrl', 'snapLimit', 'cmpUrl'];
let running = false;

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}

const VP = { desktop: 'Masaüstü', mobile: 'Mobil' };
const FLOW_INFO = {
  kayit: 'Üye olma formu ve hatalı bilgi uyarıları', 'giris-yontemleri': 'E-posta, telefon ve sosyal hesapla giriş', hesap: 'Profil, şifre ve adres sayfaları (test üyesi gerekir)',
  uye: 'Üye girişinden ödeme sayfasına kadar (test üyesi gerekir)', misafir: 'Üye olmadan sepet, kupon ve ödeme sayfası',
};
const svg = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${id}`); s.append(u); return s; };

function openTab(name) {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
  document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.id === name));
  document.querySelector('main').scrollTop = 0;
  if (name === 'reports') loadReports();
  if (name === 'migrate') loadSnapshots();
}
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));

const mode = () => document.querySelector('input[name=mode]:checked').value;
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => document.body.classList.toggle('compare', mode() === 'compare')));
$('autoProducts').addEventListener('change', () => { $('productInputs').hidden = $('autoProducts').checked; });

$('testEnv').addEventListener('change', (e) => {
  if (e.target.checked && !confirm('Bu siteyi test ortamı olarak işaretlerseniz sipariş onayı ve üye kaydı gerçekten gönderilebilir.\n\nCanlı bir mağazada bunu kesinlikle işaretlemeyin. Devam edilsin mi?')) e.target.checked = false;
  $('envNote').textContent = e.target.checked ? 'test ortamı' : 'canlı mağaza';
});

function showPlan() {
  const o = form();
  const n = o.flows.length;
  $('plan').textContent = n && o.viewports.length ? `${n} bölüm, ${o.viewports.map((v) => VP[v]).join(' ve ')} ekranda denenecek` : 'En az bir ekran ve bir bölüm seçin';
}
$('flow').addEventListener('change', showPlan);

function form() {
  const o = {};
  for (const f of FIELDS) o[f] = $(f).value.trim();
  o.mode = mode();
  o.autoProducts = $('autoProducts').checked;
  o.flows = [...document.querySelectorAll('input[name=flow]:checked')].map((x) => x.value);
  o.viewports = [...document.querySelectorAll('input[name=vp]:checked')].map((x) => x.value);
  o.showWindow = $('showWindow').checked;
  return o;
}

async function save() {
  const o = form();
  await window.qa.setSettings({ ...o, environment: undefined });
}

function setRunning(r) {
  running = r;
  $('stop').hidden = !r;
  ['startFlow', 'takeSnap', 'compareSnap', 'delSnap'].forEach((id) => { $(id).disabled = r; });
}

let startedAt = null;
let lastReport = null;
let jobError = false;
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
setInterval(() => { if (running && startedAt) $('clock').textContent = `Geçen süre ${clock(Date.now() - startedAt)}`; }, 1000);

function sign(cls, icon, title, sub, pct) {
  $('sign').className = `sign ${cls}`;
  $('signIcon').toggleAttribute('hidden', !icon);
  if (icon) $('signIcon').firstElementChild.setAttribute('href', `#i-${icon}`);
  $('signTitle').textContent = title;
  $('signSub').textContent = sub;
  $('signPct').textContent = pct == null ? '' : `%${pct}`;
  $('meter').hidden = pct == null;
  $('meterFill').style.transform = `scaleX(${(pct || 0) / 100})`;
  $('meter').setAttribute('aria-valuenow', pct || 0);
  $('runTabPct').textContent = pct == null ? '' : `%${pct}`;
}

const STEP_NOTE = { ok: 'Geçti', fail: 'Hata', stopped: 'Güvenlik için durdu', skipped: 'Atlandı' };
function drawLines(p) {
  const multi = p.sites.length > 1;
  $('lines').replaceChildren(...p.sites.flatMap((s) => p.viewports.map((v) => {
    const legs = p.legs.filter((l) => l.site === s.key && l.viewport === v);
    const now = p.stage === 'done' || (p.site === s.key && p.viewport === v);
    return el('div', { class: `lrow ${v}${now ? ' now' : ''}` },
      el('div', { class: 'who' }, svg(v), el('span', {}, VP[v], multi ? el('small', {}, s.key === 'old' ? 'Eski site' : 'Yeni site') : null)),
      el('div', { class: 'stops' }, legs.map((l) => el('div', { class: `stop ${l.status}${l.status === 'wait' ? '' : ' past'}` }, el('i', {}, l.status === 'ok' ? svg('check') : l.status === 'fail' ? '!' : null), l.name))));
  })));
  const leg = p.legs.find((l) => l.status === 'run');
  $('stage').hidden = p.stage === 'done';
  $('stepsTitle').textContent = leg ? leg.name : 'Adımlar';
  $('steps').replaceChildren(...(leg ? leg.steps.map((x) => el('li', { class: x.status }, el('i'), x.name, el('small', {}, x.status === 'run' ? 'Şimdi' : STEP_NOTE[x.status] || ''))) : [el('li', {}, el('i'), 'Hazırlık bitince adımlar burada sıralanır.')]));
  if (p.viewport && !$('device').classList.contains(p.viewport)) { $('device').className = `device ${p.viewport}`; $('shot').hidden = true; $('shotWait').hidden = false; $('shotCap').textContent = `${VP[p.viewport]} ekran`; }
}

function drawRun(s) {
  const p = s.progress;
  const flow = !!p?.legs;
  $('lines').hidden = !flow;
  if (!flow) $('stage').hidden = true;
  if (flow) drawLines(p);
  if (s.finished) return;
  if (!flow) sign('', null, { goruntu: 'Eski site kaydediliyor', gecis: 'Adresler karşılaştırılıyor' }[s.kind] || 'Hazırlanıyor', p ? `${p.done} / ${p.total} adres` : 'Adresler toplanıyor', p?.percent || 0);
  else if (p.stage === 'prep') sign('', null, 'Hazırlanıyor', [p.sites.length > 1 && (p.site === 'old' ? 'Eski site' : 'Yeni site'), p.message].filter(Boolean).join(': '), p.percent);
  else if (p.stage === 'test') sign(p.viewport, p.viewport, `${VP[p.viewport]} ekran test ediliyor`, p.step ? `${p.legName}: ${p.step}` : p.legName, p.percent);
  else sign('', null, 'Rapor hazırlanıyor', '', 100);
  $('phase').textContent = s.phase === 'Durduruluyor…' ? s.phase : flow && p.step ? `Bu bölümde ${p.stepIndex}. adım, toplam ${p.stepTotal}` : '';
}

function drawEnd(s) {
  const x = s.summary || {};
  lastReport = s.reportId || null;
  $('after').hidden = false;
  $('openLast').hidden = !lastReport;
  $('runTabText').textContent = 'Son test';
  $('phase').textContent = '';
  if (s.cancelled) sign('', null, 'Test durduruldu', 'Rapor oluşturulmadı.', null);
  else if (s.error) sign('fail', null, 'Test tamamlanamadı', s.error, null);
  else if (s.kind === 'goruntu') sign('ok', null, 'Eski site kaydedildi', `${x.pages} adres kaydedildi, ${x.ok} tanesi açılıyor.`, null);
  else if (s.kind === 'gecis') { const lost = x.missing + x['redirect-broken'] + x.error; sign(lost ? 'fail' : 'ok', null, lost ? `${lost} adres kayboldu` : 'Kaybolan adres yok', `${x.total} adres kontrol edildi, ${x.seo} sayfada SEO farkı var.`, null); }
  else sign(x.fail ? 'fail' : x.ok ? 'ok' : '', null, x.fail ? `${x.fail} adımda hata var` : x.ok ? 'Çalışan adımlarda hata yok' : 'Test sonuç üretmedi', `${x.ok} adım geçti, ${x.skipped} adım çalıştırılamadı.`, null);
}

window.qa.onStatus((s) => {
  if (s.started) {
    jobError = false; lastReport = null;
    $('runTab').hidden = false; $('runTabText').textContent = 'Süren test'; $('after').hidden = true; $('stage').hidden = false;
    $('shot').hidden = true; $('shotWait').hidden = false; $('device').className = 'device'; $('clock').textContent = '';
    openTab('run');
  }
  if (s.startedAt) startedAt = s.startedAt;
  setRunning(!!s.running);
  if (s.running || s.finished) drawRun(s);
  if (s.finished) { jobError = !!(s.error || s.cancelled); drawEnd(s); }
  if (s.log) { const pre = $('log'); const end = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 20; pre.textContent = s.log.join('\n'); if (end) pre.scrollTop = pre.scrollHeight; }
  if (!s.running && $('reports').classList.contains('active')) loadReports();
});
window.qa.onShot((s) => {
  $('shot').src = s.src; $('shot').alt = `${VP[s.viewport]} ekran: ${s.step}`; $('shot').hidden = false; $('shotWait').hidden = true;
  $('shotCap').textContent = `${VP[s.viewport]} ekran, son biten adım: ${s.step}`;
});
$('openLast').addEventListener('click', () => window.qa.openReport(lastReport));
$('again').addEventListener('click', () => openTab('flow'));

const run = async (fn) => {
  try { jobError = false; await save(); await fn(); } catch (e) { if (!jobError) alert(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
};

$('startFlow').addEventListener('click', () => run(async () => {
  const o = form();
  if (!o.flows.length) throw new Error('En az bir bölüm seçin.');
  if (!o.viewports.length) throw new Error('En az bir ekran seçin.');
  if (o.identity && !/^\d{11}$/.test(o.identity)) throw new Error('TC kimlik no 11 haneli olmalı.');
  await window.qa.startFlow({
    mode: o.mode, oldUrl: o.oldUrl, newUrl: o.newUrl, flows: o.flows, viewports: o.viewports, showWindow: o.showWindow,
    environment: $('testEnv').checked ? 'test' : 'live', autoProducts: o.autoProducts,
    products: { simple: o.pSimple || null, variant: o.pVariant || null, campaign: o.pCampaign || null },
    email: o.email, password: o.password, coupon: o.coupon, identity: o.identity,
  });
}));

$('stop').addEventListener('click', () => window.qa.stop());

async function loadSnapshots() {
  const list = await window.qa.listSnapshots();
  const sel = $('snapSel');
  sel.replaceChildren(...(list.length ? list.map((s) => el('option', { value: s.id }, `${s.origin} · ${new Date(s.takenAt).toLocaleString('tr-TR')} · ${s.pages} adres`)) : [el('option', { value: '' }, 'Henüz kayıtlı site yok')]));
}

$('takeSnap').addEventListener('click', () => run(async () => {
  await window.qa.takeSnapshot({ url: $('snapUrl').value.trim(), limit: Number($('snapLimit').value) });
  await loadSnapshots();
}));
$('compareSnap').addEventListener('click', () => run(() => window.qa.compareMigration({ snapshotId: $('snapSel').value, newUrl: $('cmpUrl').value.trim() })));
$('delSnap').addEventListener('click', () => run(async () => {
  if (!$('snapSel').value || !confirm('Seçili site kaydı silinsin mi? Bu işlem geri alınamaz.')) return;
  await window.qa.deleteSnapshot($('snapSel').value);
  await loadSnapshots();
}));

async function loadReports() {
  const list = await window.qa.listReports();
  const box = $('reportList');
  if (!list.length) return box.replaceChildren(el('div', { class: 'empty' }, el('h2', {}, 'Henüz rapor yok'), el('p', { class: 'mute' }, 'İlk testiniz bitince raporu burada saklanır.')));
  box.replaceChildren(...list.map((r) => {
    const s = r.summary || {};
    const mig = r.kind === 'gecis';
    const lost = (s.missing || 0) + (s['redirect-broken'] || 0) + (s.error || 0);
    const bad = mig ? lost : s.fail || 0;
    const head = mig ? (bad ? `${bad} adres kayboldu` : 'Kaybolan adres yok') : bad ? `${bad} adımda hata var` : s.ok ? 'Çalışan adımlarda hata yok' : 'Sonuç yok';
    const rest = mig ? `${s.total || 0} adres kontrol edildi, ${s.seo || 0} sayfada SEO farkı` : `${s.ok || 0} adım geçti, ${s.skipped || 0} adım çalıştırılamadı`;
    return el('div', { class: 'rep' },
      el('h2', {}, r.title.replace(/https?:\/\//g, '')),
      el('div', {}, el('span', { class: `r ${bad ? 'fail' : mig || s.ok ? 'ok' : ''}` }, head), `. ${rest}.`),
      el('div', { class: 'chips' }, el('span', { class: 'chip' }, mig ? 'Geçiş' : 'Akış testi'), (r.viewports || []).map((v) => el('span', { class: `chip ${v}` }, VP[v])), el('small', {}, new Date(r.at).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }))),
      el('div', { class: 'btns' },
        el('button', { class: 'primary', onclick: () => window.qa.openReport(r.id) }, 'Aç'),
        el('button', { onclick: () => window.qa.saveReportPdf(r.id) }, 'PDF'),
        r.csv ? el('button', { onclick: () => window.qa.saveReportCsv(r.id) }, 'CSV') : null,
        el('button', { onclick: () => window.qa.showReportFolder(r.id) }, 'Klasör')));
  }));
}

(async () => {
  const meta = await window.qa.meta();
  $('ver').textContent = `sürüm ${meta.version}`;
  $('encNote').textContent = meta.encryption ? `Şifre bu bilgisayarda ${meta.mac ? 'macOS' : 'Windows'} şifrelemesiyle saklanır.` : 'Bu bilgisayarda şifreleme yok; şifre kaydedilmez.';
  $('flows').replaceChildren(...Object.entries(meta.flows).map(([k, f]) => el('label', { class: 'pick' }, el('input', { type: 'checkbox', name: 'flow', value: k, checked: true }), el('b', {}, f), el('small', {}, FLOW_INFO[k] || ''))));
  const s = await window.qa.getSettings();
  for (const f of FIELDS) if (s[f] != null && $(f)) $(f).value = s[f];
  if (s.mode) { document.querySelector(`input[name=mode][value=${s.mode === 'compare' ? 'compare' : 'single'}]`).checked = true; document.body.classList.toggle('compare', s.mode === 'compare'); }
  if (s.autoProducts === false) $('autoProducts').checked = false;
  $('productInputs').hidden = $('autoProducts').checked;
  if (Array.isArray(s.flows)) document.querySelectorAll('input[name=flow]').forEach((x) => { x.checked = s.flows.includes(x.value); });
  if (Array.isArray(s.viewports)) document.querySelectorAll('input[name=vp]').forEach((x) => { x.checked = s.viewports.includes(x.value); });
  $('showWindow').checked = !!s.showWindow;
  showPlan();
  loadSnapshots();
})();
