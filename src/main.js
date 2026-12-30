// Game flow: title, flight, results and free exploration.
import { Screen, SW, SH, hex, mix } from './screen.js';
import { World, loadPack, VIEW_H } from './world.js';
import { buildFleet, OUTLINE } from './sprites.js';
import { Session, RULES, borderCheck, shuffled } from './session.js';
import { Input } from './input.js';
import { findGround, randomStart } from './ground.js';
import { Quality, EFFECTS } from './quality.js';
import { sfx, engine, unlock, toggleSound, soundOn } from './audio.js';

const C = Object.fromEntries(Object.entries({
  ink: '#141a30', panel: '#2a3050', panelHi: '#4c5684', panelLo: '#141830', white: '#ffffff', pale: '#c8d2ec', dim: '#8490b8', gold: '#ffd84a', orange: '#ff9434',
  red: '#f04a3c', green: '#4cd05c', paper: '#f8eeb8', paperLo: '#d8c884', rule: '#b8cce0', pen: '#2c3870', margin: '#e88a80', shadow: '#0a0c18',
}).map(([k, v]) => [k, hex(v)]));
const chrome = (f) => (f < 0.42 ? mix(C.white, hex('#ffe07a'), f / 0.42) : f < 0.5 ? hex('#8a2c1c') : mix(hex('#ff7a2c'), hex('#ffd84a'), (f - 0.5) * 2));

const canvas = document.getElementById('game');
const screen = new Screen(canvas), input = new Input(canvas), quality = new Quality(), fleet = buildFleet();
input.onUse = unlock;
let packs = [], packIndex = 0, pack, world, state = 'loading', ms = 0, showFps = false;
let heli, look, grey = 0, warned = 0, edge, session, card = 0, pinned = false, confetti = [], menu = 0, choice = 1, wasNear = false, lastTick = 0, paused = false, best = null;
let stage = 'fly', stageTime = 0, spot = null, practiceSet = 0, pauseRow = 0, settings = false, settingsRow = 0, dust = [];

const store = { get: (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } } };
try { for (const e of EFFECTS) { const v = localStorage.getItem(`fx:${e}`); if (v === 'on' || v === 'off') quality.prefs[e] = v; } } catch { /* storage unavailable */ }
const bestKey = (set) => `best:${pack.id}:${set.id}`;

async function usePack(i) {
  packIndex = (i + packs.length) % packs.length; state = 'loading';
  pack = await loadPack(packs[packIndex]); world = new World(pack); toTitle();
}
function resetHeli(at = pack.start) { heli = { x: at.x, y: at.y, vx: 0, vy: 0, angle: 0, alt: 1, power: 1, spin: 0 }; look = { x: 0, y: 0 }; grey = 0; confetti = []; dust = []; edge = { outside: 0 }; stage = 'fly'; }
function toTitle() { state = 'title'; paused = settings = false; resetHeli(); engine(0, 0); }
function startGame(practice = false) {
  session = new Session(pack, pack.sets[practice ? practiceSet : menu], { practice });
  resetHeli(randomStart(pack, session.items.map((t, i) => ({ x: t.x, y: t.y, gap: i ? 45 : 150 }))));
  session.begin(heli); state = 'play'; card = 1; pinned = practice; paused = false; wasNear = false;
  stage = 'takeoff'; stageTime = 0; heli.alt = heli.power = 0; sfx.select();
}
function land() { stage = 'landing'; stageTime = 0; spot = findGround(pack, heli.x, heli.y); }
function finish() {
  best = store.get(bestKey(session.set)); if (!session.practice && session.score > best) store.set(bestKey(session.set), session.score);
  state = 'results'; choice = 1; engine(0, 0); sfx.end();
}

