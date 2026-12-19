// Turso (libSQL) access. The browser build of the official client is loaded from a CDN.
import { createClient } from 'https://esm.sh/@libsql/client/web';

// One row per coin, with its country name. `id` is the database id, used for updates.
const COINS_QUERY = `
  SELECT
    c.id            AS id,
    co.name         AS country,
    c.kind          AS kind,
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

const COUNTRIES_QUERY = `
  SELECT id, name, iso_code, name_local, notes
  FROM country
  ORDER BY name`;

// Columns each table's updates may set, mapped to their SQL. Anything else is rejected.
const COIN_UPDATABLE = {
  country: 'country_id = (SELECT id FROM country WHERE name = ?)',
  kind: 'kind = ?',
  title: 'title = ?',
  description: 'description = ?',
  nominal_value: 'nominal_value = ?',
  year: 'year = ?',
  unc_count: 'unc_count = ?',
  old_count: 'old_count = ?',
  notes: 'notes = ?',
};

const COUNTRY_UPDATABLE = {
  name: 'name = ?',
  iso_code: 'iso_code = ?',
  name_local: 'name_local = ?',
  notes: 'notes = ?',
};

function connect({ host, token }) {
  return createClient({ url: host, authToken: token });
}

/**
 * Loads all coins and all countries.
 * Returns plain objects so the rest of the app never touches libSQL row types.
 *
 * @param {{host: string, token: string}} connection
 * @returns {Promise<{coins: Array<Object>, countries: Array<Object>}>}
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
    kind: row.kind,
    title: row.title,
    description: row.description,
    nominal_value: row.nominal_value,
    year: row.year,
    unc_count: row.unc_count,
    old_count: row.old_count,
    notes: row.notes,
  }));

  const countries = countryResult.rows.map((row) => ({
    id: row.id,
    name: row.name,
    iso_code: row.iso_code,
    name_local: row.name_local,
    notes: row.notes,
  }));

  return { coins, countries };
}

/**
 * Builds one UPDATE per changed row. Rejects any column not in `allowed`.
 *
 * @param {string} table
 * @param {Record<string, string>} allowed Column name -> SQL assignment.
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 * @returns {Array<{sql: string, args: Array<string|number|null>}>}
 */
function buildUpdates(table, allowed, changes) {
  return changes
    .filter(({ fields }) => Object.keys(fields).length > 0)
    .map(({ id, fields }) => {
      const keys = Object.keys(fields);
      for (const key of keys) {
        if (!(key in allowed)) throw new Error(`Column not updatable: ${key}`);
      }
      return {
        sql: `UPDATE ${table} SET ${keys.map((k) => allowed[k]).join(', ')} WHERE id = ?`,
        args: [...keys.map((k) => fields[k]), id],
      };
    });
}

async function runUpdates(connection, statements) {
  if (statements.length === 0) return;
  // One transaction: if any statement fails, none are applied.
  await connect(connection).batch(statements, 'write');
}

/**
 * @param {{host: string, token: string}} connection
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 *   `fields` keys are coin column names.
 * @returns {Promise<void>}
 */
export function updateCoins(connection, changes) {
  return runUpdates(connection, buildUpdates('coin', COIN_UPDATABLE, changes));
}

/**
 * @param {{host: string, token: string}} connection
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 *   `fields` keys are country column names.
 * @returns {Promise<void>}
 */
export function updateCountries(connection, changes) {
  return runUpdates(connection, buildUpdates('country', COUNTRY_UPDATABLE, changes));
}
