// Maps the URL hash (#/coins?q=...) to a view and renders it into the main container.
import * as allCoins from './views/all-coins.js';
import * as countries from './views/countries.js';
import * as euroSet from './views/euro-set.js';
import * as map from './views/map.js';
import { readRoute, routeHash } from './url.js';

const routes = {
  coins: allCoins,
  countries,
  'euro-set': euroSet,
  map,
};

const DEFAULT_ROUTE = 'coins';

function highlightNav(name) {
  for (const link of document.querySelectorAll('#nav a')) {
    if (link.getAttribute('href') === `#/${name}`) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

export function renderCurrentView(container, model) {
  const { name: requested, params } = readRoute();
  const name = Object.hasOwn(routes, requested) ? requested : DEFAULT_ROUTE;

  // Write the resolved route back into the URL, so a missing or unknown view shows as #/coins.
  // The query string is kept. replaceState does not fire hashchange, so this does not re-render.
  const canonical = routeHash(name, params);
  if (location.hash !== canonical) {
    history.replaceState(null, '', canonical);
  }

  highlightNav(name);
  routes[name].render(container, model, params);
}