// ---- Updating ---------------------------------------------------------------
const ease = (t) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };
/** Take-off and landing fly themselves. Returns true once finished. */
function autopilot(dt) {
  stageTime += dt;
  if (stage === 'takeoff') { heli.power = ease(stageTime / 1.3); heli.alt = ease((stageTime - 1) / 1.5); }
  else {
    const dx = spot.x - heli.x, dy = spot.y - heli.y, d = Math.hypot(dx, dy);
    if (heli.alt === 1 && d > 0.6 && stageTime < 6) { // glide over to the landing spot
      const v = Math.min(80, 8 + d * 2.2), k = 1 - Math.exp(-dt * 6); heli.vx += ((dx / d) * v - heli.vx) * k; heli.vy += ((dy / d) * v - heli.vy) * k;
      const step = Math.min(1, d / (Math.hypot(heli.vx, heli.vy) * dt || 1)); heli.x += heli.vx * dt * step; heli.y += heli.vy * dt * step;
      if (d > 8) turn(Math.atan2(dx, -dy), dt); heli.downAt = stageTime;
    } else {
      const t = stageTime - (heli.downAt ??= stageTime); heli.vx = heli.vy = 0; heli.x += dx * Math.min(1, dt * 6); heli.y += dy * Math.min(1, dt * 6);
      heli.alt = Math.min(0.9999, 1 - ease(t / 1.7)); heli.power = 1 - ease((t - 1.6) / 1.5); grey = Math.max(grey, ease(t / 1.9));
      if (t > 4) return true;
    }
  }
  if (heli.alt < 0.55 && heli.power > 0.45 && Math.random() < dt * 70) { // rotor wash
    const a = Math.random() * 6.28; dust.push({ x: heli.x + Math.cos(a) * 7, y: heli.y + Math.sin(a) * 6, vx: Math.cos(a) * 34, vy: Math.sin(a) * 28, life: 0.35 + Math.random() * 0.3 });
  }
  const l = 1 - Math.exp(-dt * 2.2); look.x -= look.x * l; look.y -= look.y * l;
  engine(0.32 * heli.power, heli.alt * 0.5); return stage === 'takeoff' && stageTime > 2.5;
}
function turn(want, dt) { const d = Math.atan2(Math.sin(want - heli.angle), Math.cos(want - heli.angle)); heli.angle += Math.max(-7.5 * dt, Math.min(7.5 * dt, d)); }
function fly(dt, dir) {
  const k = 1 - Math.exp(-dt * (dir.x || dir.y ? 4.2 : 2.4));
  heli.vx += (dir.x * RULES.speed - heli.vx) * k; heli.vy += (dir.y * RULES.speed - heli.vy) * k;
  heli.x += heli.vx * dt; heli.y += heli.vy * dt;
  if (dir.x || dir.y) turn(Math.atan2(dir.x, -dir.y), dt);
  edge = borderCheck(pack.outline, heli.x, heli.y);
  if (edge.outside > RULES.edgeLimit) { // the wind won't let you go any further
    const k2 = RULES.edgeLimit / edge.outside; heli.x = edge.x + (heli.x - edge.x) * k2; heli.y = edge.y + (heli.y - edge.y) * k2;
  }
  const away = edge.outside > RULES.edgeGrace;
  grey = Math.max(0, Math.min(1, grey + (away ? dt : -dt) * 3));
  if (away && ms - warned > 900) { sfx.warn(); warned = ms; }
  const l = 1 - Math.exp(-dt * 2.2); look.x += (heli.vx * 0.34 - look.x) * l; look.y += (heli.vy * 0.22 - look.y) * l;
  engine(0.32, Math.hypot(heli.vx, heli.vy) / RULES.speed);
}
const view = () => world.camera(Math.round(heli.x) + Math.round(look.x + card * 34), Math.round(heli.y) + Math.round(look.y));
const heliOnScreen = () => { const c = view(); return { x: heli.x - c.x, y: heli.y - c.y }; };

