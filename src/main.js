// Game flow: title, flight, results and free exploration.
import { Screen, SW, SH, HUD_H, VIEW_H, TOUCH, TALL, SAFE, hex, rgb, mix, inside } from './screen.js';
import { World, fetchPack, openPack } from './world.js';
import { Sky, lightAt, TIME } from './sky.js';
import { OUTLINE } from './sprites.js';
import { FLEET, craft, machineById } from './copters.js';
import { Hangar, clock } from './hangar.js';
import { createGarage } from './garage.js';
import { Logbook, today } from './logbook.js';
import { createPages } from './pages.js';
import { createPostcards } from './postcards.js';
import { Session, RULES, borderCheck, rubberBand, holdBack, shuffled } from './session.js';
import { PassengerSession } from './passenger.js';
import { steer, turn } from './flight.js';
import { mapFrame, latText, lonText } from './projection.js';
import { Input } from './input.js';
import { findShore, randomStart, patch, edgeAt } from './ground.js';
import { Quality, EFFECTS } from './quality.js';
import { sfx, engine, setVoice, unlock, toggleSound, soundOn } from './audio.js';

const C = Object.fromEntries(Object.entries({
  ink: '#141a30', panel: '#2a3050', panelHi: '#4c5684', panelLo: '#141830', white: '#ffffff', pale: '#c8d2ec', dim: '#8490b8', gold: '#ffd84a', orange: '#ff9434',
  red: '#f04a3c', green: '#4cd05c', paper: '#f8eeb8', paperLo: '#d8c884', rule: '#b8cce0', pen: '#2c3870', margin: '#e88a80', shadow: '#0a0c18',
}).map(([k, v]) => [k, hex(v)]));
const chrome = (f) => (f < 0.42 ? mix(C.white, hex('#ffe07a'), f / 0.42) : f < 0.5 ? hex('#8a2c1c') : mix(hex('#ff7a2c'), hex('#ffd84a'), (f - 0.5) * 2));

const canvas = document.getElementById('game');
const screen = new Screen(canvas), input = new Input(canvas), quality = new Quality();
input.onUse = unlock;
let packs = [], pack, world, state = 'loading', ms = 0, showFps = false;
let heli, look, grey = 0, warned = 0, edge, session, card = 0, pinned = false, confetti = [], menu = 0, choice = 1, geo, rider = null, goodbye = null, showGrid = true, bank = 0, wasNear = false, lastTick = 0, paused = false, best = null;
let stage = 'fly', stageTime = 0, spot = null, pace = 80, levels = { cities: 0, passenger: 0, practice: 0 }, pauseRow = 0, settings = false, settingsRow = 0, dust = [];
let known = new Set(); // cities and landmarks named so far on this flight
let visited = new Set(), note = null, cameFrom = 'title'; // places written down on this flight; the latest new page; where the logbook was opened
let site = null, rewards = [], airtime = 0; // a crash site, if there is one today; things just unlocked; seconds in the air

const store = { get: (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } } };
try { for (const e of EFFECTS) { const v = localStorage.getItem(`fx:${e}`); if (v === 'on' || v === 'off') quality.prefs[e] = v; } } catch { /* storage unavailable */ }
try { showGrid = localStorage.getItem('fx:grid') !== 'off'; } catch { /* storage unavailable */ }
const hangar = new Hangar(store), garage = createGarage({ screen, input, C, chrome, hangar, sfx });
const disk = { read: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, write: store.set }, sky = new Sky(disk);
const book = new Logbook(disk), scene = { get pack() { return pack; }, get pal() { return world.pal; }, palette: (...a) => world.palette(...a), wreck: (...a) => world.wreck(...a), helicopter: (...a) => world.helicopter(...a) };
const pages = createPages({ screen, input, C, chrome, book, hangar, sfx, radar, chosen: () => hangar.choice, scene });
function openBook() { cameFrom = state; state = 'logbook'; pages.open(); sfx.page(); }
/** Writes a place in the logbook the first time it is passed on each flight. */
function writeDown(id, name, more) { visited.add(id); if (!book.see(id, heli.craft.machine.id, today(), more)) return; note = { name, at: ms }; if (id !== session.target?.id && id !== 'wreck') sfx.page(); }
const bestKey = (kind, set, map = pack.id) => `best:${map}:${kind === 'cities' ? '' : `${kind}:`}${set.id}`;
const rack = createPostcards({ screen, input, C, chrome, sfx, stats: (id, sets) => ({ seen: book.seenOn(id), best: Math.max(0, ...sets.map((set) => store.get(bestKey('cities', { id: set }, id)))) }), pick: (i) => void travel(packs[i]) });
function openRack(message) { state = 'postcards'; rack.open(packs, pack.id, message); }
const MODES = [['cities', 'FIND CITIES'], ['passenger', 'PASSENGERS'], ['practice', 'FREE FLY']];

