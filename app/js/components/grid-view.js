// A table view with search, select filters, and an edit mode. Coins and countries are both built on this.
// Filters live in the URL (#/<route>?q=...&<key>=...), so they survive reloads and can be bookmarked.
// Edits are kept as drafts until "Save changes", which writes them in one transaction.
import { renderTable } from './table.js';
import { getModel } from '../store.js';
import { filterRows } from '../filter.js';
import { readRoute, writeRoute } from '../url.js';
import { setStatus } from '../status.js';

/**
 * @typedef {Object} GridColumn
 * @property {string} label Header text.
 * @property {string} key Property on the model row to display.
 * @property {string} [column] Database column written on save. Omit for read-only columns.
 * @property {'text' | 'count' | 'select' | 'readonly'} input Editor type. 'count' means a whole number >= 0.
 * @property {boolean} [numeric]
 * @property {(model: Object) => string[]} [options] Choices for 'select' columns.
 * @property {boolean} [required] For 'select' columns: no blank choice, and a blank value is an error.
 * @property {(value: string | number | null) => string | null} [validate]
 *   Returns an error message for an invalid value, or null. Receives the normalized value (null when blank).
 */

/**
 * @typedef {Object} GridSelect
 * @property {string} key Route param name and filter key.
 * @property {string} label Accessible label for the control.
 * @property {(model: Object) => Array<{value: string, label: string}>} options First entry should be value ''.
 * @property {(row: Object, value: string) => boolean} match
 */

/**
 * @typedef {Object} GridConfig
 * @property {string} title
 * @property {string} routeName Route name used in the URL, e.g. 'coins'.
 * @property {string} noun Plural noun for the status line, e.g. 'coins'.
 * @property {(model: Object) => Object[]} rowsOf
 * @property {(row: Object) => string} labelOf Short description of a row, used in messages.
 * @property {GridColumn[]} columns
 * @property {string[]} searchFields Row properties the search box looks at.
 * @property {string} searchPlaceholder
 * @property {GridSelect[]} [selects]
 * @property {string} emptyText Shown when the table has no rows at all.
 * @property {(changes: Array<{id: number, fields: Object}>) => Promise<Object>} save Returns the reloaded model.
 */

/**
 * @param {GridConfig} config
 * @returns {{title: string, render: (container: HTMLElement, model: Object, params?: URLSearchParams) => void}}
 */
