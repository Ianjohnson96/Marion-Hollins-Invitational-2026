import { clamp } from './sim/rng.js';

const WORK_KEYS = new Set(['Space']);
/**
 * Keyboard, mouse and trackpad. The mouse is captured where the browser allows it;
 * where it does not, dragging turns the view. The arrow keys always work.
 */
export function createInput(canvas, settings) {
  const keys = new Set(), press = new Set();
  const input = {
    yaw: 0, pitch: -0.2, dx: 0, dy: 0, mouse: false, auto: false, live: false, locked: false, canLock: true, wheel: 0, onUnlock: null, onKey: null,
    down: (c) => keys.has(c), hit: (c) => press.delete(c), clear() { keys.clear(); press.clear(); this.mouse = false; this.wheel = 0; clearTimeout(held); },
    get x() { return (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); }, get z() { return (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0); },
    get using() { return this.mouse || [...WORK_KEYS].some((k) => keys.has(k)); },
    look(dx, dy) { const s = 0.0021 * settings.sensitivity; this.yaw -= dx * s; this.pitch = clamp(this.pitch - dy * s * (settings.invert ? -1 : 1), -1.35, 1.1); this.dx = dx; this.dy = dy; },
    async capture(again = true) {
      canvas.focus({ preventScroll: true }); if (!this.canLock || document.pointerLockElement === canvas) return;
      if (!canvas.requestPointerLock) { this.canLock = false; return; }
      try { await canvas.requestPointerLock(); } catch (e) {
        // Chrome refuses for about a second after Esc. That is a "not yet", never a "cannot".
        if (ever) { if (again) setTimeout(() => { if (this.live && !this.locked) this.capture(false); }, 1350); } else if (/sandbox|permission/i.test(e?.message ?? '') || ++fails > 2) this.canLock = false;
      }
    },
    release() { if (document.pointerLockElement) { quiet = true; document.exitPointerLock(); } },
    turnKeys(dt) { const t = 2.1 * dt; this.yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * t; this.pitch = clamp(this.pitch + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * t * 0.6, -1.35, 1.1); },
  };
  let quiet = false, fails = 0, ever = false, drag = null, held = 0;
  document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === canvas; if (input.locked && !on) { input.mouse = false; if (!quiet) input.onUnlock?.(); } input.locked = on; quiet = false; if (on) ever = true; });
  canvas.addEventListener('pointerdown', (e) => {
    if (!input.live) return;
    if (!input.locked && input.canLock && e.pointerType !== 'touch') { input.capture(); return; }
    if (e.button === 2) press.add('Right');
    if (e.button === 0 && input.locked) input.mouse = true;
    // Without capture a press that stays put works, and a press that moves looks.
    if (!input.locked) { if (e.button === 0) { clearTimeout(held); held = setTimeout(() => { input.mouse = true; }, 170); } drag = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } }
  });
  addEventListener('pointerup', (e) => { clearTimeout(held); if (e.button === 0) input.mouse = false; drag = null; });
  addEventListener('pointercancel', () => { clearTimeout(held); input.mouse = false; drag = null; });
  addEventListener('pointermove', (e) => { if (!input.live) return; if (input.locked) { if (Math.abs(e.movementX) < 400) input.look(e.movementX, e.movementY); } else if (drag) { if (!input.mouse && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 2) clearTimeout(held); input.look((e.clientX - drag[0]) * 1.6, (e.clientY - drag[1]) * 1.6); drag = [e.clientX, e.clientY]; } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { if (input.live) { e.preventDefault(); input.wheel += e.deltaY; } }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (input.onKey?.(e)) { e.preventDefault(); return; }
    if (!input.live) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) { keys.add(e.code); press.add(e.code); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); input.mouse = false; });
  return input;
}
