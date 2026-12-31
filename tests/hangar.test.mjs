// The rules for earning helicopters and paint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLEET, HS, craft } from '../src/copters.js';
import { EARN, Hangar } from '../src/hangar.js';
import { VOICES } from '../src/audio.js';
import { FONT, textWidth } from '../src/font.js';

const pack = JSON.parse(readFileSync(new URL('../packs/georgia.json', import.meta.url)));
const fresh = () => { const m = new Map(), h = new Hangar({ get: (k) => m.get(k) ?? 0, set: (k, v) => m.set(k, v) }); h.use(pack); return h; };
const cities = (set, more = {}) => { const total = pack.sets.find((s) => s.id === set).targets.length; return { kind: 'cities', set, found: total, total, delivered: 0, time: 9999, id: 'ranger', ...more }; };
const ride = (set, delivered, id = 'ranger') => ({ kind: 'passenger', set, found: 0, total: 0, delivered, time: 100, id }), ids = (list) => list.filter((r) => !r.paint).map((r) => r.machine.id);

test('a new player owns one helicopter, and every other one says how to get it', () => {
  const h = fresh(); assert.equal(h.owned, 1); assert.equal(h.choice.machine.id, 'ranger'); assert.ok(!h.choose('seahawk')); assert.ok(!h.choose('ranger', 1));
  for (const m of FLEET.slice(1)) { assert.ok(!h.owns(m.id), m.id); assert.ok(h.hint(m.id).length > 10); }
});
test('the secret machines never give themselves away in a hint', () => { const h = fresh(); for (const m of FLEET.filter((f) => f.secret)) assert.doesNotMatch(h.hint(m.id), /UFO|SAUCER|TRIANGLE|ALIEN/); });
test('winning a mode unlocks its helicopter, and falling short does not', () => {
  const h = fresh(); assert.deepEqual(h.record(cities('easy', { found: 7 })), []); assert.deepEqual(ids(h.record(cities('easy', { found: 8 }))), ['bubble']);
  assert.deepEqual(ids(h.record(cities('hard'))), ['seahawk']); assert.deepEqual(h.record(ride('easy', EARN.deliver.easy - 1)), []); assert.deepEqual(ids(h.record(ride('easy', EARN.deliver.easy))), ['dolphin']);
});
test('the second helicopter takes five wins, or one outstanding flight', () => {
  const h = fresh(), got = Array.from({ length: 5 }, () => ids(h.record(cities('easy')))); assert.deepEqual(got, [['bubble'], [], [], [], ['bumblebee']]);
  assert.deepEqual(ids(fresh().record(cities('easy', { time: fresh().par('easy') - 1 }))), ['bumblebee', 'bubble']); assert.deepEqual(ids(fresh().record(ride('hard', EARN.deliver.hard * EARN.streak))), ['arrow', 'skyfan']);
});
test('paint is earned by winning in that helicopter, and is remembered', () => {
  const h = fresh(); assert.ok(h.record(cities('easy')).some((r) => r.machine.id === 'ranger' && r.paint === 1)); assert.ok(h.choose('ranger', 1)); assert.equal(h.choice.paint, 1); assert.ok(!h.hasPaint('ranger', 2)); assert.ok(!h.hasPaint('bubble', 1));
});
test('a crash site turns up sooner or later, then the saucer leads to the last secret', () => {
  const h = fresh(); let n = 1; while (!h.wreckToday(() => 0.7)) n++; assert.ok(n > 1 && n <= 12, `${n} flights`); assert.deepEqual(ids(h.foundWreck()), ['saucer']); assert.deepEqual(h.foundWreck(), []);
  assert.deepEqual(ids(h.record(cities('medium', { id: 'saucer' }))), ['channel5']); assert.ok(ids(h.record(cities('hard', { id: 'saucer' }))).includes('triangle'));
});
test('every helicopter is at least as fast as the first, has its own look and voice, and fits its frame', () => {
  for (const m of FLEET) {
    assert.ok(m.stats.speed >= 1 && m.stats.speed * m.stats.turn >= 1, m.id); assert.ok(VOICES[m.voice], m.voice); assert.ok(m.paints.length >= 3 && m.paints.length <= EARN.paint.length);
    m.paints.forEach((_, i) => { for (const a of [craft(m, i).frame(4, 0), craft(m, i).frame(4, 5)]) { assert.ok(a.some(Boolean)); for (let k = 0; k < HS; k++) assert.ok(!a[k] && !a[(HS - 1) * HS + k] && !a[k * HS] && !a[k * HS + HS - 1], `${m.id} touches the edge`); } });
  }
});
test('garage text fits in three lines', () => {
  const h = fresh(), hint = (m) => (h.owns(m.id) ? '' : h.hint(m.id)), lines = (t) => { let n = 1, row = ''; for (const w of t.toUpperCase().split(' ')) { const next = row ? `${row} ${w}` : w; if (textWidth(FONT.small, next) > 178) { n++; row = w; } else row = next; } return n; };
  for (const c of new Set(FLEET.map((m) => m.about + hint(m) + m.name + m.family + m.paints.map((p) => p.name)).join('').toUpperCase())) assert.ok(c === ' ' || FONT.small.glyphs[c], `no "${c}"`);
  for (const m of FLEET) { assert.ok(lines(m.about) <= 3, m.id); assert.ok(lines(hint(m)) <= 3, `${m.id}: ${hint(m)}`); }
});
