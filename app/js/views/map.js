// World map. Countries you own coins from are coloured; clicking one opens All coins filtered to that country.
// Zoom with the mouse wheel or pinch, pan by dragging, double-click to zoom in, or use the reset button.
// Geometry (Natural Earth 1:50m via world-atlas, public domain) and ISO codes are vendored in app/data/.
import * as d3 from 'https://esm.sh/d3@7';
import * as topojson from 'https://esm.sh/topojson-client@3';
import { setStatus } from '../status.js';
import { routeHash } from '../url.js';

export const title = 'Map';

const WIDTH = 960;
const HEIGHT = 500;
const MAX_ZOOM = 8;

// Loaded once, then reused on later visits to the map.
let geoPromise = null;

function loadGeo() {
  if (!geoPromise) {
    geoPromise = Promise.all([
      fetch('data/countries-50m.json').then((r) => {
        if (!r.ok) throw new Error(`countries-50m.json: HTTP ${r.status}`);
        return r.json();
      }),
      fetch('data/iso-numeric.json').then((r) => {
        if (!r.ok) throw new Error(`iso-numeric.json: HTTP ${r.status}`);
        return r.json();
      }),
    ]).then(([world, isoToNumeric]) => ({ world, isoToNumeric }));
  }
  return geoPromise;
}

function openCountry(name) {
  location.hash = routeHash('coins', new URLSearchParams({ country: name }));
}

/**
 * @param {HTMLElement} container
 * @param {{coins: Array<Object>, countries: Array<Object>}} model
 */
export async function render(container, model) {
  container.textContent = 'Loading map…';

  let geo;
  try {
    geo = await loadGeo();
  } catch (err) {
    container.textContent = `Could not load map data: ${err.message}`;
    return;
  }

  // Owned coins per country name (a coin is owned when it has a UNC or Old count).
  const ownedByName = new Map();
  for (const coin of model.coins) {
    if (coin.unc + coin.old > 0) {
      ownedByName.set(coin.country, (ownedByName.get(coin.country) ?? 0) + 1);
    }
  }

  // Map ISO numeric code -> owned country. Countries without a code can't be drawn and are left off.
  const byNumeric = new Map();
  for (const country of model.countries) {
    const owned = ownedByName.get(country.name);
    const numeric = owned && country.iso ? geo.isoToNumeric[country.iso] : undefined;
    if (numeric) byNumeric.set(numeric, { name: country.name, owned });
  }

  const features = topojson.feature(geo.world, geo.world.objects.countries).features;
  const projection = d3.geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: 'Sphere' });
  const path = d3.geoPath(projection);
  const ownedOf = (feature) => byNumeric.get(String(feature.id));

  const svg = d3.create('svg')
    .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
    .attr('role', 'img')
    .attr('aria-label', 'World map of countries with owned coins');

  // Everything that zooms lives in this group; the svg itself stays put.
  const layer = svg.append('g');

  const shapes = layer.selectAll('path')
    .data(features)
    .join('path')
    .attr('d', path)
    .attr('class', (feature) => (ownedOf(feature) ? 'country owned' : 'country'));

  shapes.filter((feature) => ownedOf(feature))
    .attr('tabindex', 0)
    .attr('role', 'link')
    .on('click', (event, feature) => openCountry(ownedOf(feature).name))
    .on('keydown', (event, feature) => {
      if (event.key === 'Enter') openCountry(ownedOf(feature).name);
    })
    .append('title')
    .text((feature) => `${ownedOf(feature).name}: ${ownedOf(feature).owned} owned coin(s)`);

  // Zoom: wheel, pinch, drag to pan, double-click. d3 suppresses the click that ends a drag,
  // so panning does not open a country by accident.
  const zoom = d3.zoom()
    .scaleExtent([1, MAX_ZOOM])
    .translateExtent([[0, 0], [WIDTH, HEIGHT]])
    .on('zoom', (event) => layer.attr('transform', event.transform));
  svg.call(zoom);

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset zoom';
  reset.addEventListener('click', () => {
    svg.transition().duration(300).call(zoom.transform, d3.zoomIdentity);
  });

  const wrap = document.createElement('div');
  wrap.className = 'map-wrap';
  wrap.append(reset, svg.node());

  container.replaceChildren(wrap);
  mapElement = svg.node();
  fitMapToWindow();
  setStatus(`Owned coins from ${byNumeric.size} countries.`);
}

// The svg that is currently on screen, so it can be refitted when the window changes size.
let mapElement = null;
const BOTTOM_GAP_PX = 32;

/**
 * Makes the map as tall as the space left between its top edge and the bottom of the window,
 * so the page does not scroll. The map keeps its proportions and stays centred in that box.
 */
function fitMapToWindow() {
  if (!mapElement?.isConnected) return;
  const top = mapElement.getBoundingClientRect().top;
  const available = window.innerHeight - top - BOTTOM_GAP_PX;
  mapElement.style.height = `${Math.max(200, available)}px`;
}

window.addEventListener('resize', fitMapToWindow);
