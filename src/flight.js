// How the helicopter moves, shared by the game and the tests that prove every trip is possible.
import { RULES } from './session.js';

const PLAIN = { speed: 1, turn: 1 };
export function turn(h, want, dt) { const d = Math.atan2(Math.sin(want - h.angle), Math.cos(want - h.angle)), most = 7.5 * (h.stats ?? PLAIN).turn * dt; h.angle += Math.max(-most, Math.min(most, d)); }
/** dir: desired direction, length 0..1. h.stats: the helicopter's top speed and how sharply it answers, where 1 is the basic machine. */
export function steer(h, dir, dt) {
  const { speed, turn: grip } = h.stats ?? PLAIN, top = RULES.speed * speed, k = 1 - Math.exp(-dt * (dir.x || dir.y ? 4.2 : 2.4) * grip);
  h.vx += (dir.x * top - h.vx) * k; h.vy += (dir.y * top - h.vy) * k;
  h.x += h.vx * dt; h.y += h.vy * dt;
  if (dir.x || dir.y) turn(h, Math.atan2(dir.x, -dir.y), dt);
}
