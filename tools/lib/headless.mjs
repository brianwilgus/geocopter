// Runs the real game in Node with a stand-in browser, for the playthrough tests and the README pictures.
import { readFileSync } from 'node:fs';

export const saved = new Map(); // stands in for localStorage
const listeners = {}, root = new URL('../../', import.meta.url);
let shown; // the last picture the game drew
const canvas = {
  style: {}, addEventListener: (n, f) => (listeners[n] ??= []).push(f), getBoundingClientRect: () => ({ left: 0, top: 0, width: canvas.width, height: canvas.height }),
  getContext: () => ({ createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData(image) { shown = image; } }),
};
const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });

/** Changes the window, like turning a phone. insets: left, right, top and bottom edges hidden by a notch. */
export function hold(w, h, { dpr = 1, touch = false, insets = [0, 0, 0, 0] } = {}) {
  set('innerWidth', w); set('innerHeight', h); set('devicePixelRatio', dpr); set('matchMedia', () => ({ matches: touch }));
  set('getComputedStyle', () => ({ getPropertyValue: (k) => `${insets[['--left', '--right', '--top', '--bottom'].indexOf(k)]}px` }));
}
const files = async (path) => { try { return new Response(readFileSync(new URL(path, root))); } catch { return new Response('Not found', { status: 404 }); } };
/** Starts the game and waits for the title screen. fetch: stands in for the web server. game: the script to start. */
export async function boot({ fetch = files, game = '../../src/main.js' } = {}) {
  set('window', globalThis); hold(1280, 800);  set('navigator', {});
  set('addEventListener', (n, f) => (listeners[n] ??= []).push(f)); set('requestAnimationFrame', () => 0);
  set('document', { getElementById: () => canvas, addEventListener() {}, hidden: false });
  set('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) });
  set('fetch', (path) => fetch(String(path), files));
  await import(game);
  const g = globalThis.geocopter; for (let i = 0; i < 200 && g.state === 'loading'; i++) await new Promise((r) => setTimeout(r, 20));
  return g;
}
export { canvas };
export const picture = () => shown;
export const send = (type, code) => listeners[type].forEach((f) => f({ code, preventDefault() {} }));
/** A finger on the game screen, in game pixels. */
export const finger = (type, x, y, pointerId = 1) => listeners[`pointer${type}`].forEach((f) => f({ clientX: x, clientY: y, pointerId }));
export const touchAt = (x, y) => { finger('down', x, y); step(); finger('up', x, y); step(); };
export const step = (n = 1) => { for (let i = 0; i < n; i++) globalThis.geocopter.step(1000 / 60); };
export const tap = (code) => { send('keydown', code); step(); send('keyup', code); };
const ARROWS = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'], release = () => ARROWS.forEach((c) => send('keyup', c));
/** Flies toward the goal with the arrow keys, always the nearest of the eight directions, until the condition holds. */
export function flyUntil(done, seconds) {
  const g = globalThis.geocopter;
  for (let n = 0; n < seconds * 60; n++) {
    if (done()) { release(); return true; }
    if (g.stage === 'fly') { const t = g.session.goal, dx = t.x - g.heli.x, dy = t.y - g.heli.y, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), co = Math.cos(a), si = Math.sin(a), near = Math.hypot(dx, dy) < 3; [co > 0.1, co < -0.1, si > 0.1, si < -0.1].map((on) => on && !near).forEach((on, i) => send(on ? 'keydown' : 'keyup', ARROWS[i])); } else release();
    step();
  }
  release(); return false;
}
