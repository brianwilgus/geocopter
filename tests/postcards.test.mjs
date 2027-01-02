// The state picker: choosing a postcard, changing maps, and what happens when a download fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { boot, canvas, hold, saved, step, tap, touchAt } from '../tools/lib/headless.mjs';
import { Screen, hex } from '../src/screen.js';
import { loadCard, paintCard } from '../src/postcards.js';

setFlagsFromString('--expose-gc'); const gc = runInNewContext('gc');
const NAMES = { georgia: 'GEORGIA', dakota: 'NORTH DAKOTA', maine: 'MAINE' }; let ids = ['georgia', 'dakota'], broken = () => false, asked = [];
/** A web server with more maps than there are: the others are Georgia under another name. */
const server = async (path, files) => {
  asked.push(path); if (broken(path)) throw new Error('no connection'); if (path.endsWith('index.json')) return new Response(JSON.stringify(ids));
  const id = ids.find((i) => path.startsWith(`packs/${i}`)), real = await files(path.replace(id, 'georgia')); if (path.endsWith('.bin')) return real;
  return new Response(JSON.stringify({ ...(await real.json()), id, name: NAMES[id] ?? id.toUpperCase() }));
};
saved.set('map', 'atlantis'); saved.set('best:georgia:medium', '1500'); saved.set('best:georgia:easy', '900'); // the last map played no longer exists
saved.set('log:dakota', JSON.stringify({ macon: { day: '2026-12-31', craft: 'ranger', times: 1 }, tybee: { day: '2026-12-31', craft: 'ranger', times: 1 }, wreck: { day: '2026-12-31', craft: 'ranger', times: 1 } }));
const g = await boot({ fetch: server }), { rack } = g, until = async (done) => { for (let i = 0; i < 500 && !done(); i++) { step(); await new Promise((r) => setTimeout(r, 5)); } assert.ok(done()); };
const openRack = async () => { if (g.state === 'postcards') return; while (g.menu !== 'STATE') tap('ArrowDown'); tap('Enter'); assert.equal(g.state, 'postcards'); await until(() => rack.cards.size === ids.length); };

