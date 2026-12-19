// App entry point: connection dialog, loading the store, and wiring the router.
import { loadConnection, saveConnection, forgetToken } from './storage.js';
import { loadStore, getModel, clearStore } from './store.js';
import { renderCurrentView } from './router.js';
import { notify } from './notify.js';
import { setStatus } from './status.js';

const els = {
  view: document.getElementById('view'),
  connectBtn: document.getElementById('connect-btn'),
  disconnectBtn: document.getElementById('disconnect-btn'),
  dialog: document.getElementById('connect-dialog'),
  form: document.getElementById('connect-form'),
  host: document.getElementById('host'),
  token: document.getElementById('token'),
  cancelBtn: document.getElementById('cancel-btn'),
};

function setConnectedUI(connected) {
  els.connectBtn.hidden = connected;
  els.disconnectBtn.hidden = !connected;
}

function openDialog() {
  const { host } = loadConnection();
  els.host.value = host;
  els.token.value = '';
  els.dialog.showModal();
  (host ? els.token : els.host).focus();
}

function showDisconnected() {
  clearStore();
  els.view.replaceChildren();
  setConnectedUI(false);
  setStatus('Not connected.');
}

async function refresh({ promptIfMissing }) {
  const connection = loadConnection();

  if (!connection.token) {
    showDisconnected();
    if (promptIfMissing) openDialog();
    return;
  }

  setConnectedUI(true);
  notify(`Current host: ${connection.host}.`);
  setStatus('Loading…');
  try {
    await loadStore(connection);
    const model = getModel();
    notify(`Loaded ${model.coins.length} coins from remote database.`);
    // The view sets the status line itself, since it knows how many rows are shown.
    renderCurrentView(els.view, model);
  } catch (err) {
    notify(`Remote load failed: ${err.message}`, 'error');
    clearStore();
    els.view.replaceChildren();
    setStatus(`Could not load coins: ${err.message}`, true);
  }
}

els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  saveConnection({
    host: els.host.value.trim(),
    token: els.token.value.trim(),
  });
  els.dialog.close();
  refresh({ promptIfMissing: false });
});

els.cancelBtn.addEventListener('click', () => els.dialog.close());
els.connectBtn.addEventListener('click', openDialog);

els.disconnectBtn.addEventListener('click', () => {
  forgetToken();
  refresh({ promptIfMissing: false });
});

// Navigating between views re-renders from the already-loaded model; no new database request.
window.addEventListener('hashchange', () => {
  const model = getModel();
  if (model) renderCurrentView(els.view, model);
});

refresh({ promptIfMissing: true });
