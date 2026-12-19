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
 * @param {{coins: Array<Object>, countries: Array<Object>}} catalog Output of loadCatalog().
 * @returns {{coins: Array<Object>, countries: Array<Object>}}
 */
export function buildModel({ coins, countries }) {
  const coinRows = coins.map((row) => ({
    id: row.id,
    country: row.country ?? '',
    kind: row.kind ?? 'regular',
    title: row.title ?? '',
    description: row.description ?? '',
    nominalValue: row.nominal_value ?? '',
    yearText: row.year ?? '',
    years: parseYears(row.year),
    unc: Number(row.unc_count ?? 0),
    old: Number(row.old_count ?? 0),
    notes: row.notes ?? '',
  }));

  // Coins reference their country by name in the model, so count by name.
  const coinsPerCountry = new Map();
  for (const coin of coinRows) {
    coinsPerCountry.set(coin.country, (coinsPerCountry.get(coin.country) ?? 0) + 1);
  }

  const countryRows = countries.map((row) => ({
    id: row.id,
    name: row.name ?? '',
    iso: row.iso_code ?? '',
    nameLocal: row.name_local ?? '',
    notes: row.notes ?? '',
    coinCount: coinsPerCountry.get(row.name) ?? 0,
  }));

  return { coins: coinRows, countries: countryRows };
}

/** @returns {string[]} Country names, sorted as in the database. */
export function countryNames(model) {
  return model.countries.map((country) => country.name);
}