/** Opens a map that has been downloaded. The old one is let go of first, because two big maps may not fit in a phone's memory. */
async function unfold(box) {
  pack = world = geo = session = resFor = resItems = ovFor = ovItems = null; hangar.use(null); book.close();
  pack = await openPack(box); world = new World(pack); geo = mapFrame(pack); hangar.use(pack); book.use(pack); disk.write('map', pack.id); toTitle();
}
/** Goes to another map, or stays on this one if the other can't be downloaded. */
async function travel(id) {
  if (id === pack.id) { toTitle(); return; }
  const from = pack.id; state = 'loading'; let old = null;
  try { const box = await fetchPack(id); old = from; await unfold(box); }
  catch (e) { console.error(e); try { if (old) await unfold(await fetchPack(old)); openRack('COULD NOT GET THAT MAP. TRY AGAIN.'); } catch (worse) { stuck(worse); } }
}
function resetHeli(at = pack.start, { machine, paint } = hangar.choice) { heli = { x: at.x, y: at.y, vx: 0, vy: 0, angle: 0, alt: 1, power: 1, spin: 0, craft: craft(machine, paint), stats: machine.stats }; look = { x: 0, y: 0 }; grey = 0; confetti = []; dust = []; edge = { outside: 0 }; stage = 'fly'; rider = goodbye = null; }
function toTitle() { if (state === 'play') book.save(); note = null; state = 'title'; site = null; paused = settings = false; startDemo(); engine(0, 0); }
function takeOff() { stage = 'takeoff'; stageTime = 0; heli.alt = heli.power = 0; }
/** The demo shows off the whole fleet, apart from its secrets. */
function demoCraft() { const all = FLEET.filter((m) => !m.secret), machine = all[Math.floor(Math.random() * all.length)]; return { machine, paint: Math.floor(Math.random() * machine.paints.length) }; }
/** Now and then something has crashed out there, somewhere near the way between two places. */
function hideWreck(places) {
  site = null; if (!hangar.wreckToday()) return;
  const clear = Object.values(pack.targets).concat(Object.values(pack.landmarks)).map((t) => ({ x: t.x, y: t.y, gap: 62 })).concat({ x: heli.x, y: heli.y, gap: 160 });
  for (let n = 0; n < 400 && !site; n++) {
    const i = Math.floor(Math.random() * places.length), a = places[i], b = places[(i + 1) % places.length], q = 0.25 + Math.random() * 0.5, x = Math.round(a.x + (b.x - a.x) * q + (Math.random() - 0.5) * 90), y = Math.round(a.y + (b.y - a.y) * q + (Math.random() - 0.5) * 90), p = patch(pack, x, y);
    if (p.wet === 0 && p.inside === 1 && !clear.some((c) => Math.hypot(c.x - x, c.y - y) < c.gap)) site = { x, y };
  }
  if (!site) { const p = randomStart(pack, clear); site = { x: Math.round(p.x), y: Math.round(p.y) }; }
}
const strange = () => (site && !site.found && stage === 'fly' ? Math.max(0, 1 - Math.hypot(site.x - heli.x, site.y - heli.y) / 190) : 0);
/** The title screen plays itself: a pilot wanders from city to city behind the menu. */
function startDemo() {
  session = new Session(pack, pack.sets[Math.floor(Math.random() * pack.sets.length)], { practice: true });
  known = new Set(); resetHeli(randomStart(pack, session.items.slice(0, 1).map((t) => ({ x: t.x, y: t.y, gap: 150 }))), demoCraft()); session.begin(heli); card = 0; takeOff();
}
function flyDemo(dt) {
  if (stage !== 'fly') { if (autopilot(dt)) { if (stage === 'landing') startDemo(); else { stage = 'fly'; heli.alt = heli.power = 1; } } grey = 0; return; }
  sky.hour += (dt * 24) / TIME.demo; const t = session.target, a = Math.atan2(t.y - heli.y, t.x - heli.x) + Math.sin(ms / 1300) * 0.35, v = session.phase === 'verdict' ? 0 : 0.72;
  fly(dt, { x: Math.cos(a) * v, y: Math.sin(a) * v });
  const e = session.update(dt, heli); if (e === 'found') burst(t); else if (e === 'done') land();
}
function startGame(kind, set) {
  const passenger = kind === 'passenger'; session = passenger ? new PassengerSession(pack, set) : new Session(pack, set, { practice: kind === 'practice' });
  known = new Set(); resetHeli(randomStart(pack, (passenger ? session.pool : session.items).map((t, i) => ({ x: t.x, y: t.y, gap: i || passenger ? 45 : 150 }))));
  session.begin(heli); sky.begin(); state = 'play'; airtime = 0; rewards = []; visited = new Set(); note = null; book.totals.flights++; hideWreck(passenger ? session.pool : session.items); setVoice(heli.craft.machine.voice); card = 1; pinned = kind === 'practice'; paused = false; wasNear = false; if (passenger) hail();
  takeOff(); sfx.select();
}
/** Puts the next passenger on the ground where they are waiting. */
function hail() { session.who = Math.floor(Math.random() * 6); rider = { x: session.goal.x, y: session.goal.y, who: session.who, pose: 'wave', waiting: true }; }
function land() { stage = 'landing'; stageTime = 0; heli.downAt = undefined; spot = heli.craft.machine.floats && patch(pack, heli.x, heli.y).wet === 1 ? { x: heli.x, y: heli.y, wet: true } : findShore(pack, heli.x, heli.y); pace = Math.max(80, Math.hypot(spot.x - heli.x, spot.y - heli.y) / 4); }
/** Touch down beside a waiting passenger, or where they asked to go. */
function pullOver() {
  const { stand, job } = session.target; stage = 'stop'; stageTime = 0; pace = 80; heli.downAt = undefined;
  if (job === 'pickup') { const side = patch(pack, stand.x + 17, stand.y).wet ? -17 : 17; spot = { x: stand.x + side, y: stand.y }; } else spot = stand;
}
function finish() {
  const key = bestKey(session.kind, session.set); best = store.get(key); if (!session.practice && session.score > best) store.set(key, session.score);
  if (!session.practice) rewards.push(...hangar.record({ kind: session.kind, set: session.set.id, found: session.found, total: session.items.length, delivered: session.delivered, time: airtime, id: heli.craft.machine.id }));
  if (sky.finish(session)) rewards.unshift({ goggles: true, ...hangar.choice }); book.save(); state = 'results'; choice = book.unread ? 2 : 1; engine(0, 0); if (rewards.length) sfx.unlock(); else sfx.end();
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
      const v = Math.min(pace, 8 + d * 2.2), k = 1 - Math.exp(-dt * 6); heli.vx += ((dx / d) * v - heli.vx) * k; heli.vy += ((dy / d) * v - heli.vy) * k;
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
  if (heli.alt < 0.55 && heli.power > 0.45 && heli.craft.machine.rotor.n && Math.random() < dt * 70) { // rotor wash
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
  for (const p of world.places) if (Math.hypot(p.x - heli.x, p.y - heli.y) < RULES.reveal) { known.add(p.id); if (state !== 'title' && !visited.has(p.id)) writeDown(p.id, p.name); }
  if (state === 'play') { book.totals.seconds += dt; book.totals.miles += (Math.hypot(heli.vx, heli.vy) * dt * pack.metersPerPixel) / 1609; }
  if (site && !site.found && state === 'play' && Math.hypot(site.x - heli.x, site.y - heli.y) < RULES.reveal) { site.found = ms; sfx.visitor(); rewards.push(...hangar.foundWreck()); writeDown('wreck', 'UNEXPLAINED', { x: site.x, y: site.y }); }
  if (state === 'play' && Math.random() < dt * 3 * strange()) sfx.static();
  holdBack(heli, pack.band ??= rubberBand(pack.outline)); edge = edgeAt(pack, heli.x, heli.y);
  grey = Math.max(0, Math.min(1, grey + (edge.away ? dt : -dt) * 3));
  if (edge.away && state !== 'title' && ms - warned > 900) { sfx.warn(); warned = ms; }
  const l = 1 - Math.exp(-dt * 2.2); look.x += (heli.vx * 0.34 - look.x) * l; look.y += (heli.vy * 0.22 - look.y) * l;
  hum(1, Math.hypot(heli.vx, heli.vy) / (RULES.speed * heli.stats.speed), bank);
}
/** Keeps the helicopter in the part of the map that the flight log leaves free. */
const view = () => world.camera(Math.round(heli.x) + Math.round(look.x + (TALL ? 0 : (card * cardWidth()) / 2)), Math.round(heli.y) + Math.round(look.y - (TALL ? (card * (cardTop() + cardHeight())) / 2 : 0)));
const heliOnScreen = () => { const c = view(); return { x: heli.x - c.x, y: heli.y - c.y }; };

// ---- Layout -------------------------------------------------------------------
const midX = () => (SAFE.l + SW - SAFE.r) >> 1;
/** On-screen buttons for touch, in the top left corner. */
const BUTTON = 23, buttonY = (i) => SAFE.t + 3 + i * (BUTTON + 3);
const buttonAt = (p) => (TOUCH && p && p.x < SAFE.l + BUTTON + 6 ? [0, 1].findIndex((i) => p.y >= buttonY(i) - 2 && p.y < buttonY(i) + BUTTON + 1) : -1);
/** Wide phones have room for the menu beside the title. */
function titleLayout() {
  const n = titleRows().length;
  if (TALL) { const row = 21, w = Math.min(SW - 16, 200), h = 28 + n * row, y = SH - SAFE.b - 28 - h; return { x: (SW - w) >> 1, w, y, h, row, freeX: SW >> 1, freeY: (100 + SAFE.t + y) >> 1, head: 98 + SAFE.t, demoY: y - 10 }; }
  const x = 6 + SAFE.l, w = 158, bottom = SH - SAFE.b, wide = TOUCH && SW - SAFE.l - SAFE.r >= 420, row = TOUCH ? Math.min(22, Math.floor((bottom - (wide ? 64 : 122)) / n)) : Math.min(15, Math.floor(90 / n)), h = 28 + n * row, y = wide ? Math.max(6 + SAFE.t, (bottom - 24 - h) >> 1) : TOUCH ? 66 + Math.max(0, (bottom - 94 - h) >> 1) : 172 - h;
  return { x, w, y, h, row, freeX: (x + w + SW - SAFE.r) >> 1, freeY: (bottom + 44) >> 1, head: 64, demoY: bottom - 34, wide };
}
const pauseLayout = () => { const row = TOUCH ? 21 : 14; return { row, y: Math.round(VIEW_H * (TALL ? 0.62 : 0.47)) - (TOUCH ? 8 : 0) }; };
const settingsLayout = () => { const row = TOUCH ? 17 : 13, h = 43 + SETTINGS.length * row; return { row, h, x: midX() - 104, y: ((SH - h) >> 1) + 1 }; };
/** Where the results map, the list of places and the four choices go. */
function resultsLayout(n) {
  if (TALL) {
    const bh = 18, by = SH - SAFE.b - 2 * bh - 2, top = SAFE.t + 248, room = by - 5 - top, cols = [1, 2, 3].find((c) => Math.ceil(n / c) * 8 <= room) ?? 3, rows = Math.ceil(n / cols), gap = cols === 3 ? Math.floor((SW - 8) / 3) : 94;
    return { mx: (SW - 180) >> 1, my: SAFE.t, hx: SW >> 1, hy: SAFE.t + 200, top, cols, rows, rh: Math.min(10, Math.floor(room / rows)), gap, lx: cols === 1 ? (SW >> 1) - 32 : (SW - cols * gap + 6) >> 1, spots: [0, 1, 2, 3].map((i) => [(SW >> 1) + (i % 2 ? 1 : -105), by + (i >> 1) * bh, 104, bh - 2]) };
  }
  const cols = n > 16 ? 2 : 1, rows = Math.ceil(n / cols), wide = TOUCH && SW - SAFE.l - SAFE.r >= 426, ox = SAFE.l + ((SW - SAFE.l - SAFE.r - (wide ? 426 : 320)) >> 1), oy = Math.max(0, (SH - SAFE.b - 200) >> 1);
  return { mx: ox, my: oy, hx: ox + 250, hy: oy, top: oy + 48, cols, rows, rh: Math.min(10, Math.floor((wide ? 148 : 108) / rows)), gap: 69, lx: ox + (cols === 1 ? 206 : 181), spots: [0, 1, 2, 3].map((i) => (wide ? [ox + 324, oy + 52 + i * 26, 100, 24] : [ox + 184, oy + 159 + i * 10, 132, 9])) };
}

function update(dt) {
  input.poll();
  if (input.take('sound')) toggleSound();
  if (input.take('fps')) showFps = !showFps;
  if (state === 'garage') { if (garage.update(dt)) toTitle(); return; }
  if (state === 'logbook') { if (pages.update()) state = cameFrom; return; }
  if (state === 'postcards') { if (rack.update(dt)) toTitle(); return; }
  if (rewards.length && (state === 'title' || state === 'results')) { if (input.take('go') || input.take('pause') || input.click) { rewards.shift(); if (rewards.length) sfx.unlock(); else sfx.tick(); } return; }
  if (state === 'title') flyDemo(dt);
  if (settings) { updateSettings(); return; }
  if (state === 'title') {
    const rows = titleRows(), side = input.take('right') - input.take('left'); menu = move(menu, rows.length);
    const L = titleLayout(), i = clicked(L.y + 15 - Math.ceil(L.row / 2), L.row, rows.length, L.x + 79, 79 + (L.w - 158)); if (i >= 0) menu = i;
    const row = rows[menu], cycle = side || (i >= 0 && input.click.x > L.x + L.w * 0.63 && row.change ? 1 : 0); // tapping the level changes it
    if (cycle && row.change) { sfx.tick(); row.change(cycle); } else if (input.take('go') || i >= 0) row.go?.();
  } else if (state === 'play') {
    const button = paused ? -1 : buttonAt(input.click), bar = input.click && input.click.y >= VIEW_H, corner = bar && input.click.x < SAFE.l + 28;
    if (input.click?.steers && (button >= 0 || (bar && TOUCH))) input.pointer = null; // not a place to fly to
    if (input.take('pause') || button === 0 || (corner && !paused)) { paused = !paused; pauseRow = 0; if (paused) { engine(0, 0); return; } }
    if (paused) {
      const L = pauseLayout(); pauseRow = move(pauseRow, 3); const i = clicked(L.y, L.row, 3), pick = i >= 0 ? i : input.take('go') ? pauseRow : -1;
      if (pick === 0) paused = false; else if (pick === 1) openSettings(); else if (pick === 2) toTitle(); return;
    }
    if (input.take('card') || button === 1) pinned = !pinned;
    const t = session.target; let e = null;
    if (stage === 'fly') {
      if (session.phase !== 'verdict' || !session.items.every((i) => i.status !== 'open')) airtime += dt;
      fly(dt, input.direction(heliOnScreen()));
      if (session.practice && (input.take('go') || bar) && session.skip(heli)) sfx.tick();
      else e = session.update(dt, heli);
    } else if (autopilot(dt) || (stage === 'landing' && input.take('go'))) { if (stage === 'landing') { finish(); return; } if (stage === 'stop') nextTrip(); stage = 'fly'; heli.alt = heli.power = 1; }
    sky.update(dt, session); if (e === 'found') book.totals.found++;
    if (e === 'arrived') { if (t.job === 'dropoff') { burst(t); book.totals.delivered++; } pullOver(); } else if (e === 'found') { sfx.found(); burst(t); } else if (e === 'missed') sfx.missed(); else if (e === 'done') land();
    const near = session.glow(heli) > 0; if (near && !wasNear) sfx.near(); wasNear = near;
    if (stage === 'fly' && !session.practice && session.phase === 'fly' && session.left < 5 && Math.ceil(session.left) !== lastTick) { lastTick = Math.ceil(session.left); sfx.tick(); }
    const open = stage !== 'landing' && (pinned || session.phase === 'verdict' || (session.index === 0 && session.phase === 'brief'));
    card = Math.max(0, Math.min(1, card + (open ? dt : -dt) * 4));
  } else if (state === 'results') {
    choice = move(choice, 4); const d = TALL ? input.take('right') - input.take('left') : 0; if (d) { choice ^= 1; sfx.tick(); }
    let pick = input.take('go') ? choice : -1;
    if (input.click) { const i = resultsLayout(results().length).spots.findIndex((box) => inside(input.click, box)); if (i >= 0) pick = i; }
    if (pick === 0) { startGame(session.kind, session.set); } else if (pick === 1) { resetHeli(heli); card = 0; state = 'explore'; sfx.select(); } else if (pick === 2) { choice = 1; openBook(); } else if (pick === 3 || input.take('pause')) toTitle();
  } else if (state === 'explore') {
    card = 0; fly(dt, input.direction(heliOnScreen()));
    if (input.take('pause') || input.take('go') || (input.click && input.click.y >= VIEW_H)) { state = 'results'; engine(0, 0); }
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
function clicked(top, height, n, cx = midX(), half = 96) { if (!input.click || Math.abs(input.click.x - cx) > half) return -1; const i = Math.floor((input.click.y - top + 3) / height); return i >= 0 && i < n ? i : -1; }
const SETTINGS = [
  { name: 'SKY', value: () => sky.choice.name, change: (d) => sky.change(d), note: () => sky.choice.note },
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
  settingsRow = move(settingsRow, SETTINGS.length); const L = settingsLayout(), i = clicked(L.y + 28, L.row, SETTINGS.length); if (i >= 0) settingsRow = i;
  const side = input.take('right') - input.take('left'), go = input.take('go') || i >= 0, row = SETTINGS[settingsRow];
  if (input.take('pause') || (go && !row.change)) { settings = false; sfx.tick(); } else if (row.change && (side || go)) { row.change(side || 1); sfx.tick(); }
}
function drawSettings() {
  const L = settingsLayout(), mid = L.x + 104; screen.shadeRect(0, 0, SW, SH, C.shadow, 0.35); screen.panel(L.x, L.y, 208, L.h, C.panel, C.panelHi, C.panelLo);
  screen.text('big', 'SETTINGS', mid, L.y + 8, chrome, { align: 'center', outline: OUTLINE });
  SETTINGS.forEach((r, i) => {
    const y = L.y + 28 + i * L.row, on = i === settingsRow, c = on ? C.gold : C.pale; if (on) screen.rect(L.x + 6, y - 3, 196, 11, C.panelHi);
    if (r.value) { screen.text('small', r.name, L.x + 14, y, c); screen.text('small', on || TOUCH ? `< ${r.value()} >` : r.value(), L.x + 194, y, on ? C.white : C.pale, { align: 'right' }); } else screen.text('small', r.name, mid, y, c, { align: 'center' });
  });
  screen.text('small', SETTINGS[settingsRow].note?.() ?? 'AUTO HIDES EFFECTS ONLY IF THE GAME SLOWS DOWN', mid, L.y + L.h - 11, C.dim, { align: 'center' });
}
function burst(t) {
  const cs = [C.gold, C.green, C.white, C.orange, hex('#5cc8f0')];
  for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 70; confetti.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.6 + Math.random() * 0.8, c: cs[i % 5] }); }
}

