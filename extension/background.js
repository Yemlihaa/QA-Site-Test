import { CdpDriver } from './cdp-driver.js';
import { profileFor, platformName } from './core/profiles/index.js';
import { runSite, VIEWPORTS, FLOWS } from './core/runner.js';
import { discoverProducts, detectPlatform } from './core/discover.js';
import { compare, summarize } from './core/compare.js';
import { buildReport } from './core/report.js';

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

let job = null;
const hasAny = (o) => !!o && Object.values(o).some(Boolean);

const status = async (patch) => {
  const cur = (await chrome.storage.session.get('status')).status || {};
  const next = { ...cur, ...patch, log: patch.line ? [...(cur.log || []), patch.line].slice(-200) : patch.log ?? cur.log };
  delete next.line;
  await chrome.storage.session.set({ status: next });
  chrome.runtime.sendMessage({ type: 'status', status: next }).catch(() => {});
};

const ICON = { ok: '✓', fail: '✗', stopped: '■', skipped: '–' };

export async function runJob(cfg) {
  if (job) throw new Error('Zaten çalışan bir test var');
  const win = await chrome.windows.create({ url: 'about:blank', focused: false, width: 1440, height: 1000, state: 'normal' });
  const tabId = win.tabs[0].id;
  const d = new CdpDriver(tabId);
  job = { d, winId: win.id };
  await status({ running: true, log: [], started: Date.now(), reportId: null, error: null });
  const notes = [];
  const all = { old: [], new: [] };
  try {
    await d.attach();
    const settings = {
      environment: cfg.environment === 'test' ? 'test' : 'live',
      credentials: { email: cfg.email || '', password: cfg.password || '' },
      couponCode: cfg.coupon || '',
      guestData: { fullname: 'Test Otomasyon', email: 'qa-test@example.com', phone: '5550000000', city: 'İstanbul', town: 'Kadıköy', district: 'Caferağa', address: 'Test Mahallesi Test Sokak No:1', identity: cfg.identity || '' },
      registerData: { name: 'Test', surname: 'Otomasyon', email: 'qa-test@example.com', phone: '5550000000', password: 'Qa-Test-Sifre-1', privacy: true, kvkk: true },
    };
    const sites = cfg.mode === 'compare'
      ? [{ key: 'old', label: 'Eski site', baseUrl: cfg.oldUrl, products: hasAny(cfg.oldProducts) ? cfg.oldProducts : null }, { key: 'new', label: 'Yeni site (OS2)', baseUrl: cfg.newUrl, products: cfg.autoProducts ? null : cfg.products }]
      : [{ key: 'new', label: 'Site', baseUrl: cfg.newUrl, products: cfg.autoProducts ? null : cfg.products }];
    for (const site of sites) {
      if (!site.baseUrl) throw new Error(`${site.label} adresi girilmemiş`);
      d.baseUrl = site.baseUrl;
      await d.resetSession(VIEWPORTS.desktop);
      const det = await detectPlatform(d);
      site.profile = profileFor(det);
      await status({ line: `▶ ${site.label}: ${site.baseUrl} · ${platformName(det)}` });
      if (!site.profile) throw new Error(`${site.label}: platform desteklenmiyor (yalnızca OS2 ve v5)`);
      if (site.key === 'new' && site.profile.id !== 'os2') notes.push(`${site.label} OS2 değil (${platformName(det)}).`);
      if (!site.profile.verifiedOn?.length) notes.push(`${site.label}: ${site.profile.name} profili henüz canlı bir sitede doğrulanmadı; atlanan veya hatalı adımlar seçici eksikliğinden olabilir.`);
      let products = site.products;
      if (!products) {
        await status({ line: 'Test ürünleri aranıyor…' });
        products = (await discoverProducts(d, site.profile, { onProgress: (m) => status({ phase: m }) })).products;
        await status({ line: `Ürünler: ${Object.entries(products).map(([k, v]) => `${k}=${v || 'yok'}`).join(' · ')}` });
        for (const [k, v] of Object.entries(products)) if (!v) notes.push(`${site.label}: "${k}" türünde uygun test ürünü bulunamadı.`);
      }
      for (const vp of cfg.viewports) {
        all[site.key].push(...(await runSite({
          d, profile: site.profile, site, flows: cfg.flows, viewport: vp, settings: { ...settings, products },
          onProgress: (m) => status({ phase: m, line: m }),
          onStep: (r) => status({ line: `  ${ICON[r.status]} ${r.flow} / ${r.name}${r.error ? ' — ' + r.error : ''}` }),
        })));
      }
    }
    const rows = compare(all.old, all.new);
    const meta = { product: 'Mağaza Test', title: sites.map((s) => s.baseUrl).join(' → '), startedAt: new Date().toISOString(), environment: settings.environment, viewports: cfg.viewports, oldLabel: sites[0].label, newLabel: sites.at(-1).label, notes };
    const id = `r${Date.now()}`;
    const s = summarize(rows);
    await chrome.storage.local.set({ [`report:${id}`]: buildReport(meta, rows) });
    const index = (await chrome.storage.local.get('reports')).reports || [];
    await chrome.storage.local.set({ reports: [{ id, title: meta.title, at: meta.startedAt, summary: s }, ...index].slice(0, 30) });
    await status({ running: false, reportId: id, phase: null, line: `Bitti: ${s.ok} geçti · ${s.fail} hata · ${s.stopped} güvenlik durdu · ${s.skipped} atlandı · ${s.issues} bulgu` });
    await chrome.tabs.create({ url: chrome.runtime.getURL(`report.html?id=${id}`) });
    return { id, summary: s };
  } catch (e) {
    await status({ running: false, phase: null, error: String(e.message || e), line: `Hata: ${e.message || e}` });
    throw e;
  } finally {
    await d.detach();
    await chrome.windows.remove(win.id).catch(() => {});
    job = null;
  }
}

globalThis.runJob = runJob;
globalThis.qa = { CdpDriver, VIEWPORTS };

chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg.type === 'start') { runJob(msg.cfg).catch(() => {}); reply({ ok: true }); }
  if (msg.type === 'stop' && job) { job.d.cancelled = true; reply({ ok: true }); }
  if (msg.type === 'meta') reply({ flows: FLOWS, viewports: Object.keys(VIEWPORTS) });
  return false;
});
