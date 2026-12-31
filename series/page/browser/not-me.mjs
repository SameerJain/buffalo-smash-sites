// a browser that has opened /not-me isn't counted in the site's analytics
export const isMarked = (document) => /(?:^|; )notme=1(?:;|$)/.test(document.cookie);

export function skipMarked(document, window, isMarked) {
  window.va('beforeSend', (event) => (isMarked(document) ? null : event));
}

// reads the cookie back, so the page never says it worked when the browser turned the cookie down
export function sayMarked(document, window, isMarked) {
  document.querySelector('p').textContent = isMarked(document) ? 'This browser is no longer counted.' : 'This browser is counted.';
}
