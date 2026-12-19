// All coins: a grid view configured with the coin columns and filters.
import { createGridView } from '../components/grid-view.js';
import { saveCoinChanges } from '../store.js';
import { countryNames } from '../model.js';

function coinLabel(coin) {
  return [coin.country, coin.nominalValue, coin.yearText].filter(Boolean).join(' ') || `coin ${coin.id}`;
}

const view = createGridView({
  title: 'All coins',
  routeName: 'coins',
  noun: 'coins',
  rowsOf: (model) => model.coins,
  labelOf: coinLabel,
  columns: [
    { label: 'Country', key: 'country', column: 'country', input: 'select', options: countryNames },
    { label: 'Title', key: 'title', column: 'title', input: 'text' },
    { label: 'Nominal value', key: 'nominalValue', column: 'nominal_value', input: 'text' },
    { label: 'Year', key: 'yearText', column: 'year', input: 'text' },
    {
      label: 'Type',
      key: 'kind',
      column: 'kind',
      input: 'select',
      options: () => ['regular', 'commemorative', 'collector', 'bullion'],
      required: true,
    },
    { label: 'UNC', key: 'unc', column: 'unc_count', input: 'count', numeric: true },
    { label: 'Old', key: 'old', column: 'old_count', input: 'count', numeric: true },
    { label: 'Notes', key: 'notes', column: 'notes', input: 'text' },
  ],
  // Description is not shown or searched here yet. It will appear in the coin card view.
  searchFields: ['country', 'title', 'nominalValue', 'yearText', 'notes'],
  searchPlaceholder: 'Search title, year, notes…',
  selects: [
    {
      key: 'country',
      label: 'Filter by country',
      options: (model) => [{ value: '', label: 'All countries' }, ...countryNames(model).map((n) => ({ value: n, label: n }))],
      match: (coin, value) => coin.country === value,
    },
    {
      key: 'type',
      label: 'Filter by type',
      options: () => [
        { value: '', label: 'All types' },
        { value: 'regular', label: 'Regular' },
        { value: 'commemorative', label: 'Commemorative' },
        { value: 'collector', label: 'Collector' },
        { value: 'bullion', label: 'Bullion' },
      ],
      match: (coin, value) => coin.kind === value,
    },
    {
      key: 'owned',
      label: 'Filter by ownership',
      options: () => [
        { value: '', label: 'All coins' },
        { value: 'owned', label: 'Owned' },
        { value: 'missing', label: 'Not owned' },
      ],
      // Owned means at least one UNC or Old coin. Coins with no count are the ones still missing.
      match: (coin, value) => (coin.unc + coin.old > 0) === (value === 'owned'),
    },
  ],
  emptyText: 'No coins in the database yet.',
  save: saveCoinChanges,
});

export const title = view.title;
export const render = view.render;
