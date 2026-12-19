// Maps the URL hash (#/coins) to a view and renders it into the main container.
import * as allCoins from './views/all-coins.js';

const routes = {
  coins: allCoins,
};

const DEFAULT_ROUTE = 'coins';

function currentRouteName() {
  const name = location.hash.replace(/^#\/?/, '').split('/')[0];
  return Object.hasOwn(routes, name) ? name : DEFAULT_ROUTE;
}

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
  const name = currentRouteName();

  // Write the resolved route back into the URL, so a missing or unknown hash shows as #/coins.
  // replaceState does not fire hashchange, so this does not cause a second render.
  if (location.hash !== `#/${name}`) {
    history.replaceState(null, '', `#/${name}`);
  }

  highlightNav(name);
  routes[name].render(container, model);
}
