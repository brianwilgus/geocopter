// Packs the game and one state's map into a single HTML file that runs by double-clicking it, without the internet.
//   node tools/bundle.mjs            a file in dist/ for every state players can fly
//   node tools/bundle.mjs florida    one state's file. An unfinished map in data/work is left there, out of dist/
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const root = join(import.meta.dirname, '..'), read = (path, as = 'utf8') => readFileSync(join(root, path), as);
const order = ['font', 'screen', 'sprites', 'projection', 'session', 'flight', 'ground', 'passenger', 'copters', 'hangar', 'logbook', 'sky', 'audio', 'input', 'quality', 'world', 'garage', 'pages', 'postcards', 'main'];

export const offlineFile = (id) => `geo-copter-${id}.html`;
/** The whole page for one state. from: the folder that holds its map. */
export function offlinePage(id, from = 'packs') {
  const code = order.map((f) => read(`src/${f}.js`).replace(/^import .*;$/gm, '').replace(/^export /gm, '')).join('\n');
  new Function(`return async () => {${code}}`); // fails here if two files declare the same name
  const info = read(`${from}/${id}.json`), { name } = JSON.parse(info), called = name.toLowerCase().replace(/(^|[ .-])[a-z]/g, (c) => c.toUpperCase()), safe = (json) => json.replaceAll('</', '<\\/');
  const pack = `{${JSON.stringify(id)}:{info:${safe(info)},card:${safe(read(`${from}/${id}-card.json`))},bin:"${read(`${from}/${id}.bin`, 'base64')}"}}`;
  const swaps = [['<title>Geo Copter</title>', `<title>Geo Copter: ${called}</title>`], ['detailed pixel-art maps of US states, such as Georgia and Florida', `a detailed pixel-art map of ${called}`], ['<script type="module" src="src/main.js"></script>', `<script>globalThis.MAP_PACKS=${pack}</script>\n<script type="module">\n${code}\n</script>`]];
  return swaps.reduce((page, [old, now]) => { if (!page.includes(old)) throw new Error(`index.html no longer has ${old}`); return page.replace(old, () => now); }, read('index.html'));
}

if (process.argv[1] === import.meta.filename) {
  mkdirSync(join(root, 'dist'), { recursive: true }); const live = JSON.parse(read('packs/index.json')), asked = process.argv.slice(2);
  for (const id of asked.length ? asked : live) {
    const draft = !live.includes(id) && existsSync(join(root, `data/work/${id}/${id}.bin`)), from = draft ? `data/work/${id}` : 'packs', file = join(draft ? from : 'dist', offlineFile(id));
    writeFileSync(join(root, file), offlinePage(id, from)); console.log(`${file}  ${(statSync(join(root, file)).size / 1048576).toFixed(1)} MB`);
  }
}
