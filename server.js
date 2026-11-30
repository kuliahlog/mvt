import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = import.meta.dirname;
const tilesDirectory = join(root, 'tiles');
const port = Number(process.env.MVT_PORT ?? 3000);
const host = process.env.MVT_HOST ?? '127.0.0.1';

if (!existsSync(tilesDirectory)) {
  console.error('Tile belum tersedia. Jalankan npm run tiles terlebih dahulu.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');

function allowCrossOrigin(_request, response, next) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  next();
}

app.use('/style.json', allowCrossOrigin);
app.use('/tiles', allowCrossOrigin, express.static(tilesDirectory, {
  index: false,
  redirect: false,
  setHeaders(response, path) {
    if (path.endsWith('.pbf')) {
      response.setHeader('Content-Type', 'application/vnd.mapbox-vector-tile');
      response.setHeader('Content-Disposition', 'attachment');
    }
  },
}), (_request, response) => response.sendStatus(404));

app.use('/vendor/maplibre', express.static(join(root, 'node_modules/maplibre-gl/dist')));
app.use(express.static(join(root, 'public')));

app.listen(port, host, (error) => {
  if (error) {
    console.error(`Server gagal dijalankan: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Peta MVT tersedia di http://${host}:${port}`);
});
