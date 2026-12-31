// Boots the real game with a stand-in browser and plays every mode through the keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, flyUntil, saved, step, tap } from '../tools/lib/headless.mjs';

const g = await boot();
const { targets, landmarks } = JSON.parse(readFileSync(new URL('../packs/georgia.json', import.meta.url))), PLACES = { ...targets, ...landmarks };

test('the title screen plays a demo by itself', () => {
  assert.equal(g.state, 'title'); const { x, y } = g.heli; step(600); assert.equal(g.state, 'title'); assert.equal(g.stage, 'fly'); assert.ok(Math.hypot(g.heli.x - x, g.heli.y - y) > 50);
});
test('find cities: take off, find all ten, land, and see results', () => {
  tap('Enter'); assert.equal(g.state, 'play'); assert.equal(g.stage, 'takeoff'); assert.equal(g.heli.alt, 0);
  assert.ok(flyUntil(() => g.state === 'results', 300)); assert.equal(g.session.found, 10); for (const t of g.session.items) assert.ok(g.known.has(t.id), t.id); assert.equal(Number(saved.get('best:georgia:easy')), g.session.score); assert.ok(g.heli.alt < 0.01);
  tap('Enter'); assert.equal(g.state, 'explore'); step(30); tap('Escape'); assert.equal(g.state, 'results'); tap('Escape'); assert.equal(g.state, 'title');
});
test('passengers: collect and deliver three, then run out of time', () => {
  tap('ArrowDown'); tap('ArrowRight'); tap('ArrowRight'); tap('Enter'); assert.equal(g.session.kind, 'passenger'); assert.equal(g.session.set.id, 'hard'); assert.ok(g.rider.waiting);
  assert.ok(flyUntil(() => g.session.carrying && g.stage === 'fly', 90)); assert.equal(g.rider, null);
  assert.ok(flyUntil(() => g.session.delivered === 3, 300)); const { score } = g.session;
  for (let n = 0; n < 60 * 120 && g.state === 'play'; n++) step(); // hands off
  assert.equal(g.state, 'results'); assert.equal(g.session.delivered, 3); assert.equal(Number(saved.get('best:georgia:passenger:hard')), score); tap('Escape');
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
