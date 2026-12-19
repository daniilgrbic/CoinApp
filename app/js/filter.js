// Pure filtering for lists of rows. No DOM or network access, so it can be tested directly.

/**
 * Keeps rows that pass every select filter and match every word of the search query.
 * Search is case-insensitive and matches substrings, so "tes" finds "Tesla".
 *
 * @param {Array<Object>} rows
 * @param {{query?: string, selects?: Record<string, string>}} filter
 *   `query` words must all appear somewhere in the `searchFields` of a row; blank means no text filter.
 *   `selects` maps a filter key to a value; blank values are ignored.
 * @param {{searchFields: string[], matchers?: Record<string, (row: Object, value: string) => boolean>}} spec
 *   `matchers[key]` decides whether a row passes the select filter `key` for a given value.
 * @returns {Array<Object>} New array; the input is not modified.
 */
export function filterRows(rows, { query = '', selects = {} } = {}, { searchFields, matchers = {} }) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const active = Object.entries(selects).filter(([, value]) => value);

  return rows.filter((row) => {
    for (const [key, value] of active) {
      if (matchers[key] && !matchers[key](row, value)) return false;
    }
    if (words.length === 0) return true;

    const haystack = searchFields.map((field) => String(row[field] ?? '')).join(' ').toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
