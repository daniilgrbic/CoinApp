// Turso (libSQL) access. The browser build of the official client is loaded from a CDN.
import { createClient } from 'https://esm.sh/@libsql/client/web';

// One row per coin, with its country name.
export const COINS_QUERY = `
  SELECT
    co.name        AS country,
    c.title        AS title,
    c.description  AS description,
    c.nominal_value AS nominal_value,
    c.year         AS year,
    c.unc_count    AS unc_count,
    c.old_count    AS old_count,
    c.notes        AS notes
  FROM coin c
  LEFT JOIN country co ON co.id = c.country_id
  ORDER BY co.name, c.id`;

export async function fetchCoins({ host, token }) {
  const client = createClient({ url: host, authToken: token });
  const result = await client.execute(COINS_QUERY);
  return result.rows;
}
