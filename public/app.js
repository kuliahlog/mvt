import { Map, NavigationControl, Popup } from './vendor/maplibre/maplibre-gl.mjs';
import { mvtServerUrl } from './config.js';

const mapElement = document.getElementById('map');
const mapStatus = document.getElementById('map-status');
const basemapStatus = document.getElementById('basemap-status');
const resetButton = document.getElementById('reset-map');
const gridToggle = document.getElementById('show-tile-grid');
const layerControls = document.getElementById('layer-controls');
const featurePlaceholder = document.getElementById('feature-placeholder');
const featureDetails = document.getElementById('feature-details');
const featureCodeRow = document.getElementById('feature-code-row');
const tileDetails = document.getElementById('tile-details');
const tilePlaceholder = document.getElementById('tile-placeholder');
const tileLink = document.getElementById('tile-url');
const tileExtent = document.getElementById('tile-extent');
const tileLayers = document.getElementById('tile-layers');
const sourceId = 'areas';
const interactiveLayers = ['locations-point', 'roads-line', 'land-water-fill', 'areas-fill'];
const featureTypes = { locations: 'Lokasi', roads: 'Jalan', land_water: 'Taman', areas: 'Kecamatan' };
const basemapUrl = 'https://tiles.openfreemap.org/styles/positron';

function showMapError(error) {
  mapStatus.textContent = 'Peta gagal dimuat. Coba muat ulang halaman.';
  console.error(error);
}

async function loadBasemap() {
  try {
    const response = await fetch(basemapUrl, { signal: AbortSignal.timeout(8000) });
    if (response.ok) return await response.json();
  } catch (error) {
    console.warn('Peta dasar tidak tersedia.', error);
  }
  return null;
}

async function showTileContents(path, signal) {
  tileExtent.textContent = 'Memuat rincian tile…';
  tileLayers.replaceChildren();

  try {
    const response = await fetch(path.replace(/\.pbf$/, '.json'), { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const { extent, layers } = await response.json();
    if (signal.aborted) return;

    tileExtent.textContent = `Extent ${extent} unit koordinat lokal`;
    for (const [name, count] of Object.entries(layers)) {
      const row = document.createElement('li');
      const layerName = document.createElement('code');
      const featureCount = document.createElement('span');
      layerName.textContent = name;
      featureCount.textContent = `${count.toLocaleString('id-ID')} fitur`;
      row.append(layerName, featureCount);
      tileLayers.append(row);
    }
  } catch {
    if (!signal.aborted) tileExtent.textContent = 'Rincian tile tidak tersedia.';
  }
}

async function initializeMap() {
  const [{ hide, onChange, onClick, setInnerText, show }, response, basemap] = await Promise.all([
    import('https://cdn.jsdelivr.net/gh/crootjs/lib@0.0.16/element.min.js'),
    fetch(new URL('/style.json', mvtServerUrl || window.location.origin)),
    loadBasemap(),
  ]);

  if (!response.ok) throw new Error(`Gagal memuat konfigurasi peta (HTTP ${response.status}).`);

  const boundaries = await response.json();
  const source = boundaries.sources[sourceId];
  // URL resolves the server origin but escapes the XYZ placeholders.
  source.tiles = source.tiles.map((template) =>
    new URL(template, response.url).href.replace(/%7B([zxy])%7D/gi, '{$1}'),
  );
  const style = basemap ? {
    ...basemap,
    ...boundaries,
    sources: { ...basemap.sources, ...boundaries.sources },
    layers: [...basemap.layers, ...boundaries.layers.filter((layer) => layer.type !== 'background')],
  } : boundaries;
  basemapStatus.hidden = Boolean(basemap);
  const getFitOptions = () => ({ padding: mapElement.clientWidth < 560 ? 14 : 48 });
  const map = new Map({
    container: mapElement,
    style,
    bounds: source.bounds,
    fitBoundsOptions: getFitOptions(),
    minZoom: source.minzoom,
    maxZoom: source.maxzoom,
    dragRotate: false,
    pitchWithRotate: false,
    locale: {
      'Map.Title': 'Peta',
      'NavigationControl.ZoomIn': 'Perbesar',
      'NavigationControl.ZoomOut': 'Perkecil',
      'Popup.Close': 'Tutup informasi area',
    },
  });
  const popup = new Popup({ offset: 10 });
  let tileSummaryRequest;

  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

  map.on('error', (event) => {
    if (event.error?.status === 404) return;

    if (event.sourceId && event.sourceId !== sourceId) {
      basemapStatus.hidden = false;
      console.warn('Peta dasar tidak tersedia.', event.error);
      return;
    }

    showMapError(event.error);
    show(mapStatus.id);
  });

  map.once('load', () => {
    hide(mapStatus.id);
    resetButton.disabled = false;
    gridToggle.disabled = false;
    layerControls.disabled = false;
  });

  map.on('sourcedata', (event) => {
    // MapLibre juga menandai permintaan 404 sebagai tile kosong yang selesai dimuat.
    if (event.sourceId !== sourceId || !event.coord || !event.tile?.latestRawTileData?.byteLength) return;

    const { x, y, z } = event.coord.canonical;
    const path = source.tiles[0].replace('{z}', z).replace('{x}', x).replace('{y}', y);
    if (tileLink.getAttribute('href') === path) return;

    setInnerText('tile-z', z);
    setInnerText('tile-x', x);
    setInnerText('tile-y', y);
    tileLink.href = path;
    tileLink.textContent = new URL(path).pathname;
    tilePlaceholder.hidden = true;
    tileDetails.hidden = false;
    tileSummaryRequest?.abort();
    tileSummaryRequest = new AbortController();
    void showTileContents(path, tileSummaryRequest.signal);
  });

  map.on('click', interactiveLayers, (event) => {
    const feature = event.features?.[0];
    if (!feature) return;

    const { name, category, code, kind } = feature.properties;
    const type = category ?? (kind === 'water' ? 'Perairan' : featureTypes[feature.sourceLayer]);
    const title = name || `${type} tanpa nama`;
    setInnerText('feature-name', title);
    setInnerText('feature-code', code ?? '');
    setInnerText('feature-type', type);
    featureCodeRow.hidden = !code;
    featurePlaceholder.hidden = true;
    featureDetails.hidden = false;
    popup.setLngLat(event.lngLat).setText(title).addTo(map);
  });

  map.on('mouseenter', interactiveLayers, () => map.getCanvas().classList.add('is-over-area'));
  map.on('mouseleave', interactiveLayers, () => map.getCanvas().classList.remove('is-over-area'));

  onClick(resetButton.id, () => {
    popup.remove();
    featureDetails.hidden = true;
    featurePlaceholder.hidden = false;
    map.fitBounds(source.bounds, { ...getFitOptions(), duration: 350 });
  });

  onChange(gridToggle.id, () => {
    map.showTileBoundaries = gridToggle.checked;
  });

  onChange(layerControls.id, (input) => {
    for (const layer of boundaries.layers) {
      if (layer['source-layer'] === input.value) {
        map.setLayoutProperty(layer.id, 'visibility', input.checked ? 'visible' : 'none');
      }
    }
  });
}

initializeMap().catch(showMapError);
