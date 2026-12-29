// the Clips window: one clip at a time, with buttons and arrow keys to go between them. nothing loads from Twitch or X
// until someone goes for the Clips button, and closing the window stops the clip
export function playClips(document, window, clips) {
  const byId = (id) => document.getElementById(id);
  const box = byId('clips');
  const player = byId('clip-player');
  let current = 0;
  // the player loaded ahead of time, as { number, frame }
  let ready = null;

  // a new frame each time, since changing one's address adds a step to the back button
  function frameFor({ title, site, src }) {
    const frame = document.createElement('iframe');
    frame.setAttribute('title', title || `Clip on ${site}`);
    frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.setAttribute('scrolling', 'no'); // x's player is a pixel taller than its frame
    frame.setAttribute('src', src);
    return frame;
  }

  function loadAhead(number) {
    if (ready?.number === number) return;
    const clip = clips[number];
    const frame = frameFor({ ...clip, src: clip.src.replace('autoplay=true', 'autoplay=false') });
    frame.setAttribute('class', 'ahead');
    ready = { number, frame };
    player.append(frame);
  }

  function play(number) {
    current = (number + clips.length) % clips.length;
    const clip = clips[current];
    byId('clip-title').textContent = clip.title;
    byId('clip-count').textContent = `${current + 1} of ${clips.length}`;
    byId('clip-link').textContent = `Watch on ${clip.site}`;
    byId('clip-link').setAttribute('href', clip.url);
    // one from X waits for a press either way, so the frame that's ready does. a Twitch one has to be new to start by itself
    const isReady = ready?.number === current && !clip.src.includes('autoplay');
    const frame = isReady ? ready.frame : frameFor(clip);
    if (isReady) {
      frame.setAttribute('class', '');
      for (const other of [...player.children]) if (other !== frame) other.remove();
    } else player.replaceChildren(frame);
    ready = null;
    // Twitch only fetches a clip once it plays, so there's nothing of the next one to load ahead
    const next = (current + 1) % clips.length;
    if (!clips[next].src.includes('autoplay')) loadAhead(next);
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
  // the button, Escape and a press on the gray all end up here
  box.addEventListener('close', () => {
    document.documentElement.classList.toggle('popup-open', false);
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
