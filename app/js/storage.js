// Saved connection settings, kept in this browser's localStorage.
const KEY = 'coin-app-connection';

const EMPTY = { host: '', token: '' };

export function loadConnection() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : { ...EMPTY };
  } catch {
    localStorage.removeItem(KEY);
    return { ...EMPTY };
  }
}

export function saveConnection({ host, token }) {
  localStorage.setItem(KEY, JSON.stringify({ host, token }));
}

// Removes the access token but keeps the host, so reconnecting is quicker.
export function forgetToken() {
  const { host } = loadConnection();
  saveConnection({ host, token: '' });
}
