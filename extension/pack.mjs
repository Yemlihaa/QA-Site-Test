import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const stage = join(root, 'dist', 'store-build');
const version = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8')).version;
const zip = join(root, 'dist', `Magaza-Test-Asistani-eklenti-${version}.zip`);

await import('./build.mjs');
rmSync(stage, { recursive: true, force: true });
rmSync(zip, { force: true });
mkdirSync(stage, { recursive: true });
for (const f of ['manifest.json', 'background.js', 'cdp-driver.js', 'sidepanel.html', 'sidepanel.js', 'report.html', 'report.js', 'ui.css', 'icons', 'core']) cpSync(join(here, f), join(stage, f), { recursive: true });
for (const f of ['job.js', 'snapshot.js', 'migration-report.js']) rmSync(join(stage, 'core', f), { force: true });
const bg = join(stage, 'background.js');
writeFileSync(bg, readFileSync(bg, 'utf8').replace(/^globalThis\.(runJob|qa) = .*\r?\n/gm, ''));
const tar = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-a', '-c', '-f', zip, '-C', stage, ...readdirSync(stage)]);
rmSync(stage, { recursive: true, force: true });
console.log(zip);