export function createGridView(config) {
  const {
    title, routeName, noun, rowsOf, labelOf, columns, searchFields, searchPlaceholder,
    selects = [], emptyText, save,
  } = config;

  const matchers = Object.fromEntries(selects.map((s) => [s.key, s.match]));

  const state = {
    mount: null,
    editing: false,
    drafts: new Map(),  // row id -> Map(database column -> new value); only changed cells
    message: '',
    messageIsError: false,
    saving: false,
    filter: { query: '', selects: {} }, // mirrors the URL; set from params on every render
    refs: null,         // { toolbarHost, tableHost } - updated in place so typing keeps focus
  };

  // ---- filter state <-> URL ----

  /** Reads filter state from URL params. Select values not offered by the model are ignored. */
  function filterFromParams(params, model) {
    const selectValues = {};
    for (const select of selects) {
      const raw = params.get(select.key) ?? '';
      const allowed = select.options(model).map((o) => o.value);
      selectValues[select.key] = allowed.includes(raw) ? raw : '';
    }
    return { query: params.get('q') ?? '', selects: selectValues };
  }

  function paramsFromFilter(filter) {
    const params = new URLSearchParams();
    if (filter.query) params.set('q', filter.query);
    for (const [key, value] of Object.entries(filter.selects)) {
      if (value) params.set(key, value);
    }
    return params;
  }

  /** Stores the filter, writes it to the URL, and updates the table. */
  function setFilter(filter) {
    state.filter = filter;
    writeRoute(routeName, paramsFromFilter(filter));
    refreshTable();
  }

  // ---- drafts and validation ----

  function setMessage(text, isError = false) {
    state.message = text;
    state.messageIsError = isError;
  }

  /** Model value for a cell, normalized the same way as draft values. */
  function originalValue(row, col) {
    const value = row[col.key];
    if (col.input === 'count') return value;
    return value === '' ? null : value;
  }

  function currentValue(row, col) {
    const draft = state.drafts.get(row.id);
    return draft?.has(col.column) ? draft.get(col.column) : row[col.key];
  }

  /** Converts raw input text to a value to store. Blank text becomes null. */
  function normalize(col, raw) {
    if (col.input === 'count') return raw === '' ? null : Number(raw);
    const trimmed = raw.trim();
    return trimmed === '' ? null : trimmed;
  }

  function setDraft(row, col, raw) {
    const value = normalize(col, raw);
    const unchanged = value === originalValue(row, col);

    let draft = state.drafts.get(row.id);
    if (unchanged) {
      if (draft) {
        draft.delete(col.column);
        if (draft.size === 0) state.drafts.delete(row.id);
      }
    } else {
      if (!draft) {
        draft = new Map();
        state.drafts.set(row.id, draft);
      }
      draft.set(col.column, value);
    }
    updateToolbar();
  }

  /** Returns the error message for a value, or null if it is valid. */
  function problemWith(col, value) {
    if (col.required && value === null) return 'is required';
    if (col.validate) return col.validate(value);
    if (col.input === 'count' && !(Number.isInteger(value) && value >= 0)) {
      return 'must be a whole number of 0 or more';
    }
    return null;
  }

  /** Returns human-readable problems with the drafts, or an empty array. */
  function validate(model) {
    const problems = [];
    const rows = rowsOf(model);
    for (const [id, draft] of state.drafts) {
      const row = rows.find((r) => r.id === id);
      if (!row) continue;
      for (const col of columns) {
        if (!draft.has(col.column)) continue;
        const message = problemWith(col, draft.get(col.column));
        if (message) problems.push(`${labelOf(row)}: ${col.label} ${message}`);
      }
    }
    return problems;
  }

  function buildChanges() {
    return [...state.drafts].map(([id, draft]) => ({ id, fields: Object.fromEntries(draft) }));
  }

  // ---- cell editors ----

  function makeEditor(model, row, col) {
    let input;
    if (col.input === 'select') {
      input = document.createElement('select');
      if (!col.required) input.add(new Option('', ''));
      for (const option of col.options(model)) input.add(new Option(option, option));
      input.value = currentValue(row, col) ?? '';
      input.addEventListener('change', () => setDraft(row, col, input.value));
    } else {
      input = document.createElement('input');
      if (col.input === 'count') {
        input.type = 'number';
        input.min = '0';
        input.step = '1';
      } else {
        input.type = 'text';
      }
      input.value = currentValue(row, col) ?? '';
      input.addEventListener('input', () => setDraft(row, col, input.value));
    }
    input.setAttribute('aria-label', `${col.label} for ${labelOf(row)}`);
    return input;
  }

  function buildTableColumns(model) {
    return columns.map((col) => {
      const editable = state.editing && col.input !== 'readonly';
      return {
        label: col.label,
        numeric: col.numeric,
        value: (row) => row[col.key],
        cell: editable ? (row, td) => td.replaceChildren(makeEditor(model, row, col)) : undefined,
      };
    });
  }

  // ---- toolbar and filter controls ----

  function button(text, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function buildToolbar() {
    const bar = document.createElement('div');
    bar.className = 'toolbar';

    if (!state.editing) {
      bar.append(button('Edit', startEditing));
    } else {
      const save_ = button('Save changes', saveDrafts);
      save_.className = 'primary';
      save_.disabled = state.saving;
      const cancel = button('Cancel', cancelEditing);
      cancel.disabled = state.saving;
      bar.append(save_, cancel);

      const count = document.createElement('span');
      count.className = 'changed-count';
      count.textContent = state.drafts.size ? `${state.drafts.size} ${noun} changed` : 'No changes';
      bar.append(count);
    }
    return bar;
  }

  /** Search box and select filters. Rebuilt on full render only, so the search box keeps focus. */
  function buildFilters(model) {
    const bar = document.createElement('div');
    bar.className = 'filters';

    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = searchPlaceholder;
    search.setAttribute('aria-label', `Search ${noun}`);
    search.value = state.filter.query;
    search.addEventListener('input', () => {
      setFilter({ query: search.value, selects: state.filter.selects });
    });

    const selectControls = selects.map((select) => {
      const control = document.createElement('select');
      control.setAttribute('aria-label', select.label);
      for (const option of select.options(model)) control.add(new Option(option.label, option.value));
      control.value = state.filter.selects[select.key] ?? '';
      control.addEventListener('change', () => {
        setFilter({
          query: state.filter.query,
          selects: { ...state.filter.selects, [select.key]: control.value },
        });
      });
      return control;
    });

    const clear = button('Clear filters', () => {
      search.value = '';
      selectControls.forEach((control) => { control.value = ''; });
      setFilter({ query: '', selects: {} });
    });

    bar.append(search, ...selectControls, clear);
    return bar;
  }

  // ---- editing actions ----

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

  async function saveDrafts() {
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
      await save(buildChanges());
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

  // ---- rendering ----

  /** Rebuilds only the toolbar, so the focused cell editor keeps its focus. */
  function updateToolbar() {
    if (!state.refs) return;
    state.refs.toolbarHost.replaceChildren(buildToolbar());
  }

  /** Rebuilds only the table and the status line, so the search box keeps its focus. */
  function refreshTable() {
    const model = getModel();
    if (!state.refs || !model) return;

    const rows = rowsOf(model);
    const visible = filterRows(rows, state.filter, { searchFields, matchers });
    setStatus(`Viewing ${visible.length} of ${rows.length} ${noun}.`);

    const { tableHost } = state.refs;
    if (rows.length === 0) {
      tableHost.textContent = emptyText;
    } else if (visible.length === 0) {
      tableHost.textContent = `No ${noun} match the current filters.`;
    } else {
      renderTable(tableHost, buildTableColumns(model), visible);
    }
  }

  function rerender() {
    const model = getModel();
    if (state.mount && model) render(state.mount, model);
  }

  /**
   * @param {HTMLElement} container
   * @param {Object} model
   * @param {URLSearchParams} [params] Route query params; defaults to the current URL.
   */
  function render(container, model, params = readRoute().params) {
    state.mount = container;
    state.filter = filterFromParams(params, model);

    const root = document.createElement('div');

    const filters = buildFilters(model);
    const toolbarHost = document.createElement('div');
    toolbarHost.append(buildToolbar());

    // Edit-mode messages (saving, validation, failures) appear here, under the toolbar.
    const message = document.createElement('p');
    message.className = state.messageIsError ? 'error' : 'hint';
    message.textContent = state.message;

    const tableHost = document.createElement('div');

    root.append(filters, toolbarHost, message, tableHost);
    container.replaceChildren(root);

    state.refs = { toolbarHost, tableHost };
    refreshTable();
  }

  return { title, render };
}
