import { profileFor, platformName } from './profiles/index.js';
import { runSite, VIEWPORTS } from './runner.js';
import { discoverProducts, detectPlatform } from './discover.js';
import { compare, summarize } from './compare.js';
import { buildReport } from './report.js';
import { createTracker } from './progress.js';
import { stepName } from './labels.js';

const ICON = { ok: '✓', fail: '✗', stopped: '■', skipped: '–' };
const hasAny = (o) => !!o && Object.values(o).some(Boolean);

export function settingsFrom(cfg) {
  return {
    environment: cfg.environment === 'test' ? 'test' : 'live',
    credentials: { email: cfg.email || '', password: cfg.password || '' },
    couponCode: cfg.coupon || '',
    guestData: { fullname: 'Test Otomasyon', email: 'qa-test@example.com', phone: '5550000000', city: 'İstanbul', town: 'Kadıköy', district: 'Caferağa', address: 'Test Mahallesi Test Sokak No:1', identity: cfg.identity || '' },
    registerData: { name: 'Test', surname: 'Otomasyon', email: 'qa-test@example.com', phone: '5550000000', password: 'Qa-Test-Sifre-1', privacy: true, kvkk: true },
  };
}

export async function runFlowJob(cfg, d, log, phase, { onProgress, onShot } = {}) {
  const settings = settingsFrom(cfg);
  const notes = [];
  const all = { old: [], new: [] };
  const sites = cfg.mode === 'compare'
    ? [{ key: 'old', label: 'Eski site', baseUrl: cfg.oldUrl, products: hasAny(cfg.oldProducts) ? cfg.oldProducts : null }, { key: 'new', label: 'Yeni site', baseUrl: cfg.newUrl, products: cfg.autoProducts ? null : cfg.products }]
    : [{ key: 'new', label: 'Site', baseUrl: cfg.newUrl, products: cfg.autoProducts ? null : cfg.products }];
  const tracker = createTracker({ sites, viewports: cfg.viewports, flows: cfg.flows, hasMember: !!(cfg.email && cfg.password) }, onProgress);
  for (const site of sites) {
    if (!site.baseUrl) throw new Error(`${site.label} adresi girilmemiş`);
    d.baseUrl = site.baseUrl;
    tracker.prepare(site.key, 'Site açılıyor ve platform tanınıyor');
    await d.resetSession(VIEWPORTS.desktop);
    const det = await detectPlatform(d);
    site.profile = profileFor(det);
    site.label = `${site.label} · ${platformName(det)}`;
    log(`▶ ${site.label}: ${site.baseUrl}`);
    if (!site.profile) throw new Error(`${site.label}: platform desteklenmiyor (yalnızca OS2 ve v5)`);
    if (!site.profile.verifiedOn?.length) notes.push(`${site.label}: ${site.profile.name} profili henüz canlı bir sitede doğrulanmadı; atlanan veya hatalı adımlar seçici eksikliğinden olabilir.`);
    let products = site.products;
    if (!products) {
      log('Test ürünleri aranıyor…');
      tracker.prepare(site.key, 'Test ürünleri aranıyor', 0.2);
      products = (await discoverProducts(d, site.profile, { onProgress: (m, i, n) => { phase(m); tracker.prepare(site.key, m, 0.2 + 0.8 * (i / n)); } })).products;
      log(`Ürünler: ${Object.entries(products).map(([k, v]) => `${k}=${v || 'yok'}`).join(' · ')}`);
      for (const [k, v] of Object.entries(products)) if (!v) notes.push(`${site.label}: "${k}" türünde uygun test ürünü bulunamadı.`);
    }
    tracker.ready(site);
    for (const vp of cfg.viewports) {
      all[site.key].push(...(await runSite({
        d, profile: site.profile, site, flows: cfg.flows, viewport: vp, settings: { ...settings, products },
        onProgress: (m) => { phase(m); log(m); },
        onLegStart: tracker.legStart, onStepStart: tracker.stepStart, onLegEnd: tracker.legEnd,
        onStep: (r) => {
          log(`  ${ICON[r.status]} ${stepName(r.flow, r.name)}${r.error ? ' — ' + r.error : ''}`);
          tracker.stepEnd(r);
          if (r.screenshot) onShot?.({ viewport: r.viewport, step: stepName(r.flow, r.name), src: r.screenshot });
        },
      })));
    }
  }
  tracker.finish();
  const rows = compare(all.old, all.new);
  const meta = { title: sites.map((s) => s.baseUrl).join(' → '), startedAt: new Date().toISOString(), environment: settings.environment, viewports: cfg.viewports, oldLabel: sites[0].label, newLabel: sites.at(-1).label, notes };
  return { meta, rows, summary: summarize(rows), html: buildReport(meta, rows) };
}
