// the Clips window: a list of clips beside a player, with buttons and arrow keys to go between them. nothing loads from
// Twitch or X until it's opened, and closing it stops the clip
export function playClips(document, window, clips) {
  const byId = (id) => document.getElementById(id);
  const box = byId('clips');
  const list = byId('clip-list').querySelectorAll('button');
  let current = 0;

  function play(number) {
    list[current].setAttribute('aria-current', 'false');
    current = (number + clips.length) % clips.length;
    const { title, url, site, src } = clips[current];
    byId('clip-title').textContent = title;
    byId('clip-count').textContent = `${current + 1} of ${clips.length}`;
    byId('clip-link').textContent = `Watch on ${site}`;
    byId('clip-link').setAttribute('href', url);
    list[current].setAttribute('aria-current', 'true');
    list[current].scrollIntoView({ block: 'nearest' });
    // a new frame each time, since changing one's address adds a step to the back button
    const frame = document.createElement('iframe');
    frame.setAttribute('title', title);
    frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.setAttribute('scrolling', 'no'); // x's player is a pixel taller than its frame
    frame.setAttribute('src', src);
    byId('clip-player').replaceChildren(frame);
  }

  byId('clips-open').onclick = () => {
    box.showModal();
    document.documentElement.classList.toggle('popup-open', true);
    play(current);
    byId('clip-next').focus();
  };
  byId('clips-close').onclick = () => box.close();
  // the button, Escape and a press on the gray all end up here
  box.addEventListener('close', () => {
    document.documentElement.classList.toggle('popup-open', false);
    byId('clip-player').replaceChildren();
  });
  box.addEventListener('click', (event) => {
    if (event.target === box) box.close();
  });

  byId('clip-back').onclick = () => play(current - 1);
  byId('clip-next').onclick = () => play(current + 1);
  list.forEach((button, number) => {
    button.onclick = () => play(number);
  });
  box.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') play(current - 1);
    if (event.key === 'ArrowRight') play(current + 1);
  });
}
