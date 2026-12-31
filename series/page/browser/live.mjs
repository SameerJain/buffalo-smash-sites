// lights up the Twitch links while their channel is live, and hands the live ones to showLive. Twitch keeps a picture of every
// stream that's on, and sends a request for one that isn't on somewhere else, so asking takes no key and almost nothing to download
export function markLive(document, window, pictures, showLive) {
  const lightUp = (link) => {
    if (!link || link.classList.contains('live')) return;
    link.classList.toggle('live', true);
    const note = document.createElement('span');
    note.setAttribute('class', 'livenow');
    note.textContent = 'Live Now';
    link.append(note);
  };
  const asked = [...document.querySelectorAll('[data-channel]')].map((link) =>
    window
      .fetch(`${pictures}live_user_${link.dataset.channel}-80x45.jpg`, { method: 'HEAD' })
      .then(({ ok, redirected }) => {
        if (!ok || redirected) return null;
        lightUp(link);
        // the button that opens the list of channels, when there's more than one
        if (link.closest('#channels')) lightUp(document.getElementById('channels-open'));
        return link.dataset.channel;
      })
      // the link just stays the way it was
      .catch(() => null),
  );
  Promise.all(asked).then((channels) => {
    const show = () => showLive(document, window, channels.filter(Boolean));
    // the page itself goes first
    if (document.readyState === 'complete') show();
    else window.addEventListener('load', show);
  });
}

// the stream itself, at the top of the page. it starts on its own with no sound, except for someone who asked for less motion or
// less data, and closing it lasts for the visit
export function showLive(document, window, channels) {
  const part = (name) => document.getElementById(`live${name}`);
  const box = part('');
  if (!box || !channels.length) return;
  try {
    if (window.sessionStorage.getItem('live-closed')) return;
  } catch {
    /* no storage, so it's back on the next page */
  }

  const play = (channel) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('title', `${channel} on Twitch`);
    frame.setAttribute('allow', 'autoplay *; fullscreen *');
    frame.setAttribute('src', box.dataset.player + channel);
    part('-player').replaceChildren(frame);
  };
  const offer = (channel) => {
    const button = document.createElement('button');
    button.setAttribute('class', 'playbtn');
    button.textContent = 'Play';
    button.onclick = () => play(channel);
    part('-player').replaceChildren(button);
  };
  const choose = (channel, start) => {
    part('-name').textContent = channel;
    part('-name').setAttribute('href', `https://www.twitch.tv/${channel}`);
    for (const button of buttons) {
      button.classList.toggle('on', button.textContent === channel);
      button.setAttribute('aria-pressed', String(button.textContent === channel));
    }
    start(channel);
  };

  const buttons = channels.map((channel) => {
    const button = document.createElement('button');
    button.textContent = channel;
    button.onclick = () => choose(channel, play);
    return button;
  });
  if (buttons.length > 1) {
    part('-channels').setAttribute('class', 'seg');
    part('-channels').append(...buttons);
  }
  part('-close').onclick = () => {
    box.hidden = true;
    part('-player').replaceChildren(); // which stops it
    try {
      window.sessionStorage.setItem('live-closed', '1');
    } catch {
      /* the same */
    }
  };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.navigator.connection?.saveData;
  choose(channels[0], calm ? offer : play);
  box.hidden = false;
}
