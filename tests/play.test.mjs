// Boots the real game with a stand-in browser and plays every mode through the keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { borderCheck } from '../src/session.js';
import { boot, flyUntil, picture, saved, send, step, tap } from '../tools/lib/headless.mjs';

let seed = 7; Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; // the same flights every time
const g = await boot();
const { targets, landmarks, outline } = JSON.parse(readFileSync(new URL('../packs/georgia.json', import.meta.url))), PLACES = { ...targets, ...landmarks };
/** Closes the windows that announce new helicopters and paint. */
const welcome = () => { let n = 0; while (g.rewards.length && n < 20) { tap('Enter'); n++; } return n; };
/** Picks a row of the title menu by name. */
const pick = (name) => { assert.equal(g.state, 'title'); for (let n = 0; n < 9 && g.menu !== name; n++) tap('ArrowDown'); assert.equal(g.menu, name); tap('Enter'); };

test('the title screen plays a demo by itself', () => {
  assert.equal(g.state, 'title'); const { x, y } = g.heli; step(600); assert.equal(g.state, 'title'); assert.equal(g.stage, 'fly'); assert.ok(Math.hypot(g.heli.x - x, g.heli.y - y) > 50);
});
test('find cities: take off, find all ten, land, and see results', () => {
  assert.equal(g.book.count, 0, 'the demo does not write in the logbook');
  tap('Enter'); assert.equal(g.state, 'play'); assert.equal(g.stage, 'takeoff'); assert.equal(g.heli.alt, 0);
  assert.ok(flyUntil(() => g.state === 'results', 300)); assert.equal(g.session.found, 10); for (const t of g.session.items) assert.ok(g.known.has(t.id), t.id); assert.equal(Number(saved.get('best:georgia:easy')), g.session.score); assert.ok(g.heli.alt < 0.01);
  assert.ok(g.hangar.owns('bubble')); assert.ok(welcome() >= 2); assert.equal(g.state, 'results');
  assert.ok(g.book.count >= 10); assert.equal(g.book.unread, g.book.pages.filter((p) => g.book.seen[p.id]).length); tap('Enter'); assert.equal(g.state, 'logbook', 'new pages are offered first'); assert.ok(g.book.isNew(g.pages.shown.id)); step(); assert.ok(!g.book.isNew(g.pages.shown.id));
  for (let n = g.book.unread; n > 0; n--) { tap('Enter'); step(); assert.equal(g.book.unread, n - 1, 'Enter goes to the next new page'); } tap('Enter'); assert.equal(g.state, 'results');
  tap('Enter'); assert.equal(g.state, 'explore'); step(30); tap('Escape'); assert.equal(g.state, 'results'); tap('Escape'); assert.equal(g.state, 'title');
});
test('passengers: collect and deliver three, then run out of time', () => {
  tap('ArrowDown'); tap('ArrowRight'); tap('ArrowRight'); tap('Enter'); assert.equal(g.session.kind, 'passenger'); assert.equal(g.session.set.id, 'hard'); assert.ok(g.rider.waiting);
  assert.ok(flyUntil(() => g.session.carrying && g.stage === 'fly', 90)); assert.equal(g.rider, null);
  assert.ok(flyUntil(() => g.session.delivered === 3, 300)); const { score } = g.session;
  for (let n = 0; n < 60 * 120 && g.state === 'play'; n++) step(); // hands off
  assert.equal(g.state, 'results'); assert.equal(g.session.delivered, 3); assert.equal(Number(saved.get('best:georgia:passenger:hard')), score); welcome(); tap('Escape');
});
test('names appear on a flyover of any city or landmark, stay, and reset on the next flight', () => {
  tap('ArrowUp'); tap('Enter'); assert.equal(g.session.kind, 'cities'); assert.equal(g.session.set.id, 'easy'); assert.ok(flyUntil(() => g.stage === 'fly', 10));
  const visit = (x, y) => { Object.assign(g.heli, { x, y, vx: 0, vy: 0 }); step(2); }, { dublin, tybee } = PLACES;
  visit(900, 1000); assert.ok(!g.known.has('dublin') && !g.known.has('tybee'));
  visit(dublin.x + 40, dublin.y); visit(tybee.x - 40, tybee.y); visit(900, 1000); assert.ok(g.known.has('dublin') && g.known.has('tybee'));
  tap('Escape'); tap('ArrowUp'); tap('Enter'); assert.equal(g.state, 'title'); tap('Enter'); assert.ok(!g.known.has('dublin') && !g.known.has('tybee')); tap('Escape'); tap('ArrowUp'); tap('Enter'); tap('ArrowDown');
});
test('free fly: skip a city, pause, change a setting, and quit', () => {
  tap('ArrowDown'); tap('Enter'); assert.ok(g.session.practice); assert.ok(flyUntil(() => g.stage === 'fly', 10));
  const first = g.session.target.id; tap('Enter'); assert.notEqual(g.session.target.id, first);
  tap('Escape'); tap('ArrowDown'); tap('Enter'); tap('ArrowRight'); assert.equal(saved.get('sky'), 'day'); assert.equal(g.sky.light.key, 'day'); tap('ArrowLeft'); assert.equal(saved.get('sky'), 'full'); tap('ArrowDown'); tap('ArrowRight'); assert.equal(saved.get('fx:clouds'), 'on'); tap('Escape'); tap('ArrowDown'); tap('Enter'); assert.equal(g.state, 'title');
});
test('garage: browse by keyboard, fly what you own, and nothing else', () => {
  pick('GARAGE'); const find = (id) => { for (let n = 0; n < 12 && g.garage.shown.id !== id; n++) tap('ArrowRight'); assert.equal(g.garage.shown.id, id); };
  find('triangle'); tap('Enter'); assert.equal(g.state, 'garage', 'locked'); assert.notEqual(g.hangar.choice.machine.id, 'triangle');
  find('bubble'); tap('Enter'); assert.equal(g.state, 'title'); assert.equal(g.hangar.choice.machine.id, 'bubble');
  g.hangar.store.set('own:hopper', 1); pick('GARAGE'); find('hopper'); tap('Enter'); assert.equal(g.state, 'title');
});
test('floats land on open water, and a crash site gives up its saucer', () => {
  pick('FIND CITIES');
  assert.equal(g.heli.craft.machine.id, 'hopper'); assert.ok(flyUntil(() => g.stage === 'fly' && g.session.phase === 'fly', 20));
  g.hangar.store.set('own:saucer', 0); g.site = { x: Math.round(g.heli.x) + 150, y: Math.round(g.heli.y) }; step(5); assert.ok(!g.hangar.owns('saucer'), 'too far away'); Object.assign(g.heli, { x: g.site.x - 20, y: g.site.y }); step(5);
  assert.ok(g.hangar.owns('saucer') && !g.hangar.owns('triangle')); assert.equal(g.rewards[0].machine.id, 'saucer'); assert.equal(g.state, 'play', 'the flight goes on');
  const sea = { x: PLACES.tybee.x + 60, y: PLACES.tybee.y + 20 }; for (const t of g.session.items) Object.assign(t, sea); Object.assign(g.heli, { ...sea, vx: 0, vy: 0 }); // every city is out at sea today
  assert.ok(flyUntil(() => g.state === 'results', 200)); assert.ok(Math.hypot(g.heli.x - sea.x, g.heli.y - sea.y) < 45, 'came down on the sea');
  assert.ok(welcome() >= 1); tap('Escape'); assert.equal(g.state, 'title');
});
test('near Rabun Bald, a held diagonal slides along the border', () => {
  pick('FREE FLY'); assert.ok(flyUntil(() => g.stage === 'fly', 10)); Object.assign(g.heli, { x: 926, y: 184, vx: 0, vy: 0 });
  send('keydown', 'ArrowRight'); send('keydown', 'ArrowDown'); step(300); send('keyup', 'ArrowRight'); send('keyup', 'ArrowDown');
  assert.ok(Math.hypot(g.heli.x - 926, g.heli.y - 184) > 300, `only reached ${Math.round(g.heli.x)},${Math.round(g.heli.y)}`); tap('Escape'); tap('ArrowUp'); tap('Enter'); assert.equal(g.state, 'title');
});
test('a flight that ends outside the state lands back inside it', () => {
  pick('FIND CITIES'); assert.ok(flyUntil(() => g.stage === 'fly' && g.session.phase === 'fly', 20));
  const out = { x: 1100, y: 330 }; for (const t of g.session.items) Object.assign(t, out); Object.assign(g.heli, { ...out, vx: 0, vy: 0 }); assert.ok(borderCheck(outline, out.x, out.y).outside > 62);
  assert.ok(flyUntil(() => g.state === 'results', 200)); assert.ok(borderCheck(outline, g.heli.x, g.heli.y).outside < 5, `landed at ${g.heli.x},${g.heli.y}`); welcome(); tap('Escape'); assert.equal(g.state, 'title');
});
test('a full day passes in one flight, and finding every city in the dark earns the goggles', () => {
  const fly = (each) => { pick('FIND CITIES'); assert.equal(g.sky.hour, 10); assert.ok(flyUntil(() => { each(); return g.state === 'results'; }, 300)); assert.equal(g.session.found, g.session.items.length); };
  const seen = new Set(); let last = 0; fly(() => { assert.ok(g.sky.hour >= last && g.sky.hour < last + 11, 'time only runs forward'); last = g.sky.hour; seen.add(g.world.light?.key ?? 'day'); });
  for (const key of ['day', 'lights']) assert.ok(seen.has(key), key); assert.ok(g.sky.hour > 31, 'home by daylight'); assert.ok(!g.rewards.some((r) => r.goggles) && !g.sky.goggles, 'only under city lights'); welcome(); tap('Escape');
  const sky = (id) => { while (g.sky.choice.id !== id) g.sky.change(1); };
  sky('lights'); fly(() => { if (g.session.found === 9 && !g.sky.goggles) sky('day'); }); assert.ok(!g.sky.goggles, 'not after switching the lights on'); welcome(); tap('Escape');
  sky('lights'); fly(() => {}); assert.ok(g.rewards[0].goggles); welcome(); tap('Escape'); assert.equal(saved.get('own:goggles'), '1');
  sky('goggles'); step(5); const { data } = picture(); let green = 0, n = 0; for (let y = 70; y < 160; y += 3) for (let x = 200; x < 230; x += 3) { const i = (y * 320 + x) * 4; n++; if (data[i + 1] > data[i] && data[i + 1] > data[i + 2]) green++; } assert.ok(green > n * 0.7, `${green} of ${n} are green`); sky('full');
});
test('logbook: pages fill in on a flyover, count once per flight, and are kept', () => {
  g.book.seen = {}; pick('FREE FLY'); assert.ok(flyUntil(() => g.stage === 'fly', 10)); const { dublin, tybee } = PLACES, visit = (x, y) => { Object.assign(g.heli, { x, y, vx: 0, vy: 0 }); step(2); };
  visit(900, 1000); assert.ok(!g.book.seen.dublin); visit(dublin.x + 40, dublin.y); visit(900, 1000); visit(dublin.x, dublin.y); assert.equal(g.book.seen.dublin.times, 1); assert.equal(g.book.seen.dublin.craft, g.heli.craft.machine.id); visit(tybee.x - 40, tybee.y);
  const { miles } = g.book.totals; flyUntil(() => false, 2); assert.ok(g.book.totals.miles > miles + 5); tap('Escape'); tap('ArrowUp'); tap('Enter');
  assert.ok(JSON.parse(saved.get('log:georgia')).tybee); assert.ok(JSON.parse(saved.get('pilot')).miles > miles);
  pick('LOGBOOK'); assert.equal(g.state, 'logbook'); assert.ok(g.book.isNew(g.pages.shown.id) || g.pages.shown.id === 'dublin'); const first = g.pages.shown.id;
  for (let n = 0; n < g.book.pages.length; n++) { tap('ArrowRight'); step(); } assert.equal(g.pages.shown.id, first, 'round and back to the start'); assert.equal(g.book.unread, 0);
  tap('Escape'); assert.equal(g.state, 'title'); pick('LOGBOOK'); assert.equal(g.pages.shown.id, 'pilot'); tap('ArrowDown'); assert.equal(g.pages.shown.kind, 'landmark'); tap('ArrowDown'); assert.equal(g.pages.shown.kind, 'landmark', 'no row below'); tap('Escape');
});
