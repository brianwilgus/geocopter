// Takes the README's pictures by playing the real game, then writes its table of places.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { boot, flyUntil, canvas, picture, saved, step, tap } from './lib/headless.mjs';
import { encodePNG } from './lib/png.mjs';
import places from './packs/georgia-guide.mjs';

const root = new URL('../', import.meta.url), W = 120, H = 80;
let seed = 7; Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; // the same pictures every time
const g = await boot();
const { Screen, SW, VIEW_H } = await import('../src/screen.js'), { World, fetchPack, openPack } = await import('../src/world.js'), { hex } = await import('../src/screen.js');
mkdirSync(new URL('docs/places/', root), { recursive: true });

/** Saves part of a game picture, enlarged so each pixel stays a crisp square. */
function save(name, { data, width }, x, y, w, h, k) {
  const out = Buffer.alloc(w * h * k * k * 3);
  for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) { const p = ((y + Math.floor(j / k)) * width + x + Math.floor(i / k)) * 4; out.set(data.subarray(p, p + 3), (j * w * k + i) * 3); }
  writeFileSync(new URL(`docs/${name}.png`, root), encodePNG(w * k, h * k, out, 9));
}
const shot = (name) => save(name, picture(), 0, 0, 320, 200, 3);
const must = (ok, what) => { if (!ok) throw new Error(`could not take the picture: ${what}`); };

// The game's screens
must(flyUntil(() => false, 0) === false, 'title'); step(420); shot('title');
tap('Enter'); must(flyUntil(() => g.session.found >= 2 && g.stage === 'fly' && g.session.phase === 'fly' && g.session.glow(g.heli) > 0.45, 240), 'find cities'); shot('find-cities');
const quit = () => { tap('Escape'); tap('ArrowUp'); tap('Enter'); must(g.state === 'title', 'back to the title'); };
quit(); tap('ArrowDown'); tap('Enter'); must(flyUntil(() => g.stage === 'stop', 120), 'passenger'); step(66); shot('passengers');
quit(); tap('ArrowDown'); tap('Enter'); must(flyUntil(() => g.stage === 'fly', 10), 'free fly'); must(flyUntil(() => g.session.found >= 1 && g.session.phase === 'fly', 120), 'free fly'); flyUntil(() => false, 1.2); shot('free-fly');
quit(); tap('ArrowDown'); tap('Enter'); must(g.state === 'garage', 'garage'); step(15); shot('garage'); tap('Escape');
tap('ArrowDown'); tap('Enter'); must(g.state === 'logbook', 'logbook'); for (const id of ['atlanta', 'macon', 'savannah', 'athens', 'helen', 'okefenokee', 'tybee', 'uga', 'plains']) { g.book.see(id, 'ranger', '2026-12-31'); g.book.read(id); } while (g.pages.shown.id !== 'bigchicken') tap('ArrowRight'); g.book.see('bigchicken', 'bumblebee', '2026-12-31'); step(3); shot('logbook'); tap('Escape');

tap('ArrowUp'); tap('ArrowUp'); tap('Enter'); must(flyUntil(() => g.stage === 'fly', 10) && g.session.practice, 'free fly at night'); tap('Tab'); g.known.add('atlanta');
for (const [name, id, x, y, angle] of [['sunset', 'sunset', 1440, 1235, 0.9], ['night', 'lights', 560, 655, -0.75]]) { g.sky.id = id; for (let i = 0; i < 260; i++) { Object.assign(g.heli, { x, y, vx: 0, vy: 0, angle }); step(); } shot(name); }

// One picture per place
const pack = await openPack(await fetchPack('georgia')), world = new World(pack), screen = new Screen(canvas), clamp = (v, max) => Math.max(0, Math.min(max, v));
function place(id, t, color) {
  const cam = { x: clamp(t.x - SW / 2, pack.width - SW), y: clamp(t.y - 87, pack.height - VIEW_H) };
  world.ground(screen, cam); world.labels(screen, cam); world.name(screen, cam, t, color);
  save(`places/${id}`, screen.image, clamp(t.x - cam.x - W / 2, SW - W), clamp(t.y - cam.y - H / 2, VIEW_H - H), W, H, 4);
}
const at = (t) => `${Math.abs(t.lat).toFixed(1)}° ${t.lat < 0 ? 'S' : 'N'}, ${Math.abs(t.lon).toFixed(1)}° ${t.lon < 0 ? 'W' : 'E'}`;
const row = (id, t, extra = '') => {
  if (!places[id]) throw new Error(`no guide entry for "${id}"`); const [name, story] = places[id];
  return `| <img src="docs/places/${id}.png" width="240" alt="${name} on the game map"> | **${name}**<br>${at(t)}${extra} | ${story} |`;
};
const cities = Object.entries(pack.targets).filter(([id]) => !(id in pack.landmarks)), sights = Object.entries(pack.landmarks);
const level = (id) => pack.sets.find((s) => s.targets.includes(id)).name, title = (s) => s[0] + s.slice(1).toLowerCase();
for (const [id, t] of cities) place(id, t, hex('#ffffff'));
for (const [id, t] of sights) place(id, t, hex('#ffe07a'));
const table = (kind, rows) => `| On the map | ${kind} | What makes it special |\n| --- | --- | --- |\n${rows.join('\n')}`;
const text = `## Picture guide to ${title(pack.name)}

These are the ${cities.length} cities and ${sights.length} landmarks in the game, as they look from the helicopter.

### Cities

The level is the easiest one that includes the city.

${table('City', cities.map(([id, t]) => row(id, t, `<br>${title(level(id))}`)))}

### Landmarks

${table('Landmark', sights.map(([id, t]) => row(id, t)))}`;
const file = new URL('README.md', root), [before, rest] = readFileSync(file, 'utf8').split('<!-- guide:start -->'), after = rest.split('<!-- guide:end -->')[1];
writeFileSync(file, `${before}<!-- guide:start -->\n${text}\n<!-- guide:end -->${after}`);
console.log(`${cities.length} cities, ${sights.length} landmarks; ${saved.size} settings touched`);
process.exit(0);
