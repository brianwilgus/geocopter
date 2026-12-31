// Game flow: title, flight, results and free exploration.
import { Screen, SW, SH, hex, mix } from './screen.js';
import { World, loadPack, VIEW_H } from './world.js';
import { buildFleet, OUTLINE } from './sprites.js';
import { Session, RULES, borderCheck, shuffled } from './session.js';
import { PassengerSession } from './passenger.js';
import { steer, turn } from './flight.js';
import { mapFrame, latText, lonText } from './projection.js';
import { Input } from './input.js';
import { findGround, randomStart, patch } from './ground.js';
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
let heli, look, grey = 0, warned = 0, edge, session, card = 0, pinned = false, confetti = [], menu = 0, choice = 1, geo, rider = null, goodbye = null, showGrid = true, bank = 0, wasNear = false, lastTick = 0, paused = false, best = null;
let stage = 'fly', stageTime = 0, spot = null, levels = { cities: 0, passenger: 0, practice: 0 }, pauseRow = 0, settings = false, settingsRow = 0, dust = [];
let known = new Set(); // cities and landmarks named so far on this flight

const store = { get: (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } } };
try { for (const e of EFFECTS) { const v = localStorage.getItem(`fx:${e}`); if (v === 'on' || v === 'off') quality.prefs[e] = v; } } catch { /* storage unavailable */ }
try { showGrid = localStorage.getItem('fx:grid') !== 'off'; } catch { /* storage unavailable */ }
const bestKey = (kind, set) => `best:${pack.id}:${kind === 'cities' ? '' : `${kind}:`}${set.id}`;
const MODES = [['cities', 'FIND CITIES'], ['passenger', 'PASSENGERS'], ['practice', 'FREE FLY']];

async function usePack(i) {
  packIndex = (i + packs.length) % packs.length; state = 'loading';
  pack = await loadPack(packs[packIndex]); world = new World(pack); geo = mapFrame(pack); toTitle();
}
function resetHeli(at = pack.start) { heli = { x: at.x, y: at.y, vx: 0, vy: 0, angle: 0, alt: 1, power: 1, spin: 0 }; look = { x: 0, y: 0 }; grey = 0; confetti = []; dust = []; edge = { outside: 0 }; stage = 'fly'; rider = goodbye = null; }
function toTitle() { state = 'title'; paused = settings = false; startDemo(); engine(0, 0); }
function takeOff() { stage = 'takeoff'; stageTime = 0; heli.alt = heli.power = 0; }
/** The title screen plays itself: a pilot wanders from city to city behind the menu. */
function startDemo() {
  session = new Session(pack, pack.sets[Math.floor(Math.random() * pack.sets.length)], { practice: true });
  known = new Set(); resetHeli(randomStart(pack, session.items.slice(0, 1).map((t) => ({ x: t.x, y: t.y, gap: 150 })))); session.begin(heli); card = 0; takeOff();
}
function flyDemo(dt) {
  if (stage !== 'fly') { if (autopilot(dt)) { if (stage === 'landing') startDemo(); else { stage = 'fly'; heli.alt = heli.power = 1; } } grey = 0; return; }
  const t = session.target, a = Math.atan2(t.y - heli.y, t.x - heli.x) + Math.sin(ms / 1300) * 0.35, v = session.phase === 'verdict' ? 0 : 0.72;
  fly(dt, { x: Math.cos(a) * v, y: Math.sin(a) * v });
  const e = session.update(dt, heli); if (e === 'found') burst(t); else if (e === 'done') land();
}
function startGame(kind, set) {
  const passenger = kind === 'passenger'; session = passenger ? new PassengerSession(pack, set) : new Session(pack, set, { practice: kind === 'practice' });
  known = new Set(); resetHeli(randomStart(pack, (passenger ? session.pool : session.items).map((t, i) => ({ x: t.x, y: t.y, gap: i || passenger ? 45 : 150 }))));
  session.begin(heli); state = 'play'; card = 1; pinned = kind === 'practice'; paused = false; wasNear = false; if (passenger) hail();
  takeOff(); sfx.select();
}
/** Puts the next passenger on the ground where they are waiting. */
function hail() { session.who = Math.floor(Math.random() * 6); rider = { x: session.goal.x, y: session.goal.y, who: session.who, pose: 'wave', waiting: true }; }
function land() { stage = 'landing'; stageTime = 0; heli.downAt = undefined; spot = findGround(pack, heli.x, heli.y); }
/** Touch down beside a waiting passenger, or where they asked to go. */
function pullOver() {
  const { stand, job } = session.target; stage = 'stop'; stageTime = 0; heli.downAt = undefined;
  if (job === 'pickup') { const side = patch(pack, stand.x + 17, stand.y).wet ? -17 : 17; spot = { x: stand.x + side, y: stand.y }; } else spot = stand;
}
function finish() {
  const key = bestKey(session.kind, session.set); best = store.get(key); if (!session.practice && session.score > best) store.set(key, session.score);
  state = 'results'; choice = 1; engine(0, 0); sfx.end();
}
const hum = (power, speed, bank) => engine(state === 'title' ? 0 : power, speed, bank);

