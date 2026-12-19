// Turns raw database rows into the shape the views use.
// Views read from this model and never parse database fields themselves.

// '2003, 2008' -> [2003, 2008]. Entries that aren't plain years (e.g. 'xxxx') are dropped here,
// but the original text is still available as yearText.
export function parseYears(text) {
  if (!text) return [];
  return text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => /^\d{4}$/.test(part))
    .map(Number);
}

/**
 * @param {{coins: Array<Object>, countries: string[]}} catalog Output of loadCatalog().
 * @returns {{coins: Array<Object>, countries: string[]}}
 */
export function buildModel({ coins, countries }) {
  return {
    countries,
    coins: coins.map((row) => ({
      id: row.id,
      country: row.country ?? '',
      title: row.title ?? '',
      description: row.description ?? '',
      nominalValue: row.nominal_value ?? '',
      yearText: row.year ?? '',
      years: parseYears(row.year),
      unc: Number(row.unc_count ?? 0),
      old: Number(row.old_count ?? 0),
      notes: row.notes ?? '',
    })),
  };
}
