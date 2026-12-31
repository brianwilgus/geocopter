// Draws the pilot's logbook: one paper page at a time, above a shelf with a stamp for every place.
import { SW, SH, SAFE, TOUCH, TALL, hex, mix, inside } from './screen.js';
import { FLEET, craft, machineById } from './copters.js';
import { longDate } from './logbook.js';
import { latText, lonText } from './projection.js';
import { OUTLINE } from './sprites.js';

const STRIP = { pilot: hex('#2f4a8c'), city: hex('#b0483c'), landmark: hex('#2f7a4c'), secret: hex('#22242e') }, NIGHT = hex('#141a30');
const WRECK_STORY = 'Officially, it was a weather balloon. The ground was still warm, the radio would not stop crackling, and the seat inside is much too small for any pilot you know.';

/** radar(x, y, at) draws the little map of the region. chosen() is the helicopter the player flies. */
export function createPages({ screen, input, C, chrome, book, hangar, sfx, radar, chosen, scene }) {
  let at = 0, foot = 0; // the page shown; where its text ends
  const small = (t, x, y, c, align) => screen.text('small', t, x, y, c, { align }), page = () => book.pages[at], bookSize = () => book.pages.length;
  function layout() {
    const room = SW - SAFE.l - SAFE.r, mid = (SAFE.l + SW - SAFE.r) >> 1, end = SH - SAFE.b;
    if (TALL) {
      const w = Math.min(226, room - 10), x = mid - (w >> 1), cols = 10, rows = Math.ceil(bookSize() / cols), ph = Math.max(52, Math.min(110, end - SAFE.t - 294)), h = 136 + ph, y = SAFE.t + 20 + Math.max(0, (end - SAFE.t - 24 - h - rows * 18 - 28) >> 1), dx = Math.floor(w / cols), sx = mid - ((dx * cols) >> 1), sy = y + h + 5;
      return { x, w, top: y - 14, paper: [x, y, w, h], photo: [x + 8, y + 18, w - 16, ph], text: [x + 9, y + ph + 34, w - 18], cell: (i) => [sx + (i % cols) * dx, sy + Math.floor(i / cols) * 18, dx - 2, 16], back: [x, sy + rows * 18 + 3, w >> 1, 17], more: [x + (w >> 1) + 2, sy + rows * 18 + 3, w - (w >> 1) - 2, 17] };
    }
    const w = Math.min(TOUCH ? 460 : 308, room - 12), x = mid - (w >> 1), cols = Math.ceil(bookSize() / 2), dx = Math.floor(w / cols), sx = mid - ((dx * cols) >> 1), dy = TOUCH ? Math.min(22, Math.floor((end - SAFE.t - 155) / 2)) : 15, y = SAFE.t + 18 + Math.max(0, (end - SAFE.t - (TOUCH ? 155 : 162) - dy * 2) >> 1);
    return { x, w, top: y - 13, paper: [x, y, w, 132], photo: [x + 8, y + 18, 124, 92], text: [x + 142, y + 18, w - 152], cell: (i) => [sx + (i % cols) * dx, y + 136 + Math.floor(i / cols) * dy, dx - 1, dy - 2], back: TOUCH ? [x + w - 50, y - 17, 50, 15] : null, more: TOUCH ? [x + w - 136, y - 17, 82, 15] : null, keys: y + 169 };
  }
  function go(i) { at = (i + bookSize()) % bookSize(); }
  const turnTo = (i) => { go(i); sfx.page(); };
  /** The next page not read yet, going round, or -1. */
  function nextNew() { for (let k = 1; k < bookSize(); k++) { const i = (at + k) % bookSize(); if (book.isNew(book.pages[i].id)) return i; } return -1; }
  /** Returns true when the player closes the book. */
  function update() {
    const L = layout(), p = input.click, cols = TALL ? 10 : Math.ceil(bookSize() / 2), side = input.take('right') - input.take('left'), row = input.take('down') - input.take('up');
    book.read(page().id); // a page counts as read once it has been on screen
    if (side) turnTo(at + side); if (row) { const to = at + row * cols; if (to >= 0 && to < bookSize()) turnTo(to); }
    const fresh = nextNew(); if (fresh >= 0 && (input.take('go') || inside(p, L.more))) { turnTo(fresh); return false; }
    if (input.take('pause') || input.take('go') || inside(p, L.back)) { sfx.tick(); return true; }
    if (inside(p, L.paper)) turnTo(at + (p.x < L.paper[0] + L.paper[2] / 2 ? -1 : 1));
    for (let i = 0; i < bookSize(); i++) if (inside(p, L.cell(i), 1)) { turnTo(i); break; }
    return false;
  }
  /** A piece of the real map, centred on a place. Places not seen yet are only blurred shapes. */
  function photo([x, y, w, h], t, clear) {
    const { width, height, map } = scene.pack, ox = Math.max(0, Math.min(width - w, Math.round(t.x - w / 2))), oy = Math.max(0, Math.min(height - h, Math.round(t.y - h / 2)));
    screen.rect(x + 2, y + 2, w + 2, h + 2, C.paperLo); screen.rect(x - 2, y - 2, w + 4, h + 4, C.white);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = ox + (clear ? i : i - (i % 8) + 4), Y = oy + (clear ? j : j - (j % 8) + 4), c = scene.pal[map[Math.min(height - 1, Y) * width + Math.min(width - 1, X)]]; screen.dot(x + i, y + j, clear ? c : mix(c, NIGHT, 0.72)); }
    return { x: ox - x, y: oy - y }; // so the world can draw on top of it
  }
  function rows(list, [x, y, w], ink) { list.forEach(([name, value], i) => { small(name, x, y + i * 9, C.dim); small(value, x + w, y + i * 9, ink, 'right'); screen.rect(x, y + i * 9 + 6, w, 1, C.rule); }); }
  const prose = (text, [x, y, w], ink) => { const lines = screen.wrap('small', text, w); lines.forEach((l, i) => small(l, x, y + i * 8, ink)); return (foot = y + lines.length * 8); };
  function pilotPage(L, ms) {
    const { machine, paint } = chosen(), [x, y, w] = L.text, t = book.totals, next = book.next, h = Math.floor(t.seconds / 3600), m = Math.floor((t.seconds % 3600) / 60);
    const spot = scene.pack.start, cam = photo(L.photo, spot, true); scene.helicopter(screen, cam, { x: cam.x + L.photo[0] + (L.photo[2] >> 1), y: cam.y + L.photo[1] + (L.photo[3] >> 1) - 5, vx: 0, vy: 0, angle: 0.6, alt: 1, power: 1, spin: ms / 48, craft: craft(machine, paint) }, ms);
    screen.text('big', book.rank, x, y, C.pen); small(next ? `${next.more} MORE PLACE${next.more > 1 ? 'S' : ''} TO ${next.name}` : 'YOU HAVE SEEN IT ALL!', x, y + 11, STRIP.city);
    rows([['PLACES SEEN', `${book.count} OF ${book.places.length}`], ['FLIGHTS', String(t.flights)], ['TIME IN THE AIR', h ? `${h} HR ${m} MIN` : `${m} MIN`], ['DISTANCE', `${Math.round(t.miles).toLocaleString('en-US')} MILES`], ['CITIES FOUND', String(t.found)], ['PASSENGERS', String(t.delivered)], ['HELICOPTERS', `${hangar.owned} OF ${FLEET.length}`]], [x, y + 22, w], C.pen); foot = y + 85;
  }
  function placePage(L, p, ms) {
    const s = book.seen[p.id], secret = p.kind === 'secret', [x, y, w] = L.text, here = secret ? { ...scene.pack.start, ...(s && Number.isFinite(s.x) && Number.isFinite(s.y) ? { x: s.x, y: s.y } : {}) } : p, cam = photo(L.photo, here, s), [px, py, pw, ph] = L.photo;
    if (s && secret) scene.wreck(screen, cam, here, ms, craft(machineById('saucer')));
    if (!s) screen.text('big', '?', px + (pw >> 1), py + (ph >> 1) - 8, C.pale, { scale: 2, align: 'center', outline: OUTLINE });
    const spot = secret ? '' : `${latText(p.lat)} ${lonText(p.lon)}`, low = py + ph + 5; if (s) small(secret ? 'LOCATION WITHHELD' : spot, px + (pw >> 1), low, C.pen, 'center');
    if (s && !secret) { screen.rect(px + pw - 25, py + 2, 23, 23, C.panelLo); radar(px + pw - 25, py + 2, p); }
    const name = !s ? '???' : secret ? 'CRASHED UFO' : (p.title ?? p.name).toUpperCase(), big = screen.width('big', name) <= w; screen.text(big ? 'big' : 'small', name, x, y + (big ? 0 : 1), C.pen);
    for (let q = 0; q < w; q++) if (q % 3) screen.dot(x + q, y + 10, C.margin);
    if (!s) { prose(secret ? 'Some pages are blank for a reason.' : `Not seen yet. Fly over ${spot} to fill in this page.`, [x, y + 15, w], C.pen); return; }
    const end = prose(secret ? WRECK_STORY : p.story ?? '', [x, y + 15, w], C.pen) + 4, who = machineById(s.craft)?.name, when = longDate(s.day);
    prose(`${when ? `First seen ${when}` : 'Seen'}${who ? ` in the ${who}` : ''}${s.times > 1 ? `. Visited on ${s.times} flights` : ''}.`, [x, end, w], STRIP[p.kind]);
  }
  function draw(ms) {
    const L = layout(), p = page(), [x, y, w, h] = L.paper, tint = STRIP[p.kind]; scene.palette(ms, 0); screen.fill(C.ink);
    screen.text('big', "PILOT'S LOGBOOK", x, L.top, chrome, { outline: OUTLINE }); const waiting = nextNew() >= 0; if (!L.back || TALL || !waiting) small(`${book.count} OF ${book.places.length} PLACES`, L.back && !TALL ? L.back[0] - 8 : x + w, L.top + 1, C.pale, 'right');
    screen.rect(x + 3, y + 3, w, h, C.shadow); screen.rect(x, y, w, h, C.paper); for (let j = y + 20; j < y + h - 3; j += 8) screen.rect(x + 1, j, w - 2, 1, mix(C.paper, C.rule, 0.45)); screen.rect(x, y, w, 12, tint); screen.rect(x, y + h - 1, w, 1, C.paperLo); screen.rect(x + w - 1, y + 12, 1, h - 12, C.paperLo);
    const mid = x + (w >> 1), beat = Math.floor(ms / 400) % 2; small(p.kind === 'pilot' ? "PILOT'S RECORD" : p.kind === 'secret' ? 'UNEXPLAINED' : `${p.kind === 'city' ? `${p.level} CITY` : 'LANDMARK'} ${p.n} OF ${p.of}`, mid, y + 4, C.white, 'center');
    for (const s of [-1, 1]) for (let q = 0; q < 4; q++) screen.rect(s < 0 ? x + 6 + q - beat : x + w - 7 - q + beat, y + 6 - q, 1, 1 + q * 2, C.gold);
    if (p.kind === 'pilot') pilotPage(L, ms); else placePage(L, p, ms);
    book.pages.forEach((q, i) => stamp(L.cell(i), q, i === at, ms));
    if (L.back) { button(TALL && !waiting ? [L.back[0], L.back[1], w, L.back[3]] : L.back, 'BACK', C.pale); if (waiting) button(L.more, `NEXT NEW PAGE (${book.unread})`, C.gold); }
    else { small('ARROWS: TURN PAGES', x, L.keys, C.dim); if (waiting) small(`ENTER: NEXT NEW PAGE (${book.unread})`, mid, L.keys, C.gold, 'center'); small('ESC: BACK', x + w, L.keys, C.dim, 'right'); }
  }
  function button([a, b, c, d], label, ink) { screen.panel(a, b, c, d, C.panel, C.panelHi, C.panelLo); small(label, a + (c >> 1), b + ((d - 5) >> 1), ink, 'center'); }
  /** A place's spot on the shelf: a snip of the map once it has been seen. */
  function stamp([x, y, w, h], p, on, ms) {
    const s = book.seen[p.id], mark = (c, k) => small(c, x + (w >> 1), y + ((h - 5) >> 1), k, 'center'); screen.rect(x, y, w, h, on ? C.gold : s ? C.white : C.panelLo);
    const { width, map } = scene.pack; screen.rect(x + 1, y + 1, w - 2, h - 2, p.kind === 'pilot' ? STRIP.pilot : on ? C.panelHi : C.panel);
    if (p.kind === 'pilot') mark('P', C.white); else if (!s) mark('?', on ? C.white : C.dim); else if (p.kind === 'secret') { screen.rect(x + 1, y + 1, w - 2, h - 2, STRIP.secret); mark('!', hex('#7cff9a')); }
    else for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) screen.dot(x + i, y + j, scene.pal[map[(p.y - (h >> 1) + j) * width + p.x - (w >> 1) + i]]);
    if (book.isNew(p.id) && ms % 700 < 460) { screen.rect(x + w - 5, y + 1, 4, 4, OUTLINE); screen.rect(x + w - 4, y + 1, 3, 3, C.gold); }
  }
  /** Opens at the first page not read yet, or at the pilot's record. */
  const open = () => { at = Math.max(0, book.pages.findIndex((p) => book.isNew(p.id))); };
  return { update, draw, open, layout, get foot() { return foot; }, get shown() { return page(); } };
}