test('every map has a postcard with a window for each letter', async () => {
  for (const id of JSON.parse(readFileSync('packs/index.json'))) { const c = JSON.parse(readFileSync(`packs/${id}-card.json`)), info = JSON.parse(readFileSync(`packs/${id}.json`)); assert.equal(c.name, info.name); assert.equal(c.letters.length, c.name.replaceAll(' ', '').length); assert.equal(c.places, 48); for (const t of c.letters) assert.equal(Buffer.from(t, 'base64').length, 28 * 49); assert.equal(Buffer.from(c.stamp, 'base64').length, 27 * 25); assert.deepEqual(c.palette, info.palette); }
});
test('the game opens on the first map when the last one played is gone', () => { assert.equal(g.world.pack.id, 'georgia'); assert.equal(saved.get('map'), 'georgia'); });
test('choosing a postcard goes to that state and remembers it, and Escape stays', async () => {
  await openRack(); assert.equal(rack.ids[rack.at], 'georgia'); tap('ArrowLeft'); assert.equal(rack.at, 0, 'nothing further left'); tap('ArrowRight'); assert.equal(rack.at, 1); tap('Escape'); assert.equal(g.state, 'title'); assert.equal(g.world.pack.id, 'georgia');
  await openRack(); tap('ArrowRight'); tap('Enter'); assert.equal(g.state, 'loading'); await until(() => g.state === 'title'); assert.equal(g.world.pack.name, 'NORTH DAKOTA'); assert.equal(saved.get('map'), 'dakota'); assert.equal(g.book.count, 2);
});
test('choosing the state you are in goes straight back', async () => { await openRack(); asked = []; tap('Enter'); assert.equal(g.state, 'title'); assert.deepEqual(asked, []); });
test('if the download fails you stay where you were and can try again', async () => {
  for (const part of ['.bin', '.json']) {
    await openRack(); while (rack.at) tap('ArrowLeft'); broken = (p) => p === `packs/georgia${part}`; tap('Enter'); await until(() => g.state === 'postcards'); assert.match(rack.note, /COULD NOT/); assert.equal(g.world.pack.id, 'dakota'); assert.equal(saved.get('map'), 'dakota'); step(3);
    tap('Escape'); assert.equal(g.state, 'title'); tap('ArrowDown'); step(30); // the game carries on
  }
  broken = () => false; await openRack(); while (rack.at) tap('ArrowLeft'); tap('Enter'); await until(() => g.state === 'title'); assert.equal(g.world.pack.id, 'georgia');
});
test('the old map is let go of after a swap', async () => {
  const old = new WeakRef(g.world.pack.map.buffer); await openRack(); tap('ArrowRight'); tap('Enter'); await until(() => g.state === 'title'); step(5);
  for (let i = 0; i < 20 && old.deref(); i++) { await new Promise((r) => setTimeout(r, 10)); gc(); } assert.equal(old.deref(), undefined, 'something still holds the old map');
});
test('the picker works by touch and fits every shape of screen, even with many states', async () => {
  for (const many of [2, 7]) {
    for (const list of [ids, rack.ids]) list.splice(0, 9, ...['georgia', 'dakota', 'maine', 'ohio', 'utah', 'iowa', 'texas'].slice(0, many)); // the server's list and the game's own
    for (const phone of [[390, 664, { dpr: 3, touch: true }], [844, 390, { dpr: 3, touch: true, insets: [47, 47, 0, 21] }], [320, 480, { touch: true }], [667, 325, { dpr: 2, touch: true }], [780, 280, { dpr: 3, touch: true }], [1024, 698, { dpr: 2, touch: true }], [768, 954, { dpr: 2, touch: true }], [1280, 800]]) {
      hold(...phone); step(); touchAt(...g.rowAt('STATE')); assert.equal(g.state, 'postcards'); step(3); const { width: w, height: h } = canvas, here = ids.indexOf(g.world.pack.id), mid = ([x, y, a, b]) => touchAt(x + (a >> 1), y + (b >> 1)), L = rack.layout();
      for (const [x, y, a, b] of [...L.boxes, L.back, L.more].filter(Boolean)) assert.ok(x >= 0 && y >= 0 && x + a <= w && y + b <= h, `${[x, y, a, b]} is off the ${w}x${h} screen`);
      const last = L.boxes.at(-1), foot = L.back?.[1] ?? h; assert.ok(last[1] + last[3] + (L.info ? 22 : 19) <= foot, `the numbers run into the buttons on ${w}x${h}`);
      const shown = new Set(); for (let i = 0; i < ids.length; i++) { const now = rack.layout(); for (let q = 0; q < now.boxes.length; q++) shown.add(ids[(now.first ?? rack.at) + q]); if (now.more) mid(now.more); else if (now.right) { if (w > now.right[0]) touchAt(Math.min(w - 2, now.right[0] + 4), now.y + 30); step(40); } } if (L.first === undefined) { tap('ArrowLeft'); while (rack.at) tap('ArrowLeft'); for (let i = 0; i < ids.length; i++) { shown.add(ids[rack.at]); tap('ArrowRight'); } } assert.equal(shown.size, ids.length, `every card can be reached on ${w}x${h}`);
      if (L.back) mid(rack.layout().back); else tap('Escape'); assert.equal(g.state, 'title'); assert.equal(ids.indexOf(g.world.pack.id), here);
    }
  }
  hold(390, 664, { dpr: 3, touch: true }); step(); touchAt(...g.rowAt('STATE')); step(2); const [x, y] = rack.layout().boxes[1], to = ids[rack.layout().first + 1]; touchAt(x + 30, y + 30); await until(() => g.state === 'title'); assert.equal(g.world.pack.id, to);
});
test('every state name fits its card, large and small', async () => {
  const states = 'ALABAMA,ALASKA,ARIZONA,ARKANSAS,CALIFORNIA,COLORADO,CONNECTICUT,DELAWARE,FLORIDA,GEORGIA,HAWAII,IDAHO,ILLINOIS,INDIANA,IOWA,KANSAS,KENTUCKY,LOUISIANA,MAINE,MARYLAND,MASSACHUSETTS,MICHIGAN,MINNESOTA,MISSISSIPPI,MISSOURI,MONTANA,NEBRASKA,NEVADA,NEW HAMPSHIRE,NEW JERSEY,NEW MEXICO,NEW YORK,NORTH CAROLINA,NORTH DAKOTA,OHIO,OKLAHOMA,OREGON,PENNSYLVANIA,RHODE ISLAND,SOUTH CAROLINA,SOUTH DAKOTA,TENNESSEE,TEXAS,UTAH,VERMONT,VIRGINIA,WASHINGTON,WEST VIRGINIA,WISCONSIN,WYOMING,NEW ENGLAND,BRITISH COLUMBIA'.split(',');
  const card = await loadCard('georgia'), screen = new Screen(canvas), marker = hex('#ff00fe'); card.letters = card.letters.map((t) => t.fill(0)); card.palette[0] = marker;
  for (const name of states) for (const [w, h] of [[254, 138], [214, 99]]) { const px = paintCard(screen, { ...card, name }, w, h, 48); let l = w, r = 0, t = h, b = 0; px.forEach((c, i) => { if (c === marker) { l = Math.min(l, i % w); r = Math.max(r, i % w); t = Math.min(t, Math.floor(i / w)); b = Math.max(b, Math.floor(i / w)); } }); assert.ok(l >= 9 && r <= w - 10 && t >= 20 && b <= h - 6 && r - l > 40, `${name} spans ${[l, t, r, b]} on ${w}x${h}`); }
});