function update(dt) {
  input.poll();
  if (input.take('sound')) toggleSound();
  if (input.take('fps')) showFps = !showFps;
  if (settings) { updateSettings(); return; }
  if (state === 'title') {
    const n = pack.sets.length, side = input.take('right') - input.take('left'); menu = move(menu, n + 2);
    if (side && menu === n) { practiceSet = (practiceSet + side + n) % n; sfx.tick(); } else if (side && packs.length > 1) return void usePack(packIndex + side);
    const i = clicked(TITLE_Y, TITLE_ROW, n + 2); if (i >= 0) menu = i;
    if (i === n && input.click.x > 160) { practiceSet = (practiceSet + 1) % n; sfx.tick(); return; } // tapping the level name changes it
    if (input.take('go') || i >= 0) { if (menu === n + 1) openSettings(); else startGame(menu === n); }
  } else if (state === 'play') {
    const corner = input.click && input.click.y >= VIEW_H && input.click.x < 28;
    if (input.take('pause') || (corner && !paused)) { paused = !paused; pauseRow = 0; if (paused) { engine(0, 0); return; } }
    if (paused) {
      pauseRow = move(pauseRow, 3); const i = clicked(82, 14, 3), pick = i >= 0 ? i : input.take('go') ? pauseRow : -1;
      if (pick === 0) paused = false; else if (pick === 1) openSettings(); else if (pick === 2) toTitle(); return;
    }
    if (input.take('card')) pinned = !pinned;
    const t = session.target; let e = null;
    if (stage === 'fly') {
      fly(dt, input.direction(heliOnScreen()));
      if (session.practice && (input.take('go') || (input.click && input.click.y >= VIEW_H)) && session.skip(heli)) sfx.tick();
      else e = session.update(dt, heli);
    } else if (autopilot(dt) || (stage === 'landing' && input.take('go'))) { if (stage === 'landing') { finish(); return; } stage = 'fly'; heli.alt = heli.power = 1; }
    if (e === 'found') { sfx.found(); burst(t); } else if (e === 'missed') sfx.missed(); else if (e === 'done') land();
    const near = session.glow(heli) > 0; if (near && !wasNear) sfx.near(); wasNear = near;
    if (stage === 'fly' && !session.practice && session.phase === 'fly' && session.left < 5 && Math.ceil(session.left) !== lastTick) { lastTick = Math.ceil(session.left); sfx.tick(); }
    const open = stage !== 'landing' && (pinned || session.phase === 'verdict' || (session.index === 0 && session.phase === 'brief'));
    card = Math.max(0, Math.min(1, card + (open ? dt : -dt) * 4));
  } else if (state === 'results') {
    if (input.take('up')) { choice = (choice + 2) % 3; sfx.tick(); } if (input.take('down')) { choice = (choice + 1) % 3; sfx.tick(); }
    let pick = input.take('go') ? choice : -1;
    if (input.click && input.click.x > 184) { const i = Math.floor((input.click.y - 168) / 10); if (i >= 0 && i < 3) pick = i; }
    if (pick === 0) { startGame(session.practice); } else if (pick === 1) { resetHeli(heli); card = 0; state = 'explore'; sfx.select(); } else if (pick === 2 || input.take('pause')) toTitle();
  } else if (state === 'explore') {
    card = 0; fly(dt, input.direction(heliOnScreen()));
    if (input.take('pause') || input.take('go')) { state = 'results'; engine(0, 0); }
  }
  for (const p of confetti) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }
  confetti = confetti.filter((p) => p.life > 0);
  for (const p of dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  dust = dust.filter((p) => p.life > 0);
}
/** Moves a menu highlight with up/down. */
function move(row, n) { const d = input.take('down') - input.take('up'); if (d) sfx.tick(); return (row + d + n) % n; }
/** Which centred menu row was clicked or tapped, or -1. */
function clicked(top, height, n) { if (!input.click || Math.abs(input.click.x - 160) > 96) return -1; const i = Math.floor((input.click.y - top + 3) / height); return i >= 0 && i < n ? i : -1; }
const TITLE_Y = 88, TITLE_ROW = 16, SET_Y = 64, SET_ROW = 15;
const SETTINGS = [
  ...[['clouds', 'CLOUDS'], ['traffic', 'ROAD TRAFFIC'], ['glints', 'WATER SHIMMER']].map(([k, name]) => ({
    name, value: () => (quality.prefs[k] === 'auto' ? `AUTO: ${quality.fx[k] ? 'ON' : 'OFF'}` : quality.prefs[k].toUpperCase()),
    change: (d) => { const o = ['auto', 'on', 'off']; quality.prefs[k] = o[(o.indexOf(quality.prefs[k]) + d + 3) % 3]; store.set(`fx:${k}`, quality.prefs[k]); },
  })),
  { name: 'SOUND', value: () => (soundOn() ? 'ON' : 'OFF'), change: toggleSound },
  { name: 'SHOW FRAME RATE', value: () => (showFps ? 'ON' : 'OFF'), change: () => { showFps = !showFps; } },
  { name: 'BACK' },
];
function openSettings() { settings = true; settingsRow = 0; sfx.select(); }
function updateSettings() {
  settingsRow = move(settingsRow, SETTINGS.length); const i = clicked(SET_Y, SET_ROW, SETTINGS.length); if (i >= 0) settingsRow = i;
  const side = input.take('right') - input.take('left'), go = input.take('go') || i >= 0, row = SETTINGS[settingsRow];
  if (input.take('pause') || (go && !row.change)) { settings = false; sfx.tick(); } else if (row.change && (side || go)) { row.change(side || 1); sfx.tick(); }
}
function drawSettings() {
  screen.shadeRect(0, 0, SW, SH, C.shadow, 0.35); screen.panel(56, 34, 208, 134, C.panel, C.panelHi, C.panelLo);
  screen.text('big', 'SETTINGS', 160, 42, chrome, { align: 'center', outline: OUTLINE });
  SETTINGS.forEach((r, i) => {
    const y = SET_Y + i * SET_ROW, on = i === settingsRow, c = on ? C.gold : C.pale; if (on) screen.rect(62, y - 4, 196, 13, C.panelHi);
    if (r.value) { screen.text('small', r.name, 70, y, c); screen.text('small', on ? `< ${r.value()} >` : r.value(), 250, y, on ? C.white : C.pale, { align: 'right' }); } else screen.text('small', r.name, 160, y, c, { align: 'center' });
  });
  screen.text('small', 'AUTO HIDES EFFECTS ONLY IF THE GAME SLOWS DOWN', 160, 157, C.dim, { align: 'center' });
}
function burst(t) {
  const cs = [C.gold, C.green, C.white, C.orange, hex('#5cc8f0')];
  for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 70; confetti.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.6 + Math.random() * 0.8, c: cs[i % 5] }); }
}

