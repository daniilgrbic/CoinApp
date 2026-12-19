// Holds the loaded model in memory. Views render from this.
// Writes go through saveCoinChanges, which reloads the model afterwards so memory matches the database.
import { loadCatalog, updateCoins } from './db.js';
import { buildModel } from './model.js';
import { loadConnection } from './storage.js';

let model = null;

export async function loadStore(connection) {
  model = buildModel(await loadCatalog(connection));
  return model;
}

export function getModel() {
  return model;
}

export function clearStore() {
  model = null;
}

/**
 * Writes changes to the database, then reloads the model.
 *
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 * @returns {Promise<Object>} The reloaded model.
 */
export async function saveCoinChanges(changes) {
  const connection = loadConnection();
  await updateCoins(connection, changes);
  return loadStore(connection);
}
