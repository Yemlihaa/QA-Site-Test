import { _electron as electron } from 'playwright';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const site = process.argv[2] || 'https://hd.tsoft.biz';
const shots = process.argv[3] || null;
const only = process.env.ONLY || 'flow,migrate';
const flows = (process.env.FLOWS || 'misafir').split(',');
if (shots) mkdirSync(shots, { recursive: true });
const userData = mkdtempSync(join(tmpdir(), 'qa-desk-'));
const packaged = process.env.QA_APP;
const app = await electron.launch({ ...(packaged ? { executablePath: packaged } : {}), args: [...(packaged ? [] : ['.']), `--user-data-dir=${userData}`], env: { ...process.env, QA_USER_DATA: userData } });
const fail = (m) => { console.log(`HATA: ${m}`); process.exitCode = 1; };

try {
  const w = await app.firstWindow();
  w.on('pageerror', (e) => fail(`arayüz: ${e.message}`));
  w.on('console', (m) => { if (m.type() === 'error') fail(`arayüz konsolu: ${m.text()}`); });
  w.on('dialog', (d) => { fail(`uyarı penceresi: ${d.message()}`); d.dismiss(); });
  const shot = (name, page = w, opt = {}) => (shots ? page.screenshot({ path: join(shots, `${name}.png`), ...opt }) : null);
  const ended = (timeout) => w.waitForFunction(() => !document.querySelector('#after').hidden && document.querySelector('#stop').hidden, null, { timeout });
  await w.waitForSelector('#flows input');
  await shot('1-form');
  if (process.platform === 'darwin') {
    const roles = await app.evaluate(({ Menu }) => (Menu.getApplicationMenu()?.items || []).flatMap((i) => i.submenu?.items || []).map((i) => i.role));
    console.log('Menü:', roles.filter(Boolean).join(' '));
    if (!['copy', 'paste', 'cut', 'selectall'].every((r) => roles.includes(r))) fail('Kopyala/yapıştır menüsü eksik');
  }

  if (only.includes('migrate')) {
    await w.click('[data-tab=migrate]');
    await w.fill('#snapUrl', site);
    await w.fill('#snapLimit', '30');
    await shot('5-gecis');
    await w.click('#takeSnap');
    await ended(120000);
    console.log(await w.textContent('#signTitle'), '|', await w.textContent('#signSub'));
    await w.click('[data-tab=migrate]');
    await w.fill('#cmpUrl', site);
    await w.click('#compareSnap');
    await ended(180000);
    console.log(await w.textContent('#signTitle'), '|', await w.textContent('#signSub'));
    await shot('6-gecis-bitti');
  }

  if (only.includes('flow')) {
    await w.click('[data-tab=flow]');
    await w.evaluate((f) => document.querySelectorAll('input[name=flow]').forEach((x) => { x.checked = f.includes(x.value); }), flows);
    await w.fill('#newUrl', site);
    await w.evaluate(() => {
      window.__pct = [];
      new MutationObserver(() => window.__pct.push(Number(document.querySelector('#signPct').textContent.slice(1)) || 0)).observe(document.querySelector('#signPct'), { childList: true });
    });
    await w.click('#startFlow');
    for (const [vp, width, mobile] of [['desktop', 1440, false], ['mobile', 390, true]]) {
      await w.waitForFunction((v) => document.querySelector('#sign').classList.contains(v) && !document.querySelector('#shot').hidden && document.querySelector('#device').classList.contains(v) && document.querySelectorAll('#steps .ok').length > 3, vp, { timeout: 400000 });
      await shot(vp === 'desktop' ? '2-masaustu' : '3-mobil');
      const seen = await app.evaluate(async ({ BrowserWindow }) => {
        const t = BrowserWindow.getAllWindows().find((x) => x.getTitle() !== 'T-Soft Test Asistanı' && /^http/.test(x.webContents.getURL()));
        return t && t.webContents.executeJavaScript('({ width: innerWidth, touch: navigator.maxTouchPoints, mobile: /Mobile/.test(navigator.userAgent) })');
      });
      console.log(vp, JSON.stringify(seen), '|', await w.textContent('#signTitle'));
      if (seen?.width !== width || seen.mobile !== mobile) fail(`${vp} ekranı doğru açılmadı`);
    }
    await ended(400000);
    await shot('4-bitti');
    console.log(await w.textContent('#signTitle'), '|', await w.textContent('#signSub'));
    const pct = await w.evaluate(() => window.__pct);
    const run = pct.slice(0, pct.lastIndexOf(100) + 1);
    if (run.some((p, i) => i && p < run[i - 1])) fail(`ilerleme geri gitti: ${run}`);
    console.log('İlerleme:', [...new Set(run)].join(' '));
    console.log((await w.textContent('#log')).split('\n').filter((l) => /✗|▶|Bitti|Hata/.test(l)).join('\n'));
  }

  await w.click('[data-tab=reports]');
  await w.waitForSelector('.rep');
  await shot('7-raporlar');
  const open = () => app.windows().filter((x) => x.url().includes('rapor.html'));
  for (let i = 0; i < 40 && !open().length; i++) await w.waitForTimeout(250);
  const reports = open();
  if (!reports.length) fail('rapor penceresi açılmadı');
  for (const [i, r] of reports.entries()) await shot(`8-rapor-${i + 1}`, r, { fullPage: true });
  if (shots && process.env.KEEP) { const { cpSync } = await import('node:fs'); cpSync(join(userData, 'veri', 'raporlar'), join(shots, 'raporlar'), { recursive: true }); }
} finally {
  await app.close().catch(() => {});
  rmSync(userData, { recursive: true, force: true });
}
