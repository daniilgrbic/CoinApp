import { loadConnection, saveConnection, forgetToken } from './storage.js';
import { fetchCoins } from './db.js';

const els = {
  status: document.getElementById('status'),
  rows: document.getElementById('coins'),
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

// Text is set with textContent, so values from the database are never parsed as HTML.
function renderRows(rows) {
  els.rows.replaceChildren();

  for (const row of rows) {
    const tr = document.createElement('tr');
    const cells = [
      [row.country, ''],
      [row.title, ''],
      [row.description, ''],
      [row.nominal_value, ''],
      [row.year, ''],
      [row.unc_count, 'num'],
      [row.old_count, 'num'],
      [row.notes, ''],
    ];
    for (const [value, className] of cells) {
      const td = document.createElement('td');
      td.textContent = value ?? '';
      if (className) td.className = className;
      tr.appendChild(td);
    }
    els.rows.appendChild(tr);
  }
}

async function refresh({ promptIfMissing }) {
  const connection = loadConnection();

  if (!connection.token) {
    els.rows.replaceChildren();
    setConnectedUI(false);
    setStatus('Not connected.');
    if (promptIfMissing) openDialog();
    return;
  }

  setConnectedUI(true);
  setStatus('Loading…');
  try {
    const rows = await fetchCoins(connection);
    renderRows(rows);
    setStatus(`${rows.length} coin(s).`);
  } catch (err) {
    els.rows.replaceChildren();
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

refresh({ promptIfMissing: true });
