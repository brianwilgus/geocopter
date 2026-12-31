// Keyboard, mouse, touch and gamepad, reduced to a direction plus one-shot button presses.
import { SW, SH } from './screen.js';
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'go', Space: 'go', NumpadEnter: 'go', Escape: 'pause', KeyP: 'pause', Tab: 'card', KeyC: 'card', KeyM: 'sound', KeyF: 'fps' };

export class Input {
  constructor(canvas) {
    this.held = new Set(); this.pressed = new Set(); this.pointer = null; this.click = null; this.padPrev = {};
    addEventListener('keydown', (e) => {
      const k = KEYS[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (!e.repeat) this.pressed.add(k); this.held.add(k); this.onUse?.();
    });
    addEventListener('keyup', (e) => this.held.delete(KEYS[e.code]));
    addEventListener('blur', () => { this.held.clear(); this.pointer = null; });
    const at = (e) => { const b = canvas.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * SW, y: ((e.clientY - b.top) / b.height) * SH }; };
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture?.(e.pointerId); this.click = at(e); if (!this.pointer) { this.finger = e.pointerId; this.pointer = this.click; this.click.steers = true; } this.onUse?.(); }); // a second finger can tap buttons without upsetting the steering
    canvas.addEventListener('pointermove', (e) => { if (this.pointer && e.pointerId === this.finger) this.pointer = at(e); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (e.pointerId === this.finger) this.pointer = null; this.onUse?.(); }); // iOS only allows sound once a finger lifts
  }
  /** Desired direction, length 0..1. `from` is where the helicopter is on screen, for steering by pointer. */
  direction(from) {
    let x = this.held.has('right') - this.held.has('left'), y = this.held.has('down') - this.held.has('up');
    if (!x && !y && this.pad) { x = Math.abs(this.pad.axes[0]) > 0.2 ? this.pad.axes[0] : 0; y = Math.abs(this.pad.axes[1]) > 0.2 ? this.pad.axes[1] : 0; }
    if (!x && !y && this.pointer && from) { x = (this.pointer.x - from.x) / 30; y = (this.pointer.y - from.y) / 30; if (Math.hypot(x, y) < 0.2) x = y = 0; }
    const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }
  poll() {
    this.pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (this.pad) for (const [i, k] of [[0, 'go'], [9, 'pause'], [3, 'card'], [12, 'up'], [13, 'down']]) {
      const d = this.pad.buttons[i]?.pressed; if (d && !this.padPrev[i]) this.pressed.add(k); this.padPrev[i] = d;
    }
  }
  take(k) { return this.pressed.delete(k); }
  endFrame() { this.pressed.clear(); this.click = null; }
}
