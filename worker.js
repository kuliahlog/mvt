import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import express from 'express';

const app = express();
app.disable('x-powered-by');

app.get(['/style.json', /^\/tiles\/\d+\/\d+\/\d+\.(?:pbf|json)$/], async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');

  const asset = await env.ASSETS.fetch(new URL(request.path, 'https://assets.internal'), {
    method: request.method,
  });

  if (!asset.ok) return response.sendStatus(asset.status);

  const isTile = request.path.endsWith('.pbf');
  response.setHeader('Content-Type', isTile ? 'application/vnd.mapbox-vector-tile' : 'application/json');
  if (isTile) response.setHeader('Content-Disposition', 'attachment');

  if (request.method === 'HEAD') {
    const size = asset.headers.get('Content-Length');
    if (size !== null) response.setHeader('Content-Length', size);
    return response.end();
  }

  return response.send(Buffer.from(await asset.arrayBuffer()));
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });
