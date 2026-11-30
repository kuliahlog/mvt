import { copyFile, cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const output = join(root, 'dist-worker');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(join(root, 'tiles'), join(output, 'tiles'), { recursive: true });
await copyFile(join(root, 'public/style.json'), join(output, 'style.json'));
