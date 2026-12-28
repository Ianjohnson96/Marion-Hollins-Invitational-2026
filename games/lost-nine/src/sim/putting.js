import { greenOf } from './hole.js';

const CUP = 0.11, STEP = 1 / 240;
export const MAX_PUTTS = 6;

/** One hole-out. Pure: the caller draws it. */
export function createPutt(hole, rng = Math.random) {
  const [hx, hz, r] = greenOf(hole.def), a = rng() * Math.PI - Math.PI / 2, d = Math.min(8, r - 2.6);
  const ball = { x: hx + Math.sin(a) * d, z: hz + Math.cos(a) * d, vx: 0, vz: 0 };
  return {
    cup: { x: hx, z: hz }, ball, putts: 0, moving: false, holed: false, lipped: false,
    hit(yaw, power) {
      if (this.moving || this.holed) return;
      const v = 0.5 + power * 6.4;
      ball.vx = -Math.sin(yaw) * v; ball.vz = -Math.cos(yaw) * v; this.putts++; this.moving = true; this.lipped = false;
    },
    /** @returns {'holed'|'stopped'|'lip'|null} */
    step(dt) {
      if (!this.moving) return null;
      let out = null;
      for (let t = Math.min(dt, 0.1); t > 0; t -= STEP) {
        const e = 0.25, gx = (hole.y(ball.x + e, ball.z) - hole.y(ball.x - e, ball.z)) / (2 * e), gz = (hole.y(ball.x, ball.z + e) - hole.y(ball.x, ball.z - e)) / (2 * e);
        const v = Math.hypot(ball.vx, ball.vz), drag = 1.15;
        ball.vx += (-9.8 * gx * 0.55 - (v > 0 ? ball.vx / v * drag : 0)) * STEP; ball.vz += (-9.8 * gz * 0.55 - (v > 0 ? ball.vz / v * drag : 0)) * STEP;
        const nx = ball.x + ball.vx * STEP, nz = ball.z + ball.vz * STEP;
        if (hole.inside(nx, nz)) { ball.x = nx; ball.z = nz; } else { ball.vx = ball.vz = 0; }
        const d = Math.hypot(ball.x - hx, ball.z - hz), s = Math.hypot(ball.vx, ball.vz);
        if (d < CUP && s < 2.3) { ball.x = hx; ball.z = hz; ball.vx = ball.vz = 0; this.moving = false; this.holed = true; return 'holed'; }
        if (d < CUP && !this.lipped) { const k = 0.5, c = Math.cos(k), q = Math.sin(k); [ball.vx, ball.vz] = [(ball.vx * c - ball.vz * q) * 0.55, (ball.vx * q + ball.vz * c) * 0.55]; this.lipped = true; out = 'lip'; }
        // Rolling friction wins once it is slow; the slope alone cannot restart it.
        if (s < 0.06) { ball.vx = ball.vz = 0; this.moving = false; if (this.putts >= MAX_PUTTS) { this.holed = true; return 'holed'; } return 'stopped'; }
      }
      return out;
    },
  };
}
export const puttBonus = (putts) => [0, 1, 0.6, 0.4, 0.25, 0.15, 0.1][Math.min(putts, 6)];
