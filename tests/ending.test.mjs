// Plays every mode on every state through to its results and back to the title screen.
// Unfinished maps in data/work are played too, on a computer that has them, so a new state can't freeze at the end of a flight.
// Each state gets a game of its own, all running side by side: this file starts itself once per state.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { boot, flyUntil, hold, saved, step, tap } from '../tools/lib/headless.mjs';

let seed = 11; Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; // the same flights every time
const live = JSON.parse(readFileSync('packs/index.json')), drafts = (existsSync('data/work') ? readdirSync('data/work') : []).filter((id) => !live.includes(id) && existsSync(`data/work/${id}/${id}.bin`)), states = [...live, ...drafts];
const { STATE } = process.env;
if (!STATE) describe('playing to the end', { concurrency: 4 }, () => { for (const id of states) test(`${id}: every mode and level ends, shows its results and goes home`, async () => {
  const { NODE_TEST_CONTEXT, ...env } = process.env; await new Promise((done, fail) => execFile(process.execPath, [import.meta.filename], { env: { ...env, STATE: id } }, (e, out, err) => (e ? fail(new Error(`${out}${err}`)) : done())));
}); });
const g = STATE && await boot({ fetch: async (path, files) => { const id = drafts.find((d) => path.startsWith(`packs/${d}`)); return path.endsWith('index.json') ? new Response(JSON.stringify(states)) : id ? new Response(readFileSync(path.replace('packs', `data/work/${id}`))) : files(path); } });
const level = (kind, name) => { for (let n = 0; n < 9 && g.menu !== kind; n++) tap('ArrowDown'); for (let n = 0; n < 3; n++) { tap('Enter'); if (g.session.set.name === name) return; tap('Escape'); tap('ArrowUp'); tap('Enter'); tap('ArrowRight'); } assert.fail(`no ${name} level`); };
/** The results screen, then the answers, then home. */
const home = (what) => {
  assert.equal(g.state, 'results', what); for (const shape of [[390, 664, { dpr: 3, touch: true }], [844, 390, { dpr: 3, touch: true }], [1280, 800]]) { hold(...shape); step(2); }
  for (let n = 0; n < 20 && g.rewards.length; n++) tap('Enter'); g.book.pages.forEach((p) => g.book.read(p.id)); tap('ArrowUp'); tap('ArrowDown'); step(); tap('Escape'); assert.equal(g.state, 'title', `${what}: back at the title screen`);
};
for (const id of STATE ? [STATE] : []) {
  test(`${id}: every mode and level ends, shows its results and goes home`, async () => {
    if (g.world.pack.id !== id) { for (let n = 0; n < 9 && g.menu !== g.world.pack.regionNoun; n++) tap('ArrowDown'); tap('Enter'); while (g.rack.ids[g.rack.at] !== id) tap(g.rack.at < g.rack.ids.indexOf(id) ? 'ArrowRight' : 'ArrowLeft'); tap('Enter'); for (let n = 0; n < 500 && g.state === 'loading'; n++) { step(); await new Promise((r) => setTimeout(r, 10)); } }
    assert.equal(g.world.pack.id, id); const { sets, landmarks } = g.world.pack, hop = () => { if (g.stage === 'fly' && g.session.phase === 'fly') { const t = g.session.goal; if (Math.hypot(t.x - g.heli.x, t.y - g.heli.y) > 50) Object.assign(g.heli, { x: t.x - 30, y: t.y, vx: 0, vy: 0 }); } }; // skips the long way between places
    for (const [kind, set] of [...sets.flatMap((s) => [['FIND CITIES', s], ['PASSENGERS', s]]), ['FREE FLY', sets[0]]]) {
      level(kind, set.name); const what = `${id}, ${kind}, ${set.name}`;
      if (kind === 'PASSENGERS') { assert.ok(flyUntil(() => { hop(); return g.session.delivered === 2; }, 120), what); for (let n = 0; n < 60 * 30 && g.state === 'play'; n++) { if (g.session.phase === 'fly') g.session.left = Math.min(g.session.left, 0.05); step(); } } else { assert.ok(flyUntil(() => { hop(); return g.state === 'results'; }, 400), what); assert.equal(g.session.found, set.targets.length, what); }
      home(what);
    }
    // Every landmark on one results map, however close to the edge it is
    level('FIND CITIES', sets.at(-1).name); const sights = Object.entries(landmarks); assert.ok(flyUntil(() => { hop(); if (g.stage === 'landing') g.session.items.forEach((t, i) => { const [key, p] = sights[i % sights.length]; Object.assign(t, { id: key, name: p.name, x: p.x, y: p.y, status: i % 2 ? 'missed' : 'found' }); }); return g.state === 'results'; }, 400)); home(`${id}, all landmarks`);
  });
}
