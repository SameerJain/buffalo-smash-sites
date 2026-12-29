// the character icons and the font a site's pages load
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICONS = fileURLToPath(new URL('char-icons/', import.meta.url));

// fetched once into char-icons and copied per page, missing files only, with the font for a look that has one
export function copyIcons({ out, cfg }) {
  if (cfg.look === 'ub') {
    mkdirSync(path.join(out, 'fonts'), { recursive: true });
    copyFileSync(new URL('fonts/archivo.woff2', import.meta.url), path.join(out, 'fonts/archivo.woff2'));
  }
  const folder = path.join(out, 'images/chars');
  mkdirSync(folder, { recursive: true });
  for (const file of readdirSync(ICONS)) {
    if (!existsSync(path.join(folder, file))) copyFileSync(path.join(ICONS, file), path.join(folder, file));
  }
}
