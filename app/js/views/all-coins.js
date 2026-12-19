// All coins as a table, with an edit mode where any cell can be changed.
// Edits are kept as drafts until "Save changes", which writes them in one transaction.
import { renderTable } from '../components/table.js';
import { getModel, saveCoinChanges } from '../store.js';

export const title = 'All coins';

/**
 * key: property on the model coin. column: database column written on save.
 * input: editor type. 'count' cells must be whole numbers >= 0.
 */
const COLUMNS = [
  { label: 'Country', key: 'country', column: 'country', input: 'select' },
  { label: 'Title', key: 'title', column: 'title', input: 'text' },
  { label: 'Description', key: 'description', column: 'description', input: 'text' },
  { label: 'Nominal value', key: 'nominalValue', column: 'nominal_value', input: 'text' },
  { label: 'Year', key: 'yearText', column: 'year', input: 'text' },
  { label: 'UNC', key: 'unc', column: 'unc_count', input: 'count', numeric: true },
  { label: 'Old', key: 'old', column: 'old_count', input: 'count', numeric: true },
  { label: 'Notes', key: 'notes', column: 'notes', input: 'text' },
];

const state = {
  mount: null,        // element this view renders into
  editing: false,
  drafts: new Map(),  // coin id -> Map(database column -> new value); only changed cells
  message: '',        // status or error text shown above the table
  messageIsError: false,
  saving: false,
};

function setMessage(text, isError = false) {
  state.message = text;
  state.messageIsError = isError;
}

/** Model value for a cell, normalized the same way as draft values. */
function originalValue(coin, col) {
  const value = coin[col.key];
  if (col.input === 'count') return value;
  return value === '' ? null : value;
}

function currentValue(coin, col) {
  const draft = state.drafts.get(coin.id);
  return draft?.has(col.column) ? draft.get(col.column) : coin[col.key];
}

/** Converts raw input text to a value to store. Blank text becomes null. */
function normalize(col, raw) {
  if (col.input === 'count') return raw === '' ? null : Number(raw);
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

function setDraft(coin, col, raw) {
  const value = normalize(col, raw);
  const unchanged = value === originalValue(coin, col);

  let draft = state.drafts.get(coin.id);
  if (unchanged) {
    if (draft) {
      draft.delete(col.column);
      if (draft.size === 0) state.drafts.delete(coin.id);
    }
  } else {
    if (!draft) {
      draft = new Map();
      state.drafts.set(coin.id, draft);
    }
    draft.set(col.column, value);
  }
  updateToolbar();
}

function coinLabel(coin) {
  return [coin.country, coin.nominalValue, coin.yearText].filter(Boolean).join(' ') || `coin ${coin.id}`;
}

/** Returns human-readable problems with the drafts, or an empty array. */
function validate(model) {
  const problems = [];
  for (const [id, draft] of state.drafts) {
    const coin = model.coins.find((c) => c.id === id);
    if (!coin) continue;
    for (const col of COLUMNS) {
      if (!draft.has(col.column) || col.input !== 'count') continue;
      const value = draft.get(col.column);
      if (!Number.isInteger(value) || value < 0) {
        problems.push(`${coinLabel(coin)}: ${col.label} must be a whole number of 0 or more`);
      }
    }
  }
  return problems;
}

function buildChanges() {
  return [...state.drafts].map(([id, draft]) => ({ id, fields: Object.fromEntries(draft) }));
}

function makeEditor(model, coin, col) {
  let input;
  if (col.input === 'select') {
    input = document.createElement('select');
    input.add(new Option('', ''));
    for (const name of model.countries) input.add(new Option(name, name));
    input.value = currentValue(coin, col) ?? '';
    input.addEventListener('change', () => setDraft(coin, col, input.value));
  } else {
    input = document.createElement('input');
    if (col.input === 'count') {
      input.type = 'number';
      input.min = '0';
      input.step = '1';
    } else {
      input.type = 'text';
    }
    input.value = currentValue(coin, col) ?? '';
    input.addEventListener('input', () => setDraft(coin, col, input.value));
  }
  input.setAttribute('aria-label', `${col.label} for ${coinLabel(coin)}`);
  return input;
}

function buildColumns(model) {
  return COLUMNS.map((col) => ({
    label: col.label,
    numeric: col.numeric,
    value: (coin) => coin[col.key],
    cell: state.editing ? (coin, td) => td.replaceChildren(makeEditor(model, coin, col)) : undefined,
  }));
}

function buildToolbar() {
  const bar = document.createElement('div');
  bar.className = 'toolbar';

  if (!state.editing) {
    bar.append(button('Edit', startEditing));
  } else {
    const save = button('Save changes', save_);
    save.className = 'primary';
    save.disabled = state.saving;
    const cancel = button('Cancel', cancelEditing);
    cancel.disabled = state.saving;
    bar.append(save, cancel);

    const count = document.createElement('span');
    count.className = 'changed-count';
    count.textContent = state.drafts.size ? `${state.drafts.size} coin(s) changed` : 'No changes';
    bar.append(count);
  }
  return bar;
}

function button(text, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = text;
  btn.addEventListener('click', onClick);
  return btn;
}

function startEditing() {
  state.editing = true;
  setMessage('');
  rerender();
}

function cancelEditing() {
  state.editing = false;
  state.drafts.clear();
  setMessage('');
  rerender();
}

async function save_() {
  if (state.saving) return;
  const model = getModel();

  if (state.drafts.size === 0) {
    state.editing = false;
    rerender();
    return;
  }

  const problems = validate(model);
  if (problems.length > 0) {
    setMessage(problems.join('. '), true);
    rerender();
    return;
  }

  state.saving = true;
  setMessage('Saving…');
  rerender();
  try {
    await saveCoinChanges(buildChanges());
    state.editing = false;
    state.drafts.clear();
    setMessage('');
  } catch (err) {
    // Drafts are kept so the user can fix the problem and try again.
    setMessage(`Save failed: ${err.message}`, true);
  } finally {
    state.saving = false;
    rerender();
  }
}

function updateToolbar() {
  // Only the toolbar text changes while typing, so the focused input keeps its focus.
  if (!state.mount) return;
  const old = state.mount.querySelector('.toolbar');
  if (old) old.replaceWith(buildToolbar());
}

function rerender() {
  const model = getModel();
  if (state.mount && model) render(state.mount, model);
}

export function render(container, model) {
  state.mount = container;

  const root = document.createElement('div');
  const status = document.createElement('p');
  status.className = state.messageIsError ? 'error' : 'hint';
  status.textContent = state.message;
  const tableHost = document.createElement('div');

  root.append(buildToolbar(), status, tableHost);
  container.replaceChildren(root);

  if (model.coins.length === 0) {
    tableHost.textContent = 'No coins in the database yet.';
    return;
  }
  renderTable(tableHost, buildColumns(model), model.coins);
}
