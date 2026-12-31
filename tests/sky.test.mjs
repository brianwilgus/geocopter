import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Sky, SKIES, TIME, lightAt } from '../src/sky.js';
import { Session } from '../src/session.js';
import { PassengerSession } from '../src/passenger.js';
import { World } from '../src/world.js';

const info = JSON.parse(readFileSync('packs/georgia.json')), raw = inflateRawSync(readFileSync('packs/georgia.bin')), ga = { ...info, map: raw.subarray(0, info.width * info.height) };
const disk = (start = {}) => { const m = new Map(Object.entries(start)); return { read: (k) => m.get(k) ?? null, write: (k, v) => m.set(k, String(v)) }; };
const settle = (sky, session) => { for (let i = 0; i < 3000; i++) sky.update(1 / 30, session); return sky.hour; };

test('the light melts from hour to hour without a jump, and one day follows another', () => {
  assert.equal(lightAt(12).key, 'day'); assert.equal(lightAt(25).key, 'lights'); assert.deepEqual(lightAt(19.5), lightAt(43.5)); assert.equal(lightAt(23.99).key, 'lights');
  for (let h = 0; h < 48; h += 0.05) {
    const a = lightAt(h), b = lightAt(h + 0.05);
    for (const k of ['base', 'add', 'lit', 'warm', 'cloud', 'high', 'low']) a[k].forEach((v, i) => { assert.ok(Number.isFinite(v)); assert.ok(Math.abs(v - b[k][i]) < (k === 'base' || k === 'lit' ? 0.045 : 11), `${k} jumps at ${h.toFixed(2)}`); });
    for (const k of ['glow', 'bulbs', 'beam', 'veil', 'sat']) assert.ok(Math.abs(a[k] - b[k]) < 0.06, `${k} jumps at ${h.toFixed(2)}`);
  }
});
test('Find Cities runs from morning to sunrise on every level, with sunset, moonlight and darkness on the way', () => {
  for (const set of ga.sets) {
    const sky = new Sky(disk()), s = new Session(ga, set), hours = []; assert.equal(sky.hour, TIME.start);
    for (let i = 0; i < s.items.length; i++) { s.index = i; hours.push(settle(sky, s)); }
    assert.ok(Math.abs(hours[0] - 10) < 0.01 && Math.abs(hours.at(-1) - 30.2) < 0.01); hours.forEach((h, i) => assert.ok(!i || h > hours[i - 1]));
    for (const [from, to] of [[10, 17], [18.5, 20.5], [20.5, 23], [24, 28]]) assert.ok(hours.some((h) => h >= from && h <= to), `${set.id}: a city between ${from} and ${to}`);
    s.phase = 'done'; assert.ok(Math.abs(settle(sky, s) - 32) < 0.01); assert.equal(lightAt(sky.hour).key, 'day');
  }
});
test('in Passengers the sun sets on the fifth drop-off, and the tenth sees the sunrise', () => {
  const sky = new Sky(disk()), s = new PassengerSession(ga, ga.sets[0]), after = (n) => { s.index = n * 2; return settle(sky, s); };
  assert.ok(Math.abs(after(5) - 20) < 0.01); assert.equal(sky.nights, 0); after(8); assert.equal(sky.light.key, 'lights'); after(10); assert.equal(sky.nights, 1); after(22); assert.equal(sky.nights, 2);
});
test('Free Fly has a fifteen minute day', () => { const sky = new Sky(disk()), s = new Session(ga, ga.sets[0], { practice: true }); for (let i = 0; i < 900 * 10; i++) sky.update(0.1, s); assert.ok(Math.abs(sky.hour - 34) < 0.01); });
test('the chosen sky is remembered, the secret one stays secret, and a damaged setting is harmless', () => {
  const d = disk(), sky = new Sky(d); assert.equal(sky.choice.id, 'full'); sky.change(-1); assert.equal(sky.choice.id, 'lights'); assert.equal(new Sky(d).choice.id, 'lights'); assert.ok(!sky.choices.some((c) => c.secret));
  for (const id of ['goggles', 'nonsense', '']) { const s = new Sky(disk({ sky: id })); assert.equal(s.choice.id, 'full'); s.change(1); assert.equal(s.choice.id, 'day'); }
  assert.ok(new Sky(disk({ sky: 'goggles', 'own:goggles': '1' })).light.goggles); assert.equal(SKIES.length, 6);
});
test('at night every city shines brighter than the land around it', () => {
  const world = new World(ga), W = ga.width, mean = (x, y, r, f) => { let t = 0, n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { t += f((y + j) * W + x + i); n++; } return t / n; }, glow = (i) => world.glowMap[i], lamps = (i) => (world.bulbMap[i] ? 1 : 0);
  let sum = 0, n = 0; for (let i = 0; i < ga.map.length; i += 7) if (ga.map[i] < 128) { sum += world.glowMap[i]; n++; } const land = sum / n;
  for (const [id, t] of Object.entries(ga.targets)) { assert.ok(mean(t.x, t.y, 8, glow) > land * 2, `${id} glows: ${mean(t.x, t.y, 8, glow).toFixed(0)} against ${land.toFixed(0)}`); assert.ok(mean(t.x, t.y, 8, lamps) > 0.02, `${id} has lamps`); }
  assert.ok(mean(ga.targets.atlanta.x, ga.targets.atlanta.y, 40, glow) > mean(ga.targets.dublin.x, ga.targets.dublin.y, 40, glow) * 2, 'Atlanta outshines Dublin');
});