// ---- Drawing ------------------------------------------------------------------
function drawScene(dt, light = sky.light) {
  const cam = view(), fx = quality.fx;
  world.palette(fx.glints ? ms : 0, grey, light); world.ground(screen, cam);
  if (fx.clouds) world.cloudShadows(screen, cam, ms);
  world.beam(screen, cam, heli); if (fx.traffic) world.traffic(screen, cam, paused ? 0 : dt);
  if (showGrid) world.grid(screen, cam);
  world.labels(screen, cam); if (light?.goggles) screen.goggles(0, 0, SW, VIEW_H, ms); // the helicopter and the names stay in colour, so nobody gets lost
  return cam;
}
function drawPlay(dt) {
  const cam = drawScene(dt), t = session.target, g = session.glow(heli), ride = session.kind === 'passenger';
  if (!ride) for (const i of session.items) if (i.status === 'found') world.flag(screen, cam, i, true);
  if (g > 0) world.glow(screen, cam, session.goal, 0.35 + g * 0.65, ms);
  const justFound = session.phase === 'verdict' && t.status === 'found';
  if (site) { world.wreck(screen, cam, site, ms, craft(machineById('saucer'))); if (site.found) world.name(screen, cam, { name: 'CRASHED UFO', x: site.x, y: site.y, tag: [0, 16] }, hex('#8cffa0')); }
  drawDust(cam); world.names(screen, cam, (p) => (known.has(p.id) || (session.practice && p.landmark)) && !(justFound && p.id === t.id));
  for (const p of [goodbye, rider]) if (p) world.person(screen, cam, p, ms);
  world.helicopter(screen, cam, heli, ms);
  if (justFound) world.name(screen, cam, { ...t, tag: [0, 19] }, C.gold); // clear of the helicopter
  drawConfetti(cam);
  if (quality.fx.clouds) world.cloudTops(screen, cam, ms);
  if (session.practice && stage === 'fly' && session.phase !== 'verdict' && !edge.away) { // point the way to the next city
    const a = Math.atan2(t.y - heli.y, t.x - heli.x), d = Math.hypot(t.x - heli.x, t.y - heli.y), q = 29 + Math.sin(ms / 160) * 2;
    if (d > 44) arrow(Math.round(heli.x) - cam.x + Math.cos(a) * q, Math.round(heli.y) - cam.y + Math.sin(a) * q, a, hex('#5ce0f4'));
  }
  if (stage === 'stop' && stageTime > 0.7) {
    if (t.job === 'pickup') world.bubble(screen, cam, rider ?? heli, 'PLEASE TAKE ME TO', session.upcoming.name); else if (rider && rider.pose === 'wave') world.bubble(screen, cam, rider, 'THANK YOU!');
  }
  instruments(); if (sky.choice.id === 'full') sundial();
  const W = cardWidth(); if (card > 0) scorecard(SW - Math.round((W + (TALL ? (SW - W) >> 1 : 4 + SAFE.r)) * card * (2 - card)), cardTop(), W);
  const cx = card > 0.5 && !TALL ? (SAFE.l + SW - SAFE.r - W - 4) >> 1 : midX();
  if (stage === 'stop') banner(cx, t.job === 'pickup' ? `PICKED UP! +${t.points}` : `DELIVERED! +${t.points}`, t.name, C.green);
  if (session.phase === 'brief') banner(cx, session.practice ? 'NEXT CITY' : ride ? (session.carrying ? 'TAKE YOUR PASSENGER TO' : 'PICK UP A PASSENGER AT') : 'FLY TO', t.name, C.gold);
  if (stage === 'landing') banner(midX(), session.practice ? 'PRACTICE COMPLETE' : 'FLIGHT COMPLETE', ride ? `DELIVERED ${session.delivered}` : `FOUND ${session.found} OF ${session.items.length}`, C.gold);
  if (session.phase === 'verdict') banner(cx, t.status === 'found' ? (session.practice ? 'FOUND!' : `FOUND! +${t.points}`) : "TIME'S UP - MISSED", t.name, t.status === 'found' ? C.green : C.red);
  if (site?.found && ms - site.found < 4200) banner(cx, 'THE COMPASS IS SPINNING...', 'CRASHED UFO FOUND!', hex('#8cffa0'), session.phase === 'fly' || edge.away ? 0 : 28);
  newPage(); if (stage === 'fly') warning(cam, cx); hud(); if (TOUCH) buttons();
  if (paused) { const L = pauseLayout(), mid = midX(); screen.shadeRect(0, 0, SW, VIEW_H, C.shadow, 0.55); screen.text('big', 'PAUSED', mid, L.y - 30, chrome, { scale: 2, align: 'center', outline: OUTLINE }); ['RESUME', 'SETTINGS', 'QUIT TO TITLE'].forEach((n, i) => { const on = i === pauseRow; if (on || TOUCH) screen.rect(mid - 60, L.y - 3 - (TOUCH ? 3 : 0) + i * L.row, 120, TOUCH ? 17 : 11, on ? C.panelHi : C.panel); screen.text('small', n, mid, L.y + i * L.row, on ? C.gold : C.white, { align: 'center' }); }); }
}
function drawDust(cam) { for (const p of dust) { const y = Math.round(p.y) - cam.y; if (y < VIEW_H) for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) screen.blend(Math.round(p.x) - cam.x + i, y + j, stage === 'landing' && spot?.wet ? hex('#d4f0ff') : hex('#f4e6ba'), Math.min(0.75, p.life * 1.8)); } }
function drawConfetti(cam) { for (const p of confetti) { const y = Math.round(p.y) - cam.y; if (y < VIEW_H) screen.dot(Math.round(p.x) - cam.x, y, p.c); } }
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], miles = (t) => Math.round((Math.hypot(t.x - heli.x, t.y - heli.y) * pack.metersPerPixel) / 1609);
/** Position readout and helicopter name, joined by compass and speed while moving. */
function instruments() {
  const [lon, lat] = geo.toLL(heli.x, heli.y), at = `${latText(lat)} ${lonText(lon)}`, v = Math.hypot(heli.vx, heli.vy), moving = v > 6, who = heli.craft.machine.name, odd = strange(), long = screen.width('small', who), w = moving ? Math.max(76, 31 + long) : Math.max(48, 4 + long), h = moving ? 34 : 17, y = VIEW_H - h - 2, l = SAFE.l;
  screen.shadeRect(2 + l, y, w, h, C.shadow, 0.68);
  if (!moving) { screen.text('small', who, 4 + l, y + 2, C.orange); screen.text('small', at, 4 + l, y + 10, C.white); return; }
  const a = Math.atan2(heli.vx, -heli.vy) + (odd ? odd * 5 * Math.sin(ms / 210 + 2 * Math.sin(ms / 570)) : 0), cx = 14 + l, cy = y + 17;
  screen.text('small', who, 29 + l, y + 3, C.orange);
  for (let i = 0; i < 40; i++) { const q = (i / 40) * Math.PI * 2; screen.dot(cx + Math.round(Math.cos(q) * 10), cy + Math.round(Math.sin(q) * 10), i % 10 === 0 ? C.white : C.dim); }
  screen.rect(cx, cy - 10, 1, 3, C.red);
  for (let r = -4; r <= 7; r++) { const x = cx + Math.round(Math.sin(a) * r), Y = cy - Math.round(Math.cos(a) * r); screen.dot(x, Y, r > 0 ? C.gold : C.pale); if (r > 0 && r < 4) { screen.dot(x + Math.round(Math.cos(a)), Y + Math.round(Math.sin(a)), C.gold); screen.dot(x - Math.round(Math.cos(a)), Y - Math.round(Math.sin(a)), C.gold); } }
  const deg = Math.round((((a * 180) / Math.PI) % 360) + 360) % 360;
  screen.text('small', `${Math.round((v / RULES.speed) * 150)} MPH`, 29 + l, y + 11, C.gold); screen.text('small', `${POINTS[Math.round(deg / 45) % 8]} ${String(deg).padStart(3, '0')}`, 29 + l, y + 19, C.white); screen.text('small', at, 29 + l, y + 27, C.pale);
}
/** A little picture of the sky: the sun or the moon crossing over the hills, in place of a clock. */
function sundial() {
  const w = 34, h = 15, x = SW - SAFE.r - w - 4, y = VIEW_H - h - 4, L = lightAt(sky.hour), high = rgb(...L.high.map(Math.round)), low = rgb(...L.low.map(Math.round)), hour = sky.hour % 24, up = hour > 6 && hour < 20, dark = 1 - Math.min(1, L.base[1] * 1.9), t = up ? (hour - 6) / 14 : ((hour + 4) % 24) / 10;
  screen.rect(x - 2, y - 2, w + 4, h + 4, OUTLINE); screen.rect(x - 1, y - 1, w + 2, h + 2, C.dim); for (let j = 0; j < h; j++) screen.rect(x, y + j, w, 1, mix(high, low, j / (h - 1)));
  if (dark > 0) for (const [i, j] of [[4, 3], [9, 7], [13, 2], [18, 5], [23, 2], [27, 6], [31, 3]]) screen.blend(x + i, y + j, C.white, dark * (ms % 1700 < 200 + i * 40 ? 0.5 : 0.95));
  const cx = x + Math.round(3 + t * (w - 7)), cy = y + Math.round(13 - Math.sin(t * Math.PI) * 9.5), ball = up ? mix(hex('#ff8a3c'), hex('#ffe86a'), Math.sin(t * Math.PI)) : hex('#eef2ff'), inBox = (i, j) => i >= x && i < x + w && j >= y && j < y + h;
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j); if (!inBox(cx + i, cy + j)) continue; if (d < 2.6) { if (up || Math.hypot(i - 1.4, j + 0.9) > 2) screen.dot(cx + i, cy + j, ball); } else if (d < 4.4) screen.blend(cx + i, cy + j, ball, up ? 0.35 : 0.15); }
  const land = mix(hex('#0c1428'), hex('#2f7a3c'), Math.min(1, L.base[1])); for (let i = 0; i < w; i++) { const r = Math.round(2.6 + 1.3 * Math.sin(i / 4.1) + 0.8 * Math.sin(i / 1.9 + 2)); screen.rect(x + i, y + h - r, 1, r, land); }
  if (L.bulbs > 0.2) for (const i of [7, 15, 16, 24, 28]) screen.dot(x + i, y + h - 1, C.gold);
}
/** Says that the logbook has a new page, for a few seconds. */
function newPage() {
  if (!note || ms - note.at > 3200) return;
  const s = `NEW PAGE: ${note.name}`, w = screen.width('small', s) + 19, t = Math.min(1, (ms - note.at) / 180, (3200 - ms + note.at) / 180), x = SW - SAFE.r - Math.round((w + 3) * Math.max(0, t)), y = VIEW_H - (state === 'play' && sky.choice.id === 'full' ? 35 : 14);
  screen.shadeRect(x, y, w, 12, C.shadow, 0.75); screen.rect(x + 3, y + 2, 9, 7, C.paper); screen.rect(x + 7, y + 2, 1, 7, C.paperLo); screen.rect(x + 3, y + 9, 9, 1, hex('#b0483c')); screen.text('small', s, x + 15, y + 3, C.gold);
}
function banner(cx, small, big, color, down = 0) {
  const w = Math.max(screen.width('big', big), screen.width('small', small)) + 16, x = cx - (w >> 1), y = 12 + SAFE.t + down;
  screen.shadeRect(x, y, w, 23, C.shadow, 0.72); screen.rect(x, y, w, 1, color); screen.rect(x, y + 22, w, 1, color);
  screen.text('small', small, cx, y + 3, C.white, { align: 'center' }); screen.text('big', big, cx, y + 11, color, { align: 'center', shadow: C.shadow });
}
function warning(cam, cx = midX()) {
  if (!edge.away) return;
  const on = ms % 600 < 420, y = state === 'play' && session.phase !== 'fly' ? 40 + SAFE.t : 14 + SAFE.t, lines = card > 0.5 || SW < 260 ? ['YOU ARE LEAVING', `THE ${pack.regionNoun}`] : [`YOU ARE LEAVING THE ${pack.regionNoun}`];
  const w = Math.max(...lines.map((l) => screen.width('big', l))) + 10; screen.rect(cx - (w >> 1), y, w, 3 + lines.length * 10, on ? C.red : hex('#7a1c20'));
  lines.forEach((l, n) => screen.text('big', l, cx, y + 3 + n * 10, C.white, { align: 'center', shadow: C.shadow }));
  const x = Math.round(heli.x) - cam.x, hy = Math.round(heli.y) - cam.y, a = Math.atan2(edge.y - heli.y, edge.x - heli.x), r = 30 + Math.sin(ms / 110) * 4;
  arrow(x + Math.cos(a) * r, hy + Math.sin(a) * r, a);
}
function arrow(cx, cy, a, color = C.gold) {
  const co = Math.cos(a), si = Math.sin(a), inside = (x, y, g) => { const u = x * co + y * si, v = Math.abs(-x * si + y * co); return (u > -1 - g && u < 10 + g && v < 7.5 * (1 - (u + 1) / 11) + g) || (u > -9 - g && u <= 0 && v < 2.6 + g); };
  for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) { const X = Math.round(cx) + x, Y = Math.round(cy) + y; if (Y >= VIEW_H) continue; if (inside(x, y, 0)) screen.dot(X, Y, color); else if (inside(x, y, 1.3)) screen.dot(X, Y, OUTLINE); }
}
function radar(x, y, at = heli) { // tiny silhouette showing where in the region you are
  const w = 22, h = 22, k = Math.max(pack.width / w, pack.height / h), ox = (w - pack.width / k) / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = Math.floor((i + 0.5 - ox) * k), Y = Math.floor((j + 0.5) * k), out = X < 0 || X >= pack.width || borderMask(X, Y); screen.dot(x + i, y + j, out ? C.panelLo : hex('#4a9a54')); }
  if (ms % 500 < 340) screen.rect(x + Math.round(ox + at.x / k) - 1, y + Math.round(at.y / k) - 1, 2, 2, C.white);
}
let maskCache = new Map(), maskPack;
function borderMask(x, y) {
  if (maskPack !== pack) { maskCache = new Map(); maskPack = pack; }
  const k = y * pack.width + x; if (!maskCache.has(k)) maskCache.set(k, borderCheck(pack.outline, x, y).outside > 0); return maskCache.get(k);
}
function hud() {
  if (TALL) { tallHud(); return; }
  const y = VIEW_H, l = SAFE.l, end = SW - SAFE.r - 5, side = end - 65; statusBar();
  const t = session.target, f = session.left / session.limit, low = f < 0.25 && session.phase === 'fly';
  if (stage === 'landing') { screen.text('big', 'LANDING', 31 + l, y + (session.practice ? 9 : 4), C.gold, { shadow: C.shadow }); }
  else screen.text('small', orders(), 31 + l, y + 5, C.dim);
  if (stage !== 'landing') screen.text('big', t.name, 58 + l, y + 4, C.gold, { shadow: C.shadow });
  if (session.practice) {
    if (stage !== 'landing') {
      screen.text('small', bearing(t), 31 + l, y + 16, C.white); screen.text('small', TOUCH ? 'TAP HERE: SKIP TO NEXT CITY' : 'ENTER: SKIP TO NEXT CITY', end - 77, y + 16, C.dim, { align: 'right' });
    }
    screen.text('small', 'FREE FLY', end, y + 5, C.pale, { align: 'right' }); screen.text('small', `FOUND ${session.found}/${session.items.length}`, end, y + 16, C.green, { align: 'right' }); return;
  }
  timeBar(30 + l, y + 14, side - 38 - l, f, low);
  screen.text('small', 'SCORE', side, y + 5, C.dim); screen.text('big', String(session.score).padStart(4, '0'), end, y + 4, C.white, { align: 'right', shadow: C.shadow });
  const ride = session.kind === 'passenger'; screen.text('small', ride ? 'DELIVERED' : 'FOUND', side, y + 16, C.dim); screen.text('small', ride ? String(session.delivered) : `${session.found}/${session.items.length}`, end, y + 16, C.green, { align: 'right' });
}
function statusBar() { screen.panel(0, VIEW_H, SW, HUD_H, C.panel, C.panelHi, C.panelLo); screen.rect(2 + SAFE.l, VIEW_H + 2, 24, 22, C.panelLo); radar(3 + SAFE.l, VIEW_H + 2); }
const orders = () => (session.practice ? 'NEXT' : session.kind === 'passenger' ? (session.carrying ? 'TO' : 'PICKUP') : 'FLY TO');
const bearing = (t) => `${miles(t)} MILES ${['EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST', 'NORTH', 'NORTHEAST'][Math.round(Math.atan2(t.y - heli.y, t.x - heli.x) / (Math.PI / 4) + 8) % 8]}`;
function timeBar(x, y, w, f, low) {
  const n = Math.floor((w - 4) / 4), lit = Math.ceil(f * n), col = f > 0.5 ? C.green : f > 0.25 ? C.gold : C.red; screen.rect(x, y, n * 4 + 4, 9, C.shadow);
  for (let i = 0; i < n; i++) { const c = i >= lit ? hex('#20264a') : low && ms % 300 < 130 ? C.white : col; screen.rect(x + 2 + i * 4, y + 2, 3, 5, c); if (i < lit) screen.rect(x + 2 + i * 4, y + 2, 3, 1, mix(c, C.white, 0.55)); }
}
/** The status bar on an upright phone: taller and narrower, with the same facts. */
function tallHud() {
  const y = VIEW_H, end = SW - 5, t = session.target, f = session.left / session.limit, landing = stage === 'landing', ride = session.kind === 'passenger'; statusBar();
  if (!landing) screen.text('small', orders(), 31, y + 4, C.dim); screen.text('big', landing ? 'LANDING' : t.name, 31, y + 12, C.gold, { shadow: C.shadow });
  const tally = ride ? `DELIVERED ${session.delivered}` : `FOUND ${session.found}/${session.items.length}`;
  if (session.practice) {
    screen.text('small', 'FREE FLY', end, y + 4, C.pale, { align: 'right' }); screen.text('small', tally, end, y + 26, C.green, { align: 'right' }); if (landing) return;
    screen.text('small', bearing(t), 31, y + 26, C.white); screen.panel(end - 37, y + 11, 38, 11, C.panelHi, C.dim, C.panelLo); screen.text('small', 'SKIP >', end - 18, y + 14, C.white, { align: 'center' }); return;
  }
  screen.text('small', 'SCORE', end, y + 4, C.dim, { align: 'right' }); screen.text('big', String(session.score).padStart(4, '0'), end, y + 12, C.white, { align: 'right', shadow: C.shadow });
  timeBar(3, y + 25, SW - 14 - screen.width('small', tally), f, f < 0.25 && session.phase === 'fly'); screen.text('small', tally, end, y + 27, C.green, { align: 'right' });
}
/** Pause and flight log buttons for fingers. */
function buttons() {
  const x = SAFE.l + 3; for (const i of [0, 1]) { const y = buttonY(i), on = i === 1 && pinned; screen.shadeRect(x, y, BUTTON, BUTTON, on ? C.gold : C.shadow, on ? 0.5 : 0.62); }
  for (const i of [0, 7]) screen.rect(x + 7 + i, buttonY(0) + 6, 3, 11, C.white);
  for (const j of [0, 5, 10]) { screen.rect(x + 5, buttonY(1) + 6 + j, 2, 2, C.gold); screen.rect(x + 9, buttonY(1) + 6 + j, 9, 2, C.white); }
}
const logItems = () => (session.kind === 'passenger' ? session.items.slice(-12) : session.items);
const logName = (t) => (t.job === 'dropoff' ? `> ${t.name}` : t.name);
const cardWidth = () => 81 + Math.max(48, ...logItems().map((t) => screen.width('small', logName(t))));
const logRow = () => Math.min(10, Math.floor(146 / logItems().length)), cardHeight = () => 20 + logRow() * logItems().length, cardTop = () => SAFE.t + (TALL ? 41 : 4);
function scorecard(x, y, W) {
  const items = logItems(), row = logRow(), h = cardHeight(), far = x + W - 4, long = far - 15, lat = long - 24;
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
  if (packs.length > 1) rows.push({ name: pack.regionNoun, value: pack.name, go: () => { sfx.page(); openRack(); }, note: 'PICK A POSTCARD AND GO THERE' });
  rows.push({ name: 'GARAGE', go: () => { state = 'garage'; garage.open(); sfx.select(); }, note: `${hangar.owned} OF ${FLEET.length} HELICOPTERS UNLOCKED`, value: null });
  rows.push({ name: 'LOGBOOK', go: openBook, note: book.unread ? `${book.unread} NEW PAGE${book.unread > 1 ? 'S' : ''} TO READ` : `${book.count} OF ${book.places.length} PLACES SEEN`, value: null, tag: book.unread ? `${book.unread} NEW` : '' });
  rows.push({ name: 'SETTINGS', go: openSettings, note: 'SKY, EFFECTS, GRID LINES, SOUND' }); return rows;
}
function drawTitle() {
  const { width, height } = pack, fx = quality.fx, fit = (v, max) => Math.round(Math.max(0, Math.min(max, v)));
  const L = titleLayout(), cam = { x: fit(heli.x + look.x - L.freeX + (TALL ? 0 : 2), width - SW), y: fit(heli.y + look.y - L.freeY, height - SH) }, t = session.target; // the demo flies in the space beside the menu
  world.palette(fx.glints ? ms : 0, 0, sky.light); world.ground(screen, cam, SH); if (fx.clouds) world.cloudShadows(screen, cam, ms); world.beam(screen, cam, heli); if (fx.traffic) world.traffic(screen, cam, 1 / 60); if (sky.light.goggles) screen.goggles(0, 0, SW, SH, ms);
  for (const i of session.items) if (i.status === 'found') world.flag(screen, cam, i, true);
  world.names(screen, cam, (p) => known.has(p.id));
  const g = session.glow(heli); if (g > 0) world.glow(screen, cam, t, 0.35 + g * 0.65, ms);
  drawDust(cam); world.helicopter(screen, cam, heli, ms); drawConfetti(cam); if (fx.clouds) world.cloudTops(screen, cam, ms);
  const mid = midX(), top = SAFE.t, end = SH - SAFE.b;
  screen.shadeRect(0, 0, SW, L.head, C.shadow, 0.38); screen.shadeRect(L.x, L.y, L.w, L.h, C.shadow, 0.72); screen.shadeRect(0, end - 24, SW, SH - end + 24, C.shadow, 0.72);
  if (TALL) ['GEO', 'COPTER'].forEach((s, i) => screen.text('big', s, mid, top + 10 + i * 34, chrome, { scale: 4, align: 'center', outline: OUTLINE, shadow: C.shadow }));
  else screen.text('big', 'GEO COPTER', L.wide ? L.freeX : mid, 14, chrome, { scale: 3, align: 'center', outline: OUTLINE, shadow: C.shadow });
  screen.text('big', pack.name, L.wide ? L.freeX : mid, TALL ? top + 82 : 47, C.white, { align: 'center', outline: OUTLINE });
  const rows = titleRows();
  rows.forEach((r, i) => {
    const y = L.y + 8 + i * L.row, on = i === menu, bar = Math.min(13, L.row - 1 + (L.row % 2)); if (on) screen.shadeRect(L.x + 3, y - ((bar - 7) >> 1), L.w - 6, bar, C.orange, 0.55); // an odd height, so the same room is left above and below the letters
    screen.text('big', r.name, L.x + 8, y, on ? C.gold : C.pale, { shadow: C.shadow }); if (r.value) screen.text('small', r.change && (on || TOUCH) ? `< ${r.value} >` : r.value, L.x + L.w - 7, y + 1, on ? C.white : TOUCH ? C.pale : C.dim, { align: 'right' });
    else if (r.tag) screen.text('small', r.tag, L.x + L.w - 7, y + 1, ms % 900 < 600 ? C.gold : C.pale, { align: 'right' });
  });
  const row = rows[menu]; screen.text('small', row.note, L.x + 8, L.y + L.h - 16, C.white); if (row.best) screen.text('small', `BEST ${row.best}`, L.x + 8, L.y + L.h - 8, C.green);
  screen.text('small', session.phase === 'verdict' ? `FOUND ${t.name}` : stage === 'fly' ? `DEMO: FLYING TO ${t.name}` : 'DEMO', L.freeX, L.demoY, C.gold, { align: 'center', outline: OUTLINE });
  screen.text('small', TOUCH ? 'IN THE AIR, HOLD A FINGER WHERE YOU WANT TO GO' : 'ARROWS OR WASD: FLY    TAB: FLIGHT LOG    P: PAUSE    M: SOUND', mid, end - 19, C.pale, { align: 'center' });
  screen.text('small', TOUCH ? 'TAP A MODE TO START, OR ITS LEVEL TO CHANGE IT' : 'UP AND DOWN: CHOOSE    LEFT AND RIGHT: DIFFICULTY    ENTER: START', mid, end - 10, ms % 900 < 600 ? C.gold : C.dim, { align: 'center' });
}
/** Places to show on the results map. A long passenger run lists its most recent stops once each. */
let resFor, resItems;
function results() {
  if (resFor !== session) { resFor = session; const last = new Map(); for (const i of session.items) { last.delete(i.id); last.set(i.id, i); } resItems = session.kind === 'passenger' ? [...last.values()].slice(-12) : session.items; }
  return resItems;
}
/** Where the small map sits in its 180 by 200 frame. The map build keeps every state inside 176 by 196. */
const overviewAt = () => [(180 - pack.overview.w) >> 1, (200 - pack.overview.h) >> 1];
function overviewLabels() { // tries many placement orders and keeps the one with the fewest collisions
  const k = pack.overview.scale, [ox, oy] = overviewAt(), items = results().map((t) => ({ t, x: Math.round(t.x / k) + ox, y: Math.round(t.y / k) + oy, w: screen.width('small', t.name) }));
  const dots = items.map((i) => [i.x - 3, i.y - 3, i.x + 4, i.y + 4]), touch = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  let best, bad = Infinity;
  for (let n = 0; n < 300 && bad > 0; n++) {
    const placed = []; let miss = 0;
    for (const i of n ? shuffled(items) : items) {
      const { w } = i, m = -(w >> 1), spots = [[4, -2], [-w - 4, -2], [m, -9], [m, 5], [4, -7], [4, 3], [-w - 3, -7], [-w - 3, 3], [-6, -9], [-6, 5], [6 - w, -9], [6 - w, 5], [m, -15], [m, 11], [-6, -15], [-6, 11], [6 - w, -15], [6 - w, 11]];
      const ok = spots.map(([dx, dy]) => [i.x + dx - 1, i.y + dy - 1, i.x + dx + w + 1, i.y + dy + 6]).filter((b) => b[0] > 2 && b[2] < 178 && b[1] > 2 && b[3] < 198);
      const free = ok.find((b) => !placed.some((p) => touch(b, p.b)) && !dots.some((d, q) => items[q] !== i && touch(b, d)));
      if (!free) miss++; placed.push({ ...i, b: free ?? ok[0] ?? [3, 3, w + 5, 10] });
    }
    if (miss < bad) { bad = miss; best = placed; }
  }
  return best.map((p) => ({ t: p.t, x: p.x, y: p.y, lx: p.b[0] + 1, ly: p.b[1] + 1 }));
}
let ovFor, ovItems;
function drawResults() {
  const list = results(), n = list.length, L = resultsLayout(n);
  world.palette(ms, 0); screen.fill(C.ink); screen.panel(L.mx, L.my, 180, 200, C.panel, C.panelHi, C.panelLo);
  const { w, h } = pack.overview, [ox, oy] = overviewAt(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) screen.dot(L.mx + x + ox, L.my + y + oy, world.pal[pack.overviewMap[y * w + x]]);
  if (ovFor !== session) { ovFor = session; ovItems = overviewLabels(); }
  for (const { t, x, y } of ovItems) { const ok = t.status === 'found', X = L.mx + x, Y = L.my + y; screen.rect(X - 2, Y - 2, 5, 5, OUTLINE); screen.rect(X - 1, Y - 1, 3, 3, ok ? C.green : C.red); }
  for (const { t, lx, ly } of ovItems) screen.text('small', t.name, L.mx + lx, L.my + ly, t.status === 'found' ? C.white : hex('#ffa898'), { outline: OUTLINE });
  const ride = session.kind === 'passenger', f = ride ? Math.min(1, session.delivered / 15) : session.found / n, rank = session.practice ? 'WELL FLOWN!' : f === 1 ? 'ACE PILOT!' : f >= 0.8 ? 'CAPTAIN' : f >= 0.5 ? 'NAVIGATOR' : f >= 0.25 ? 'CO-PILOT' : 'ROOKIE';
  screen.text('big', rank, L.hx, L.hy + 6, chrome, { align: 'center', outline: OUTLINE });
  screen.text('small', ride ? sky.nights ? `DELIVERED ${session.delivered} ${sky.nights > 1 ? `THROUGH ${sky.nights} NIGHTS` : 'AND SAW THE SUNRISE'}` : `PASSENGERS DELIVERED: ${session.delivered}` : `FOUND ${session.found} OF ${n}${session.practice ? '' : ` IN ${clock(airtime)}`}`, L.hx, L.hy + 18, C.pale, { align: 'center' }); if (session.practice) screen.text('small', 'READY TO TRY IT AGAINST THE CLOCK?', L.hx, L.hy + 30, C.gold, { align: 'center' });
  else screen.text('big', `SCORE ${session.score}`, L.hx, L.hy + 27, C.gold, { align: 'center' });
  if (!session.practice) screen.text('small', session.score > best ? 'NEW BEST SCORE!' : `BEST ${best}`, L.hx, L.hy + 38, session.score > best && ms % 500 < 300 ? C.white : C.green, { align: 'center' });
  list.forEach((t, i) => {
    const X = L.lx + Math.floor(i / L.rows) * L.gap, y = L.top + (i % L.rows) * L.rh, ok = t.status === 'found';
    screen.rect(X, y, 5, 5, ok ? C.green : C.red); if (!ok) screen.rect(X + 6, y + 2, screen.width('small', t.name) + 4, 1, C.red); screen.text('small', t.name, X + 8, y, ok ? C.white : hex('#ffc0b4'));
  });
  const fresh = book.unread;
  ['PLAY AGAIN', 'FLY OVER THE ANSWERS', fresh ? `READ ${fresh} NEW PAGE${fresh > 1 ? 'S' : ''}` : 'LOGBOOK', 'TITLE SCREEN'].forEach((s, i) => { const [x, y, w, h] = L.spots[i], on = i === choice; if (on || TOUCH) screen.rect(x, y, w, h, on ? C.panelHi : C.panel); screen.text('small', s, x + (w >> 1), y + ((h - 5) >> 1), on ? C.gold : i === 2 && fresh ? C.white : C.pale, { align: 'center' }); });
}
function drawExplore(dt) {
  const cam = drawScene(dt, null); // in daylight, so the answers are easy to see
  const missed = new Set(); for (const t of results()) { world.flag(screen, cam, t, t.status === 'found'); known.add(t.id); if (t.status !== 'found' && !(t.id in pack.landmarks)) missed.add(t); }
  world.names(screen, cam, (p) => (p.landmark || known.has(p.id)) && ![...missed].some((t) => t.id === p.id)); for (const t of missed) world.name(screen, cam, t, hex('#ffa898'));
  world.helicopter(screen, cam, heli, ms); instruments(); newPage(); warning(cam);
  statusBar(); const x = 34 + SAFE.l, key = 'GREEN FLAG: FOUND   RED FLAG: MISSED', back = TOUCH ? 'TAP HERE: BACK' : 'ENTER: BACK';
  screen.text('big', 'EXPLORE THE ANSWERS', x, VIEW_H + 5, C.gold); screen.text('small', TALL ? key : `${key}   ${back}`, x, VIEW_H + 16, C.pale); if (TALL) screen.text('small', back, x, VIEW_H + 26, C.white);
}

