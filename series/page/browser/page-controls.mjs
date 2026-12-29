// the buttons at the top of a page, the chart layer boxes, and what only shows for a while
export function wireControls(document, window) {
  // both buttons are remembered, and some in-app browsers block storage
  const rememberedButton = ({ id, bodyClass, key, onText, offText }) => {
    const button = document.getElementById(id);
    const set = (on) => {
      document.body.classList.toggle(bodyClass, on);
      if (onText) button.textContent = on ? onText : offText;
      else button.setAttribute('aria-pressed', String(on));
      try {
        window.localStorage.setItem(key, on ? '1' : '0');
      } catch {
        /* it still works for this visit */
      }
    };
    try {
      if (window.localStorage.getItem(key) === '1') set(true);
    } catch {
      /* starts the normal way */
    }
    button.onclick = () => set(!document.body.classList.contains(bodyClass));
  };
  rememberedButton({ id: 'darkbtn', bodyClass: 'dark', key: 'dark' }); // its moon and sun swap in the css
  rememberedButton({ id: 'navtoggle', bodyClass: 'nav-hidden', key: 'navhidden', onText: 'Menu', offText: 'Hide menu' });

  // another page of the site starts loading once someone points at its link
  for (const link of document.querySelectorAll('.viewseg a')) {
    link.addEventListener(
      'pointerenter',
      () => {
        const ahead = document.createElement('link');
        ahead.setAttribute('rel', 'prefetch');
        ahead.setAttribute('href', link.getAttribute('href'));
        document.head.append(ahead);
      },
      { once: true },
    );
  }

  for (const box of document.querySelectorAll('.toggles input')) {
    box.onchange = () => {
      for (const layer of document.querySelectorAll(`.attchart .${box.dataset.t}`)) layer.style.display = box.checked ? '' : 'none';
    };
  }

  // the next event comes off once it's over and Wrapped only shows in its season. the page can be days old, so it checks
  const now = Date.now() / 1000;
  for (const part of document.querySelectorAll('[data-until]')) {
    const { from = 0, until } = part.dataset;
    if (now >= Number(from) && now < Number(until)) part.hidden = false;
    else part.remove();
  }
  for (const part of document.querySelectorAll('[data-starts]')) {
    if (now >= Number(part.dataset.starts)) part.textContent = part.dataset.then;
  }
}
