// Pure filtering for coin lists. No DOM or network access, so it can be tested directly.

/** Coin fields that the free-text search looks at. */
export const SEARCH_FIELDS = ['country', 'title', 'description', 'nominalValue', 'yearText', 'notes'];

/**
 * Keeps coins that match the country and every word of the search query.
 * Search is case-insensitive and matches substrings, so "tes" finds "Tesla".
 *
 * @param {Array<Object>} coins Model coins (see model.js).
 * @param {{query?: string, country?: string}} [filter]
 *   `country` is an exact country name; blank means any country.
 *   `query` words must all appear somewhere in SEARCH_FIELDS; blank means no text filter.
 * @returns {Array<Object>} New array; the input is not modified.
 */
export function filterCoins(coins, { query = '', country = '' } = {}) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  return coins.filter((coin) => {
    if (country && coin.country !== country) return false;
    if (words.length === 0) return true;

    const haystack = SEARCH_FIELDS.map((field) => String(coin[field] ?? '')).join(' ').toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
