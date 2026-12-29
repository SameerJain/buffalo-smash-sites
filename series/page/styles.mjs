// a page's css lives in styles/, one file per topic, and goes into the page as one <style> with the spacing squeezed out
import { readFileSync } from 'node:fs';

const squeeze = (css) => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/ ?([{};,>!]) ?/g, '$1')
  .replace(/: /g, ':')
  .replace(/;}/g, '}')
  .trim();

export const styles = (...names) => names
  .map((name) => squeeze(readFileSync(new URL(`./styles/${name}.css`, import.meta.url), 'utf8')))
  .join('');

// a later file wins, so the phone and touch rules come after what they change
const PAGE_CSS = styles(
  'themes', 'base', 'matrix', 'layout', 'header', 'sections', 'controls', 'charts', 'cards', 'phone', 'touch', 'channels', 'next-event',
);
// UB has a look of its own in styles/ub/, on top of the phone and touch rules every site shares
const UB_CSS = styles(
  'ub/themes', 'ub/base', 'ub/matrix', 'ub/layout', 'ub/header', 'ub/sections', 'ub/controls', 'ub/charts', 'ub/cards', 'ub/next-event',
  'phone', 'touch', 'channels', 'ub/sizes',
);
export const pageCss = ({ look }) => (look === 'ub' ? UB_CSS : PAGE_CSS);
