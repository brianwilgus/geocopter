// Makes the picture guides: a page for each state in docs/, and the README's pictures, all taken from the real game.
//   node tools/build-guide.mjs            the README's pictures and the page of every state players can fly
//   node tools/build-guide.mjs florida    one state's page only. An unfinished map in data/work will do
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { boot, flyUntil, canvas, picture, saved, step, tap } from './lib/headless.mjs';
import { encodePNG } from './lib/png.mjs';
import { offlineFile } from './bundle.mjs';

const root = new URL('../', import.meta.url), W = 120, H = 80;
let seed = 7; Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; // the same pictures every time
const live = JSON.parse(readFileSync(new URL('packs/index.json', root))), asked = process.argv.slice(2);
const g = await boot({ fetch: (path, files) => { const draft = new URL(path.replace(/^packs\/([a-z]+)/, 'data/work/$1/$1'), root); return !existsSync(new URL(path, root)) && existsSync(draft) ? new Response(readFileSync(draft)) : files(path); } });
const { Screen, SW, VIEW_H } = await import('../src/screen.js'), { World, fetchPack, openPack } = await import('../src/world.js'), { hex } = await import('../src/screen.js'), { loadCard, paintCard } = await import('../src/postcards.js');

/** Saves part of a game picture, enlarged so each pixel stays a crisp square. */
function save(name, { data, width }, x, y, w, h, k) {
  const out = Buffer.alloc(w * h * k * k * 3);
  for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) { const p = ((y + Math.floor(j / k)) * width + x + Math.floor(i / k)) * 4; out.set(data.subarray(p, p + 3), (j * w * k + i) * 3); }
  writeFileSync(new URL(`docs/${name}.png`, root), encodePNG(w * k, h * k, out, 9));
}
const shot = (name) => save(name, picture(), 0, 0, 320, 200, 3);
const must = (ok, what) => { if (!ok) throw new Error(`could not take the picture: ${what}`); };

// The game's screens
async function screens() {
  must(flyUntil(() => false, 0) === false, 'title'); step(420); shot('title');
  tap('Enter'); must(flyUntil(() => g.session.found >= 2 && g.stage === 'fly' && g.session.phase === 'fly' && g.session.glow(g.heli) > 0.45, 240), 'find cities'); shot('find-cities');
  const pick = (name) => { for (let n = 0; n < 9 && g.menu !== name; n++) tap('ArrowDown'); must(g.menu === name, name); tap('Enter'); };
  const quit = () => { tap('Escape'); tap('ArrowUp'); tap('Enter'); must(g.state === 'title', 'back to the title'); };
  quit(); pick('PASSENGERS'); must(flyUntil(() => g.stage === 'stop', 120), 'passenger'); step(66); shot('passengers');
  quit(); pick('FREE FLY'); must(flyUntil(() => g.stage === 'fly', 10), 'free fly'); must(flyUntil(() => g.session.found >= 1 && g.session.phase === 'fly', 120), 'free fly'); flyUntil(() => false, 1.2); shot('free-fly');
  quit(); pick('GARAGE'); must(g.state === 'garage', 'garage'); step(15); shot('garage'); tap('Escape');
  pick('LOGBOOK'); must(g.state === 'logbook', 'logbook'); for (const id of ['atlanta', 'macon', 'savannah', 'athens', 'helen', 'okefenokee', 'tybee', 'uga', 'plains']) { g.book.see(id, 'ranger', '2026-12-31'); g.book.read(id); } while (g.pages.shown.id !== 'bigchicken') tap('ArrowRight'); g.book.see('bigchicken', 'bumblebee', '2026-12-31'); step(3); shot('logbook'); tap('Escape');
  pick('STATE'); await g.rack.collect(); step(20); shot('states'); tap('Escape');
  pick('FREE FLY'); must(flyUntil(() => g.stage === 'fly', 10) && g.session.practice, 'free fly at night'); tap('Tab'); g.known.add('atlanta');
  for (const [name, id, x, y, angle] of [['sunset', 'sunset', 1440, 1235, 0.9], ['night', 'lights', 560, 655, -0.75]]) { g.sky.id = id; for (let i = 0; i < 260; i++) { Object.assign(g.heli, { x, y, vx: 0, vy: 0, angle }); step(); } shot(name); }
}
if (!asked.length) await screens();

