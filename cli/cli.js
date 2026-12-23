#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PlaywrightDriver } from './pw-driver.js';
import { PROFILES, profileFor, platformName } from '../core/profiles/index.js';
import { runSite, FLOWS, VIEWPORTS } from '../core/runner.js';
import { discoverProducts, detectPlatform } from '../core/discover.js';
import { compare, summarize } from '../core/compare.js';
import { buildReport } from '../core/report.js';

const HELP = `tsoft-qa — T-Soft OS2 / v5 akış testi ve v5 → OS2 karşılaştırması

  tsoft-qa run <site-adresi> [--flows ${Object.keys(FLOWS).join(',')}] [--viewports desktop,mobile] [--headed]
  tsoft-qa compare --config qa.config.json [--flows ...] [--viewports ...]
  tsoft-qa discover <site-adresi>

Canlı ortamda testler sipariş onayından önce durur, kayıt formu gönderilmez.
Üye bilgisi ve kupon kodu .env dosyasından okunur (QA_EMAIL, QA_PASSWORD, QA_COUPON).`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    config: { type: 'string' }, flows: { type: 'string', default: Object.keys(FLOWS).join(',') },
    viewports: { type: 'string', default: 'desktop,mobile' }, out: { type: 'string', default: 'reports' },
    env: { type: 'string', default: 'live' }, headed: { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  },
});
const [cmd, target] = positionals;
if (values.help || !cmd) { console.log(HELP); process.exit(0); }
if (existsSync('.env')) process.loadEnvFile('.env');

const readJson = (f) => JSON.parse(readFileSync(resolve(f), 'utf8'));
const cfg = values.config ? readJson(values.config) : {};
const environment = cfg.environment || values.env;
if (!['live', 'test'].includes(environment)) throw new Error('Ortam "live" veya "test" olmalı');
const settings = {
  environment,
  credentials: { email: process.env.QA_EMAIL, password: process.env.QA_PASSWORD },
  couponCode: process.env.QA_COUPON,
  guestData: { fullname: 'Test Otomasyon', email: 'qa-test@example.com', phone: '5550000000', city: 'İstanbul', town: 'Kadıköy', district: 'Caferağa', address: 'Test Mahallesi Test Sokak No:1', ...cfg.guestData },
  registerData: { name: 'Test', surname: 'Otomasyon', email: 'qa-test@example.com', phone: '5550000000', password: 'Qa-Test-Sifre-1', privacy: true, kvkk: true, ...cfg.registerData },
};
const loadProfile = (p, det) => (p ? PROFILES[p] || readJson(p) : profileFor(det));
const sites = cmd === 'compare'
  ? [{ key: 'old', label: cfg.sites?.old?.label || 'Eski site', ...cfg.sites?.old }, { key: 'new', label: cfg.sites?.new?.label || 'Yeni site', ...cfg.sites?.new }]
  : [{ key: 'new', label: 'Site', baseUrl: target || cfg.sites?.new?.baseUrl, profile: cfg.sites?.new?.profile, products: cfg.sites?.new?.products }];
for (const s of sites) if (!s.baseUrl) throw new Error(`Site adresi eksik (${s.key})`);

const d = new PlaywrightDriver({ headed: values.headed });
await d.start();
const log = (m) => console.log(m);
const notes = [];
try {
  if (cmd === 'discover') {
    d.baseUrl = sites[0].baseUrl;
    await d.resetSession(VIEWPORTS.desktop);
    const det = await detectPlatform(d);
    console.log('Platform:', platformName(det));
    const prof = profileFor(det);
    if (!prof) throw new Error('Bu platform desteklenmiyor (yalnızca OS2 ve v5)');
    const r = await discoverProducts(d, prof, { onProgress: log });
    console.log(JSON.stringify(r, null, 2));
    process.exit(0);
  }
  const flows = values.flows.split(',').filter((f) => FLOWS[f]);
  const viewports = values.viewports.split(',').filter((v) => VIEWPORTS[v]);
  const steps = { old: [], new: [] };
  for (const site of sites) {
    d.baseUrl = site.baseUrl;
    await d.resetSession(VIEWPORTS.desktop);
    const det = await detectPlatform(d);
    const profile = loadProfile(site.profile, det);
    log(`▶ ${site.label}: ${site.baseUrl} · platform: ${platformName(det)}`);
    if (!profile) throw new Error(`${site.label}: platform desteklenmiyor (yalnızca OS2 ve v5)`);
    if (!profile.verifiedOn?.length) notes.push(`${site.label}: ${profile.name} profili henüz canlı bir sitede doğrulanmadı; atlanan veya hatalı adımlar seçici eksikliğinden olabilir.`);
    let products = site.products;
    if (!products) {
      log('  Test ürünleri otomatik aranıyor…');
      products = (await discoverProducts(d, profile, { onProgress: (m) => process.stdout.write(`\r  ${m}   `) })).products;
      process.stdout.write('\n');
      log(`  Ürünler: ${JSON.stringify(products)}`);
      for (const [k, v] of Object.entries(products)) if (!v) notes.push(`${site.label}: "${k}" türünde uygun test ürünü bulunamadı.`);
    }
    for (const vp of viewports) {
      steps[site.key].push(...(await runSite({
        d, profile, site, flows, viewport: vp, settings: { ...settings, products },
        onProgress: (m) => log(`  ${m}`),
        onStep: (r) => log(`    ${r.status.padEnd(8)} ${r.flow}/${r.name}${r.error ? ' — ' + r.error : ''}`),
      })));
    }
  }
  const rows = compare(steps.old, steps.new);
  const startedAt = new Date().toISOString();
  const dir = join(values.out, startedAt.replace(/[:.]/g, '-'));
  mkdirSync(dir, { recursive: true });
  const meta = { title: sites.map((s) => s.baseUrl).join(' → '), startedAt, environment, viewports, oldLabel: sites[0].label, newLabel: sites.at(-1).label, notes };
  writeFileSync(join(dir, 'report.html'), buildReport(meta, rows));
  writeFileSync(join(dir, 'report.json'), JSON.stringify({ meta, rows: rows.map((r) => ({ ...r, old: r.old && { ...r.old, screenshot: undefined }, new: r.new && { ...r.new, screenshot: undefined } })) }, null, 2));
  const s = summarize(rows);
  log(`\nRapor: ${join(dir, 'report.html')}\n${s.ok} geçti · ${s.fail} hata · ${s.stopped} güvenlik durdu · ${s.skipped} atlandı · ${s.issues} bulgu`);
  process.exitCode = s.issues ? 1 : 0;
} finally {
  await d.stop();
}
