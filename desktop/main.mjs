import { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, Menu } from 'electron';
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ElectronDriver } from './electron-driver.mjs';
import { runFlowJob } from '../core/job.js';
import { FLOWS } from '../core/runner.js';
import { takeSnapshot, compareSnapshot, migrationSummary, toCsv } from '../core/snapshot.js';
import { buildMigrationReport } from '../core/migration-report.js';

const here = dirname(fileURLToPath(import.meta.url));
const DATA = () => join(app.getPath('userData'), 'veri');
const P = {
  settings: () => join(DATA(), 'ayarlar.json'),
  reports: () => join(DATA(), 'raporlar'),
  snapshots: () => join(DATA(), 'goruntuler'),
};
let main = null;
let job = null;
let log = [];
let progress = null;

const readJson = async (f, def) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return def; } };
const writeJson = async (f, v) => { await mkdir(dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(v, null, 2)); };
const send = (ch, v) => { if (main && !main.isDestroyed()) main.webContents.send(ch, v); };
const status = (patch) => {
  if (patch.line) { log = [...log, patch.line].slice(-400); delete patch.line; }
  if ('progress' in patch) progress = patch.progress;
  send('status', { running: !!job, kind: job?.kind || null, startedAt: job?.startedAt || null, log, progress, ...patch });
};
const safeOrigin = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.origin : null; } catch { return null; } };

async function saveReport({ kind, title, html, json, csv, summary }) {
  const id = `${kind}-${Date.now()}`;
  const dir = join(P.reports(), id);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'rapor.html'), html);
  await writeJson(join(dir, 'rapor.json'), json);
  if (csv) await writeFile(join(dir, 'gecis.csv'), csv);
  const idx = await readJson(join(P.reports(), 'liste.json'), []);
  idx.unshift({ id, kind, title, at: new Date().toISOString(), summary, viewports: json.meta?.viewports, csv: !!csv });
  await writeJson(join(P.reports(), 'liste.json'), idx.slice(0, 200));
  return id;
}

function openReport(id) {
  const file = join(P.reports(), id, 'rapor.html');
  if (!existsSync(file)) return false;
  const w = new BrowserWindow({ width: 1300, height: 900, backgroundColor: '#eef1f5', title: 'Rapor', autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false } });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.loadFile(file);
  return true;
}

async function runExclusive(kind, fn) {
  if (job) throw new Error('Zaten çalışan bir iş var');
  job = { kind, cancelled: false, driver: null, startedAt: Date.now() };
  log = [];
  status({ progress: null, summary: null, started: true, phase: 'Başlıyor…', error: null, reportId: null });
  const j = job;
  try {
    const r = await fn(j);
    status({ phase: null, reportId: r?.reportId || null, summary: r?.summary || null, finished: true });
    return r;
  } catch (e) {
    status({ phase: null, error: j.cancelled ? null : String(e.message || e), cancelled: j.cancelled, finished: true, line: `Hata: ${e.message || e}` });
    throw e;
  } finally {
    await job?.driver?.close().catch(() => {});
    job = null;
    status({});
  }
}

ipcMain.handle('meta', () => ({ flows: FLOWS, version: app.getVersion(), encryption: safeStorage.isEncryptionAvailable(), mac: process.platform === 'darwin' }));

ipcMain.handle('settings:get', async () => {
  const s = await readJson(P.settings(), {});
  if (s.passwordEnc && safeStorage.isEncryptionAvailable()) {
    try { s.password = safeStorage.decryptString(Buffer.from(s.passwordEnc, 'base64')); } catch { s.password = ''; }
  }
  delete s.passwordEnc;
  return s;
});

ipcMain.handle('settings:set', async (_e, form) => {
  const s = { ...form };
  if (s.password && safeStorage.isEncryptionAvailable()) s.passwordEnc = safeStorage.encryptString(s.password).toString('base64');
  delete s.password;
  await writeJson(P.settings(), s);
  return true;
});

ipcMain.handle('flow:start', async (_e, cfg) => {
  cfg.newUrl = safeOrigin(cfg.newUrl);
  if (!cfg.newUrl) throw new Error('Geçerli bir site adresi girin');
  if (cfg.mode === 'compare') { cfg.oldUrl = safeOrigin(cfg.oldUrl); if (!cfg.oldUrl) throw new Error('Geçerli bir eski site adresi girin'); }
  return runExclusive('akis', async (j) => {
    const d = new ElectronDriver({ show: !!cfg.showWindow });
    j.driver = d;
    const r = await runFlowJob(cfg, d, (line) => status({ line }), (phase) => status({ phase }), { onProgress: (p) => status({ progress: p }), onShot: (s) => send('shot', s) });
    const s = r.summary;
    status({ line: `Bitti: ${s.ok} geçti · ${s.fail} hata · ${s.stopped} güvenlik durdu · ${s.skipped} atlandı · ${s.issues} bulgu` });
    const json = { meta: r.meta, rows: r.rows.map((x) => ({ ...x, old: x.old && { ...x.old, screenshot: undefined }, new: x.new && { ...x.new, screenshot: undefined } })) };
    const reportId = await saveReport({ kind: 'akis', title: r.meta.title, html: r.html, json, summary: s });
    openReport(reportId);
    return { reportId, summary: s };
  });
});

ipcMain.handle('job:stop', () => {
  if (!job) return false;
  job.cancelled = true;
  if (job.driver) job.driver.cancelled = true;
  status({ phase: 'Durduruluyor…' });
  return true;
});

