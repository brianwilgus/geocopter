// What the pilot's logbook keeps, and the stories in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Logbook, longDate, today } from '../src/logbook.js';
import { FONT } from '../src/font.js';

const packs = JSON.parse(readFileSync('packs/index.json')).map((id) => JSON.parse(readFileSync(`packs/${id}.json`)));
const disk = (m = new Map()) => ({ m, read: (k) => m.get(k) ?? null, write: (k, v) => m.set(k, v) }), open = (d, pack = packs[0]) => { const b = new Logbook(d); b.use(pack); return b; };

test('every city and landmark on every map has a story, in letters the game can draw', () => {
  for (const pack of packs) for (const p of open(disk(), pack).places) { assert.ok(p.title && p.story.length > 40, p.id); for (const c of `${p.title} ${p.story}`.toUpperCase()) assert.ok(c === ' ' || FONT.small.glyphs[c], `"${c}" in ${p.id}`); }
});
test('there is one page per place, plus the pilot and one more', () => {
  const b = open(disk()); assert.equal(b.places.length, 48); assert.equal(b.pages.length, 50); assert.equal(new Set(b.pages.map((p) => p.id)).size, 50); for (const p of b.places) if (p.kind === 'city') assert.ok(p.level, p.id);
});
test('a page stays new until it is read, and everything survives a restart', () => {
  const d = disk(), b = open(d); assert.ok(b.see('macon', 'ranger', '2026-12-31')); assert.ok(!b.see('macon', 'arrow', '2027-01-02')); assert.equal(b.unread, 1); b.totals.miles = 12.5; b.read('macon'); b.save();
  const c = open(d); assert.deepEqual(c.seen.macon, { day: '2026-12-31', craft: 'ranger', times: 2, read: 1 }); assert.equal(c.unread, 0); assert.equal(c.count, 1); assert.equal(c.totals.miles, 12.5);
});
test('damaged or missing saves give an empty logbook, not a crash', () => {
  for (const bad of [null, '', '{', '[]', '7', 'null', '{"macon":3,"flights":"x"}']) { const b = open({ read: () => bad, write() {} }); assert.equal(b.count, 0); assert.equal(b.totals.flights, 0); }
});
test('ranks rise with places seen, and the secret page does not count', () => {
  const b = open(disk()); assert.equal(b.rank, 'NEW PILOT'); b.see('wreck', 'ranger', '2026-12-31'); assert.equal(b.count, 0); let last = '', steps = 0;
  for (const p of b.places) { const { more, name } = b.next; b.see(p.id, 'ranger', '2026-12-31'); if (more === 1) assert.equal(b.rank, name); if (b.rank !== last) { last = b.rank; steps++; } }
  assert.equal(b.rank, 'GEORGIA EXPERT'); assert.equal(b.next, undefined); assert.ok(steps >= 6);
});
test('dates read naturally', () => { assert.equal(longDate('2026-12-31'), 'DEC 31, 2026'); assert.equal(longDate('2027-01-05'), 'JAN 5, 2027'); assert.equal(longDate(undefined), ''); assert.equal(today(new Date(2027, 0, 5)), '2027-01-05'); });
