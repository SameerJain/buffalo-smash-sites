// the lists behind the popups are half of a big page, so a page can keep them in a file of their own. they come once the
// page is up, or on the first click if that's sooner
export function loadLists(document, window, file, wirePopup, chartTips) {
  const popups = {};
  const links = [];
  let loading = null;
  const load = () => {
    loading ??= window
      .fetch(file)
      .then((response) => {
        if (!response.ok) throw new Error(`${file} answered ${response.status}`);
        return response.json();
      })
      .then((lists) => {
        Object.assign(popups, lists.popups);
        for (const link of lists.links) links.push(link);
      })
      .catch((err) => {
        // the next click tries again
        loading = null;
        throw err;
      });
    return loading;
  };
  wirePopup(document, window, popups, links, load);
  chartTips(document, window, popups);
  window.addEventListener('load', () => load().catch(() => {}));
}
