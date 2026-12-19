// Holds the loaded model in memory. Views render from this.
// Writes go through the save functions below, which reload the model afterwards so memory matches the database.
import { loadCatalog, updateCoins, updateCountries } from './db.js';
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
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 * @returns {Promise<Object>} The reloaded model.
 */
export async function saveCoinChanges(changes) {
  const connection = loadConnection();
  await updateCoins(connection, changes);
  return loadStore(connection);
}

/**
 * @param {Array<{id: number, fields: Object<string, string|number|null>}>} changes
 * @returns {Promise<Object>} The reloaded model.
 */
export async function saveCountryChanges(changes) {
  const connection = loadConnection();
  await updateCountries(connection, changes);
  return loadStore(connection);
}
