// Regular euro coins as a matrix, laid out like normal_euro.csv: one row per country, one column per denomination.
// Read-only. Owned coins show their years, with the design title underneath. Missing coins are greyed out.
import { renderTable } from '../components/table.js';
import { setStatus } from '../status.js';
import { routeHash } from '../url.js';

export const title = 'Euro SET';

const DENOMINATIONS = [
  '2 Euro',
  '1 Euro',
  '0.50 Euro',
  '20 Euro Cent',
  '10 Euro Cent',
  '5 Euro Cent',
  '2 Euro Cent',
  '1 Euro Cent',
];

/** Fills one matrix cell with the coins for a country and denomination. */
function fillCell(td, coins) {
  if (coins.length === 0) {
    td.className = 'missing';
    return;
  }

  const owned = coins.filter((coin) => coin.unc + coin.old > 0);
  td.className = owned.length > 0 ? 'owned' : 'missing';

  for (const coin of coins) {
    if (coin.unc + coin.old > 0) {
      // Owned coin with no known year shows 'xxxx'.
      const text = coin.yearText || 'xxxx';
      if (td.firstChild) {
        // Some coin sets come in multiple series - currently Euro SET does not differentiate them.
        td.firstChild.textContent += " / " + text
      }
      else {
        const child = document.createElement('div');
        child.textContent = text;
        td.appendChild(child);
      }
    }
  }
}

/**
 * @param {HTMLElement} container
 * @param {{coins: Array<Object>, countries: Array<Object>}} model
 */
export function render(container, model) {
  const regular = model.coins.filter(
    (coin) => coin.kind === 'regular' && DENOMINATIONS.includes(coin.nominalValue),
  );

  if (regular.length === 0) {
    container.textContent = 'No regular euro coins in the database yet.';
    setStatus('');
    return;
  }

  // Index coins by "country|denomination" so each matrix cell is a lookup.
  const byCell = new Map();
  for (const coin of regular) {
    const key = `${coin.country}|${coin.nominalValue}`;
    if (!byCell.has(key)) byCell.set(key, []);
    byCell.get(key).push(coin);
  }

  const countriesWithCoins = model.countries.filter((country) =>
    regular.some((coin) => coin.country === country.name),
  );

  const columns = [
    { label: 'Country', value: (country) => country.name },
    ...DENOMINATIONS.map((nominal) => ({
      label: nominal,
      value: () => '',
      cell: (country, td) => fillCell(td, byCell.get(`${country.name}|${nominal}`) ?? []),
    })),
  ];

  // One country x denomination counts as 1, however many coins or years fill it.
  const cells = new Set(regular.map((coin) => `${coin.country}|${coin.nominalValue}`));
  const ownedCells = new Set(
    regular
      .filter((coin) => coin.unc + coin.old > 0)
      .map((coin) => `${coin.country}|${coin.nominalValue}`),
  );
  setStatus(`Owned ${ownedCells.size} of ${cells.size} regular euro coins.`);

  renderTable(container, columns, countriesWithCoins);
  // Fixed layout gives every column the same width; long text wraps inside its cell.
  const table = container.querySelector('table');
  table.classList.add('equal-columns');

  // A country with all denominations owned gets its whole row highlighted, including the country name.
  // Rows are rendered in the same order as countriesWithCoins.
  // Clicking a row (or pressing Enter on it) opens All coins filtered to that country and to regular coins.
  countriesWithCoins.forEach((country, index) => {
    const row = table.tBodies[0].rows[index];

    const complete = DENOMINATIONS.every((nominal) => ownedCells.has(`${country.name}|${nominal}`));
    if (complete) row.classList.add('complete');

    const openAllCoins = () => {
      location.hash = routeHash('coins', new URLSearchParams({ country: country.name, type: 'regular' }));
    };
    row.classList.add('clickable');
    row.tabIndex = 0;
    row.title = `Show ${country.name} regular coins`;
    row.addEventListener('click', openAllCoins);
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') openAllCoins();
    });
  });
}
