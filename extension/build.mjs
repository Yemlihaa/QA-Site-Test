import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
rmSync(join(here, 'core'), { recursive: true, force: true });
cpSync(join(here, '..', 'core'), join(here, 'core'), { recursive: true });
console.log('core → extension/core kopyalandı');