// ---- Updating ---------------------------------------------------------------
const ease = (t) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };
/** Take-off and landing fly themselves. Returns true once finished. */
function autopilot(dt) {
  stageTime += dt;
  if (stage === 'takeoff') { heli.power = ease(stageTime / 1.9); heli.alt = ease((stageTime - 1.4) / 1.5); }
  else {
    const dx = spot.x - heli.x, dy = spot.y - heli.y, d = Math.hypot(dx, dy);
    if (heli.alt === 1 && d > 0.6 && stageTime < 6) { // glide over to the landing spot
      const v = Math.min(80, 8 + d * 2.2), k = 1 - Math.exp(-dt * 6); heli.vx += ((dx / d) * v - heli.vx) * k; heli.vy += ((dy / d) * v - heli.vy) * k;
      const step = Math.min(1, d / (Math.hypot(heli.vx, heli.vy) * dt || 1)); heli.x += heli.vx * dt * step; heli.y += heli.vy * dt * step;
      if (d > 8) turn(heli, Math.atan2(dx, -dy), dt); heli.downAt = stageTime;
    } else {
      const t = stageTime - (heli.downAt ??= stageTime); heli.vx = heli.vy = 0; heli.x += dx * Math.min(1, dt * 6); heli.y += dy * Math.min(1, dt * 6);
      if (stage === 'stop') { // a quick touch-down with the rotor turning, then up again
        heli.alt = t < 1.8 ? Math.min(0.9999, 1 - ease(t / 0.9)) : Math.min(0.9999, ease((t - 2.7) / 0.9)); if (t > 0.9) board(t - 0.9, dt); if (t > 3.7) return true;
      } else {
      heli.alt = Math.min(0.9999, 1 - ease(t / 1.7)); heli.power = 1 - ease((t - 1.5) / 2.5); grey = Math.max(grey, ease(t / 1.9));
      if (t > 4.4) return true;
      }
    }
  }
  if (heli.alt < 0.55 && heli.power > 0.45 && Math.random() < dt * 70) { // rotor wash
    const a = Math.random() * 6.28; dust.push({ x: heli.x + Math.cos(a) * 7, y: heli.y + Math.sin(a) * 6, vx: Math.cos(a) * 34, vy: Math.sin(a) * 28, life: 0.35 + Math.random() * 0.3 });
  }
  const l = 1 - Math.exp(-dt * 2.2); look.x -= look.x * l; look.y -= look.y * l;
  hum(heli.power * (stage === 'stop' ? 0.74 + 0.26 * heli.alt : 1), 0); // idles while a passenger climbs in or out
  return stage === 'takeoff' && stageTime > 2.9;
}
/** The passenger walks to or from the helicopter while it waits. */
function board(t, dt) {
  if (session.target.job === 'pickup') {
    if (!rider) return; const dx = heli.x - rider.x, d = Math.abs(dx); rider.waiting = false;
    if (d < 5) { rider = null; sfx.board(); } else if (t > 0.15) { rider.pose = 'walk'; rider.x += Math.sign(dx) * Math.min(d, 17 * dt); }
  } else {
    if (!rider) { rider = { x: heli.x, y: heli.y + 3, who: session.who, pose: 'walk', home: heli.x - 18 }; sfx.door(); }
    if (rider.x > rider.home) rider.x = Math.max(rider.home, rider.x - 19 * dt); else if (rider.pose === 'walk') { rider.pose = 'wave'; sfx.fare(); }
  }
}
function fly(dt, dir) {
  const was = heli.angle; steer(heli, dir, dt);
  bank += (Math.min(1, Math.abs(heli.angle - was) / (4 * dt)) - bank) * (1 - Math.exp(-dt * 3)); // lingers, so a turn is heard
  for (const p of world.places) if (Math.hypot(p.x - heli.x, p.y - heli.y) < RULES.reveal) known.add(p.id);
  edge = borderCheck(pack.outline, heli.x, heli.y);
  if (edge.outside > RULES.edgeLimit) { // the wind won't let you go any further
    const k2 = RULES.edgeLimit / edge.outside; heli.x = edge.x + (heli.x - edge.x) * k2; heli.y = edge.y + (heli.y - edge.y) * k2;
  }
  const away = edge.outside > RULES.edgeGrace;
  grey = Math.max(0, Math.min(1, grey + (away ? dt : -dt) * 3));
  if (away && state !== 'title' && ms - warned > 900) { sfx.warn(); warned = ms; }
  const l = 1 - Math.exp(-dt * 2.2); look.x += (heli.vx * 0.34 - look.x) * l; look.y += (heli.vy * 0.22 - look.y) * l;
  hum(1, Math.hypot(heli.vx, heli.vy) / RULES.speed, bank);
}
const view = () => world.camera(Math.round(heli.x) + Math.round(look.x + (card * cardWidth()) / 2), Math.round(heli.y) + Math.round(look.y));
const heliOnScreen = () => { const c = view(); return { x: heli.x - c.x, y: heli.y - c.y }; };

