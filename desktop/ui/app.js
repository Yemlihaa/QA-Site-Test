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

document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.id === b.dataset.tab));
  if (b.dataset.tab === 'reports') loadReports();
  if (b.dataset.tab === 'migrate') loadSnapshots();
}));

const mode = () => document.querySelector('input[name=mode]:checked').value;
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => document.body.classList.toggle('compare', mode() === 'compare')));
$('autoProducts').addEventListener('change', () => { $('productInputs').hidden = $('autoProducts').checked; });

$('testEnv').addEventListener('change', (e) => {
  if (e.target.checked && !confirm('Bu siteyi test ortamı olarak işaretlerseniz sipariş onayı ve üye kaydı gerçekten gönderilebilir.\n\nCanlı bir mağazada bunu kesinlikle işaretlemeyin. Devam edilsin mi?')) e.target.checked = false;
});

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

window.qa.onStatus((s) => {
  setRunning(!!s.running);
  $('phase').textContent = s.error ? `Hata: ${s.error}` : s.phase || (s.running ? 'Çalışıyor…' : 'Hazır');
  if (s.log) { const pre = $('log'); const end = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 20; pre.textContent = s.log.join('\n'); if (end) pre.scrollTop = pre.scrollHeight; }
  if (!s.running && document.querySelector('.tab.active').dataset.tab === 'reports') loadReports();
});

const run = async (fn) => {
  try { await save(); await fn(); } catch (e) { alert(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
};

$('startFlow').addEventListener('click', () => run(async () => {
  const o = form();
  if (!o.flows.length) throw new Error('En az bir akış seçin.');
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
  sel.replaceChildren(...(list.length ? list.map((s) => el('option', { value: s.id }, `${s.origin} · ${new Date(s.takenAt).toLocaleString('tr-TR')} · ${s.pages} URL (${s.ok} tanesi 200)`)) : [el('option', { value: '' }, 'Henüz anlık görüntü yok')]));
}

$('takeSnap').addEventListener('click', () => run(async () => {
  await window.qa.takeSnapshot({ url: $('snapUrl').value.trim(), limit: Number($('snapLimit').value) });
  await loadSnapshots();
}));
$('compareSnap').addEventListener('click', () => run(() => window.qa.compareMigration({ snapshotId: $('snapSel').value, newUrl: $('cmpUrl').value.trim() })));
$('delSnap').addEventListener('click', () => run(async () => {
  if (!$('snapSel').value || !confirm('Seçili anlık görüntü silinsin mi? Bu işlem geri alınamaz.')) return;
  await window.qa.deleteSnapshot($('snapSel').value);
  await loadSnapshots();
}));

async function loadReports() {
  const list = await window.qa.listReports();
  const box = $('reportList');
  if (!list.length) return box.replaceChildren(el('p', { class: 'mute' }, 'Henüz rapor yok.'));
  box.replaceChildren(...list.map((r) => {
    const s = r.summary || {};
    const nums = r.kind === 'gecis'
      ? el('span', { class: 'n' }, el('span', { class: (s.missing || 0) + (s['redirect-broken'] || 0) + (s.error || 0) ? 'fail' : 'ok' }, `${(s.missing || 0) + (s['redirect-broken'] || 0) + (s.error || 0)} kaybolan`), ` · ${s.seo || 0} SEO farkı · ${s.total || 0} URL`)
      : el('span', { class: 'n' }, el('span', { class: 'ok' }, `${s.ok || 0} geçti`), ' · ', el('span', { class: s.fail ? 'fail' : '' }, `${s.fail || 0} hata`), ` · ${s.stopped || 0} durdu · ${s.skipped || 0} atlandı`);
    return el('div', { class: 'rep' },
      el('span', { class: `tag ${r.kind}` }, r.kind === 'gecis' ? 'Geçiş' : 'Akış'),
      el('div', { class: 't' }, el('b', {}, r.title), el('small', {}, new Date(r.at).toLocaleString('tr-TR')), ' ', nums),
      el('button', { onclick: () => window.qa.openReport(r.id) }, 'Aç'),
      el('button', { onclick: () => window.qa.saveReportPdf(r.id) }, 'PDF'),
      r.csv ? el('button', { onclick: () => window.qa.saveReportCsv(r.id) }, 'CSV') : null,
      el('button', { onclick: () => window.qa.showReportFolder(r.id) }, 'Klasör'));
  }));
}

(async () => {
  const meta = await window.qa.meta();
  $('ver').textContent = `sürüm ${meta.version}`;
  $('encNote').textContent = meta.encryption ? 'Şifre bu bilgisayarda Windows şifrelemesiyle saklanır.' : 'Bu bilgisayarda şifreleme yok; şifre kaydedilmez.';
  $('flows').replaceChildren(...Object.entries(meta.flows).map(([k, f]) => el('label', { class: 'row' }, el('input', { type: 'checkbox', name: 'flow', value: k, checked: true }), f)));
  const s = await window.qa.getSettings();
  for (const f of FIELDS) if (s[f] != null && $(f)) $(f).value = s[f];
  if (s.mode) { document.querySelector(`input[name=mode][value=${s.mode === 'compare' ? 'compare' : 'single'}]`).checked = true; document.body.classList.toggle('compare', s.mode === 'compare'); }
  if (s.autoProducts === false) $('autoProducts').checked = false;
  $('productInputs').hidden = $('autoProducts').checked;
  if (Array.isArray(s.flows)) document.querySelectorAll('input[name=flow]').forEach((x) => { x.checked = s.flows.includes(x.value); });
  if (Array.isArray(s.viewports)) document.querySelectorAll('input[name=vp]').forEach((x) => { x.checked = s.viewports.includes(x.value); });
  $('showWindow').checked = !!s.showWindow;
  loadSnapshots();
})();
