// Erzeugt die App-Icons (PNG) aus public/favicon.svg.
// Aufruf: npm run icons
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
// Für "maskable" und Apple: volle Fläche ohne Eckrundung (das System rundet selbst).
const square = Buffer.from(svg.toString().replace('rx="112"', 'rx="0"'));
// Maskable: Logo in der sicheren Zone (80 %) verkleinern.
const maskable = Buffer.from(
  square.toString().replace(/<path/g, '<path transform="translate(51.2 51.2) scale(0.8)"'),
);

const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

await sharp(svg).resize(192, 192).png().toFile(out('icon-192.png'));
await sharp(svg).resize(512, 512).png().toFile(out('icon-512.png'));
await sharp(maskable).resize(512, 512).png().toFile(out('icon-maskable-512.png'));
await sharp(square).resize(180, 180).png().toFile(out('apple-touch-icon.png'));
console.log('Icons erzeugt.');
