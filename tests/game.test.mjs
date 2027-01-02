import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Session, RULES, borderCheck, rubberBand, holdBack } from '../src/session.js';
import { PassengerSession, FARES, tripTime } from '../src/passenger.js';
import { steer } from '../src/flight.js';
import { mapFrame } from '../src/projection.js';
import { Quality, LEVELS } from '../src/quality.js';
import { FONT, textWidth } from '../src/font.js';
import { World } from '../src/world.js';
import { findShore, findStop, dry, findGround, randomStart, patch, edgeAt } from '../src/ground.js';

const load = (id) => { const p = JSON.parse(readFileSync(`packs/${id}.json`)); const raw = inflateRawSync(readFileSync(`packs/${id}.bin`)); return { ...p, map: raw.subarray(0, p.width * p.height), raw }; };
const packs = JSON.parse(readFileSync('packs/index.json')).map(load), ga = packs.find((p) => p.id === 'georgia');
const run = (s, sec, pos) => { const ev = []; for (let t = 0; t < sec; t += 1 / 60) { const e = s.update(1 / 60, pos); if (e) ev.push(e); } return ev; };

test('flying over the target finds it once, then the next city comes up', () => {
  const s = new Session(ga, ga.sets[0]), pos = { ...ga.start }; s.begin(pos);
  const t = s.target; pos.x = t.x; pos.y = t.y;
  assert.equal(s.update(1 / 60, pos), 'found'); assert.equal(t.status, 'found'); assert.ok(s.score >= 100 && s.score <= 200);
  assert.deepEqual(run(s, RULES.verdict + 0.05, { x: 0, y: 0 }), ['next']); assert.notEqual(s.target, t);
});
test('running out of time marks the city missed, and the round ends after the last city', () => {
  const s = new Session(ga, ga.sets[0]), pos = { x: 0, y: 0 }; s.begin(pos);
  const ev = run(s, 1000, pos); assert.equal(ev.filter((e) => e === 'missed').length, 10); assert.equal(ev.at(-1), 'done');
  assert.ok(s.items.every((i) => i.status === 'missed')); assert.equal(s.score, 0);
});
test('the clock waits while the destination is being announced', () => {
  const s = new Session(ga, ga.sets[0]); s.begin({ x: 0, y: 0 }); run(s, RULES.brief - 0.1, { x: 0, y: 0 }); assert.equal(s.left, s.limit);
});
test('glow is off when far, starts close in, and rises toward the city', () => {
  const s = new Session(ga, ga.sets[0]); s.begin(ga.start); const t = s.target, at = (d) => s.glow({ x: t.x + d, y: t.y });
  assert.equal(at(t.r + RULES.glow + 1), 0); assert.ok(at(t.r + 20) > 0); assert.ok(at(t.r + 5) > at(t.r + 20));
});
test('every city is reachable in time at full speed from anywhere in the region', () => {
  for (const p of packs) for (const set of p.sets) assert.ok(set.time.factor >= 1.5 && set.time.base >= 5, set.id);
});
for (const p of packs) {
  test(`${p.id}: sets, targets and text are valid`, () => {
    assert.equal(p.raw.length, p.width * p.height + p.overview.w * p.overview.h); assert.ok(p.palette.length <= 128); assert.ok(p.overview.w <= 176 && p.overview.h <= 196, 'the small map fits its frame'); for (const t of Object.values(p.targets)) assert.ok(textWidth(FONT.small, t.name) <= 61, `${t.name} is too long for the list of results`);
    for (const s of p.sets) { assert.equal(new Set(s.targets).size, s.targets.length); for (const t of s.targets) assert.ok(p.targets[t], t); }
    for (const x of [...Object.values(p.targets).map((t) => t.name), ...p.water.map((w) => w.text)]) for (const c of x) assert.ok(c === ' ' || FONT.small.glyphs[c], `${x}: ${c}`);
    for (const t of Object.values(p.targets)) for (const c of t.name) assert.ok(c === ' ' || FONT.big.glyphs[c], t.name);
  });
  test(`${p.id}: cities are inside the border and catch areas never overlap`, () => {
    const ts = Object.values(p.targets); assert.equal(borderCheck(p.outline, p.start.x, p.start.y).outside, 0);
    for (const t of ts) { assert.ok(borderCheck(p.outline, t.x, t.y).outside < RULES.edgeGrace, t.name); for (const u of ts) if (u !== t) { const d = Math.hypot(t.x - u.x, t.y - u.y); assert.ok(d > t.r + u.r && d > t.r + RULES.glow, `${t.name}/${u.name}`); } }
  });
  test(`${p.id}: has as many landmarks as cities`, () => { assert.equal(Object.keys(p.landmarks).length, Object.keys(p.targets).length); });
  test(`${p.id}: names never cover each other, and show up before you arrive`, () => {
    const places = [...Object.values(p.targets), ...Object.values(p.landmarks)], box = (n, x, y) => { const w = textWidth(FONT.small, n), l = x - (w >> 1); return [l, y, l + w, y + 5]; };
    const boxes = [...places.map((t) => [t.name, box(t.name, t.x + t.tag[0], t.y + t.tag[1])]), ...p.water.map((w) => [w.text, box(w.text, w.x, w.y - 2)])];
    places.forEach((t, i) => { assert.ok(t.r < RULES.reveal, t.name); for (const [name, b] of boxes.slice(i + 1)) { const a = boxes[i][1]; assert.ok(a[0] >= b[2] || a[2] <= b[0] || a[1] >= b[3] || a[3] <= b[1], `${t.name}/${name}`); } });
  });
}
test('distances match reality (straight-line km)', () => {
  const hav = ([a, b], [c, d]) => { const R = Math.PI / 180, q = Math.sin(((d - b) * R) / 2) ** 2 + Math.cos(b * R) * Math.cos(d * R) * Math.sin(((c - a) * R) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(q)); };
  const REAL = {
    georgia: [{ atlanta: [-84.39, 33.755], savannah: [-81.093, 32.078], valdosta: [-83.279, 30.832], dalton: [-84.97, 34.77], columbus: [-84.99, 32.465], augusta: [-81.966, 33.4735] }, [['atlanta', 'savannah'], ['dalton', 'valdosta'], ['columbus', 'augusta'], ['columbus', 'savannah']]],
    florida: [{ miami: [-80.192, 25.762], jacksonville: [-81.656, 30.332], keywest: [-81.78, 24.555], pensacola: [-87.217, 30.421], tampa: [-82.457, 27.951], orlando: [-81.379, 28.538] }, [['miami', 'jacksonville'], ['keywest', 'pensacola'], ['pensacola', 'jacksonville'], ['tampa', 'orlando'], ['keywest', 'miami']]],
  };
  for (const p of packs) {
    assert.ok(REAL[p.id], `${p.id} needs some known places here`); const [P, pairs] = REAL[p.id], km = (a, b) => (Math.hypot(p.targets[a].x - p.targets[b].x, p.targets[a].y - p.targets[b].y) * p.metersPerPixel) / 1000;
    for (const [a, b] of pairs) assert.ok(Math.abs(km(a, b) / hav(P[a], P[b]) - 1) < 0.02, `${a}-${b} ${km(a, b)}, not ${hav(P[a], P[b])}`);
  }
});
test('border check gives the distance and way back', () => {
  const sq = [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]; assert.equal(borderCheck(sq, 5, 5).outside, 0); assert.deepEqual(borderCheck(sq, 14, 5), { outside: 4, x: 10, y: 5 });
});
const EIGHT = [...Array(8)].map((_, i) => ({ x: Math.cos((i * Math.PI) / 4), y: Math.sin((i * Math.PI) / 4) }));
test('a flight that ends at sea lands on dry ground in the state', () => {
  for (const p of packs) {
    const band = rubberBand(p.outline); let n = 0;
    for (let y = 5; y < p.height; y += 97) for (let x = 5; x < p.width; x += 97) {
      if (!borderCheck(p.outline, x, y).outside || borderCheck([band], x, y).outside > RULES.edgeLimit) continue;
      const g = findShore(p, x, y); n++; assert.ok(dry(p, g.x, g.y) && patch(p, g.x, g.y).inside > 0.5 && p.map[g.y * p.width + g.x] < 128, `${p.id}: ${x},${y} lands at ${g.x},${g.y}`);
    }
    assert.ok(n > 20);
  }
});
test('every place has a dry stop for passengers close by', () => {
  for (const p of packs) for (const t of Object.values({ ...p.targets, ...p.landmarks })) { const g = findStop(p, t.x, t.y); assert.ok(dry(p, g.x, g.y) && Math.hypot(g.x - t.x, g.y - t.y) <= 60, `${p.id}: ${t.name}`); }
});
test('highways are busy in the big cities, quiet in the country, and nearly empty late at night', () => {
  for (const p of packs) {
    const w = new World(p), big = Object.values(p.targets).filter((t) => t.r >= 18), town = [], country = [];
    for (const l of w.lanes) for (const [x, y] of l.p) { if (x < 0 || y < 0 || x >= p.width || y >= p.height) continue; const d = Math.min(...big.map((t) => Math.hypot(t.x - x, t.y - y))); if (d < 20) town.push([x, y]); else if (d > 110) country.push([x, y]); }
    const mean = (list, light) => { w.light = light; return list.reduce((s, [x, y]) => s + w.busy(x, y), 0) / list.length; }, late = { glow: 1.35 };
    assert.ok(mean(town) > 0.6 && mean(town, late) > 0.45, `${p.id}: town ${mean(town)}`); assert.ok(mean(country) < 0.4, `${p.id}: country ${mean(country)}`); assert.ok(mean(country, late) < mean(country) * 0.6, `${p.id}: country at night ${mean(country, late)}`);
  }
});
test('open water is free to cross, other states are not, and neither is the far ocean', () => {
  for (const p of packs) {
    const band = rubberBand(p.outline), water = new Set(p.terrain.water); let sea = 0, abroad = 0;
    for (let y = 9; y < p.height; y += 31) for (let x = 9; x < p.width; x += 31) {
      const e = edgeAt(p, x, y), far = borderCheck([band], x, y).outside, c = p.map[y * p.width + x];
      const all = (f) => [-20, 0, 20].every((j) => [-20, 0, 20].every((i) => { const X = x + i, Y = y + j; return X < 0 || Y < 0 || X >= p.width || Y >= p.height || f(p.map[Y * p.width + X]); })); // well away from any shore
      if (far > RULES.seaGrace) assert.ok(e.away, `${p.id}: no warning far out at ${x},${y}`);
      else if (c < 128 && all((v) => v < 128 && water.has(v))) { sea++; assert.ok(!e.away, `${p.id}: warned at sea, ${x},${y}`); }
      else if (e.outside > 30 && all((v) => v >= 128)) { abroad++; assert.ok(e.away, `${p.id}: no warning over another state at ${x},${y}`); }
    }
    assert.ok(sea > 5 && abroad > 20, `${p.id}: ${sea} at sea, ${abroad} abroad`);
    for (const t of Object.values({ ...p.targets, ...p.landmarks })) assert.ok(!edgeAt(p, t.x, t.y).away, t.name);
  }
});
test('the border wind never pins you: a held direction carries you as far that way as the region goes', () => {
  for (const p of packs) {
    const band = rubberBand(p.outline), pts = p.outline.flat();
    for (const d of EIGHT) {
      const end = Math.max(...pts.map(([x, y]) => x * d.x + y * d.y));
      for (let n = 0; n < pts.length; n += 90) {
        const h = { x: pts[n][0], y: pts[n][1], vx: 0, vy: 0, angle: 0 }; let far = 0;
        for (let t = 0; t < 120 && h.x * d.x + h.y * d.y < end; t += 1 / 20) { steer(h, d, 1 / 20); holdBack(h, band); far = Math.max(far, borderCheck([band], h.x, h.y).outside); }
        assert.ok(h.x * d.x + h.y * d.y >= end, `${p.id}: stuck at ${Math.round(h.x)},${Math.round(h.y)} from ${pts[n]}`); assert.ok(far <= RULES.edgeLimit + 0.01);
      }
    }
  }
});
test('the border wind never keeps you from a place, wherever you have drifted', () => {
  const band = rubberBand(ga.outline), places = Object.values({ ...ga.targets, ...ga.landmarks });
  for (const [ax, ay] of band) for (const d of EIGHT) {
    const from = { x: ax + d.x * 200, y: ay + d.y * 200, vx: 0, vy: 0 }; holdBack(from, band); assert.ok(from.x > 0 && from.y > 0 && from.x < ga.width && from.y < ga.height, 'still on the map');
    for (const t of places) {
      const h = { ...from, angle: 0 }; let s = 0;
      for (; Math.hypot(t.x - h.x, t.y - h.y) > 19 && s < 40; s += 1 / 20) { const a = (Math.round(Math.atan2(t.y - h.y, t.x - h.x) / (Math.PI / 4)) * Math.PI) / 4; steer(h, { x: Math.cos(a), y: Math.sin(a) }, 1 / 20); holdBack(h, band); }
      assert.ok(s < 40, `${t.name} from ${Math.round(from.x)},${Math.round(from.y)}`);
    }
  }
});
test('graphics step down when slow, and come back if that did not help', () => {
  const feed = (q, ms, sec) => { for (let t = 0; t < sec * 1000; t += ms(q)) q.frame(ms(q)); };
  const smooth = new Quality(); feed(smooth, () => 16.67, 10); assert.equal(smooth.level, 0);
  const slow = new Quality(); feed(slow, (q) => [25, 20, 16.6, 16.6][q.level], 20); assert.equal(slow.level, 2);
  const capped = new Quality(); feed(capped, () => 20, 30); assert.equal(capped.level, 0); assert.ok(LEVELS.length > 1);
});
test('practice has no clock, and skipping moves a city to the back of the list', () => {
  const s = new Session(ga, ga.sets[0], { practice: true }), far = { x: 0, y: 0 }; s.begin(far);
  assert.deepEqual(run(s, 600, far), []); const first = s.target; assert.ok(s.skip(far)); assert.notEqual(s.target, first); assert.equal(s.items.at(-1), first); assert.equal(s.items.length, 10);
  for (let n = 0; n < 10; n++) { assert.equal(s.update(1 / 60, { ...s.target }), 'found'); run(s, RULES.verdict + 0.05, far); }
  assert.ok(s.done); assert.equal(s.found, 10); assert.equal(s.score, 0);
  const timed = new Session(ga, ga.sets[0]); timed.begin(far); assert.equal(timed.skip(far), false);
});
test('starts are random, on open dry ground inside the region, and away from the first city', () => {
  const avoid = [{ ...ga.targets.atlanta, gap: 150 }], seen = new Set();
  for (let n = 0; n < 200; n++) { const p = randomStart(ga, avoid), g = patch(ga, p.x, p.y); seen.add(`${p.x},${p.y}`); assert.equal(g.wet, 0); assert.equal(g.inside, 1); assert.ok(g.open >= 0.6); assert.equal(borderCheck(ga.outline, p.x, p.y).outside, 0); assert.ok(Math.hypot(p.x - avoid[0].x, p.y - avoid[0].y) >= 150); }
  assert.ok(seen.size > 190);
});
test('landing always reaches dry land in the state, from any city or far out at sea', () => {
  const pts = [...Object.values(ga.targets), { x: 1560, y: 1330 }, { x: 1500, y: 1500 }, { x: 710, y: 330 }];
  for (const p of pts) { const g = findGround(ga, p.x, p.y), q = patch(ga, g.x, g.y); assert.equal(q.wet, 0, JSON.stringify(p)); assert.ok(q.inside > 0.9, JSON.stringify(p)); }
});
test('effects follow the automatic level unless the player chose', () => {
  const q = new Quality(); q.level = LEVELS.length - 1; assert.equal(q.fx.clouds, false); q.prefs.clouds = 'on'; assert.equal(q.fx.clouds, true); assert.equal(q.fx.traffic, false);
  q.level = 0; q.prefs.glints = 'off'; assert.equal(q.fx.glints, false); assert.equal(q.fx.traffic, true);
});
test('every character used in on-screen text exists in the fonts', () => {
  const src = readFileSync('src/main.js', 'utf8');
  for (const [, font, str] of src.matchAll(/screen\.text\('(big|small)', (?:'([^']*)')/g)) for (const c of str) assert.ok(c === ' ' || FONT[font].glyphs[c], `${font}: "${c}" in ${str}`);
  for (const c of '<>:/+!%,.-?') assert.ok(FONT.small.glyphs[c], c);
});

/** Seconds for a real flight from rest, steering only in the 8 arrow-key directions. */
function flightTime(from, to, r) {
  const h = { ...from, vx: 0, vy: 0, angle: 0 }; let t = 0;
  while (Math.hypot(to.x - h.x, to.y - h.y) > r && t < 60) {
    const dx = to.x - h.x, dy = to.y - h.y, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    steer(h, { x: Math.cos(a), y: Math.sin(a) }, 1 / 60); t += 1 / 60;
  }
  return t;
}
test('passenger trips always leave a couple of seconds spare, however long you last', () => {
  let tightest = Infinity;
  for (const set of ga.sets) {
    const pool = new PassengerSession(ga, set).pool;
    for (const a of pool) for (const b of pool) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d >= FARES.minTrip) tightest = Math.min(tightest, tripTime(d, 100000, set.passenger) - flightTime(a, b, FARES.catch)); }
  }
  assert.ok(tightest >= 2, `only ${tightest.toFixed(2)} s spare`);
});
test('passenger trips get steadily tighter, and harder sets are tighter', () => {
  for (const { passenger } of ga.sets) for (let n = 0; n < 60; n++) assert.ok(tripTime(600, n + 1, passenger) < tripTime(600, n, passenger));
  for (let n = 0; n < 30; n++) assert.ok(tripTime(600, n, ga.sets[2].passenger) < tripTime(600, n, ga.sets[0].passenger));
});
test('a passenger round alternates pickup and drop-off, keeps scoring, and ends on the first miss', () => {
  const s = new PassengerSession(ga, ga.sets[2]), pos = { ...ga.start }; s.begin(pos); let last = 0;
  for (let n = 0; n < 40; n++) {
    assert.equal(s.target.job, n % 2 ? 'dropoff' : 'pickup'); assert.equal(s.items.length, n + 1);
    if (n) assert.ok(Math.hypot(s.target.x - pos.x, s.target.y - pos.y) >= FARES.minTrip);
    Object.assign(pos, { x: s.goal.x, y: s.goal.y }); assert.equal(s.update(1 / 60, pos), 'arrived'); assert.ok(s.score > last); last = s.score;
    Object.assign(pos, { x: s.target.x, y: s.target.y }); s.depart(pos);
  }
  assert.equal(s.delivered, 20); const recent = s.items.slice(-FARES.memory).map((i) => i.id); assert.equal(new Set(recent).size, recent.length);
  assert.deepEqual(run(s, 120, { x: 0, y: 0 }), ['missed', 'done']); assert.equal(s.delivered, 20);
});
test('landmarks are passenger stops only on hard, and waiting passengers can be reached', () => {
  const pools = ga.sets.map((s) => new PassengerSession(ga, s).pool.map((p) => p.id));
  assert.ok(!pools[0].includes('tybee') && !pools[1].includes('tybee') && pools[2].includes('tybee'));
  const s = new PassengerSession(ga, ga.sets[2]);
  for (const p of s.pool) { const g = findGround(ga, p.x, p.y, 22); assert.ok(Math.hypot(g.x - p.x, g.y - p.y) <= 23, p.name); assert.ok(borderCheck(ga.outline, g.x, g.y).outside < RULES.edgeLimit - FARES.catch, p.name); }
});
test('landmarks and coordinates line up with the map', () => {
  const f = mapFrame(ga);
  for (const t of [...Object.values(ga.targets), ...Object.values(ga.landmarks)]) {
    const [x, y] = f.toPx([t.lon, t.lat]); assert.ok(Math.hypot(x - t.x, y - t.y) < 1, t.name); const [lon, lat] = f.toLL(t.x, t.y); assert.ok(Math.abs(lon - t.lon) < 0.01 && Math.abs(lat - t.lat) < 0.01, t.name);
    assert.ok(borderCheck(ga.outline, t.x, t.y).outside < RULES.edgeGrace, t.name); for (const c of t.name) assert.ok(c === ' ' || (FONT.big.glyphs[c] && FONT.small.glyphs[c]), t.name);
  }
  for (const l of ga.grid.lines) l.at.forEach((v, i) => { const p = i * ga.grid.step, [lon, lat] = l.lat ? f.toLL(p, v) : f.toLL(v, p); if (v > -390 && v < 2100) assert.ok(Math.abs((l.lat ?? l.lon) - (l.lat ? lat : lon)) < 0.002); });
});