ipcMain.handle('snapshot:list', async () => {
  await mkdir(P.snapshots(), { recursive: true });
  const out = [];
  for (const f of await readdir(P.snapshots())) {
    if (!f.endsWith('.json')) continue;
    const s = await readJson(join(P.snapshots(), f), null);
    if (s) out.push({ id: f.replace(/\.json$/, ''), origin: s.origin, takenAt: s.takenAt, pages: s.pages.length, ok: s.pages.filter((p) => p.status === 200).length, source: s.source });
  }
  return out.sort((a, b) => b.takenAt.localeCompare(a.takenAt));
});

ipcMain.handle('snapshot:take', async (_e, { url, limit }) => {
  const origin = safeOrigin(url);
  if (!origin) throw new Error('Geçerli bir site adresi girin');
  const max = Math.min(Math.max(Number(limit) || 500, 10), 20000);
  return runExclusive('goruntu', async (j) => {
    status({ line: `▶ Anlık görüntü: ${origin} (en çok ${max} URL)`, phase: 'Site haritası okunuyor…' });
    const snap = await takeSnapshot(origin, fetch, { limit: max, isCancelled: () => j.cancelled, onProgress: (a, b) => status({ phase: `Sayfa inceleniyor ${a}/${b}`, progress: { percent: Math.round((a / Math.max(b, 1)) * 100), done: a, total: b } }) });
    const id = `${new URL(origin).host}-${Date.now()}`;
    await writeJson(join(P.snapshots(), `${id}.json`), snap);
    const ok = snap.pages.filter((p) => p.status === 200).length;
    status({ line: `Bitti: ${snap.pages.length} URL kaydedildi (${ok} tanesi 200) · kaynak: ${snap.source === 'crawl' ? 'link taraması' : 'site haritası'}` });
    return { id, pages: snap.pages.length, summary: { pages: snap.pages.length, ok } };
  });
});

ipcMain.handle('snapshot:delete', async (_e, id) => {
  if (!/^[\w.-]+$/.test(id)) return false;
  await rm(join(P.snapshots(), `${id}.json`), { force: true });
  return true;
});

ipcMain.handle('migration:compare', async (_e, { snapshotId, newUrl }) => {
  const origin = safeOrigin(newUrl);
  if (!origin) throw new Error('Geçerli bir yeni site adresi girin');
  if (!/^[\w.-]+$/.test(snapshotId || '')) throw new Error('Anlık görüntü seçin');
  const snap = await readJson(join(P.snapshots(), `${snapshotId}.json`), null);
  if (!snap) throw new Error('Anlık görüntü bulunamadı');
  return runExclusive('gecis', async (j) => {
    status({ line: `▶ Karşılaştırma: ${snap.origin} → ${origin}`, phase: 'Yeni sitenin adresleri toplanıyor…' });
    const cmp = await compareSnapshot(snap, origin, fetch, { isCancelled: () => j.cancelled, onProgress: (a, b) => status({ phase: `URL kontrol ediliyor ${a}/${b}`, progress: { percent: Math.round((a / Math.max(b, 1)) * 100), done: a, total: b } }) });
    const s = migrationSummary(cmp);
    status({ line: `Bitti: ${s.missing + s['redirect-broken'] + s.error} kaybolan · ${s['redirect-temp']} geçici yönlendirme · ${s.seo} SEO farkı · ${s.total} URL` });
    const reportId = await saveReport({ kind: 'gecis', title: `${snap.origin} → ${origin}`, html: buildMigrationReport(cmp), json: cmp, csv: toCsv(cmp), summary: s });
    openReport(reportId);
    return { reportId, summary: s };
  });
});

ipcMain.handle('reports:list', () => readJson(join(P.reports(), 'liste.json'), []));
ipcMain.handle('report:open', (_e, id) => /^[\w.-]+$/.test(id) && openReport(id));
ipcMain.handle('report:folder', (_e, id) => { if (/^[\w.-]+$/.test(id)) shell.showItemInFolder(join(P.reports(), id, 'rapor.html')); });
ipcMain.handle('report:pdf', async (_e, id) => {
  if (!/^[\w.-]+$/.test(id)) return false;
  const file = join(P.reports(), id, 'rapor.html');
  const { canceled, filePath } = await dialog.showSaveDialog(main, { defaultPath: `${id}.pdf`, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (canceled || !filePath) return false;
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  await w.loadFile(file);
  await writeFile(filePath, await w.webContents.printToPDF({ printBackground: true, landscape: true }));
  w.destroy();
  return true;
});
ipcMain.handle('report:csv', async (_e, id) => {
  if (!/^[\w.-]+$/.test(id)) return false;
  const src = join(P.reports(), id, 'gecis.csv');
  if (!existsSync(src)) return false;
  const { canceled, filePath } = await dialog.showSaveDialog(main, { defaultPath: `${id}.csv`, filters: [{ name: 'CSV', extensions: ['csv'] }] });
  if (canceled || !filePath) return false;
  await writeFile(filePath, await readFile(src));
  return true;
});

if (process.env.QA_USER_DATA) app.setPath('userData', process.env.QA_USER_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (main) { if (main.isMinimized()) main.restore(); main.focus(); } });
app.on('web-contents-created', (_e, wc) => wc.on('will-attach-webview', (ev) => ev.preventDefault()));

app.whenReady().then(() => {
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  main = new BrowserWindow({
    width: 1200, height: 860, backgroundColor: '#eef1f5', minWidth: 900, minHeight: 640, title: 'T-Soft Test Asistanı',
    icon: join(here, 'icon.png'),
    webPreferences: { preload: join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  main.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  main.webContents.on('will-navigate', (e) => e.preventDefault());
  main.loadFile(join(here, 'ui', 'index.html'));
  main.on('closed', () => { main = null; });
});
app.on('window-all-closed', () => app.quit());
