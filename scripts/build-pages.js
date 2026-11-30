import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const backendUrl = process.env.MVT_SERVER_URL?.trim() ?? '';
const backend = URL.canParse(backendUrl) ? new URL(backendUrl) : null;
if (backend?.protocol !== 'https:' || backend.username || backend.password) {
  throw new Error('Isi MVT_SERVER_URL dengan alamat HTTPS server MVT.');
}

const root = join(import.meta.dirname, '..');
const output = join(root, 'dist');
const maplibre = join(root, 'node_modules/maplibre-gl');
const vendor = join(output, 'vendor/maplibre');

await rm(output, { recursive: true, force: true });
await cp(join(root, 'public'), output, { recursive: true });
await mkdir(vendor, { recursive: true });

for (const asset of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) {
  await copyFile(join(maplibre, 'dist', asset), join(vendor, asset));
}

await copyFile(join(maplibre, 'LICENSE.txt'), join(vendor, 'LICENSE.txt'));
await writeFile(join(output, 'config.js'), `export const mvtServerUrl = ${JSON.stringify(backend.origin)};\n`);
console.log('Frontend GitHub Pages siap di dist/.');
