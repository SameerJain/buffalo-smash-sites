// the Clips window: one clip at a time next to a list of them all, with buttons and arrow keys to go between them. nothing loads from Twitch or X
// until someone goes for the Clips button, and closing the window stops the clip
export function playClips(document, window, clips) {
  const byId = (id) => document.getElementById(id);
  const box = byId('clips');
  const player = byId('clip-player');
  const list = byId('clip-list');
  // every number here is a place in order, which has the clips the way they're sorted now
  let order = clips;
  let current = 0;
  // the player loaded ahead of time, as { number, frame }
  let ready = null;

  function videoFor({ title, video }) {
    const player = document.createElement('video');
    player.setAttribute('aria-label', title || 'Clip');
    player.setAttribute('controls', '');
    player.setAttribute('playsinline', '');
    player.setAttribute('preload', 'auto');
    player.setAttribute('src', video);
    return player;
  }

  // a new frame each time, since changing one's address adds a step to the back button
  function frameFor({ title, site, src, video }) {
    if (video) return videoFor({ title, video });
    const frame = document.createElement('iframe');
    frame.setAttribute('title', title || `Clip on ${site}`);
    // x sends its player on to another address, and without the stars neither of these goes with it
    frame.setAttribute('allow', 'autoplay *; fullscreen *');
    frame.setAttribute('scrolling', 'no'); // x's player is a pixel taller than its frame
    frame.setAttribute('src', src);
    return frame;
  }

  function loadAhead(number) {
    if (ready?.number === number) return;
    const clip = order[number];
    const frame = frameFor({ ...clip, src: clip.src?.replace('autoplay=true', 'autoplay=false') });
    frame.setAttribute('class', 'ahead');
    ready = { number, frame };
    player.append(frame);
  }

  // the list. a clip with no title goes by its day
  const dayOf = ({ made }) =>
    made ? new Date(made).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
  function make(tag, text, className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.setAttribute('class', className);
    return element;
  }
  const rows = new Map(
    clips.map((clip) => {
      const row = make('li', ''),
        button = make('button', ''),
        words = make('span', '');
      const picture = document.createElement(clip.picture ? 'img' : 'i');
      if (clip.picture)
        for (const [name, value] of [
          ['loading', 'lazy'],
          ['alt', ''],
          ['width', '96'],
          ['height', '54'],
          ['src', clip.picture],
        ])
          picture.setAttribute(name, value);
      const views = clip.views ? `${clip.views} ${clip.views === 1 ? 'view' : 'views'}` : '';
      words.append(
        make('b', clip.title || dayOf(clip) || 'Clip'),
        make('small', [clip.title && dayOf(clip), views, clip.platform].filter(Boolean).join(' · ')),
      );
      button.append(picture, words);
      button.onclick = () => play(order.indexOf(clip));
      row.append(button);
      return [clip, row];
    }),
  );

  function markCurrent() {
    for (const [clip, row] of rows) row.children[0].setAttribute('aria-current', String(clip === order[current]));
    rows.get(order[current]).scrollIntoView?.({ block: 'nearest' });
  }

  const newest = (a, b) => b.made.localeCompare(a.made);
  const SORTS = {
    views: () => 0, // they come that way, with the ones we put first and last in their places
    made: newest,
    platform: (a, b) => a.platform.localeCompare(b.platform) || newest(a, b),
  };
  function sortBy(name) {
    const playing = order[current];
    order = clips.toSorted(SORTS[name]);
    current = order.indexOf(playing);
    list.replaceChildren(
      ...order.flatMap((clip, i) => {
        const starts = name === 'platform' && clip.platform !== order[i - 1]?.platform;
        return starts ? [make('li', clip.platform, 'clip-platform'), rows.get(clip)] : [rows.get(clip)];
      }),
    );
  }
  sortBy('views');
  byId('clip-sort').addEventListener('change', (event) => {
    const playing = order[current];
    sortBy(event.target.value);
    byId('clip-count').textContent = `${order.indexOf(playing) + 1} of ${clips.length}`;
    markCurrent();
    // what was loading ahead isn't next anymore
    for (const frame of [...player.children]) if (frame === ready?.frame) frame.remove();
    ready = null;
    const next = (current + 1) % clips.length;
    if (!startsNew(order[next])) loadAhead(next);
  });
  byId('clip-sort').addEventListener('keydown', (event) => event.stopPropagation()); // its arrows change the sort

  // Twitch only fetches a clip once it plays, so there's nothing of it to load ahead
  const startsNew = (clip) => Boolean(clip.src?.includes('autoplay'));

  function play(number) {
    current = (number + clips.length) % clips.length;
    const clip = order[current];
    byId('clip-title').textContent = clip.title;
    byId('clip-count').textContent = `${current + 1} of ${clips.length}`;
    markCurrent();
    byId('clip-link').textContent = clip.url ? `Watch on ${clip.site}` : '';
    byId('clip-link').setAttribute('href', clip.url ?? '');
    byId('clip-link').hidden = !clip.url;
    // one from X waits for a press either way, so the frame that's ready does. a Twitch one has to be new to start by itself
    const isReady = ready?.number === current && !startsNew(clip);
    const frame = isReady ? ready.frame : frameFor(clip);
    if (isReady) {
      frame.setAttribute('class', '');
      for (const other of [...player.children]) if (other !== frame) other.remove();
    } else player.replaceChildren(frame);
    ready = null;
    // a browser can turn down sound it wasn't asked for, and the controls are there for that
    if (clip.video) frame.play().catch(() => {});
    const next = (current + 1) % clips.length;
    if (!startsNew(order[next])) loadAhead(next);
  }

  const open = byId('clips-open');
  // someone about to press it, so the player is already here when they do
  for (const event of ['pointerenter', 'focus']) {
    open.addEventListener(event, () => {
      if (!box.open) loadAhead(current);
    });
  }
  open.onclick = () => {
    box.showModal();
    document.documentElement.classList.toggle('popup-open', true);
    play(current);
    byId('clip-next').focus();
  };
  byId('clips-close').onclick = () => box.close();

  // the whole window goes full screen, so the arrows stay and the next clip doesn't drop out of it. where the browser won't
  // do that, like on an iPhone, the window still fills the page
  const body = byId('clips-body');
  const full = byId('clips-full');
  function setFull(on) {
    box.classList.toggle('full', on);
    full.setAttribute('aria-pressed', String(on));
    if (on) body.requestFullscreen?.()?.catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  full.onclick = () => setFull(!box.classList.contains('full'));
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && box.classList.contains('full')) setFull(false);
  });

  // two presses on the count, or one from the keyboard, turn it into a box for a clip's number
  const count = byId('clip-count');
  const number = byId('clip-number');
  let pressedAt = -Infinity;
  function showNumber(on) {
    count.hidden = on;
    number.hidden = !on;
    if (on) number.focus();
    else count.focus();
  }
  count.onclick = (event) => {
    const twice = event.timeStamp - pressedAt < 500;
    pressedAt = event.timeStamp;
    if (event.detail && !twice) return;
    number.value = '';
    number.setAttribute('placeholder', String(current + 1));
    showNumber(true);
  };
  number.addEventListener('input', () => {
    number.value = number.value.replace(/\D/g, '');
  });
  number.addEventListener('blur', () => {
    if (!number.hidden) showNumber(false);
  });
  number.addEventListener('keydown', (event) => {
    event.stopPropagation(); // the arrows move in the box, not between clips
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault(); // Escape would close the window
    const typed = Number(number.value);
    showNumber(false);
    if (event.key === 'Enter' && typed) play(Math.min(typed, clips.length) - 1);
  });
  // the button, Escape and a press on the gray all end up here
  box.addEventListener('close', () => {
    document.documentElement.classList.toggle('popup-open', false);
    setFull(false);
    player.replaceChildren();
    ready = null;
  });
  box.addEventListener('click', (event) => {
    if (event.target === box) box.close();
  });

  byId('clip-back').onclick = () => play(current - 1);
  byId('clip-next').onclick = () => play(current + 1);
  box.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') play(current - 1);
    if (event.key === 'ArrowRight') play(current + 1);
  });
}
