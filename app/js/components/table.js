export function renderTable(container, columns, rows) {
  const table = document.createElement('table');

  const headRow = table.createTHead().insertRow();
  for (const column of columns) {
    const th = document.createElement('th');
    th.textContent = column.label;
    if (column.numeric) th.className = 'num';
    headRow.appendChild(th);
  }

  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const column of columns) {
      const td = tr.insertCell();
      if (column.numeric) td.className = 'num';
      if (column.cell) {
        column.cell(row, td);
      } else {
        td.textContent = column.value(row) ?? '';
      }
    }
  }

  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';
  wrap.appendChild(table);
  container.replaceChildren(wrap);
}
