// How the helicopter moves, shared by the game and the tests that prove every trip is possible.
import { RULES } from './session.js';

export function turn(h, want, dt) { const d = Math.atan2(Math.sin(want - h.angle), Math.cos(want - h.angle)); h.angle += Math.max(-7.5 * dt, Math.min(7.5 * dt, d)); }
/** dir: desired direction, length 0..1 */
export function steer(h, dir, dt) {
  const k = 1 - Math.exp(-dt * (dir.x || dir.y ? 4.2 : 2.4));
  h.vx += (dir.x * RULES.speed - h.vx) * k; h.vy += (dir.y * RULES.speed - h.vy) * k;
  h.x += h.vx * dt; h.y += h.vy * dt;
  if (dir.x || dir.y) turn(h, Math.atan2(dir.x, -dir.y), dt);
}