// A page for each state
const clamp = (v, max) => Math.max(0, Math.min(max, v)), title = (s) => s.toLowerCase().replace(/(^|[ .-])[a-z]/g, (c) => c.toUpperCase());
const at = (t) => `${Math.abs(t.lat).toFixed(1)}°&nbsp;${t.lat < 0 ? 'S' : 'N'}, ${Math.abs(t.lon).toFixed(1)}°&nbsp;${t.lon < 0 ? 'W' : 'E'}`;
async function page(id) {
  const { default: places } = await import(`./packs/${id}-guide.mjs`), { default: { about } } = await import(`./packs/${id}.mjs`);
  const pack = await openPack(await fetchPack(id)), world = new World(pack), screen = new Screen(canvas), card = await loadCard(id), name = title(pack.name);
  mkdirSync(new URL(`docs/places/${id}/`, root), { recursive: true }); mkdirSync(new URL('docs/postcards/', root), { recursive: true });
  save(`postcards/${id}`, { data: new Uint8ClampedArray(paintCard(screen, card, 254, 138).buffer), width: 254 }, 0, 0, 254, 138, 3);
  const row = (key, t, color) => {
    if (!places[key]) throw new Error(`no guide entry for "${key}"`);
    const cam = { x: clamp(t.x - SW / 2, pack.width - SW), y: clamp(t.y - 87, pack.height - VIEW_H) };
    world.ground(screen, cam); world.labels(screen, cam); world.name(screen, cam, t, color);
    save(`places/${id}/${key}`, screen.image, clamp(t.x - cam.x - W / 2, SW - W), clamp(t.y - cam.y - H / 2, VIEW_H - H), W, H, 4);
    const [called, story] = places[key]; return `| <img src="places/${id}/${key}.png" width="240" alt="${called} on the game map"> | **${called}**<br>${at(t)} | ${story} |`;
  };
  const table = (kind, rows) => `| On the map | ${kind} | What makes it special |\n| --- | --- | --- |\n${rows.join('\n')}`;
  const cities = Object.entries(pack.targets).filter(([key]) => !(key in pack.landmarks)), sights = Object.entries(pack.landmarks);
  const levels = pack.sets.map((s, i) => [title(s.name), cities.filter(([key]) => pack.sets.findIndex((q) => q.targets.includes(key)) === i)]); // each city once, under the easiest level that has it
  writeFileSync(new URL(`docs/${id}.md`, root), `<!-- Made by tools/build-guide.mjs. Change the stories in tools/packs/${id}-guide.mjs instead. -->
# ${name}

[Back to Geo Copter](../README.md)

<img src="postcards/${id}.png" width="762" alt="A postcard that says Greetings from ${name}, with the game's map showing through the letters">

${about}

These are the ${cities.length} cities and ${sights.length} landmarks in the game, as they look from the helicopter.

**Jump to:** ${[...levels.map(([level]) => [`${level} cities`, `${level.toLowerCase()}-cities`]), ['Landmarks', 'landmarks']].map(([text, to]) => `[${text}](#${to})`).join(' · ')}

${levels.map(([level, list], i) => `## ${level} cities\n\n${i ? `${level} has all the cities above, plus these ${list.length}.` : `The ${list.length} cities to start with.`}\n\n${table('City', list.map(([key, t]) => row(key, t, hex('#ffffff'))))}`).join('\n\n')}

## Landmarks

${table('Landmark', sights.map(([key, t]) => row(key, t, hex('#ffe07a'))))}
`);
  console.log(`docs/${id}.md  ${cities.length} cities, ${sights.length} landmarks`);
}
for (const id of asked.length ? asked : live) await page(id);

// The README points to the states that players can fly
const names = live.map((id) => [id, title(JSON.parse(readFileSync(new URL(`packs/${id}.json`, root))).name)]), file = new URL('README.md', root);
const [before, rest] = readFileSync(file, 'utf8').split('<!-- guide:start -->'), after = rest.split('<!-- guide:end -->')[1];
writeFileSync(file, `${before}<!-- guide:start -->
## Picture guide

Every city and landmark has a picture and a story. Pick a postcard to read about the places in that state.

${names.map(([id, name]) => `<a href="docs/${id}.md"><img src="docs/postcards/${id}.png" width="400" alt="Greetings from ${name}"></a>`).join('\n')}

${names.map(([id, name]) => `- **${name}:** [picture guide](docs/${id}.md), or [play it offline](dist/${offlineFile(id)})`).join('\n')}
<!-- guide:end -->${after}`);
process.exit(0);
