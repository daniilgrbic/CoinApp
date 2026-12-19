// Reads and writes the route in the URL hash, e.g. #/coins?q=tesla&country=Serbia.
// Path selects the view; the query string holds that view's state (filters, etc.).

/**
 * @returns {{name: string, params: URLSearchParams}} `name` is the first path segment, possibly empty.
 */
export function readRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const at = raw.indexOf('?');
  const path = at === -1 ? raw : raw.slice(0, at);
  const query = at === -1 ? '' : raw.slice(at + 1);
  return { name: path.split('/')[0], params: new URLSearchParams(query) };
}

/**
 * @param {string} name View name, e.g. 'coins'.
 * @param {URLSearchParams} params
 * @returns {string} Hash string, e.g. '#/coins?q=tesla'. Omits '?' when there are no params.
 */
export function routeHash(name, params) {
  const query = params.toString();
  return `#/${name}${query ? `?${query}` : ''}`;
}

/**
 * Updates the hash without adding a history entry or firing `hashchange`.
 * Safe to call on every keystroke.
 *
 * @param {string} name
 * @param {URLSearchParams} params
 * @returns {void}
 */
export function writeRoute(name, params) {
  history.replaceState(null, '', routeHash(name, params));
}
