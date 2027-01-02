// Packs the game and every map into one HTML file that runs by double-clicking it.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const order = ['font', 'screen', 'sprites', 'projection', 'session', 'flight', 'ground', 'passenger', 'copters', 'hangar', 'logbook', 'sky', 'audio', 'input', 'quality', 'world', 'garage', 'pages', 'postcards', 'main'];
const code = order.map((f) => readFileSync(`src/${f}.js`, 'utf8').replace(/^import .*;$/gm, '').replace(/^export /gm, '')).join('\n');
new Function(`return async () => {${code}}`); // fails here if two files declare the same name
const packs = JSON.parse(readFileSync('packs/index.json')).map((id) =>
  `${JSON.stringify(id)}:{info:${readFileSync(`packs/${id}.json`)},card:${readFileSync(`packs/${id}-card.json`)},bin:"${readFileSync(`packs/${id}.bin`).toString('base64')}"}`);
const tag = '<script type="module" src="src/main.js"></script>', page = readFileSync('index.html', 'utf8');
if (!page.includes(tag)) throw new Error('index.html no longer has the expected script tag');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/geo-copter.html', page.replace(tag, () => `<script>globalThis.MAP_PACKS={${packs.join(',')}}</script>\n<script type="module">\n${code}\n</script>`));
console.log(`dist/geo-copter.html  ${(readFileSync('dist/geo-copter.html').length / 1048576).toFixed(1)} MB`);