let last = 0;
function tick(now) { requestAnimationFrame(tick); const gap = now - last; last = now; frame(gap); quality.frame(gap); }
function frame(gap) {
  screen.fit();
  const dt = Math.min(gap, 50) / 1000; if (!paused) { ms += dt * 1000; if (heli) heli.spin += dt * 21 * heli.power; }
  if (state === 'loading') { if (rack.ids.length) rack.drawTrip(ms); else { screen.fill(C.ink); screen.text('big', 'LOADING MAP...', midX(), (SH >> 1) - 4, C.gold, { align: 'center' }); } screen.present(); input.endFrame(); return; }
  update(dt); input.endFrame(); if (state === 'loading') return;
  if (state === 'title') drawTitle(); else if (state === 'garage') garage.draw(ms); else if (state === 'logbook') pages.draw(ms); else if (state === 'postcards') rack.draw(ms); else if (state === 'play') drawPlay(dt); else if (state === 'results') drawResults(); else drawExplore(dt);
  if (settings) drawSettings();
  if (rewards.length && (state === 'title' || state === 'results')) garage.reward(rewards[0], ms, rewards.length > 1);
  if (showFps) { const s = `${Math.round(quality.fps)} FPS  ${quality.fx.name}`; const x = TOUCH ? SAFE.l + BUTTON + 6 : 0, y = SAFE.t; screen.rect(x, y, screen.width('small', s) + 4, 9, C.shadow); screen.text('small', s, x + 2, y + 2, C.white); }
  if (!soundOn()) screen.text('small', 'MUTE', SW - SAFE.r - 4, SAFE.t + 2, C.dim, { align: 'right', outline: OUTLINE });
  screen.present();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') { book.save(); paused = true; pauseRow = 0; engine(0, 0); } });
window.geocopter = { get heli() { return heli; }, get session() { return session; }, get state() { return state; }, get stage() { return stage; }, get rider() { return rider; }, get known() { return known; }, get site() { return site; }, set site(at) { site = at; }, get rewards() { return rewards; }, get airtime() { return airtime; }, hangar, garage, book, pages, rack, sky, get world() { return world; }, get menu() { return titleRows()[menu].name; }, rowAt(name) { const L = titleLayout(); return [L.x + 40, L.y + 11 + titleRows().findIndex((r) => r.name === name) * L.row]; }, get onScreen() { return heliOnScreen(); }, quality, step: frame }; // for debugging and tests
requestAnimationFrame(tick);
function stuck(e) { console.error(e); document.getElementById('error').textContent = `The map could not be loaded: ${e.message}. Check your connection and reload the page.`; }
(async () => {
  try {
    packs = globalThis.MAP_PACKS ? Object.keys(globalThis.MAP_PACKS) : await (await fetch('packs/index.json')).json(); const last = disk.read('map'), first = packs.includes(last) ? last : packs[0];
    await unfold(await fetchPack(first).catch((e) => { if (first === packs[0]) throw e; return fetchPack(packs[0]); })); // the state played last, or the first one
  } catch (e) { stuck(e); }
})();
