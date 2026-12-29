import { pour } from './ui/format.js';

/** Every sound is made here, out of oscillators and noise. Nothing is loaded. */
export function createAudio() {
  let ctx = null, master, fx, music, noise, loops = {}, vol = { fx: 0.8, music: 0.5 }, nextNote = 0, bar = 0, coinPitch = 0, coinTime = 0, birdAt = 0, stepAt = 0;
  const now = () => ctx.currentTime, R = Math.random;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp); fx = ctx.createGain(); fx.connect(master); music = ctx.createGain(); music.connect(master); setVolume(vol);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    loops = { mower: mower(), wind: wind(), blower: blower(), saw: saw(), spray: spray(), string: string(), roll: roll(), rain: rain(), sea: sea() };
    nextNote = now() + 1.5;
  }
  function setVolume(v) { vol = { ...vol, ...v }; if (!ctx) return; fx.gain.setTargetAtTime(vol.fx, now(), 0.05); music.gain.setTargetAtTime(vol.music * 0.5, now(), 0.05); }

  const src = (rate = 1, loop = true) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = loop; s.playbackRate.value = rate; s.start(0, R() * 1.5); return s; };
  const filt = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const chain = (...n) => { for (let i = 0; i + 1 < n.length; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };

  /** A short burst of filtered noise. */
  function hiss(f, q, peak, d, { a = 0.004, to = f, type = 'bandpass', t = now(), rate = 1, out = fx } = {}) {
    const s = src(rate), b = filt(type, f, q), g = gain(); b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + a + d); env(g, t, a, type === 'bandpass' ? peak * 2.4 : peak, d); chain(s, b, g, out); s.stop(t + a + d + 0.05);
  }
  function tone(type, f, peak, d, { a = 0.004, to = f, t = now(), out = fx } = {}) { const o = osc(type, f), g = gain(); o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + a + d); env(g, t, a, peak, d); chain(o, g, out); o.start(t); o.stop(t + a + d + 0.05); }
  /** Something like a marimba. */
  const pluck = (f, peak, t = now(), out = fx, d = 0.5) => { tone('sine', f, peak, d, { t, out }); tone('sine', f * 4, peak * 0.22, d * 0.22, { t, out }); tone('triangle', f * 2, peak * 0.1, d * 0.4, { t, out }); };

  // ---- Things that run all the time, turned up and down
  function mower() {
    const out = gain(), reel = gain(), lfo = osc('sawtooth', 9), depth = gain(0.5), n = src(1.1), b = filt('bandpass', 2300, 1.4); const chop = gain(0.5); chain(n, b, chop, reel, out); lfo.connect(depth); depth.connect(chop.gain); lfo.start(); // The chop sits ahead of the volume, or it would never be silent
    const eng = gain(), lp = filt('lowpass', 420, 1.2), a = osc('sawtooth', 46), c = osc('square', 23), d = osc('triangle', 92), chug = gain(0.55), ch = osc('sine', 23), cd = gain(0.4); for (const o of [a, c, d, ch]) o.start(); a.connect(chug); c.connect(chug); d.connect(chug); ch.connect(cd); cd.connect(chug.gain); chain(chug, lp, eng, out);
    const en = src(0.5), eb = filt('bandpass', 190, 0.8), eg = gain(0.9); chain(en, eb, eg, eng); out.gain.value = 1; out.connect(fx);
    return { reel, eng, lfo, lp, set(f) { for (const [o, k] of [[a, 1], [c, 0.5], [d, 2], [ch, 0.5]]) o.frequency.setTargetAtTime(f * k, now(), 0.09); } };
  }
  function rain() { const a = src(1), b = filt('highpass', 2600, 0.4), g = gain(0), c = src(0.7), d = filt('lowpass', 700, 0.5), h = gain(0.5); chain(a, b, g, fx); chain(c, d, h, g); return g; }
  function wind() { const n = src(0.35), b = filt('bandpass', 420, 0.6), g = gain(0.013); chain(n, b, g, fx); const l = osc('sine', 0.09), d = gain(0.007); l.connect(d); d.connect(g.gain); l.start(); return g; }
  function blower() { const g = gain(), n = src(1), b = filt('bandpass', 900, 0.7), w = osc('sawtooth', 210), wg = gain(0.09), lp = filt('lowpass', 900); chain(n, b, g, fx); chain(w, lp, wg, g); w.start(); return { g, b, w }; }
  function saw() { const g = gain(), a = osc('sawtooth', 82), b = osc('sawtooth', 123.7), lp = filt('lowpass', 1500, 2), m = gain(0.32), n = src(1.4), nb = filt('bandpass', 2600, 1), ng = gain(0.2); a.connect(m); b.connect(m); chain(m, lp, g, fx); chain(n, nb, ng, g); a.start(); b.start(); return { g, a, b }; }
  function spray() { const g = gain(), n = src(1.6), b = filt('highpass', 2600, 0.6), n2 = src(0.7), b2 = filt('bandpass', 700, 0.8), g2 = gain(0.5); chain(n, b, g, fx); chain(n2, b2, g2, g); return g; }
  function string() { const g = gain(), a = osc('sawtooth', 168), b = osc('square', 171), lp = filt('lowpass', 1900, 1.5), m = gain(0.16), n = src(1.8), nb = filt('bandpass', 3600, 1.2), ng = gain(0.34); a.connect(m); b.connect(m); chain(m, lp, g, fx); chain(n, nb, ng, g); a.start(); b.start(); return { g, a, b }; }
  function roll() { const g = gain(), n = src(0.5), b = filt('bandpass', 520, 2); chain(n, b, g, fx); return g; }
  const to = (p, v, k = 0.06) => p.setTargetAtTime(v, now(), k);

  // ---- Animals
  function bleat(low = 1) { const t = now(), o = osc('sawtooth', 390 * low), v = osc('sine', 27), vd = gain(46), f1 = filt('bandpass', 950 * low, 3), f2 = filt('bandpass', 2100, 4), g = gain(), g2 = gain(0.5); o.frequency.setValueAtTime(410 * low, t); o.frequency.linearRampToValueAtTime(330 * low, t + 0.75); v.connect(vd); vd.connect(o.frequency); o.connect(f1); o.connect(f2); f1.connect(g); chain(f2, g2, g); g.connect(fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.05); g.gain.setValueAtTime(0.28, t + 0.45); g.gain.linearRampToValueAtTime(0, t + 0.8); for (const q of [o, v]) { q.start(t); q.stop(t + 0.85); } }
  /** Waves on a beach: a low rumble that never stops, and a hiss that comes up with each one and drains away. */
  function sea() { const out = gain(0), a = src(0.35), lo = filt('lowpass', 420, 0.4), g = gain(0.7), b = src(0.8), hi = filt('bandpass', 1500, 0.35), w = gain(0.3), l = osc('sine', 0.11), d = gain(0.26), l2 = osc('sine', 0.073), d2 = gain(0.2); l.start(); l2.start(); chain(a, lo, g, out); chain(b, hi, w, out); chain(l, d); d.connect(w.gain); chain(l2, d2); d2.connect(w.gain); d2.connect(g.gain); out.connect(fx); return out; }
  /** A gull, going on about something. */
  function mew() { const t0 = now(), n = 2 + Math.floor(R() * 4), v = 0.02 + R() * 0.022; for (let i = 0; i < n; i++) { const t = t0 + i * (0.26 + R() * 0.05), f = 1050 + R() * 130 - i * 35; tone('triangle', f * 0.82, v, 0.09, { t, to: f * 1.25 }); tone('triangle', f * 1.25, v, 0.2, { t: t + 0.07, to: f * 0.72 }); tone('sawtooth', f * 1.25, v * 0.22, 0.18, { t: t + 0.07, to: f * 0.72 }); } }
  function chirp() { const t0 = now(), base = 2600 + R() * 1900, n = 2 + Math.floor(R() * 5), kind = R(), out = gain(0.028 + R() * 0.03); out.connect(fx); for (let i = 0; i < n; i++) { const t = t0 + i * (0.09 + kind * 0.09); tone('sine', base * (1 + (i % 2) * 0.16 * kind), 0.9, 0.06 + kind * 0.05, { t, to: base * (kind > 0.5 ? 1.35 : 0.74), out, a: 0.012 }); } }

  // ---- Music: a slow, sparse tune on plucked notes that wanders inside four chords
  const CHORDS = [[196, 246.9, 293.7, 440], [164.8, 246.9, 329.6, 392], [130.8, 196, 329.6, 493.9], [146.8, 220, 293.7, 370]], SCALE = [392, 440, 493.9, 587.3, 659.3, 784, 880];
  let mel = 3;
  function tune() {
    while (nextNote < now() + 0.4) {
      const t = nextNote, c = CHORDS[Math.floor(bar / 8) % 4], b = bar % 8;
      if (b % 2 === 0) pluck(c[(b / 2) % 4], 0.13, t, music, 1.3); if (b === 0) tone('triangle', c[0] / 2, 0.16, 1.7, { t, out: music, a: 0.02 });
      const phrase = Math.floor(bar / 32) % 3; if (phrase !== 2 && R() < (b % 2 ? 0.28 : 0.46)) { mel = Math.max(0, Math.min(6, mel + Math.floor(R() * 3) - 1)); pluck(SCALE[mel], 0.1, t + (R() < 0.12 ? 0.14 : 0), music, 0.9); }
      bar++; nextNote += 0.31 + (bar % 2 ? 0.05 : 0);
    }
  }

  return {
    start, setVolume, get on() { return !!ctx; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
    ui(kind = 'tap') { if (!ctx) return; if (kind === 'hover') tone('sine', 900, 0.03, 0.03); else if (kind === 'no') { tone('square', 150, 0.06, 0.08, { to: 110 }); } else if (kind === 'open') { hiss(1200, 0.7, 0.09, 0.16, { to: 3000 }); } else { tone('triangle', 520, 0.12, 0.05, { to: 700 }); hiss(3000, 1, 0.05, 0.03); } },
    /** Called every frame with what the player is doing. */
    update(dt, { player: p, using, stats: s, tool, mode, hand, surface, progress, live, combo, shore = null }) {
      if (!ctx) return; if (live) tune(); else nextNote = Math.max(nextNote, now() + 0.2);
      const L = loops, mow = live && tool === 1 && !hand && !(p.cart > 0.5), v = Math.min(1, p.speed / 3), run = mow && using;
      to(L.mower.reel.gain, mow && !s.engine ? v * (run ? 0.6 : 0.28) : 0); to(L.mower.lfo.frequency, 5 + p.speed * 5.5);
      const big = [1, 0.8, 0.68, 0.56, 0.4][s.ride], cart = p.cart > 0.5; to(L.mower.eng.gain, cart && live ? 0.07 : mow && s.engine ? (run ? 0.2 + s.ride * 0.025 : 0.1) : 0, 0.12); L.mower.set((run ? 62 + v * 24 - p.load * 15 : 40 + v * 8) * (cart ? 0 : big) + (cart ? 70 + p.speed * 9 : 0)); to(L.mower.lp.frequency, run ? 640 - p.load * 170 : 330);
      const blow = live && using && tool === 2 && ['blower', 'jet', 'vac'].includes(mode), jet = mode === 'jet'; to(L.blower.g.gain, blow ? (jet ? 1.15 : mode === 'vac' ? 0.42 : 0.24) : 0, 0.08); to(L.blower.b.frequency, jet ? 480 : mode === 'vac' ? 1500 : 950 + p.load * 250, 0.1); to(L.blower.w.frequency, blow ? (jet ? 420 : mode === 'vac' ? 330 : 235) : 90, 0.2);
      const saw = live && tool === 3 && s.chainsaw; to(L.saw.g.gain, saw ? (using ? 0.42 : 0.12) : 0, 0.05); const sf = using ? 128 + R() * 8 : 58; to(L.saw.a.frequency, sf, 0.05); to(L.saw.b.frequency, sf * 1.507, 0.05);
      to(L.spray.gain, live && tool === 6 && using && s.washer > 2 ? (s.washer > 3 ? 0.2 : 0.1) : 0, 0.03);
      const str = live && tool === 1 && hand && s.cutter === 3; to(L.string.g.gain, str ? (using ? 0.2 : 0.035) : 0, 0.05); { const f = using ? 176 + R() * 9 : 74; to(L.string.a.frequency, f, 0.05); to(L.string.b.frequency, f * 1.018, 0.05); } to(L.wind.gain, 0.013 + 0, 0.5);
      const t = now(); if (live && t > birdAt ) { birdAt = t + 0.6 + R() * (7 - progress * 5.6); if (R() < 0.35 + progress * 0.6) { if (shore !== null && R() < 0.6) mew(); else chirp(); } } to(L.sea.gain, shore === null ? 0 : live ? 0.03 + shore * 0.1 : 0.02, 0.8);
      if (live && p.speed > 0.7 && !(tool === 1 && s.ride && !hand) && !(p.cart > 0.5)) { stepAt -= dt * p.speed; if (stepAt < 0) { stepAt = 1.55; if (surface === 6) hiss(700, 1, 0.2, 0.16, { to: 260 }); else if (surface === 7) { hiss(900, 1.5, 0.08, 0.04); tone('sine', 150, 0.07, 0.04, { to: 80 }); } else hiss(430, 0.8, 0.09, 0.07, { to: 200 }); } }
      this.combo = combo;
    },
    /** The mower coming to life: a pull on the cord, or the starter turning over. */
    start(ride) { if (!ctx) return; const t = now(); if (ride) for (let i = 0; i < 4; i++) tone('sawtooth', 92 + i * 5, 0.07, 0.05, { t: t + i * 0.085, to: 70 }); else { hiss(900, 1.4, 0.16, 0.16, { to: 2600, a: 0.05 }); hiss(1500, 1.2, 0.08, 0.1, { t: t + 0.18, to: 700 }); } tone('sawtooth', 44, 0.1, 0.32, { t: t + (ride ? 0.36 : 0.24), to: 96, a: 0.05 }); },
    rain(v) { if (ctx) to(loops.rain.gain, v * 0.05, 0.6); },
    roll(v) { if (ctx) to(loops.roll.gain, Math.min(0.12, v * 0.04), 0.03); },
    event(e, far = 0) {
      if (!ctx || far > 55 && !['holedone', 'boom'].includes(e.type)) return; const t = now(), soft = 1 / (1 + (far / 12) ** 2);
      if (e.clean) { this.sweetRun = t - (this.sweetAt ?? -9) < 6 ? Math.min(5, (this.sweetRun ?? 0) + 1) : 0; this.sweetAt = t; const f = 1047 * 2 ** ([0, 2, 4, 7, 9, 12][this.sweetRun] / 12); pluck(f, 0.13, t + 0.05, fx, 0.5); pluck(f * 1.5, 0.09, t + 0.1, fx, 0.6); hiss(7200, 2, 0.12, 0.12, { t: t + 0.03, to: 9500 }); }
      switch (e.type) {
        case 'pile': hiss(2600, 0.6, 0.34, 0.5, { to: 5200, a: 0.03 }); for (let i = 0; i < 10; i++) hiss(3800 + R() * 3000, 1.8, 0.1, 0.04, { t: t + 0.05 + i * 0.04 }); [523, 659, 784].forEach((f, i) => pluck(f, 0.14, t + i * 0.055, fx, 0.6)); break;
        case 'cut': if (e.hand) {
          const f = 1 + (R() - 0.5) * 0.12;
          if (e.hand === 'scissors' || e.hand === 'gilt') { hiss(5200 * f, 3, 0.11, 0.022); hiss(3900 * f, 3, 0.15, 0.03, { t: t + 0.06 }); tone('triangle', 2300 * f, 0.035, 0.03, { t: t + 0.06, to: 1700 }); if (e.hand === 'gilt') tone('sine', 2637, 0.06, 0.3, { t: t + 0.07 }); }
          else if (e.hand === 'shears') { hiss(2900 * f, 1.8, 0.17, 0.05, { to: 4200, a: 0.02 }); hiss(2300 * f, 2.4, 0.2, 0.035, { t: t + 0.09 }); tone('triangle', 980 * f, 0.07, 0.05, { t: t + 0.09, to: 620 }); }
          else if (e.hand === 'scythe') { hiss(900 * f, 0.8, 0.2, 0.26, { to: 3000, a: 0.09 }); tone('sine', 1900 * f, 0.02, 0.4, { t: t + 0.05, to: 1500 }); }
          if (e.n) hiss(1900 + R() * 900, 1, 0.05 + Math.min(0.1, e.n * 0.004), 0.08, { t: t + (e.hand === 'trimmer' ? 0 : 0.07), to: 1000 }); break;
        }
          if (e.kind === 4) hiss(2300 + R() * 700, 1.1, 0.08, 0.1, { to: 1500 }); else if (e.kind === 3) { hiss(1800 + R() * 900, 1.2, 0.13, 0.09, { to: 800 }); } else if (R() < 0.75) hiss(2600 + R() * 2200 - (e.tall ? 900 : 0), 1.2, 0.035 + Math.min(0.09, e.n * 0.006), 0.05 + R() * 0.05, { to: 1700 }); break;
        case 'rake': hiss(2500, 0.9, 0.17, 0.2, { to: 4300, a: 0.05 }); if (e.n) hiss(5200, 0.8, 0.08, 0.17, { a: 0.07, t: t + 0.05 }); break;
        case 'grab': hiss(3000 + R() * 900, 0.9, e.n ? 0.16 : 0.05, 0.13, { to: 1800, a: 0.02 }); if (e.n) for (let i = 0; i < Math.min(5, e.n); i++) hiss(4200 + R() * 2400, 1.8, 0.09, 0.03, { t: t + 0.04 + i * 0.028 }); if (e.by === 'dustpan') tone('triangle', 640, 0.05, 0.04, { t: t + 0.12, to: 420 }); break;
        case 'chop': hiss(1500 + R() * 700, 1.2, 0.2, 0.09, { t: t + 0.05, to: 700 }); if (e.what !== 'bush') tone('triangle', 230 + R() * 60, 0.3, 0.08, { t: t + 0.05, to: 120 }); break;
        case 'scrub': if (t - (this.scrubAt ?? 0) > 0.1) { this.scrubAt = t; hiss(3400 + R() * 900, 1.4, e.n ? 0.1 : 0.05, 0.06, { a: 0.02, to: this.scrubUp ? 4600 : 2600 }); this.scrubUp = !this.scrubUp; } break;
        case 'trumpet': for (const [d, f, l] of [[0, 523, 0.1], [0.13, 523, 0.07], [0.22, 523, 0.07], [0.31, 784, 0.42]]) { tone('sawtooth', f, 0.07, l, { t: t + d, a: 0.015 }); tone('square', f * 0.5, 0.03, l, { t: t + d, a: 0.02 }); } break;
        case 'combo': [523, 784, 659, 988, 1319, 1568].forEach((f, i) => { pluck(f, 0.17, t + 0.35 + i * 0.075, fx, 0.9); pluck(f * 1.5, 0.06, t + 0.38 + i * 0.075, fx, 0.7); }); hiss(5200, 0.8, 0.08, 0.9, { a: 0.2, t: t + 0.35 }); break;
        case 'leafbag': if (R() < 0.8) hiss(3800 + R() * 2200, 1.6, 0.07, 0.05); break;
        case 'snip': if (e.by === 'clippers') { tone('square', 3100, 0.05, 0.015, { to: 2400 }); hiss(6200, 3, 0.12, 0.016); if (e.hit) hiss(2600, 1.4, 0.1, 0.04, { t: t + 0.02 }); break; }
          if (e.by === 'handsaw') { for (const [d, f] of [[0, 1500], [0.17, 2100]]) hiss(f, 1.5, e.hit ? 0.24 : 0.08, 0.13, { t: t + d, to: f * 1.35, a: 0.03 }); break; }
          if (e.by === 'axe') { hiss(700, 0.9, 0.11, 0.14, { to: 1700, a: 0.05 }); if (e.hit) { tone('triangle', 260, 0.5, 0.1, { t: t + 0.13, to: 95 }); hiss(1500, 1.2, 0.34, 0.06, { t: t + 0.13, to: 500 }); } break; }
          hiss(4200, 2.4, 0.2, 0.035); tone('triangle', 1250, 0.1, 0.05, { to: 820 }); if (e.hit) hiss(900, 1, 0.24, 0.08, { t: t + 0.03, to: 300 }); break;
        case 'saw': break;
        case 'scoop': if (e.wet) { hiss(800, 0.8, 0.28, 0.24, { to: 320, a: 0.02 }); for (let i = 0; i < 4; i++) tone('sine', 420 + R() * 500, 0.05, 0.07, { t: t + 0.12 + i * 0.05, to: 900 + R() * 400 }); if (e.n) hiss(420, 2, 0.18, 0.12, { t: t + 0.1, to: 180 }); } else hiss(1400, 0.8, 0.08, 0.12); break;
        case 'spray': if (e.n && R() < 0.3) hiss(1500 + R() * 800, 1.4, 0.05, 0.06); break;
        case 'swing': hiss(700, 0.9, 0.09, 0.14, { to: 1500, a: 0.05 }); if (e.hit) { tone('sine', 150, 0.5, 0.13, { t: t + 0.15, to: 58 }); hiss(1700, 1.1, 0.26, 0.06, { t: t + 0.15, to: 600 }); } break;
        case 'broke': { const w = e.what; if (w === 'sapling') { for (let i = 0; i < 6; i++) tone('sawtooth', 210 - i * 14 + R() * 30, 0.05 * soft, 0.05, { t: t + i * 0.075, to: 120 }); hiss(1500, 0.6, 0.16 * soft, 0.5, { t: t + 0.12, to: 3400, a: 0.3 }); tone('sine', 105, 0.7 * soft, 0.28, { t: t + 0.62, to: 38 }); hiss(700, 0.6, 0.4 * soft, 0.3, { t: t + 0.62, to: 180 }); break; } if (w === 'mole') { tone('sine', 190, 0.42, 0.15, { t: t + 0.05, to: 62 }); hiss(500, 0.8, 0.22, 0.13, { to: 170 }); tone('square', 900, 0.05, 0.09, { t: t + 0.13, to: 1500 }); } else if (w === 'sofa' || w === 'log') { hiss(520, 0.8, 0.5, 0.25, { to: 160 }); tone('triangle', 190, 0.3, 0.12, { to: 80 }); for (let i = 0; i < 5; i++) hiss(1500 + R() * 900, 3, 0.13, 0.03, { t: t + i * 0.035 }); } else { hiss(2600, 0.7, 0.42, 0.3, { to: 800 }); const f = w === 'gnome' ? 1700 : w === 'tyres' ? 170 : 620; for (let i = 0; i < 7; i++) tone('triangle', f * (1 + R() * 1.6), 0.12, 0.12 + R() * 0.25, { t: t + i * 0.03 }); if (w === 'tyres') tone('sine', 95, 0.4, 0.4, { to: 170 }); } break; }
        case 'fuse': hiss(5200, 1.1, 0.1, 1.6, { a: 0.02 }); break;
        case 'boom': tone('sine', 96, 0.95, 0.9, { to: 26 }); hiss(320, 0.5, 0.95, 0.8, { to: 55, type: 'lowpass' }); hiss(2400, 0.5, 0.35, 0.3, { to: 400 }); for (let i = 0; i < 9; i++) hiss(500 + R() * 800, 2, 0.09, 0.05, { t: t + 0.55 + R() * 0.9 }); break;
        case 'full': pluck(392, 0.18, t); pluck(294, 0.18, t + 0.13); break;
        case 'moan': this.ui('no'); break;
        case 'empty': if (e.how === 'cannon') { tone('sine', 130, 0.7, 0.25, { to: 40 }); hiss(700, 0.7, 0.4, 0.2, { to: 200 }); } hiss(900, 0.6, 0.3, 0.42, { to: 260, a: 0.03 }); { const { secs, coins } = pour(e.v), S = [0, 2, 4, 7, 9]; for (let i = 0; i < coins; i++) { const k = Math.floor(i / coins * 14), f = 523 * 2 ** ((S[k % 5] + 12 * Math.floor(k / 5)) / 12), at = t + 0.1 + (i / coins) ** 0.86 * secs; tone('sine', f, 0.075, 0.13, { t: at }); tone('sine', f * 2.76, 0.022, 0.07, { t: at }); if (i % 2) hiss(6800 + R() * 1500, 5, 0.05, 0.025, { t: at }); } for (const f of [1047, 1319, 1568]) pluck(f, 0.1, t + 0.14 + secs, fx, 0.8); if (e.lucky) for (let i = 0; i < 5; i++) pluck(1047 * 1.122 ** (i * 2), 0.13, t + secs + 0.3 + i * 0.07); } break;
        case 'cash': if (['coin', 'net', 'smash', 'wash', 'woods', 'ball', 'goose', 'cone', 'bonk', 'fee', 'sorry', 'thanks', 'caught', 'patch', 'fare', 'loop'].includes(e.why)) { if (e.why !== 'coin' && t - coinTime < 0.055) break; if (t - coinTime > 0.9) coinPitch = 0; coinTime = t; const f = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.floor(coinPitch))] / 12); coinPitch += 0.34; tone('sine', f, e.why === 'coin' ? 0.16 : 0.045, 0.12); tone('sine', f * 2, e.why === 'coin' ? 0.08 : 0.02, 0.2, { t: t + 0.03 }); } break;
        case 'buy': if (e.big) { [262, 330, 392, 523, 659, 784].forEach((f, i) => pluck(f, 0.16, t + 0.3 + i * 0.07, fx, 1.1)); tone('sawtooth', 40, 0.25, 1, { t: t + 0.2, to: 95 }); } hiss(1500, 0.9, 0.2, 0.09, { to: 600 }); tone('sine', 160, 0.3, 0.1, { to: 70 }); [392, 494, 587, 784].forEach((f, i) => pluck(f, 0.17, t + 0.06 + i * 0.065, fx, 0.7)); hiss(5400, 0.8, 0.07, 0.6, { a: 0.1, t: t + 0.14 }); break;
        case 'letter': hiss(3200, 0.8, 0.13, 0.16, { to: 1500 }); for (let i = 0; i < 6; i++) hiss(2100 + R() * 900, 5, 0.17, 0.02, { t: t + 0.18 + i * 0.085 + R() * 0.03 }); tone('sine', 2093, 0.09, 0.5, { t: t + 0.8 }); break;
        case 'find': [659, 784, 988, 1319, 1568].forEach((f, i) => pluck(f, 0.17, t + i * 0.09, fx, 0.8)); break;
        case 'stamp': tone('sine', 170, 0.55, 0.16, { t: t + 0.32, to: 60 }); hiss(1400, 0.8, 0.3, 0.08, { t: t + 0.32, to: 500 }); [784, 1175].forEach((f, i) => pluck(f, 0.14, t + 0.5 + i * 0.09, fx, 0.8)); break;
        case 'chapter': [330, 392, 494, 587].forEach((f, i) => pluck(f, 0.12, t + i * 0.16, fx, 1.2)); break;
        case 'shutter': hiss(4200, 1.2, 0.3, 0.03); hiss(2600, 1.2, 0.26, 0.05, { t: t + 0.09 }); break;
        case 'job': [523, 659, 784, 1047].forEach((f, i) => pluck(f, 0.22, t + i * 0.1, fx, 0.9)); break;
        case 'legdone': [392, 523, 659, 784, 1047].forEach((f, i) => { pluck(f, 0.2, t + i * 0.09, fx, 0.9); pluck(f / 2, 0.1, t + i * 0.09, fx, 1); }); for (const d of [0.62, 0.8]) for (const f of [415, 523]) tone('square', f, 0.05, 0.11, { t: t + d }); break;
        case 'beep': for (const d of [0, 0.16]) for (const f of [415, 523]) tone('square', f, 0.06 * soft, 0.09, { t: t + d }); break;
        case 'loop': [659, 784, 988, 1319].forEach((f, i) => pluck(f, 0.12 * soft, t + i * 0.08, fx, 0.6)); break;
        case 'holedone': [[0, 392], [0.18, 494], [0.36, 587], [0.54, 784], [0.9, 659], [1.08, 784], [1.26, 988], [1.62, 1175]].forEach(([d, f]) => { pluck(f, 0.24, t + d, fx, 1.3); pluck(f / 2, 0.14, t + d, fx, 1.5); }); [196, 247, 294, 392].forEach((f) => tone('triangle', f, 0.09, 2.4, { t: t + 1.62, a: 0.05 })); for (let i = 0; i < 70; i++) hiss(1200 + R() * 1600, 1.5, 0.05, 0.03, { t: t + 1.7 + R() * 2.2 }); break;
        case 'whistle': tone('sine', 1500, 0.15, 0.13, { to: 2300, a: 0.02 }); tone('sine', 2300, 0.15, 0.22, { t: t + 0.18, to: 1400, a: 0.02 }); setTimeout(() => ctx && bleat(), 620); break;
        case 'munch': if (R() < 0.5) hiss(1300, 2, 0.06, 0.05); break;
        case 'mole': tone('square', 700, 0.05, 0.07, { to: 1300 }); tone('square', 1000, 0.05, 0.08, { t: t + 0.09, to: 1700 }); hiss(500, 0.8, 0.13, 0.14); break;
        case 'gopher': tone('square', 1100, 0.025, 0.05, { to: 1600 }); tone('square', 1200, 0.025, 0.06, { t: t + 0.08, to: 1800 }); break;
        case 'stripe': [0, 7].forEach((k, i) => pluck(392 * 2 ** (([0, 2, 4, 7, 9, 12][e.n - 1] + k) / 12), 0.12, t + i * 0.07, fx, 0.6)); hiss(5200, 0.9, 0.05, 0.18, { to: 7600 }); break;
        case 'patch': if (t - (this.patchAt ?? 0) > 0.09) { this.patchAt = t; this.run = t - (this.patchLast ?? 0) < 1.4 ? Math.min(11, (this.run ?? 0) + 1) : 0; this.patchLast = t; pluck(523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][this.run] / 12), 0.05, t, fx, 0.22); } break;
        case 'burst': hiss(2200, 0.5, 0.6, 1.5, { to: 900, a: 0.02 }); hiss(600, 0.7, 0.4, 0.9, { to: 200 }); tone('sine', 700, 0.25, 0.3, { to: 1500, a: 0.02 }); break;
        case 'wrench': tone('triangle', 1250 + R() * 200, 0.12, 0.05, { to: 900 }); tone('triangle', 1700, 0.08, 0.04, { t: t + 0.08, to: 1300 }); hiss(2600, 1.4, 0.12, 0.05); break;
        case 'twist': hiss(420, 0.9, 0.26, 0.24, { to: 230, a: 0.05 }); break;
        case 'planks': for (let i = 0; i < 4; i++) { tone('triangle', 420 + R() * 160, 0.18, 0.06, { t: t + i * 0.06, to: 240 }); hiss(1100, 1.4, 0.16, 0.04, { t: t + i * 0.06 }); } break;
        case 'turf': if (R() < 0.35) hiss(650 + R() * 250, 0.8, 0.14, 0.11, { to: 380, a: 0.03 }); break;
        case 'thwack': tone('triangle', 520, 0.45 * soft, 0.12, { to: 180 }); tone('sine', 880, 0.18 * soft, 0.4, { t: t + 0.05, to: 700 }); hiss(1300, 1, 0.3 * soft, 0.06, { to: 500 }); break;
        case 'mended': [587, 784, 988].forEach((f, i) => pluck(f, 0.16 * soft, t + i * 0.07, fx, 0.6)); break;
        case 'gag': ({ ducks: () => { for (let i = 0; i < 4; i++) tone('sawtooth', 620 + R() * 160, 0.07 * soft, 0.09, { t: t + i * 0.22 + R() * 0.05, to: 430 }); }, hat: () => hiss(600, 0.7, 0.2, 1.3, { to: 1900, a: 0.4 }), loo: () => { for (let i = 0; i < 9; i++) tone('triangle', 170 + R() * 70, 0.12 * soft, 0.07, { t: t + i * 0.14, to: 90 }); }, goat: () => bleat(1.2), thief: () => this.event({ type: 'mole' }, far), bath: () => { for (let i = 0; i < 5; i++) tone('triangle', 900 + R() * 500, 0.07 * soft, 0.3, { t: t + i * 0.21, to: 700 }); }, balloon: () => { hiss(420, 0.5, 0.3, 1.6, { to: 260, a: 0.3 }); hiss(420, 0.5, 0.26, 1, { t: t + 2.4, to: 260, a: 0.2 }); }, spin: () => { tone('sine', 200, 0.09 * soft, 3.2, { t: t + 2.6, to: 1300, a: 0.5 }); hiss(500, 0.8, 0.14 * soft, 3, { t: t + 2.8, to: 1500, a: 0.6 }); }, gnome: () => tone('sine', 1900, 0.025, 0.5, { to: 1850 }) })[e.kind]?.(); break;
        case 'gagdrop': tone('sine', 1500, 0.09, 1.1, { to: 500, a: 0.05 }); break; case 'gagend': tone('sine', 300, 0.25 * soft, 0.12, { to: 900 }); break;
        case 'knock': tone('triangle', 520 + R() * 160, 0.22, 0.05, { to: 260 }); hiss(1700 + R() * 600, 1.4, 0.26, 0.04, { to: 700 }); if (R() < 0.12) for (let i = 0; i < 4; i++) hiss(900 + i * 120, 3, 0.12, 0.05, { t: t + 0.12 + i * 0.05 }); break;
        case 'scaffold': for (let i = 0; i < 9; i++) { tone('triangle', 700 + R() * 900, 0.1, 0.16, { t: t + i * 0.07 }); hiss(1200, 2, 0.14, 0.04, { t: t + i * 0.07 }); } break;
        case 'built': [[0, 392], [0.14, 523], [0.28, 659], [0.5, 784], [0.64, 1047]].forEach(([d, f]) => { pluck(f, 0.22, t + d, fx, 1); pluck(f / 2, 0.12, t + d, fx, 1.2); }); hiss(500, 0.7, 0.3, 0.5, { to: 200, a: 0.05 }); break;
        case 'enter': [659, 784].forEach((f, i) => pluck(f, 0.07, t + i * 0.12, fx, 0.7)); break;
        case 'news': tone('sine', 1319, 0.07, 0.25); tone('sine', 1760, 0.06, 0.35, { t: t + 0.1 }); break;
        case 'tough': tone('sawtooth', 90, 0.2, 0.25, { to: 38 }); hiss(300, 0.8, 0.22, 0.2, { to: 120 }); break;
        case 'quake': tone('sine', 80, 0.7, 0.5, { to: 28 }); hiss(260, 0.6, 0.4, 0.4, { to: 70, type: 'lowpass' }); break;
        case 'bonk': tone('sine', 620, 0.4, 0.12, { to: 210 }); tone('square', 1300, 0.06, 0.1, { t: t + 0.05, to: 1900 }); hiss(1500, 1.4, 0.2, 0.05, { to: 600 }); for (let i = 0; i < 4; i++) tone('sine', 2200 + (i % 2) * 400, 0.035, 0.07, { t: t + 0.16 + i * 0.08 }); break;
        case 'honk': for (const d of [0, 0.17 + R() * 0.06]) { tone('sawtooth', 330 + R() * 70, 0.16 * soft, 0.12, { t: t + d, to: 250 }); hiss(850, 3, 0.16 * soft, 0.12, { t: t + d }); } for (let i = 0; i < 5; i++) hiss(500, 0.8, 0.12 * soft, 0.06, { t: t + 0.1 + i * 0.13 }); break;
        case 'show': if (e.kind === 'geese') for (let i = 0; i < 5; i++) { tone('sawtooth', 300 + R() * 90, 0.09, 0.13, { t: t + i * 0.21 + R() * 0.1, to: 240 }); hiss(850, 3, 0.09, 0.12, { t: t + i * 0.21 }); } else if (e.kind === 'runaway') { tone('sawtooth', 70, 0.22, 1.1, { to: 260 }); hiss(700, 0.7, 0.2, 1, { to: 2400 }); } else if (e.kind === 'dunk') { hiss(600, 0.7, 0.4, 0.6, { to: 220 }); for (let i = 0; i < 7; i++) tone('sine', 300 + R() * 300, 0.06, 0.1, { t: t + 0.5 + i * 0.12, to: 700 }); } else if (e.kind === 'cones') for (let i = 0; i < 6; i++) tone('sine', 260 + i * 30, 0.14, 0.07, { t: t + i * 0.08, to: 160 }); break;
        case 'caught': [523, 784, 1047, 1319].forEach((f, i) => pluck(f, 0.16, t + i * 0.07, fx, 0.5)); break;
        case 'thunk': tone('sine', 140, 0.5, 0.2, { to: 45 }); hiss(1600, 0.8, 0.3, 0.6, { to: 500, a: 0.02 }); break;
        case 'cone': tone('sine', 300 + R() * 90, 0.24, 0.09, { to: 150 }); hiss(900, 1.6, 0.13, 0.05, { t: t + 0.02 }); break;
        case 'pulled': hiss(700, 0.7, 0.5, 0.7, { to: 200, a: 0.05 }); tone('sine', 180, 0.35, 0.16, { t: t + 0.1, to: 520 }); break;
        case 'bonked': tone('triangle', 900, 0.4, 0.08, { to: 300 }); tone('sine', 220, 0.3, 0.2, { t: t + 0.02, to: 90 }); break;
        case 'whiff': hiss(900, 0.9, 0.22 * soft, 0.2, { to: 2600, a: 0.06 }); tone('sine', 120, 0.3 * soft, 0.12, { t: t + 0.35, to: 55 }); break;
        case 'tock': tone('triangle', 1500, 0.26 * soft, 0.035, { to: 850 }); hiss(3200, 2, 0.12 * soft, 0.025); break;
        case 'ball': pluck(988, 0.12, t, fx, 0.3); break;
        case 'goat': bleat(0.85 + R() * 0.35); break;
        case 'stroke': tone('triangle', 900, 0.25, 0.04, { to: 500 }); hiss(2600, 2, 0.12, 0.02); break;
        case 'cup': [0, 0.07, 0.13, 0.18].forEach((d, i) => tone('triangle', 420 - i * 40, 0.24 - i * 0.04, 0.06, { t: t + d, to: 260 })); [784, 988, 1175, 1568].forEach((f, i) => pluck(f, 0.17, t + 0.35 + i * 0.08)); break;
        case 'lip': tone('triangle', 640, 0.2, 0.05, { to: 420 }); break;
      }
    },
  };
}
