// Plays the real game on pretend phones, using only a finger.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, canvas, finger, flyUntil, hold, step, touchAt } from '../tools/lib/headless.mjs';

const g = await boot(), UPRIGHT = [390, 664, { dpr: 3, touch: true }], SIDEWAYS = [844, 390, { dpr: 3, touch: true, insets: [47, 47, 0, 21] }];
const turn = (phone) => { hold(...phone); step(); }, size = () => [canvas.width, canvas.height];
/** Steers by holding a finger in the direction of the goal, the way a player would. */
function chase(done, seconds) {
  let down = false;
  for (let n = 0; n < seconds * 60 && !done(); n++) {
    if (g.stage === 'fly') { const [w, h] = size(), t = g.session.goal, a = Math.atan2(t.y - g.heli.y, t.x - g.heli.x), p = g.onScreen; finger(down ? 'move' : 'down', Math.max(1, Math.min(w - 1, p.x + Math.cos(a) * 45)), Math.max(1, Math.min(h - 45, p.y + Math.sin(a) * 45))); down = true; }
    step();
  }
  if (down) finger('up', 0, 0); return done();
}

test('a computer gets 320x200, and a phone gets a screen of its own shape', () => {
  assert.deepEqual(size(), [320, 200]);
  for (const [w, h, dpr] of [[390, 664, 3], [844, 340, 3], [360, 680, 3], [780, 280, 3], [375, 553, 2], [667, 325, 2], [412, 915, 2.625], [768, 954, 2], [1024, 698, 2], [673, 720, 2.6], [320, 480, 1]]) {
    turn([w, h, { dpr, touch: true }]); const [W, H] = size(), css = [canvas.style.width, canvas.style.height].map(parseFloat);
    assert.ok(w - css[0] < 4 && h - css[1] < 4 && css[0] <= w + 0.01 && css[1] <= h + 0.01, `${w}x${h} fills only ${css}`);
    assert.ok(w > h ? W >= 320 && H >= 200 : W >= 213 && H >= 340, `${w}x${h} is too small at ${W}x${H}`);
  }
});
test('upright: change the level, start, steer by finger, use both buttons, turn the phone, and finish', () => {
  turn(UPRIGHT); const [w, h] = size(), row = (i) => h - 161 + 8 + i * 21 + 3;
  for (let n = 0; n < 3; n++) touchAt(190, row(0)); assert.equal(g.state, 'title'); // round to easy again
  touchAt(60, row(0)); assert.equal(g.state, 'play'); assert.equal(g.session.kind, 'cities'); assert.equal(g.session.set.id, 'easy');
  assert.ok(chase(() => g.session.found === 2 && g.session.phase === 'fly', 120), 'two cities by finger');
  touchAt(12, 12); const { x } = g.heli; step(60); assert.equal(g.heli.x, x, 'paused'); touchAt(w >> 1, Math.round((h - 36) * 0.62) - 8 + 3); step(5); assert.notEqual(g.heli.x, x, 'resumed');
  finger('down', w - 5, 200, 1); step(40); finger('down', 12, 40, 2); step(); finger('up', 12, 40, 2); step(20); assert.ok(g.heli.vx > 50, 'a second finger on the log button does not stop the helicopter');
  finger('up', 0, 0, 1); turn(SIDEWAYS); assert.ok(canvas.width > canvas.height); assert.equal(g.state, 'play');
  assert.ok(chase(() => g.state === 'results', 300), 'finish sideways'); assert.equal(g.session.found, 10);
  for (let n = 0; n < 20 && g.rewards.length; n++) touchAt(400, 100); assert.equal(g.state, 'results');
});
test('results: fly over the answers, come back, and return to the title by touch', () => {
  const at = (i) => { const [w, h] = size(), ox = 29 + ((w - 58 - 426) >> 1), oy = Math.max(0, (h - 13 - 200) >> 1); touchAt(ox + 370, oy + 61 + i * 26 + 10); };
  at(1); assert.equal(g.state, 'explore'); touchAt(200, canvas.height - 20); assert.equal(g.state, 'results'); at(2); assert.equal(g.state, 'title');
});
test('passengers and free fly work by touch', () => {
  turn(UPRIGHT); const [w, h] = size(), row = (i) => h - 161 + 8 + i * 21 + 3, quit = () => { touchAt(12, 12); touchAt(w >> 1, Math.round((h - 36) * 0.62) - 8 + 42 + 3); assert.equal(g.state, 'title'); };
  touchAt(60, row(1)); assert.equal(g.session.kind, 'passenger'); assert.ok(chase(() => g.session.delivered === 1, 120)); quit();
  touchAt(60, row(2)); assert.ok(g.session.practice); assert.ok(flyUntil(() => g.stage === 'fly', 10)); const first = g.session.target.id; touchAt(w - 20, h - 20); assert.notEqual(g.session.target.id, first); quit();
  touchAt(60, row(4)); step(); touchAt(w >> 1, ((h - 162) >> 1) + 1 + 28 + 6 * 17); touchAt(60, row(0)); assert.equal(g.state, 'play', 'settings opened and closed');
});
test('the garage works by touch, both ways up', () => {
  for (const phone of [UPRIGHT, SIDEWAYS]) {
    turn(phone); while (g.state !== 'title') { touchAt(12, 12); step(); const [w, h] = size(); touchAt(w >> 1, Math.round((h - 36) * (w > h ? 0.47 : 0.62)) - 8 + 42 + 3); }
    const [w, h] = size(); if (w > h) { const row = 22, top = Math.max(6, (h - 11 - 24 - 28 - 5 * row) >> 1); for (let y = top; y < h && g.state === 'title'; y += 1) if (y === top + 8 + 3 * row) touchAt(70, y); } else touchAt(60, h - 161 + 8 + 3 * 21 + 3);
    assert.equal(g.state, 'garage'); const L = g.garage.layout(), mid = ([x, y, a, b]) => touchAt(x + (a >> 1), y + (b >> 1));
    for (const box of [L.bay, L.pick, L.back, L.cell(0), L.cell(11)]) assert.ok(box[0] >= 0 && box[1] >= 0 && box[0] + box[2] <= w && box[1] + box[3] <= h, `${box} is off the ${w}x${h} screen`);
    mid(L.cell(11)); assert.equal(g.garage.shown.id, 'triangle'); mid(L.pick); assert.equal(g.state, 'garage', 'still locked');
    mid(L.cell(6)); assert.equal(g.garage.shown.id, 'bubble'); mid(L.pick); assert.equal(g.state, 'title'); assert.equal(g.hangar.choice.machine.id, 'bubble');
  }
});
