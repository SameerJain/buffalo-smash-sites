// lights up the Twitch links while their channel is live. Twitch keeps a picture of every stream that's on, and sends a
// request for one that isn't on somewhere else, so asking takes no key and almost nothing to download
export function markLive(document, window, pictures) {
  const lightUp = (link) => {
    if (!link || link.classList.contains('live')) return;
    link.classList.toggle('live', true);
    const note = document.createElement('span');
    note.setAttribute('class', 'livenow');
    note.textContent = 'Live Now';
    link.append(note);
  };
  for (const link of document.querySelectorAll('[data-channel]')) {
    window
      .fetch(`${pictures}live_user_${link.dataset.channel}-80x45.jpg`, { method: 'HEAD' })
      .then(({ ok, redirected }) => {
        if (!ok || redirected) return;
        lightUp(link);
        // the button that opens the list of channels, when there's more than one
        if (link.closest('#channels')) lightUp(document.getElementById('channels-open'));
      })
      .catch(() => {
        /* the link just stays the way it was */
      });
  }
}
