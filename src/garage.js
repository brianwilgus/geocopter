// The garage: browse the fleet, change paint, and see what is still to be earned.
import { SW, SH, SAFE, TOUCH, TALL, hex, mix } from './screen.js';
import { FLEET, TARP, craft } from './copters.js';
import { OUTLINE } from './sprites.js';

const SHADOW = hex('#080912'), FLOOR = hex('#42465f'), ROPE = hex('#ffd84a');
const inside = (p, [x, y, w, h], pad = 0) => p && p.x >= x - pad && p.x < x + w + pad && p.y >= y - pad && p.y < y + h + pad;

export function createGarage({ screen, input, C, chrome, hangar, sfx }) {
  let at = 0, paint = 0, moved = 0;
  const wrap = (text, width) => { const out = ['']; for (const w of text.toUpperCase().split(' ')) { const next = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (screen.width('small', next) > width) out.push(w); else out[out.length - 1] = next; } return out; };
  const small = (t, x, y, c, align) => screen.text('small', t, x, y, c, { align });
  function layout() {
    const mid = (SAFE.l + SW - SAFE.r) >> 1, room = SH - SAFE.b - SAFE.t;
    if (TALL) {
      const x = mid - 98, y = SAFE.t + 6 + Math.max(0, (room - 292) >> 1), p = y + 14;
      return { mid, title: y, bay: [x, p, 196, 86], text: [x + 2, p + 92, 192], bars: [x + 2, p + 136], swatch: (i) => [x + 110 + i * 22, p + 135, 18, 15], pick: [x, p + 157, 196, 18], cell: (i) => [mid - 99 + (i % 6) * 33, p + 182 + Math.floor(i / 6) * 25, 31, 23], back: [x, p + 236, 196, 18] };
    }
    const x = mid - 160, y = SAFE.t + Math.max(0, (room - 200) >> 1);
    return { mid, title: y + 5, bay: [x + 62, y + 16, 196, 86], text: [x + 10, y + 107, 178], bars: [x + 200, y + 107], swatch: (i) => [x + 200 + i * 27, y + 125, 23, 11], pick: [x + 200, y + 140, 110, 14], cell: (i) => [x + 5 + i * 26, y + 158, 24, 22], back: [x + 200, y + 183, 110, 15], keys: [x + 10, y + 186] };
  }
  const now = () => FLEET[at];
  function go(i) { at = (i + FLEET.length) % FLEET.length; const c = hangar.choice; paint = c.machine === now() ? c.paint : 0; moved = 0; }
  /** Returns true when the player leaves. */
  function update(dt) {
    moved += dt; const L = layout(), p = input.click, side = input.take('right') - input.take('left'), n = now().paints.length, turnPaint = input.take('down') - input.take('up');
    if (side) { go(at + side); sfx.tick(); } if (turnPaint && hangar.owns(now().id)) { paint = (paint + turnPaint + n) % n; sfx.tick(); }
    if (input.take('pause') || inside(p, L.back)) { sfx.tick(); return true; }
    if (inside(p, L.bay)) { go(at + (p.x < L.bay[0] + 98 ? -1 : 1)); sfx.tick(); }
    for (let i = 0; i < FLEET.length; i++) if (inside(p, L.cell(i), 1)) { go(i); sfx.tick(); }
    if (hangar.owns(now().id)) for (let i = 0; i < n; i++) if (inside(p, L.swatch(i), 2)) { paint = i; sfx.tick(); }
    if (input.take('go') || inside(p, L.pick)) { if (hangar.choose(now().id, paint)) { sfx.select(); return true; } sfx.warn(); }
    return false;
  }
  /** The hangar bay with one machine in it. look: 'own', 'locked' (in shadow) or 'covered'. */
  function bay([x, y, w, h], machine, i, look, ms) {
    for (let j = 0; j < h; j++) screen.rect(x, y + j, w, 1, j > h - 13 ? FLOOR : mix(hex('#22294a'), hex('#33457a'), j / (h - 13)));
    for (let k = 18; k < w; k += 40) screen.shadeRect(x + k, y, 2, h - 13, SHADOW, 0.22); screen.rect(x, y + h - 13, w, 1, hex('#5e647e'));
    const c = look === 'covered' ? craft(TARP) : craft(machine, i), art = c.portrait, low = Math.floor(art.findLastIndex(Boolean) / 180), hover = look !== 'covered' && low < 57, own = look === 'own', dx = x + 8, dy = y + (hover ? 7 + (own ? Math.round(Math.sin(ms / 420) * 2) : 0) : h - 10 - low);
    for (let q = -62; q <= 62; q++) for (let j = -2; j <= 2; j++) if ((q / 62) ** 2 + (j / 2.6) ** 2 <= 1) screen.blend(dx + 90 + q, y + h - 8 + j, SHADOW, hover ? 0.3 : 0.45);
    const blade = own ? hex('#2c3042') : SHADOW, tip = !own ? SHADOW : machine.rotor.glow ? hex(c.paint.colors[2]) : ROPE;
    for (let j = 0; j < 72; j++) for (let q = 0; q < 180; q++) { const v = art[j * 180 + q]; if (v) screen.dot(dx + q, dy + j, look === 'locked' ? SHADOW : v); }
    if (look === 'covered') return;
    [machine.hub, machine.hub2].forEach((b, k) => { if (!b) return; const [hx, hy, full] = b, R = own ? Math.round(full * (0.35 + 0.65 * Math.abs(Math.cos(ms / 90 + k)))) : full; for (let q = -R; q <= R; q++) { const f = Math.abs(q) / full, Y = Math.round(dy + hy + f * f * 1.5); screen.dot(dx + hx + q, Y, Math.abs(q) > R - 6 ? tip : blade); } if (own) for (let q = -full; q <= full; q++) screen.blend(dx + hx + q, Math.round(dy + hy + (q / full) ** 2 * 1.5), C.white, 0.16); });
    if (machine.tail) { const [tx, ty, R] = machine.tail, a = own ? ms / 70 : 1.1; if (own) for (let j = -10; j <= 12; j++) for (let q = -12; q <= 12; q++) { const d = Math.hypot(q, j); if (d <= R) screen.blend(dx + tx + q, Math.round(dy + ty) + j, C.white, d > R - 1.2 ? 0.34 : 0.1); } for (let q = -R; q <= R; q++) screen.dot(Math.round(dx + tx + Math.cos(a) * q), Math.round(dy + ty + Math.sin(a) * q), Math.abs(q) > R - 2 ? tip : blade); }
    if (own && machine.lamp && ms % 1100 < 160) { const [a, b] = machine.lamp[1]; for (let j = -2; j <= 2; j++) for (let q = -2; q <= 2; q++) { const d = Math.hypot(q, j); if (d < 2.6) screen.blend(dx + a + q, dy + b + j, hex('#ff4a3a'), d < 1.2 ? 1 : 0.4); } }
  }
  const lookOf = (m) => (hangar.owns(m.id) ? 'own' : m.secret ? 'covered' : 'locked');
  function button([x, y, w, h], label, on) { screen.panel(x, y, w, h, on ? C.panelHi : C.panel, on ? C.pale : C.panelHi, C.panelLo); small(label, x + (w >> 1), y + ((h - 5) >> 1), on ? C.gold : C.pale, 'center'); }
  function draw(ms) {
    const L = layout(), m = now(), look = lookOf(m), own = look === 'own', pick = hangar.choice, ready = hangar.hasPaint(m.id, paint), [bx, by, bw] = L.bay;
    screen.fill(C.ink); screen.text('big', 'GARAGE', L.bay[0], L.title, chrome, { outline: OUTLINE }); small(`${hangar.owned} OF ${FLEET.length} UNLOCKED`, bx + bw, L.title + 1, C.pale, 'right');
    bay(L.bay, m, own ? paint : 0, look, ms); if (look === 'covered') screen.text('big', '???', bx + 98, by + 54, C.gold, { align: 'center', outline: OUTLINE });
    const beat = Math.floor(ms / 400) % 2; for (const s of [-1, 1]) for (let q = 0; q < 6; q++) screen.rect(s < 0 ? bx + 5 + q - beat : bx + bw - 6 - q + beat, by + 43 - q, 1, 1 + q * 2, C.gold);
    const [x, y, w] = L.text; screen.text('big', look === 'covered' ? '???' : m.name, x, y, own ? C.gold : C.dim, { shadow: C.shadow });
    const say = !own ? hangar.hint(m.id) : paint && !ready ? hangar.paintHint(m.id) : m.about;
    small(own ? `${m.family}: ${m.paints[paint].name}${ready ? '' : ' (LOCKED)'}` : look === 'covered' ? 'UNDER A TARP' : `${m.family}: LOCKED`, x, y + 11, own ? C.white : C.red); wrap(say, w).forEach((t, i) => small(t, x, y + 20 + i * 8, own ? C.pale : C.white));
    const [sx, sy] = L.bars, bar = (name, v, j) => { small(name, sx, sy + j, C.dim); for (let i = 0; i < 10; i++) screen.rect(sx + 34 + i * (TALL ? 6 : 7), sy + j, TALL ? 5 : 6, 5, look === 'covered' ? C.panelLo : i < Math.round(v * 10) ? C.green : C.panel); };
    bar('SPEED', 0.3 + (m.stats.speed - 1) * 1.4, 0); bar('TURNING', 0.15 + (m.stats.turn - 0.9) * 0.65, 9);
    if (own) m.paints.forEach((p, i) => { const [a, b, c, d] = L.swatch(i), has = hangar.hasPaint(m.id, i); screen.rect(a - 1, b - 1, c + 2, d + 2, i === paint ? C.gold : C.panelLo); screen.rect(a, b, c, d, hex(p.colors[0])); screen.rect(a, b + d - 5, c, 3, hex(p.colors[1])); screen.rect(a, b + d - 2, c, 2, hex(p.colors[2])); if (!has) { screen.shadeRect(a, b, c, d, SHADOW, 0.62); small('?', a + (c >> 1), b + ((d - 5) >> 1), C.white, 'center'); } });
    button(L.pick, !own ? 'LOCKED' : !ready ? 'PAINT LOCKED' : pick.machine === m && pick.paint === paint ? 'READY TO FLY' : 'FLY THIS ONE', own && ready);
    let fresh = 0; // pictures are drawn the first time they are seen, one per frame so nothing stutters
    FLEET.forEach((f, i) => {
      const [a, b, c, d] = L.cell(i), l = lookOf(f); screen.rect(a, b, c, d, i === at ? C.gold : f === pick.machine ? C.green : C.panelLo); screen.rect(a + 1, b + 1, c - 2, d - 2, i === at ? C.panelHi : C.panel);
      if (l === 'covered') { screen.text('big', '?', a + (c >> 1), b + ((d - 7) >> 1), C.dim, { align: 'center' }); return; }
      const one = craft(f, l === 'own' && f === pick.machine ? pick.paint : 0); if (!one.tiny && fresh++) return;
      const art = one.icon, n = Math.sqrt(art.length); art.forEach((v, k) => { if (v) { const X = a + (c >> 1) - (n >> 1) + (k % n), Y = b + (d >> 1) - (n >> 1) + Math.floor(k / n); if (X > a && X < a + c - 1 && Y > b && Y < b + d - 1) screen.dot(X, Y, l === 'own' ? v : SHADOW); } });
    });
    if (L.keys && !TOUCH) { small('LEFT, RIGHT: BROWSE   UP, DOWN: PAINT', L.keys[0], L.keys[1], C.dim); small('ENTER: FLY   ESC: BACK', L.back[0] + L.back[2], L.keys[1], C.dim, 'right'); } else button(L.back, 'BACK', false);
  }
  /** A window announcing something new. */
  function reward({ machine: m, paint: i }, ms, more) {
    const mid = (SAFE.l + SW - SAFE.r) >> 1, y = Math.max(SAFE.t + 4, (SH - 150) >> 1), x = mid - 106; screen.shadeRect(0, 0, SW, SH, C.shadow, 0.6); screen.panel(x, y, 212, 150, C.panel, C.gold, C.panelLo);
    screen.text('big', i ? 'NEW PAINT!' : m.secret ? 'WHAT IS THAT?!' : 'NEW HELICOPTER!', mid, y + 7, chrome, { align: 'center', outline: OUTLINE }); bay([x + 8, y + 20, 196, 86], m, i, 'own', ms);
    screen.text('big', m.name, mid, y + 111, C.gold, { align: 'center', shadow: C.shadow }); small(i ? `${m.paints[i].name} PAINT IS IN THE GARAGE` : m.secret ? 'IT IS YOURS NOW. LOOK IN THE GARAGE.' : 'IT IS WAITING IN THE GARAGE', mid, y + 123, C.white, 'center');
    small(`${TOUCH ? 'TAP' : 'ENTER'}: ${more ? 'NEXT' : 'CONTINUE'}`, mid, y + 137, ms % 900 < 600 ? C.gold : C.dim, 'center');
  }
  return { update, draw, reward, layout, open: () => go(FLEET.indexOf(hangar.choice.machine)), get shown() { return now(); } };
}
