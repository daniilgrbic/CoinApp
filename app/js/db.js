// Turso (libSQL) access. The browser build of the official client is loaded from a CDN.
import { createClient } from 'https://esm.sh/@libsql/client/web';

// One row per coin, with its country name. `id` is the database id, used for updates.
const COINS_QUERY = `
  SELECT
    c.id            AS id,
    co.name         AS country,
    c.title         AS title,
    c.description   AS description,
    c.nominal_value AS nominal_value,
    c.year          AS year,
    c.unc_count     AS unc_count,
    c.old_count     AS old_count,
    c.notes         AS notes
  FROM coin c
  LEFT JOIN country co ON co.id = c.country_id
  ORDER BY co.name, c.id`;

const COUNTRIES_QUERY = `SELECT name FROM country ORDER BY name`;

// Columns a coin update may set, mapped to their SQL. Anything else is rejected.
const UPDATABLE = {
  country: 'country_id = (SELECT id FROM country WHERE name = ?)',
  title: 'title = ?',
  description: 'description = ?',
  nominal_value: 'nominal_value = ?',
  year: 'year = ?',
  unc_count: 'unc_count = ?',
  old_count: 'old_count = ?',
  notes: 'notes = ?',
};

function connect({ host, token }) {
  return createClient({ url: host, authToken: token });
}

/**
 * Loads all coins and country names.
 * Returns plain objects so the rest of the app never touches libSQL row types.
 *
 * @param {{host: string, token: string}} connection
 * @returns {Promise<{coins: Array<Object>, countries: string[]}>}
 */
export async function loadCatalog(connection) {
  const client = connect(connection);
  const [coinResult, countryResult] = await Promise.all([
    client.execute(COINS_QUERY),
    client.execute(COUNTRIES_QUERY),
  ]);

  const coins = coinResult.rows.map((row) => ({
    id: row.id,
    country: row.country,
    title: row.title,
    description: row.description,
    nominal_value: row.nominal_value,
    year: row.year,
    unc_count: row.unc_count,
    old_count: row.old_count,
    notes: row.notes,
  }));
  const countries = countryResult.rows.map((row) => row.name);

  return { coins, countries };
}

/**
 * Updates several coins in one transaction. If any statement fails, none are applied.
 *
 * @param {{host: string, token: string}} connection
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 *   `fields` keys are database column names from UPDATABLE.
 * @returns {Promise<void>}
 */
export async function updateCoins(connection, changes) {
  const statements = changes
    .filter(({ fields }) => Object.keys(fields).length > 0)
    .map(({ id, fields }) => {
      const keys = Object.keys(fields);
      for (const key of keys) {
        if (!(key in UPDATABLE)) throw new Error(`Column not updatable: ${key}`);
      }
      return {
        sql: `UPDATE coin SET ${keys.map((k) => UPDATABLE[k]).join(', ')} WHERE id = ?`,
        args: [...keys.map((k) => fields[k]), id],
      };
    });

  if (statements.length === 0) return;
  await connect(connection).batch(statements, 'write');
}
