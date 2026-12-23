import { _electron as electron } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const site = process.argv[2] || 'https://hd.tsoft.biz';
const shots = process.argv[3] || null;
const userData = mkdtempSync(join(tmpdir(), 'qa-desk-'));
const app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`], env: { ...process.env, QA_USER_DATA: userData } });
const done = (txt) => (s) => s.includes(txt);
try {
  const w = await app.firstWindow();
  await w.waitForSelector('#flows input');
  console.log('Pencere:', await w.title(), '| akış kutuları:', await w.locator('input[name=flow]').count());
  if (shots) await w.screenshot({ path: join(shots, 'desk-flow.png') });

  if (process.env.SKIP_MIG) {} else {
  await w.click('[data-tab=migrate]');
  await w.fill('#snapUrl', site);
  await w.fill('#snapLimit', '30');
  await w.click('#takeSnap');
  await w.waitForFunction(() => !document.querySelector('#stop') || document.querySelector('#stop').hidden === true && /Bitti|Hata/.test(document.querySelector('#log').textContent), null, { timeout: 300000 });
  console.log((await w.textContent('#log')).split('\n').slice(-1)[0]);
  await w.fill('#cmpUrl', site);
  await w.click('#compareSnap');
  await w.waitForFunction(() => (document.querySelector('#log').textContent.match(/Bitti/g) || []).length >= 1 && document.querySelector('#log').textContent.includes('Karşılaştırma') && document.querySelector('#stop').hidden, null, { timeout: 300000 });
  console.log((await w.textContent('#log')).split('\n').slice(-1)[0]);
  if (shots) await w.screenshot({ path: join(shots, 'desk-migrate.png') });

  }
  await w.click('[data-tab=flow]');
  await w.evaluate(() => document.querySelectorAll('input[name=flow]').forEach((x) => { x.checked = x.value === 'misafir'; }));
  await w.evaluate(() => { document.querySelector('input[name=vp][value=desktop]').checked = false; });
  await w.fill('#newUrl', site);
  await w.click('#startFlow');
  await w.waitForFunction(() => /Bitti: \d+ geçti|Hata:/.test(document.querySelector('#log').textContent) && document.querySelector('#stop').hidden, null, { timeout: 240000 }).catch(async (e) => { console.log('LOG:\n' + (await w.textContent('#log')).split('\n').slice(-25).join('\n') + '\nPHASE: ' + await w.textContent('#phase')); throw e; });
  const log = (await w.textContent('#log')).split('\n');
  console.log(log.filter((l) => /▶|✗|Bitti|Hata/.test(l)).slice(-6).join('\n'));

  await w.click('[data-tab=reports]');
  await w.waitForSelector('.rep');
  console.log('Rapor satırı:', await w.locator('.rep').count(), '| pencere sayısı:', app.windows().length);
  if (shots) await w.screenshot({ path: join(shots, 'desk-reports.png') });
  const rep = app.windows().find((x) => x !== w && x.url().includes('rapor.html'));
  if (rep && shots) await rep.screenshot({ path: join(shots, 'desk-report.png') });
} finally {
  await app.close().catch(() => {});
  rmSync(userData, { recursive: true, force: true });
}
