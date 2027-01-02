// the tools on a table: a search box, a button that shows all of a long one, and the switch that hides one-time players
export function wireTables(document) {
  const LONG = 30;
  const FIRST_ROWS = 15;
  const dataRows = (table) => [...table.rows].slice(1);
  const show = (element, on) => {
    element.style.display = on ? '' : 'none';
  };

  // what each table's search box and tags let through, while someone's using them
  const wanted = new Map();

  for (const table of document.querySelectorAll('.scroll > table')) {
    const total = dataRows(table).length;
    if (total <= LONG || table.hasAttribute('data-full')) continue;
    const button = document.createElement('button');
    button.className = 'rowsbtn';
    let collapsed = true;
    // a search shows everything it finds, so there's nothing for the button to do. the css hides one-time players when that
    // switch is on, so they don't take up any of the first rows
    table.showRows = () => {
      const isWanted = wanted.get(table);
      const hidesFew = table.closest('.hide-few');
      button.textContent = collapsed ? `Show all ${total}` : 'Show less';
      show(button, !isWanted);
      let left = collapsed && !isWanted ? FIRST_ROWS : total;
      for (const row of dataRows(table)) {
        const counts = !(hidesFew && row.dataset.events <= 2) && (!isWanted || isWanted(row));
        show(row, counts && left > 0);
        if (counts) left--;
      }
    };
    button.onclick = () => {
      collapsed = !collapsed;
      table.showRows();
    };
    const bar = document.createElement('div');
    bar.append(button);
    table.parentNode.insertBefore(bar, table);
    table.showRows();
  }

  for (const box of document.querySelectorAll('input.tablefilter')) {
    const table = document.getElementById(box.dataset.table);
    const menu = document.getElementById(`${box.dataset.table}-tags`);
    const tags = menu ? [...menu.querySelectorAll('input')] : [];
    const pickedTags = () => tags.filter((tag) => tag.checked);
    const filter = () => {
      const query = box.value.trim().toLowerCase();
      const picked = pickedTags().map((tag) => tag.value);
      // any picked tag will do. the whole tag has to match, since Ultimate is also in Ultimate Doubles
      const isTagged = (row) => !picked.length || [...row.querySelectorAll('.pill')].some((pill) => picked.includes(pill.textContent));
      const isWanted = (row) => row.textContent.toLowerCase().includes(query) && isTagged(row);
      wanted.set(table, query || picked.length ? isWanted : null);
      if (table.showRows) table.showRows();
      else for (const row of dataRows(table)) show(row, isWanted(row));
    };
    box.addEventListener('input', filter);
    if (!menu) continue;

    const opener = document.querySelector(`[popovertarget="${menu.id}"]`);
    const chips = opener.parentNode.querySelector('.tagspicked');
    const offButton = (text, label, off) => {
      const button = document.createElement('button');
      button.textContent = text;
      button.setAttribute('aria-label', label);
      button.onclick = () => {
        const at = [...chips.children].indexOf(button);
        for (const tag of off) tag.checked = false;
        update();
        // the button that was pressed is gone, so the one after it gets the focus
        (chips.children[at] ?? opener).focus();
      };
      return button;
    };
    const update = () => {
      const on = pickedTags();
      opener.textContent = on.length ? `Tags (${on.length})` : 'Any tag';
      chips.replaceChildren(...on.map((tag) => offButton(`${tag.value} ✕`, `Remove ${tag.value}`, [tag])));
      if (on.length) chips.append(offButton('Clear all', 'Clear all tags', on));
      filter();
    };
    for (const tag of tags) tag.addEventListener('change', update);
  }

  // hides players with 1 or 2 events, and swaps to the chart without them
  const fewToggle = document.getElementById('fewtoggle');
  if (!fewToggle) return;
  fewToggle.onchange = () => {
    const attended = document.getElementById('attended');
    attended.classList.toggle('hide-few', fewToggle.checked);
    for (const table of attended.querySelectorAll('table')) table.showRows?.();
    show(document.getElementById('attp-all'), !fewToggle.checked);
    show(document.getElementById('attp-regular'), fewToggle.checked);
  };
}
