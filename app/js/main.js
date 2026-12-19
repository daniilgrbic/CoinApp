// App entry point: connection dialog, loading the store, and wiring the router.
import { loadConnection, saveConnection, forgetToken } from './storage.js';
import { loadStore, getModel, clearStore } from './store.js';
import { renderCurrentView } from './router.js';
import { notify } from './notify.js';

const els = {
  status: document.getElementById('status'),
  view: document.getElementById('view'),
  connectBtn: document.getElementById('connect-btn'),
  disconnectBtn: document.getElementById('disconnect-btn'),
  dialog: document.getElementById('connect-dialog'),
  form: document.getElementById('connect-form'),
  host: document.getElementById('host'),
  token: document.getElementById('token'),
  cancelBtn: document.getElementById('cancel-btn'),
};

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.className = isError ? 'error' : '';
}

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
    setStatus(`${model.coins.length} coin(s).`);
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
