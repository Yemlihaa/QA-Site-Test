const $ = (id) => document.getElementById(id);
const FIELDS = ['newUrl', 'oldUrl', 'oldSimple', 'oldVariant', 'oldCampaign', 'simple', 'variant', 'campaign', 'email', 'password', 'coupon', 'identity'];
const CHECKS = ['autoProducts', 'isTest'];

const meta = await chrome.runtime.sendMessage({ type: 'meta' });
for (const [k, label] of Object.entries(meta.flows)) {
  const l = document.createElement('label');
  const i = Object.assign(document.createElement('input'), { type: 'checkbox', name: 'flow', value: k, checked: true });
  l.append(i, ` ${label}`);
  $('flows').append(l);
}

const SECRETS = ['password', 'identity'];
const persist = () => {
  const form = collect();
  chrome.storage.session.set({ secrets: Object.fromEntries(SECRETS.map((f) => [f, form[f]])) });
  for (const f of SECRETS) delete form[f];
  return chrome.storage.local.set({ form });
};
const saved = { ...((await chrome.storage.local.get('form')).form || {}), ...((await chrome.storage.session.get('secrets')).secrets || {}) };
for (const f of FIELDS) if (saved[f] != null) $(f).value = saved[f];
for (const c of CHECKS) if (saved[c] != null) $(c).checked = saved[c];
if (saved.mode) document.querySelector(`input[name=mode][value=${saved.mode}]`).checked = true;
if (saved.flows) document.querySelectorAll('input[name=flow]').forEach((i) => { i.checked = saved.flows.includes(i.value); });
if (saved.viewports) document.querySelectorAll('input[name=vp]').forEach((i) => { i.checked = saved.viewports.includes(i.value); });

const mode = () => document.querySelector('input[name=mode]:checked').value;
const sync = () => {
  $('compareBox').hidden = mode() !== 'compare';
  $('productBox').hidden = $('autoProducts').checked;
  $('start').disabled = !$('ack').checked || !!window.__running;
};
const collect = () => {
  const form = Object.fromEntries(FIELDS.map((f) => [f, $(f).value.trim()]));
  for (const c of CHECKS) form[c] = $(c).checked;
  form.mode = mode();
  form.flows = [...document.querySelectorAll('input[name=flow]:checked')].map((i) => i.value);
  form.viewports = [...document.querySelectorAll('input[name=vp]:checked')].map((i) => i.value);
  return form;
};
document.body.addEventListener('change', () => { sync(); persist(); });
sync();
persist();

$('useTab').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  try { const u = new URL(tab.url); if (/^https?:$/.test(u.protocol)) $('newUrl').value = u.origin; } catch {}
  persist();
});

const origin = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.origin : null; } catch { return null; } };
const path = (v) => (v ? (v.startsWith('/') ? v : `/${v}`) : null);

$('start').addEventListener('click', async () => {
  const f = collect();
  const newUrl = origin(f.newUrl);
  if (!newUrl) return alert('Geçerli bir site adresi girin.');
  if (!f.flows.length || !f.viewports.length) return alert('En az bir akış ve bir görünüm seçin.');
  const cfg = {
    mode: f.mode, newUrl, environment: f.isTest ? 'test' : 'live', flows: f.flows, viewports: f.viewports,
    autoProducts: f.autoProducts, products: { simple: path(f.simple), variant: path(f.variant), campaign: path(f.campaign) },
    email: f.email, password: f.password, coupon: f.coupon, identity: f.identity,
  };
  if (f.mode === 'compare') {
    cfg.oldUrl = origin(f.oldUrl);
    if (!cfg.oldUrl) return alert('Geçerli bir eski site adresi girin.');
    cfg.oldProducts = { simple: path(f.oldSimple), variant: path(f.oldVariant), campaign: path(f.oldCampaign) };
  }
  if (cfg.environment === 'test' && !confirm('Test ortamı seçildi: kayıt formu gerçekten gönderilecek. Bu sitenin test ortamı olduğundan emin misiniz?')) return;
  await chrome.runtime.sendMessage({ type: 'start', cfg });
});
$('stop').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'stop' }));

const openReport = (id) => chrome.tabs.create({ url: chrome.runtime.getURL(`report.html?id=${id}`) });
const render = (st) => {
  window.__running = !!st?.running;
  $('stop').hidden = !st?.running;
  $('phase').textContent = st?.running ? (st.phase || 'Çalışıyor…') : '';
  $('log').textContent = (st?.log || []).join('\n');
  $('log').scrollTop = $('log').scrollHeight;
  $('openReport').hidden = !st?.reportId;
  $('openReport').onclick = () => openReport(st.reportId);
  sync();
  renderReports();
};
const renderReports = async () => {
  const list = (await chrome.storage.local.get('reports')).reports || [];
  $('reports').replaceChildren(...list.map((r) => {
    const li = document.createElement('li');
    const a = Object.assign(document.createElement('a'), { textContent: `${new Date(r.at).toLocaleString('tr-TR')} · ${r.title}` });
    a.addEventListener('click', () => openReport(r.id));
    const s = document.createElement('div');
    s.className = 'mute';
    s.textContent = `${r.summary.ok} geçti · ${r.summary.fail} hata · ${r.summary.issues} bulgu`;
    li.append(a, s);
    return li;
  }));
};
render((await chrome.storage.session.get('status')).status);
chrome.runtime.onMessage.addListener((m) => { if (m.type === 'status') render(m.status); });
