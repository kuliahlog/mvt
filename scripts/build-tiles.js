import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import geojsonvt from 'geojson-vt';
import vtpbf from 'vt-pbf';
import style from '../public/style.json' with { type: 'json' };

const root = join(import.meta.dirname, '..');
const { minzoom, maxzoom } = style.sources.areas;
const extent = 4096;
const inputs = {
  areas: 'areas.geojson',
  land_water: 'land-water.geojson',
  roads: 'roads.geojson',
  locations: 'locations.geojson',
};
const tiles = new Map();

for (const [layerName, filename] of Object.entries(inputs)) {
  const geojson = JSON.parse(await readFile(join(root, 'data', filename), 'utf8'));
  const index = geojsonvt(geojson, {
    maxZoom: maxzoom,
    indexMaxZoom: maxzoom,
    indexMaxPoints: 0,
    extent,
  });

  for (const { z, x, y } of index.tileCoords) {
    if (z < minzoom) continue;

    const layer = index.getTile(z, x, y);
    if (!layer?.features.length) continue;

    const key = `${z}/${x}/${y}`;
    if (!tiles.has(key)) tiles.set(key, {});
    tiles.get(key)[layerName] = layer;
  }
}

if (!tiles.size) throw new Error('Data GeoJSON tidak menghasilkan tile.');

const output = join(root, 'tiles');
const staging = await mkdtemp(join(root, '.tiles-build-'));

try {
  for (const [key, layers] of tiles) {
    const destination = join(staging, key);
    const data = vtpbf.fromGeojsonVt(layers, { version: 2, extent });
    const summary = {
      extent,
      layers: Object.fromEntries(
        Object.entries(layers).map(([name, layer]) => [name, layer.features.length]),
      ),
    };
    await mkdir(dirname(destination), { recursive: true });
    await Promise.all([
      writeFile(`${destination}.pbf`, data),
      writeFile(`${destination}.json`, JSON.stringify(summary)),
    ]);
  }

  await rm(output, { recursive: true, force: true });
  await rename(staging, output);
  console.log(`${tiles.size} tile MVT dibuat untuk zoom ${minzoom}–${maxzoom}.`);
} finally {
  await rm(staging, { recursive: true, force: true });
}