// ---- Drawing ------------------------------------------------------------------
function drawScene(dt) {
  const cam = view(), fx = quality.fx;
  world.palette(fx.glints ? ms : 0, grey); world.ground(screen, cam);
  if (fx.traffic) world.traffic(screen, cam, paused ? 0 : dt);
  if (fx.clouds) world.cloudShadows(screen, cam, ms);
  world.labels(screen, cam);
  return cam;
}
function drawPlay(dt) {
  const cam = drawScene(dt), t = session.target, g = session.glow(heli);
  for (const i of session.items) if (i.status === 'found') world.flag(screen, cam, i, true);
  if (g > 0) world.glow(screen, cam, t, 0.35 + g * 0.65, ms);
  if (session.practice) for (const i of session.items) if (i.status === 'found' && i !== t) world.name(screen, cam, i, C.white);
  for (const p of dust) { const y = Math.round(p.y) - cam.y; if (y < VIEW_H) for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) screen.blend(Math.round(p.x) - cam.x + i, y + j, hex('#f4e6ba'), Math.min(0.75, p.life * 1.8)); }
  world.helicopter(screen, cam, heli, fleet);
  if (session.phase === 'verdict' && t.status === 'found') world.name(screen, cam, { ...t, y: t.y + 14 }, C.gold);
  for (const p of confetti) { const y = Math.round(p.y) - cam.y; if (y < VIEW_H) screen.dot(Math.round(p.x) - cam.x, y, p.c); }
  if (quality.fx.clouds) world.cloudTops(screen, cam, ms);
  if (session.practice && stage === 'fly' && session.phase !== 'verdict' && edge.outside <= RULES.edgeGrace) { // point the way to the next city
    const a = Math.atan2(t.y - heli.y, t.x - heli.x), d = Math.hypot(t.x - heli.x, t.y - heli.y), q = 29 + Math.sin(ms / 160) * 2;
    if (d > 44) arrow(Math.round(heli.x) - cam.x + Math.cos(a) * q, Math.round(heli.y) - cam.y + Math.sin(a) * q, a, hex('#5ce0f4'));
  }
  if (card > 0) scorecard(SW - Math.round(94 * card * (2 - card)), 4, session.items, session.index);
  const cx = card > 0.5 ? 113 : 160;
  if (session.phase === 'brief') banner(cx, session.practice ? 'NEXT CITY' : 'FLY TO', t.name, C.gold);
  if (stage === 'landing') banner(160, session.practice ? 'PRACTICE COMPLETE' : 'FLIGHT COMPLETE', `FOUND ${session.found} OF ${session.items.length}`, C.gold);
  if (session.phase === 'verdict') banner(cx, t.status === 'found' ? (session.practice ? 'FOUND!' : `FOUND! +${t.points}`) : "TIME'S UP - MISSED", t.name, t.status === 'found' ? C.green : C.red);
  if (stage === 'fly') warning(cam, cx); hud();
  if (paused) { screen.shadeRect(0, 0, SW, VIEW_H, C.shadow, 0.55); screen.text('big', 'PAUSED', 160, 52, chrome, { scale: 2, align: 'center', outline: OUTLINE }); ['RESUME', 'SETTINGS', 'QUIT TO TITLE'].forEach((n, i) => { const on = i === pauseRow; if (on) screen.rect(100, 79 + i * 14, 120, 12, C.panelHi); screen.text('small', n, 160, 82 + i * 14, on ? C.gold : C.white, { align: 'center' }); }); }
}
function banner(cx, small, big, color) {
  const w = Math.max(screen.width('big', big), screen.width('small', small)) + 16, x = cx - (w >> 1);
  screen.shadeRect(x, 12, w, 23, C.shadow, 0.72); screen.rect(x, 12, w, 1, color); screen.rect(x, 34, w, 1, color);
  screen.text('small', small, cx, 15, C.white, { align: 'center' }); screen.text('big', big, cx, 23, color, { align: 'center', shadow: C.shadow });
}
function warning(cam, cx = 160) {
  if (edge.outside <= RULES.edgeGrace) return;
  const on = ms % 600 < 420, msg = `YOU ARE LEAVING THE ${pack.regionNoun}`, w = screen.width('big', msg) + 10, y = state === 'play' && session.phase !== 'fly' ? 40 : 14;
  screen.rect(cx - (w >> 1), y, w, 13, on ? C.red : hex('#7a1c20')); screen.text('big', msg, cx, y + 3, C.white, { align: 'center', shadow: C.shadow });
  const x = Math.round(heli.x) - cam.x, hy = Math.round(heli.y) - cam.y, a = Math.atan2(edge.y - heli.y, edge.x - heli.x), r = 30 + Math.sin(ms / 110) * 4;
  arrow(x + Math.cos(a) * r, hy + Math.sin(a) * r, a);
}
function arrow(cx, cy, a, color = C.gold) {
  const co = Math.cos(a), si = Math.sin(a), inside = (x, y, g) => { const u = x * co + y * si, v = Math.abs(-x * si + y * co); return (u > -1 - g && u < 10 + g && v < 7.5 * (1 - (u + 1) / 11) + g) || (u > -9 - g && u <= 0 && v < 2.6 + g); };
  for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) { const X = Math.round(cx) + x, Y = Math.round(cy) + y; if (Y >= VIEW_H) continue; if (inside(x, y, 0)) screen.dot(X, Y, color); else if (inside(x, y, 1.3)) screen.dot(X, Y, OUTLINE); }
}
function radar(x, y) { // tiny silhouette showing where in the region you are
  const w = 22, h = 22, k = Math.max(pack.width / w, pack.height / h), ox = (w - pack.width / k) / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = Math.floor((i + 0.5 - ox) * k), Y = Math.floor((j + 0.5) * k), out = X < 0 || X >= pack.width || borderMask(X, Y); screen.dot(x + i, y + j, out ? C.panelLo : hex('#4a9a54')); }
  if (ms % 500 < 340) screen.rect(x + Math.round(ox + heli.x / k) - 1, y + Math.round(heli.y / k) - 1, 2, 2, C.white);
}
let maskCache = new Map(), maskPack;
function borderMask(x, y) {
  if (maskPack !== pack) { maskCache = new Map(); maskPack = pack; }
  const k = y * pack.width + x; if (!maskCache.has(k)) maskCache.set(k, borderCheck(pack.outline, x, y).outside > 0); return maskCache.get(k);
}
function hud() {
  const y = VIEW_H; screen.panel(0, y, SW, SH - y, C.panel, C.panelHi, C.panelLo); screen.rect(2, y + 2, 24, 22, C.panelLo); radar(3, y + 2);
  const t = session.target, f = session.left / session.limit, low = f < 0.25 && session.phase === 'fly';
  if (stage === 'landing') { screen.text('big', 'LANDING', 31, y + (session.practice ? 9 : 4), C.gold, { shadow: C.shadow }); }
  else screen.text('small', session.practice ? 'NEXT' : 'FLY TO', 31, y + 5, C.dim);
  if (stage !== 'landing') screen.text('big', t.name, 58, y + 4, C.gold, { shadow: C.shadow });
  if (session.practice) {
    if (stage !== 'landing') {
      const dx = t.x - heli.x, dy = t.y - heli.y, way = ['EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST', 'NORTH', 'NORTHEAST'][Math.round(Math.atan2(dy, dx) / (Math.PI / 4) + 8) % 8], mi = Math.round((Math.hypot(dx, dy) * pack.metersPerPixel) / 1609);
      screen.text('small', `${mi} MILES ${way}`, 31, y + 16, C.white); screen.text('small', 'ENTER: SKIP TO NEXT CITY', 238, y + 16, C.dim, { align: 'right' });
    }
    screen.text('small', 'FREE FLY', 315, y + 5, C.pale, { align: 'right' }); screen.text('small', `FOUND ${session.found}/${session.items.length}`, 315, y + 16, C.green, { align: 'right' }); return;
  }
  screen.rect(30, y + 14, 212, 9, C.shadow);
  const n = 52, lit = Math.ceil(f * n), col = f > 0.5 ? C.green : f > 0.25 ? C.gold : C.red;
  for (let i = 0; i < n; i++) { const c = i >= lit ? hex('#20264a') : low && ms % 300 < 130 ? C.white : col; screen.rect(32 + i * 4, y + 16, 3, 5, c); if (i < lit) screen.rect(32 + i * 4, y + 16, 3, 1, mix(c, C.white, 0.55)); }
  screen.text('small', 'SCORE', 250, y + 5, C.dim); screen.text('big', String(session.score).padStart(4, '0'), 315, y + 4, C.white, { align: 'right', shadow: C.shadow });
  screen.text('small', 'FOUND', 250, y + 16, C.dim); screen.text('small', `${session.found}/${session.items.length}`, 315, y + 16, C.green, { align: 'right' });
}
function scorecard(x, y, items, current) {
  const row = Math.min(10, Math.floor(146 / items.length)), h = 20 + row * items.length;
  screen.shadeRect(x + 3, y + 3, 90, h, C.shadow, 0.45); screen.rect(x, y, 90, h, C.paper); screen.rect(x, y, 90, 11, hex('#b0483c')); screen.rect(x + 89, y, 1, h, C.paperLo); screen.rect(x, y + h - 1, 90, 1, C.paperLo);
  for (let i = 5; i < 88; i += 8) { screen.rect(x + i, y + 1, 2, 3, C.paperLo); screen.rect(x + i, y - 2, 2, 4, C.dim); }
  screen.text('small', 'FLIGHT LOG', x + 45, y + 5, C.white, { align: 'center' }); screen.rect(x + 13, y + 11, 1, h - 12, C.margin);
  items.forEach((t, i) => {
    const Y = y + 15 + i * row; if (row > 6) screen.rect(x + 1, Y + 6, 88, 1, C.rule);
    if (i === current && t.status === 'open') screen.rect(x + 15, Y - 1, 73, 7, ms % 700 < 400 ? hex('#ffe070') : hex('#fff0a8'));
    screen.rect(x + 4, Y, 5, 5, C.pen); screen.rect(x + 5, Y + 1, 3, 3, C.white);
    if (t.status === 'missed') screen.rect(x + 15, Y + 2, screen.width('small', t.name) + 4, 1, C.red); // under the text, so it stays readable
    screen.text('small', t.name, x + 17, Y, t.status === 'missed' ? hex('#8c5a50') : C.pen);
    if (t.status === 'found') for (const [a, b] of [[4, 2], [5, 3], [6, 4], [7, 3], [8, 2], [9, 1], [10, 0], [5, 4], [6, 5], [7, 4], [8, 3], [9, 2], [10, 1]]) screen.dot(x + a, Y + b, hex('#1c9a3c'));
    if (t.status === 'missed') { for (let a = 0; a < 5; a++) { screen.dot(x + 4 + a, Y + a, C.red); screen.dot(x + 8 - a, Y + a, C.red); } }
  });
}
function drawTitle() {
  // The map drifts by behind the menu
  const { width, height } = pack, a = ms / 26000, cam = world.camera(width * (0.5 + 0.25 * Math.sin(a * 2.1)), height * (0.5 + 0.3 * Math.sin(a * 1.3 - 1.1)));
  cam.y = Math.min(cam.y, height - SH); const fx = quality.fx;
  world.palette(fx.glints ? ms : 0, 0); world.ground(screen, cam, SH); if (fx.traffic) world.traffic(screen, cam, 1 / 60); if (fx.clouds) { world.cloudShadows(screen, cam, ms); world.cloudTops(screen, cam, ms); }
  screen.shadeRect(0, 0, SW, 78, C.shadow, 0.38); screen.shadeRect(62, 82, 196, 84, C.shadow, 0.68); screen.shadeRect(0, 176, SW, 24, C.shadow, 0.68);
  screen.text('big', 'GEO COPTER', 160, 18, chrome, { scale: 3, align: 'center', outline: OUTLINE, shadow: C.shadow });
  screen.text('big', packs.length > 1 ? `< ${pack.name} >` : pack.name, 160, 52, C.white, { align: 'center', outline: OUTLINE }); screen.text('small', 'FIND EVERY CITY BEFORE TIME RUNS OUT', 160, 68, C.pale, { align: 'center', outline: OUTLINE });
  pack.sets.forEach((s, i) => {
    const y = TITLE_Y + i * TITLE_ROW, on = i === menu; if (on) screen.shadeRect(66, y - 3, 188, 14, C.orange, 0.55);
    screen.text('big', s.name, 88, y, on ? C.gold : C.pale, { shadow: C.shadow }); if (on && ms % 500 < 340) screen.text('big', '>', 74, y, C.white);
    const b = store.get(bestKey(s)); screen.text('small', s.blurb, 250, b ? y - 2 : y + 1, on ? C.white : C.dim, { align: 'right' }); if (b) screen.text('small', `BEST ${b}`, 250, y + 5, C.green, { align: 'right' });
  });
  const n = pack.sets.length;
  [['FREE FLY', menu === n ? `< ${pack.sets[practiceSet].name} >` : 'PRACTICE, NO TIMER'], ['SETTINGS', '']].forEach(([name, note], k) => {
    const y = TITLE_Y + (n + k) * TITLE_ROW, on = menu === n + k; if (on) screen.shadeRect(66, y - 3, 188, 14, C.orange, 0.55);
    screen.text('big', name, 88, y, on ? C.gold : C.pale, { shadow: C.shadow }); if (on && ms % 500 < 340) screen.text('big', '>', 74, y, C.white); screen.text('small', note, 250, y + 1, on ? C.white : C.dim, { align: 'right' });
  });
  world.helicopter(screen, cam, { x: cam.x + 34, y: cam.y + 122, angle: Math.sin(ms / 900) * 0.4 + 0.5, spin: ms * 0.021 }, fleet);
  screen.text('small', 'ARROWS OR WASD: FLY    TAB: FLIGHT LOG    P: PAUSE    M: SOUND', 160, 181, C.pale, { align: 'center' });
  screen.text('small', menu === n ? 'LEFT AND RIGHT: CHOOSE CITIES    ENTER: START' : 'UP AND DOWN: CHOOSE    ENTER: START', 160, 190, ms % 900 < 600 ? C.gold : C.dim, { align: 'center' });
}
function overviewLabels() { // tries many placement orders and keeps the one with the fewest collisions
  const k = pack.overview.scale, items = session.items.map((t) => ({ t, x: Math.round(t.x / k) + 2, y: Math.round(t.y / k) + 2, w: screen.width('small', t.name) }));
  const dots = items.map((i) => [i.x - 3, i.y - 3, i.x + 4, i.y + 4]), touch = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  let best, bad = Infinity;
  for (let n = 0; n < 300 && bad > 0; n++) {
    const placed = []; let miss = 0;
    for (const i of n ? shuffled(items) : items) {
      const { w } = i, m = -(w >> 1), spots = [[4, -2], [-w - 4, -2], [m, -9], [m, 5], [4, -7], [4, 3], [-w - 3, -7], [-w - 3, 3], [-6, -9], [-6, 5], [6 - w, -9], [6 - w, 5]];
      const ok = spots.map(([dx, dy]) => [i.x + dx - 1, i.y + dy - 1, i.x + dx + w + 1, i.y + dy + 6]).filter((b) => b[0] > 2 && b[2] < 178 && b[1] > 2 && b[3] < 198);
      const free = ok.find((b) => !placed.some((p) => touch(b, p.b)) && !dots.some((d, q) => items[q] !== i && touch(b, d)));
      if (!free) miss++; placed.push({ ...i, b: free ?? ok[0] });
    }
    if (miss < bad) { bad = miss; best = placed; }
  }
  return best.map((p) => ({ t: p.t, x: p.x, y: p.y, lx: p.b[0] + 1, ly: p.b[1] + 1 }));
}
let ovFor, ovItems;
function drawResults() {
  world.palette(ms, 0); screen.fill(C.ink); screen.panel(0, 0, 180, SH, C.panel, C.panelHi, C.panelLo);
  const { w, h } = pack.overview; for (let y = 0; y < h; y++) for (let x = 0; x < Math.min(w, 176); x++) screen.dot(x + 2, y + 2, world.pal[pack.overviewMap[y * w + x]]);
  if (ovFor !== session) { ovFor = session; ovItems = overviewLabels(); }
  for (const { t, x, y } of ovItems) { const ok = t.status === 'found'; screen.rect(x - 2, y - 2, 5, 5, OUTLINE); screen.rect(x - 1, y - 1, 3, 3, ok ? C.green : C.red); }
  for (const { t, lx, ly } of ovItems) screen.text('small', t.name, lx, ly, t.status === 'found' ? C.white : hex('#ffa898'), { outline: OUTLINE });
  const n = session.items.length, f = session.found / n, rank = session.practice ? 'WELL FLOWN!' : f === 1 ? 'ACE PILOT!' : f >= 0.8 ? 'CAPTAIN' : f >= 0.5 ? 'NAVIGATOR' : f >= 0.25 ? 'CO-PILOT' : 'ROOKIE';
  screen.text('big', rank, 250, 6, chrome, { align: 'center', outline: OUTLINE });
  screen.text('small', `FOUND ${session.found} OF ${n}`, 250, 18, C.pale, { align: 'center' }); if (session.practice) screen.text('small', 'READY TO TRY IT AGAINST THE CLOCK?', 250, 30, C.gold, { align: 'center' });
  else screen.text('big', `SCORE ${session.score}`, 250, 27, C.gold, { align: 'center' });
  if (!session.practice) screen.text('small', session.score > best ? 'NEW BEST SCORE!' : `BEST ${best}`, 250, 38, session.score > best && ms % 500 < 300 ? C.white : C.green, { align: 'center' });
  const cols = n > 16 ? 2 : 1, rows = Math.ceil(n / cols), rh = Math.min(10, Math.floor(116 / rows));
  session.items.forEach((t, i) => {
    const x = 184 + Math.floor(i / rows) * 68, y = 48 + (i % rows) * rh, ok = t.status === 'found', X = cols === 1 ? x + 22 : x;
    screen.rect(X, y, 5, 5, ok ? C.green : C.red); if (!ok) screen.rect(X + 6, y + 2, screen.width('small', t.name) + 4, 1, C.red); screen.text('small', t.name, X + 8, y, ok ? C.white : hex('#ffc0b4'));
  });
  ['PLAY AGAIN', 'FLY OVER THE ANSWERS', 'TITLE SCREEN'].forEach((s, i) => { const y = 169 + i * 10, on = i === choice; if (on) screen.rect(184, y - 2, 132, 9, C.panelHi); screen.text('small', s, 250, y, on ? C.gold : C.pale, { align: 'center' }); });
}
function drawExplore(dt) {
  const cam = drawScene(dt);
  for (const t of session.items) { world.flag(screen, cam, t, t.status === 'found'); world.name(screen, cam, t, t.status === 'found' ? C.white : hex('#ffa898')); }
  world.helicopter(screen, cam, heli, fleet); warning(cam);
  screen.panel(0, VIEW_H, SW, SH - VIEW_H, C.panel, C.panelHi, C.panelLo); screen.rect(2, VIEW_H + 2, 24, 22, C.panelLo); radar(3, VIEW_H + 2);
  screen.text('big', 'EXPLORE THE ANSWERS', 34, VIEW_H + 5, C.gold); screen.text('small', 'GREEN FLAG: FOUND   RED FLAG: MISSED   ENTER: BACK', 34, VIEW_H + 16, C.pale);
}

