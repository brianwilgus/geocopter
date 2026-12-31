// Boots the real game with a stand-in browser and plays every mode through the keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, flyUntil, saved, step, tap } from '../tools/lib/headless.mjs';

const g = await boot();
const { targets, landmarks } = JSON.parse(readFileSync(new URL('../packs/georgia.json', import.meta.url))), PLACES = { ...targets, ...landmarks };
/** Closes the windows that announce new helicopters and paint. */
const welcome = () => { let n = 0; while (g.rewards.length && n < 20) { tap('Enter'); n++; } return n; };

test('the title screen plays a demo by itself', () => {
  assert.equal(g.state, 'title'); const { x, y } = g.heli; step(600); assert.equal(g.state, 'title'); assert.equal(g.stage, 'fly'); assert.ok(Math.hypot(g.heli.x - x, g.heli.y - y) > 50);
});
test('find cities: take off, find all ten, land, and see results', () => {
  tap('Enter'); assert.equal(g.state, 'play'); assert.equal(g.stage, 'takeoff'); assert.equal(g.heli.alt, 0);
  assert.ok(flyUntil(() => g.state === 'results', 300)); assert.equal(g.session.found, 10); for (const t of g.session.items) assert.ok(g.known.has(t.id), t.id); assert.equal(Number(saved.get('best:georgia:easy')), g.session.score); assert.ok(g.heli.alt < 0.01);
  assert.ok(g.hangar.owns('bubble')); assert.ok(welcome() >= 2); assert.equal(g.state, 'results');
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
  tap('Escape'); tap('ArrowDown'); tap('Enter'); tap('ArrowRight'); assert.equal(saved.get('fx:clouds'), 'on'); tap('Escape'); tap('ArrowDown'); tap('Enter'); assert.equal(g.state, 'title');
});
test('garage: browse by keyboard, fly what you own, and nothing else', () => {
  const open = () => { for (let n = 0; n < 5; n++) { tap('Escape'); } while (g.state === 'title') { tap('ArrowDown'); tap('Enter'); if (g.state === 'garage') return; tap('Escape'); if (g.state === 'play') { tap('ArrowUp'); tap('Enter'); } } };
  open(); const find = (id) => { for (let n = 0; n < 12 && g.garage.shown.id !== id; n++) tap('ArrowRight'); assert.equal(g.garage.shown.id, id); };
  find('triangle'); tap('Enter'); assert.equal(g.state, 'garage', 'locked'); assert.notEqual(g.hangar.choice.machine.id, 'triangle');
  find('bubble'); tap('Enter'); assert.equal(g.state, 'title'); assert.equal(g.hangar.choice.machine.id, 'bubble');
  g.hangar.store.set('own:hopper', 1); open(); find('hopper'); tap('Enter'); assert.equal(g.state, 'title');
});
test('floats land on open water, and a crash site gives up its saucer', () => {
  while (g.state === 'title') { tap('ArrowUp'); tap('Enter'); if (g.state === 'play' && g.session.kind === 'cities' && !g.session.practice) break; tap('Escape'); if (g.state === 'play') { tap('ArrowUp'); tap('Enter'); } }
  assert.equal(g.heli.craft.machine.id, 'hopper'); assert.ok(flyUntil(() => g.stage === 'fly' && g.session.phase === 'fly', 20));
  g.site = { x: Math.round(g.heli.x) + 150, y: Math.round(g.heli.y) }; step(5); assert.ok(!g.hangar.owns('saucer'), 'too far away'); Object.assign(g.heli, { x: g.site.x - 20, y: g.site.y }); step(5);
  assert.ok(g.hangar.owns('saucer') && !g.hangar.owns('triangle')); assert.equal(g.rewards[0].machine.id, 'saucer'); assert.equal(g.state, 'play', 'the flight goes on');
  const sea = { x: PLACES.tybee.x + 60, y: PLACES.tybee.y + 20 }; for (const t of g.session.items) Object.assign(t, sea); Object.assign(g.heli, { ...sea, vx: 0, vy: 0 }); // every city is out at sea today
  assert.ok(flyUntil(() => g.state === 'results', 200)); assert.ok(Math.hypot(g.heli.x - sea.x, g.heli.y - sea.y) < 45, 'came down on the sea');
  assert.ok(welcome() >= 1); tap('Escape'); assert.equal(g.state, 'title');
});
