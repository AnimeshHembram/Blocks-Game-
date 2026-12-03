/**
 * The game's fonts, all shipped inside the app (SIL Open Font License).
 *
 * The files are imported as modules rather than referenced with relative
 * url() paths in CSS. A missing font package is then a build error instead
 * of a quiet warning that ships the game without its fonts, and Vite embeds
 * each file in the page (see assetsInlineLimit in vite.config.ts), so the
 * fonts work offline, from a double-clicked file and in the desktop app.
 */
import alfaSlabOne from '@fontsource/alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2';
import pixelify400 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2';
import pixelify700 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import nunito from '@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2';
import dseg7Bold from 'dseg/fonts/DSEG7-Classic/DSEG7Classic-Bold.woff2';

interface Face {
  family: string;
  weight: string;
  url: string;
  format: 'woff2' | 'woff2-variations';
}

const FACES: Face[] = [
  // Pocket: pixel lettering and seven-segment digits
  { family: 'Pixelify Sans', weight: '400', url: pixelify400, format: 'woff2' },
  { family: 'Pixelify Sans', weight: '700', url: pixelify700, format: 'woff2' },
  { family: 'DSEG7 Classic', weight: '700', url: dseg7Bold, format: 'woff2' },
  // Toy box: letter-block slab and a rounded text face
  { family: 'Alfa Slab One', weight: '400', url: alfaSlabOne, format: 'woff2' },
  { family: 'Nunito', weight: '200 1000', url: nunito, format: 'woff2-variations' },
];

const style = document.createElement('style');
style.dataset.fonts = 'prismfall';
style.textContent = FACES.map(
  (f) => `@font-face {
  font-family: '${f.family}';
  font-weight: ${f.weight};
  font-display: swap;
  src: url('${f.url}') format('${f.format}');
}`
).join('\n');
document.head.append(style);