function update(dt) {
  input.poll();
  if (input.take('sound')) toggleSound();
  if (input.take('fps')) showFps = !showFps;
  if (state === 'title') flyDemo(dt);
  if (settings) { updateSettings(); return; }
  if (state === 'title') {
    const rows = titleRows(), side = input.take('right') - input.take('left'); menu = move(menu, rows.length);
    const i = clicked(TITLE_Y, TITLE_ROW, rows.length, 85, 79); if (i >= 0) menu = i;
    const row = rows[menu], cycle = side || (i >= 0 && input.click.x > 106 && row.change ? 1 : 0); // tapping the level changes it
    if (cycle && row.change) { sfx.tick(); row.change(cycle); } else if (input.take('go') || i >= 0) row.go?.();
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
    } else if (autopilot(dt) || (stage === 'landing' && input.take('go'))) { if (stage === 'landing') { finish(); return; } if (stage === 'stop') nextTrip(); stage = 'fly'; heli.alt = heli.power = 1; }
    if (e === 'arrived') { if (t.job === 'dropoff') burst(t); pullOver(); } else if (e === 'found') { sfx.found(); burst(t); } else if (e === 'missed') sfx.missed(); else if (e === 'done') land();
    const near = session.glow(heli) > 0; if (near && !wasNear) sfx.near(); wasNear = near;
    if (stage === 'fly' && !session.practice && session.phase === 'fly' && session.left < 5 && Math.ceil(session.left) !== lastTick) { lastTick = Math.ceil(session.left); sfx.tick(); }
    const open = stage !== 'landing' && (pinned || session.phase === 'verdict' || (session.index === 0 && session.phase === 'brief'));
    card = Math.max(0, Math.min(1, card + (open ? dt : -dt) * 4));
  } else if (state === 'results') {
    if (input.take('up')) { choice = (choice + 2) % 3; sfx.tick(); } if (input.take('down')) { choice = (choice + 1) % 3; sfx.tick(); }
    let pick = input.take('go') ? choice : -1;
    if (input.click && input.click.x > 184) { const i = Math.floor((input.click.y - 168) / 10); if (i >= 0 && i < 3) pick = i; }
    if (pick === 0) { startGame(session.kind, session.set); } else if (pick === 1) { resetHeli(heli); card = 0; state = 'explore'; sfx.select(); } else if (pick === 2 || input.take('pause')) toTitle();
  } else if (state === 'explore') {
    card = 0; fly(dt, input.direction(heliOnScreen()));
    if (input.take('pause') || input.take('go')) { state = 'results'; engine(0, 0); }
  }
  for (const p of confetti) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }
  confetti = confetti.filter((p) => p.life > 0);
  for (const p of dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  dust = dust.filter((p) => p.life > 0);
}
/** After a stop: either the passenger is aboard, or someone new is waiting. */
function nextTrip() { const dropped = session.carrying; session.depart(heli); if (dropped) { goodbye = rider; hail(); } }
/** Moves a menu highlight with up/down. */
function move(row, n) { const d = input.take('down') - input.take('up'); if (d) sfx.tick(); return (row + d + n) % n; }
/** Which centred menu row was clicked or tapped, or -1. */
function clicked(top, height, n, cx = 160, half = 96) { if (!input.click || Math.abs(input.click.x - cx) > half) return -1; const i = Math.floor((input.click.y - top + 3) / height); return i >= 0 && i < n ? i : -1; }
const TITLE_Y = 88, TITLE_ROW = 16, SET_Y = 62, SET_ROW = 13;
const SETTINGS = [
  ...[['clouds', 'CLOUDS'], ['traffic', 'ROAD TRAFFIC'], ['glints', 'WATER SHIMMER']].map(([k, name]) => ({
    name, value: () => (quality.prefs[k] === 'auto' ? `AUTO: ${quality.fx[k] ? 'ON' : 'OFF'}` : quality.prefs[k].toUpperCase()),
    change: (d) => { const o = ['auto', 'on', 'off']; quality.prefs[k] = o[(o.indexOf(quality.prefs[k]) + d + 3) % 3]; store.set(`fx:${k}`, quality.prefs[k]); },
  })),
  { name: 'LAT/LONG LINES', value: () => (showGrid ? 'ON' : 'OFF'), change: () => { showGrid = !showGrid; store.set('fx:grid', showGrid ? 'on' : 'off'); } },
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
    const y = SET_Y + i * SET_ROW, on = i === settingsRow, c = on ? C.gold : C.pale; if (on) screen.rect(62, y - 3, 196, 11, C.panelHi);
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
  if (showGrid) world.grid(screen, cam);
  world.labels(screen, cam);
  return cam;
}
function drawPlay(dt) {
  const cam = drawScene(dt), t = session.target, g = session.glow(heli), ride = session.kind === 'passenger';
  if (!ride) for (const i of session.items) if (i.status === 'found') world.flag(screen, cam, i, true);
  if (g > 0) world.glow(screen, cam, session.goal, 0.35 + g * 0.65, ms);
  const justFound = session.phase === 'verdict' && t.status === 'found';
  drawDust(cam); world.names(screen, cam, (p) => (known.has(p.id) || (session.practice && p.landmark)) && !(justFound && p.id === t.id));
  for (const p of [goodbye, rider]) if (p) world.person(screen, cam, p, ms);
  world.helicopter(screen, cam, heli, fleet);
  if (justFound) world.name(screen, cam, { ...t, tag: [0, 19] }, C.gold); // clear of the helicopter
  drawConfetti(cam);
  if (quality.fx.clouds) world.cloudTops(screen, cam, ms);
  if (session.practice && stage === 'fly' && session.phase !== 'verdict' && edge.outside <= RULES.edgeGrace) { // point the way to the next city
    const a = Math.atan2(t.y - heli.y, t.x - heli.x), d = Math.hypot(t.x - heli.x, t.y - heli.y), q = 29 + Math.sin(ms / 160) * 2;
    if (d > 44) arrow(Math.round(heli.x) - cam.x + Math.cos(a) * q, Math.round(heli.y) - cam.y + Math.sin(a) * q, a, hex('#5ce0f4'));
  }
  if (stage === 'stop' && stageTime > 0.7) {
    if (t.job === 'pickup') world.bubble(screen, cam, rider ?? heli, 'PLEASE TAKE ME TO', session.upcoming.name); else if (rider && rider.pose === 'wave') world.bubble(screen, cam, rider, 'THANK YOU!');
  }
  instruments();
  const W = cardWidth(); if (card > 0) scorecard(SW - Math.round((W + 4) * card * (2 - card)), 4, W);
  const cx = card > 0.5 ? (SW - W - 4) >> 1 : 160;
  if (stage === 'stop') banner(cx, t.job === 'pickup' ? `PICKED UP! +${t.points}` : `DELIVERED! +${t.points}`, t.name, C.green);
  if (session.phase === 'brief') banner(cx, session.practice ? 'NEXT CITY' : ride ? (session.carrying ? 'TAKE YOUR PASSENGER TO' : 'PICK UP A PASSENGER AT') : 'FLY TO', t.name, C.gold);
  if (stage === 'landing') banner(160, session.practice ? 'PRACTICE COMPLETE' : 'FLIGHT COMPLETE', ride ? `DELIVERED ${session.delivered}` : `FOUND ${session.found} OF ${session.items.length}`, C.gold);
  if (session.phase === 'verdict') banner(cx, t.status === 'found' ? (session.practice ? 'FOUND!' : `FOUND! +${t.points}`) : "TIME'S UP - MISSED", t.name, t.status === 'found' ? C.green : C.red);
  if (stage === 'fly') warning(cam, cx); hud();
  if (paused) { screen.shadeRect(0, 0, SW, VIEW_H, C.shadow, 0.55); screen.text('big', 'PAUSED', 160, 52, chrome, { scale: 2, align: 'center', outline: OUTLINE }); ['RESUME', 'SETTINGS', 'QUIT TO TITLE'].forEach((n, i) => { const on = i === pauseRow; if (on) screen.rect(100, 79 + i * 14, 120, 12, C.panelHi); screen.text('small', n, 160, 82 + i * 14, on ? C.gold : C.white, { align: 'center' }); }); }
}
function drawDust(cam) { for (const p of dust) { const y = Math.round(p.y) - cam.y; if (y < VIEW_H) for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) screen.blend(Math.round(p.x) - cam.x + i, y + j, hex('#f4e6ba'), Math.min(0.75, p.life * 1.8)); } }
function drawConfetti(cam) { for (const p of confetti) { const y = Math.round(p.y) - cam.y; if (y < VIEW_H) screen.dot(Math.round(p.x) - cam.x, y, p.c); } }
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], miles = (t) => Math.round((Math.hypot(t.x - heli.x, t.y - heli.y) * pack.metersPerPixel) / 1609);
/** Position readout, joined by compass and speed while moving. */
function instruments() {
  const [lon, lat] = geo.toLL(heli.x, heli.y), at = `${latText(lat)} ${lonText(lon)}`, v = Math.hypot(heli.vx, heli.vy), moving = v > 6, w = moving ? 76 : 48, h = moving ? 26 : 9, y = VIEW_H - h - 2;
  screen.shadeRect(2, y, w, h, C.shadow, 0.68);
  if (!moving) { screen.text('small', at, 4, y + 2, C.white); return; }
  const a = Math.atan2(heli.vx, -heli.vy), cx = 14, cy = y + 13;
  for (let i = 0; i < 40; i++) { const q = (i / 40) * Math.PI * 2; screen.dot(cx + Math.round(Math.cos(q) * 10), cy + Math.round(Math.sin(q) * 10), i % 10 === 0 ? C.white : C.dim); }
  screen.rect(cx, cy - 10, 1, 3, C.red);
  for (let r = -4; r <= 7; r++) { const x = cx + Math.round(Math.sin(a) * r), Y = cy - Math.round(Math.cos(a) * r); screen.dot(x, Y, r > 0 ? C.gold : C.pale); if (r > 0 && r < 4) { screen.dot(x + Math.round(Math.cos(a)), Y + Math.round(Math.sin(a)), C.gold); screen.dot(x - Math.round(Math.cos(a)), Y - Math.round(Math.sin(a)), C.gold); } }
  const deg = Math.round(((a * 180) / Math.PI + 360) % 360) % 360;
  screen.text('small', `${Math.round((v / RULES.speed) * 150)} MPH`, 29, y + 3, C.gold); screen.text('small', `${POINTS[Math.round(deg / 45) % 8]} ${String(deg).padStart(3, '0')}`, 29, y + 11, C.white); screen.text('small', at, 29, y + 19, C.pale);
}
function banner(cx, small, big, color) {
  const w = Math.max(screen.width('big', big), screen.width('small', small)) + 16, x = cx - (w >> 1);
  screen.shadeRect(x, 12, w, 23, C.shadow, 0.72); screen.rect(x, 12, w, 1, color); screen.rect(x, 34, w, 1, color);
  screen.text('small', small, cx, 15, C.white, { align: 'center' }); screen.text('big', big, cx, 23, color, { align: 'center', shadow: C.shadow });
}
function warning(cam, cx = 160) {
  if (edge.outside <= RULES.edgeGrace) return;
  const on = ms % 600 < 420, y = state === 'play' && session.phase !== 'fly' ? 40 : 14, lines = card > 0.5 ? ['YOU ARE LEAVING', `THE ${pack.regionNoun}`] : [`YOU ARE LEAVING THE ${pack.regionNoun}`];
  const w = Math.max(...lines.map((l) => screen.width('big', l))) + 10; screen.rect(cx - (w >> 1), y, w, 3 + lines.length * 10, on ? C.red : hex('#7a1c20'));
  lines.forEach((l, n) => screen.text('big', l, cx, y + 3 + n * 10, C.white, { align: 'center', shadow: C.shadow }));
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
  else screen.text('small', session.practice ? 'NEXT' : session.kind === 'passenger' ? (session.carrying ? 'TO' : 'PICKUP') : 'FLY TO', 31, y + 5, C.dim);
  if (stage !== 'landing') screen.text('big', t.name, 58, y + 4, C.gold, { shadow: C.shadow });
  if (session.practice) {
    if (stage !== 'landing') {
      const dx = t.x - heli.x, dy = t.y - heli.y, way = ['EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST', 'NORTH', 'NORTHEAST'][Math.round(Math.atan2(dy, dx) / (Math.PI / 4) + 8) % 8], mi = miles(t);
      screen.text('small', `${mi} MILES ${way}`, 31, y + 16, C.white); screen.text('small', 'ENTER: SKIP TO NEXT CITY', 238, y + 16, C.dim, { align: 'right' });
    }
    screen.text('small', 'FREE FLY', 315, y + 5, C.pale, { align: 'right' }); screen.text('small', `FOUND ${session.found}/${session.items.length}`, 315, y + 16, C.green, { align: 'right' }); return;
  }
  screen.rect(30, y + 14, 212, 9, C.shadow);
  const n = 52, lit = Math.ceil(f * n), col = f > 0.5 ? C.green : f > 0.25 ? C.gold : C.red;
  for (let i = 0; i < n; i++) { const c = i >= lit ? hex('#20264a') : low && ms % 300 < 130 ? C.white : col; screen.rect(32 + i * 4, y + 16, 3, 5, c); if (i < lit) screen.rect(32 + i * 4, y + 16, 3, 1, mix(c, C.white, 0.55)); }
  screen.text('small', 'SCORE', 250, y + 5, C.dim); screen.text('big', String(session.score).padStart(4, '0'), 315, y + 4, C.white, { align: 'right', shadow: C.shadow });
  const ride = session.kind === 'passenger'; screen.text('small', ride ? 'DELIVERED' : 'FOUND', 250, y + 16, C.dim); screen.text('small', ride ? String(session.delivered) : `${session.found}/${session.items.length}`, 315, y + 16, C.green, { align: 'right' });
}
const logItems = () => (session.kind === 'passenger' ? session.items.slice(-12) : session.items);
const logName = (t) => (t.job === 'dropoff' ? `> ${t.name}` : t.name);
const cardWidth = () => 81 + Math.max(48, ...logItems().map((t) => screen.width('small', logName(t))));
function scorecard(x, y, W) {
  const items = logItems(), row = Math.min(10, Math.floor(146 / items.length)), h = 20 + row * items.length, far = x + W - 4, long = far - 15, lat = long - 24;
  screen.shadeRect(x + 3, y + 3, W, h, C.shadow, 0.45); screen.rect(x, y, W, h, C.paper); screen.rect(x, y, W, 11, hex('#b0483c')); screen.rect(x + W - 1, y, 1, h, C.paperLo); screen.rect(x, y + h - 1, W, 1, C.paperLo);
  for (let i = 5; i < W - 2; i += 8) { screen.rect(x + i, y + 1, 2, 3, C.paperLo); screen.rect(x + i, y - 2, 2, 4, C.dim); }
  screen.text('small', 'FLIGHT LOG', x + 5, y + 5, C.white); screen.text('small', 'LAT', lat, y + 5, C.paper, { align: 'right' }); screen.text('small', 'LON', long, y + 5, C.paper, { align: 'right' }); screen.text('small', 'MI', far, y + 5, C.paper, { align: 'right' });
  screen.rect(x + 13, y + 11, 1, h - 12, C.margin);
  items.forEach((t, i) => {
    const Y = y + 15 + i * row, name = logName(t), ink = t.status === 'missed' ? hex('#8c5a50') : C.pen; if (row > 6) screen.rect(x + 1, Y + 6, W - 2, 1, C.rule);
    if (t === session.target && t.status === 'open') screen.rect(x + 15, Y - 1, W - 17, 7, ms % 700 < 400 ? hex('#ffe070') : hex('#fff0a8'));
    screen.rect(x + 4, Y, 5, 5, C.pen); screen.rect(x + 5, Y + 1, 3, 3, C.white);
    if (t.status === 'missed') screen.rect(x + 15, Y + 2, screen.width('small', name) + 4, 1, C.red); // under the text, so it stays readable
    screen.text('small', name, x + 17, Y, ink); screen.text('small', latText(t.lat), lat, Y, ink, { align: 'right' }); screen.text('small', lonText(t.lon), long, Y, ink, { align: 'right' }); screen.text('small', String(miles(t)), far, Y, hex('#b0483c'), { align: 'right' });
    if (t.status === 'found') for (const [a, b] of [[4, 2], [5, 3], [6, 4], [7, 3], [8, 2], [9, 1], [10, 0], [5, 4], [6, 5], [7, 4], [8, 3], [9, 2], [10, 1]]) screen.dot(x + a, Y + b, hex('#1c9a3c'));
    if (t.status === 'missed') { for (let a = 0; a < 5; a++) { screen.dot(x + 4 + a, Y + a, C.red); screen.dot(x + 8 - a, Y + a, C.red); } }
  });
}
/** Title menu rows: each mode has its own difficulty. */
function titleRows() {
  const n = pack.sets.length, rows = MODES.map(([kind, name]) => ({
    name, value: pack.sets[levels[kind]].name, change: (d) => { levels[kind] = (levels[kind] + d + n) % n; }, go: () => startGame(kind, pack.sets[levels[kind]]),
    note: kind === 'cities' ? pack.sets[levels[kind]].blurb : kind === 'practice' ? 'NO TIMER, FOLLOW THE ARROW' : pack.sets[levels[kind]].passenger.landmarks ? 'CITIES AND LANDMARKS' : 'EVERY TRIP GETS TIGHTER',
    best: kind === 'practice' ? 0 : store.get(bestKey(kind, pack.sets[levels[kind]])),
  }));
  if (packs.length > 1) rows.push({ name: 'MAP', value: pack.name, change: (d) => void usePack(packIndex + d), note: 'CHOOSE WHERE TO FLY' });
  rows.push({ name: 'SETTINGS', go: openSettings, note: 'EFFECTS, GRID LINES AND SOUND' }); return rows;
}
function drawTitle() {
  const { width, height } = pack, fx = quality.fx, fit = (v, max) => Math.round(Math.max(0, Math.min(max, v)));
  const cam = { x: fit(heli.x + look.x - 240, width - SW), y: fit(heli.y + look.y - 122, height - SH) }, t = session.target; // the demo flies in the space beside the menu
  world.palette(fx.glints ? ms : 0, 0); world.ground(screen, cam, SH); if (fx.traffic) world.traffic(screen, cam, 1 / 60); if (fx.clouds) world.cloudShadows(screen, cam, ms);
  for (const i of session.items) if (i.status === 'found') world.flag(screen, cam, i, true);
  world.names(screen, cam, (p) => known.has(p.id));
  const g = session.glow(heli); if (g > 0) world.glow(screen, cam, t, 0.35 + g * 0.65, ms);
  drawDust(cam); world.helicopter(screen, cam, heli, fleet); drawConfetti(cam); if (fx.clouds) world.cloudTops(screen, cam, ms);
  screen.shadeRect(0, 0, SW, 64, C.shadow, 0.38); screen.shadeRect(6, 80, 158, 92, C.shadow, 0.72); screen.shadeRect(0, 176, SW, 24, C.shadow, 0.72);
  screen.text('big', 'GEO COPTER', 160, 14, chrome, { scale: 3, align: 'center', outline: OUTLINE, shadow: C.shadow });
  screen.text('big', pack.name, 160, 47, C.white, { align: 'center', outline: OUTLINE });
  const rows = titleRows();
  rows.forEach((r, i) => {
    const y = TITLE_Y + i * TITLE_ROW, on = i === menu; if (on) screen.shadeRect(9, y - 4, 152, 14, C.orange, 0.55);
    screen.text('big', r.name, 14, y, on ? C.gold : C.pale, { shadow: C.shadow }); if (r.value) screen.text('small', on ? `< ${r.value} >` : r.value, 157, y + 1, on ? C.white : C.dim, { align: 'right' });
  });
  const row = rows[menu]; screen.text('small', row.note, 14, 156, C.white); if (row.best) screen.text('small', `BEST ${row.best}`, 14, 164, C.green);
  screen.text('small', session.phase === 'verdict' ? `FOUND ${t.name}` : stage === 'fly' ? `DEMO: FLYING TO ${t.name}` : 'DEMO', 242, 166, C.gold, { align: 'center', outline: OUTLINE });
  screen.text('small', 'ARROWS OR WASD: FLY    TAB: FLIGHT LOG    P: PAUSE    M: SOUND', 160, 181, C.pale, { align: 'center' });
  screen.text('small', 'UP AND DOWN: CHOOSE    LEFT AND RIGHT: DIFFICULTY    ENTER: START', 160, 190, ms % 900 < 600 ? C.gold : C.dim, { align: 'center' });
}
/** Places to show on the results map. A long passenger run lists its most recent stops once each. */
let resFor, resItems;
function results() {
  if (resFor !== session) { resFor = session; const last = new Map(); for (const i of session.items) { last.delete(i.id); last.set(i.id, i); } resItems = session.kind === 'passenger' ? [...last.values()].slice(-12) : session.items; }
  return resItems;
}
function overviewLabels() { // tries many placement orders and keeps the one with the fewest collisions
  const k = pack.overview.scale, items = results().map((t) => ({ t, x: Math.round(t.x / k) + 2, y: Math.round(t.y / k) + 2, w: screen.width('small', t.name) }));
  const dots = items.map((i) => [i.x - 3, i.y - 3, i.x + 4, i.y + 4]), touch = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  let best, bad = Infinity;
  for (let n = 0; n < 300 && bad > 0; n++) {
    const placed = []; let miss = 0;
    for (const i of n ? shuffled(items) : items) {
      const { w } = i, m = -(w >> 1), spots = [[4, -2], [-w - 4, -2], [m, -9], [m, 5], [4, -7], [4, 3], [-w - 3, -7], [-w - 3, 3], [-6, -9], [-6, 5], [6 - w, -9], [6 - w, 5], [m, -15], [m, 11], [-6, -15], [-6, 11], [6 - w, -15], [6 - w, 11]];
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
  const list = results(), n = list.length, ride = session.kind === 'passenger', f = ride ? Math.min(1, session.delivered / 15) : session.found / n, rank = session.practice ? 'WELL FLOWN!' : f === 1 ? 'ACE PILOT!' : f >= 0.8 ? 'CAPTAIN' : f >= 0.5 ? 'NAVIGATOR' : f >= 0.25 ? 'CO-PILOT' : 'ROOKIE';
  screen.text('big', rank, 250, 6, chrome, { align: 'center', outline: OUTLINE });
  screen.text('small', ride ? `PASSENGERS DELIVERED: ${session.delivered}` : `FOUND ${session.found} OF ${n}`, 250, 18, C.pale, { align: 'center' }); if (session.practice) screen.text('small', 'READY TO TRY IT AGAINST THE CLOCK?', 250, 30, C.gold, { align: 'center' });
  else screen.text('big', `SCORE ${session.score}`, 250, 27, C.gold, { align: 'center' });
  if (!session.practice) screen.text('small', session.score > best ? 'NEW BEST SCORE!' : `BEST ${best}`, 250, 38, session.score > best && ms % 500 < 300 ? C.white : C.green, { align: 'center' });
  const cols = n > 16 ? 2 : 1, rows = Math.ceil(n / cols), rh = Math.min(10, Math.floor(116 / rows));
  list.forEach((t, i) => {
    const x = 184 + Math.floor(i / rows) * 68, y = 48 + (i % rows) * rh, ok = t.status === 'found', X = cols === 1 ? x + 22 : x;
    screen.rect(X, y, 5, 5, ok ? C.green : C.red); if (!ok) screen.rect(X + 6, y + 2, screen.width('small', t.name) + 4, 1, C.red); screen.text('small', t.name, X + 8, y, ok ? C.white : hex('#ffc0b4'));
  });
  ['PLAY AGAIN', 'FLY OVER THE ANSWERS', 'TITLE SCREEN'].forEach((s, i) => { const y = 169 + i * 10, on = i === choice; if (on) screen.rect(184, y - 2, 132, 9, C.panelHi); screen.text('small', s, 250, y, on ? C.gold : C.pale, { align: 'center' }); });
}
function drawExplore(dt) {
  const cam = drawScene(dt);
  const missed = new Set(); for (const t of results()) { world.flag(screen, cam, t, t.status === 'found'); known.add(t.id); if (t.status !== 'found' && !(t.id in pack.landmarks)) missed.add(t); }
  world.names(screen, cam, (p) => (p.landmark || known.has(p.id)) && ![...missed].some((t) => t.id === p.id)); for (const t of missed) world.name(screen, cam, t, hex('#ffa898'));
  world.helicopter(screen, cam, heli, fleet); instruments(); warning(cam);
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
window.geocopter = { get heli() { return heli; }, get session() { return session; }, get state() { return state; }, get stage() { return stage; }, get rider() { return rider; }, get known() { return known; }, quality, step: frame }; // for debugging and tests
requestAnimationFrame(tick);
(async () => {
  try { packs = globalThis.MAP_PACKS ? Object.keys(globalThis.MAP_PACKS) : await (await fetch('packs/index.json')).json(); await usePack(0); }
  catch (e) { console.error(e); document.getElementById('error').textContent = `The map could not be loaded: ${e.message}. Start the game with "npm start".`; }
})();
