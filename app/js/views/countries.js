// Countries: a grid view configured with the country columns and filters.
import { createGridView } from '../components/grid-view.js';
import { saveCountryChanges } from '../store.js';

const requiredText = (value) => (value === null ? 'is required' : null);

// ISO 3166-1 alpha-2: two uppercase letters. Blank is allowed (historical or user-assigned entities).
const isoCode = (value) => (value === null || /^[A-Z]{2}$/.test(value) ? null : 'must be two uppercase letters');

const view = createGridView({
  title: 'Countries',
  routeName: 'countries',
  noun: 'countries',
  rowsOf: (model) => model.countries,
  labelOf: (country) => country.name || `country ${country.id}`,
  columns: [
    { label: 'Name', key: 'name', column: 'name', input: 'text', validate: requiredText },
    { label: 'ISO code', key: 'iso', column: 'iso_code', input: 'text', validate: isoCode },
    { label: 'Local name', key: 'nameLocal', column: 'name_local', input: 'text' },
    { label: 'Notes', key: 'notes', column: 'notes', input: 'text' },
    { label: 'Coins', key: 'coinCount', input: 'readonly', numeric: true },
  ],
  searchFields: ['name', 'iso', 'nameLocal', 'notes'],
  searchPlaceholder: 'Search name, ISO code, notes…',
  selects: [
    {
      key: 'coins',
      label: 'Filter by coins',
      options: () => [
        { value: '', label: 'Any' },
        { value: 'yes', label: 'With coins' },
        { value: 'no', label: 'Without coins' },
      ],
      match: (country, value) => (value === 'yes' ? country.coinCount > 0 : country.coinCount === 0),
    },
  ],
  emptyText: 'No countries in the database yet.',
  save: saveCountryChanges,
});

export const title = view.title;
export const render = view.render;