let last = 0;
function tick(now) { requestAnimationFrame(tick); const gap = now - last; last = now; frame(gap); quality.frame(gap); }
function frame(gap) {
  const dt = Math.min(gap, 50) / 1000; if (!paused) { ms += dt * 1000; if (heli) heli.spin += dt * 21 * heli.power; }
  if (state === 'loading') { screen.fill(C.ink); screen.text('big', 'LOADING MAP...', 160, 96, C.gold, { align: 'center' }); screen.present(); input.endFrame(); return; }
  update(dt); input.endFrame(); if (state === 'loading') return;
  if (state === 'title') drawTitle(); else if (state === 'play') drawPlay(dt); else if (state === 'results') drawResults(); else drawExplore(dt);
  if (settings) drawSettings();
  if (showFps) { const s = `${Math.round(quality.fps)} FPS  ${quality.fx.name}`; screen.rect(0, 0, screen.width('small', s) + 4, 9, C.shadow); screen.text('small', s, 2, 2, C.white); }
  if (!soundOn()) screen.text('small', 'MUTE', 316, 2, C.dim, { align: 'right', outline: OUTLINE });
  screen.present();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') { paused = true; pauseRow = 0; engine(0, 0); } });
window.geocopter = { get heli() { return heli; }, get session() { return session; }, get state() { return state; }, get stage() { return stage; }, quality, step: frame }; // for debugging and tests
requestAnimationFrame(tick);
(async () => {
  try { packs = globalThis.MAP_PACKS ? Object.keys(globalThis.MAP_PACKS) : await (await fetch('packs/index.json')).json(); await usePack(0); }
  catch (e) { console.error(e); document.getElementById('error').textContent = `The map could not be loaded: ${e.message}. Start the game with "npm start".`; }
})();
