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
    loops = { mower: mower(), wind: wind(), blower: blower(), saw: saw(), spray: spray(), roll: roll() };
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
  function wind() { const n = src(0.35), b = filt('bandpass', 420, 0.6), g = gain(0.013); chain(n, b, g, fx); const l = osc('sine', 0.09), d = gain(0.007); l.connect(d); d.connect(g.gain); l.start(); return g; }
  function blower() { const g = gain(), n = src(1), b = filt('bandpass', 900, 0.7), w = osc('sawtooth', 210), wg = gain(0.09), lp = filt('lowpass', 900); chain(n, b, g, fx); chain(w, lp, wg, g); w.start(); return { g, b, w }; }
  function saw() { const g = gain(), a = osc('sawtooth', 82), b = osc('sawtooth', 123.7), lp = filt('lowpass', 1500, 2), m = gain(0.32), n = src(1.4), nb = filt('bandpass', 2600, 1), ng = gain(0.2); a.connect(m); b.connect(m); chain(m, lp, g, fx); chain(n, nb, ng, g); a.start(); b.start(); return { g, a, b }; }
  function spray() { const g = gain(), n = src(1.6), b = filt('highpass', 2600, 0.6), n2 = src(0.7), b2 = filt('bandpass', 700, 0.8), g2 = gain(0.5); chain(n, b, g, fx); chain(n2, b2, g2, g); return g; }
  function roll() { const g = gain(), n = src(0.5), b = filt('bandpass', 520, 2); chain(n, b, g, fx); return g; }
  const to = (p, v, k = 0.06) => p.setTargetAtTime(v, now(), k);

  // ---- Animals
  function bleat(low = 1) { const t = now(), o = osc('sawtooth', 390 * low), v = osc('sine', 27), vd = gain(46), f1 = filt('bandpass', 950 * low, 3), f2 = filt('bandpass', 2100, 4), g = gain(), g2 = gain(0.5); o.frequency.setValueAtTime(410 * low, t); o.frequency.linearRampToValueAtTime(330 * low, t + 0.75); v.connect(vd); vd.connect(o.frequency); o.connect(f1); o.connect(f2); f1.connect(g); chain(f2, g2, g); g.connect(fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.05); g.gain.setValueAtTime(0.28, t + 0.45); g.gain.linearRampToValueAtTime(0, t + 0.8); for (const q of [o, v]) { q.start(t); q.stop(t + 0.85); } }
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
    update(dt, { player: p, using, stats: s, tool, mode, surface, snow, progress, live, combo }) {
      if (!ctx) return; if (live) tune(); else nextNote = Math.max(nextNote, now() + 0.2);
      const L = loops, mow = live && tool === 1, v = Math.min(1, p.speed / 3), run = mow && using;
      to(L.mower.reel.gain, mow && !s.engine ? v * (run ? 0.6 : 0.28) : 0); to(L.mower.lfo.frequency, 5 + p.speed * 5.5);
      const big = s.ride === 2 ? 0.62 : s.ride ? 0.78 : 1; to(L.mower.eng.gain, mow && s.engine ? (run ? 0.2 : 0.1) : 0, 0.12); L.mower.set((run ? 62 + v * 24 - p.load * 15 : 40 + v * 8) * big); to(L.mower.lp.frequency, run ? 640 - p.load * 170 : 330);
      const blow = live && using && tool === 2 && mode !== 'rake', jet = mode === 'jet'; to(L.blower.g.gain, blow ? (jet ? 1.15 : mode === 'vac' ? 0.42 : 0.24) : 0, 0.08); to(L.blower.b.frequency, jet ? 480 : mode === 'vac' ? 1500 : 950 + p.load * 250, 0.1); to(L.blower.w.frequency, blow ? (jet ? 420 : mode === 'vac' ? 330 : 235) : 90, 0.2);
      const saw = live && tool === 3 && s.chainsaw; to(L.saw.g.gain, saw ? (using ? 0.42 : 0.12) : 0, 0.05); const sf = using ? 128 + R() * 8 : 58; to(L.saw.a.frequency, sf, 0.05); to(L.saw.b.frequency, sf * 1.507, 0.05);
      to(L.spray.gain, live && tool === 6 && using ? 0.2 : 0, 0.03); to(L.wind.gain, 0.013 + (snow ? 0.014 : 0), 0.5);
      const t = now(); if (live && t > birdAt && !snow) { birdAt = t + 0.6 + R() * (7 - progress * 5.6); if (R() < 0.35 + progress * 0.6) chirp(); }
      if (live && p.speed > 0.7 && !(tool === 1 && s.ride)) { stepAt -= dt * p.speed; if (stepAt < 0) { stepAt = 1.55; if (surface === 6) hiss(700, 1, 0.2, 0.16, { to: 260 }); else if (snow) hiss(1500, 0.8, 0.09, 0.1, { to: 500 }); else if (surface === 7) { hiss(900, 1.5, 0.08, 0.04); tone('sine', 150, 0.07, 0.04, { to: 80 }); } else hiss(430, 0.8, 0.09, 0.07, { to: 200 }); } }
      this.combo = combo;
    },
    roll(v) { if (ctx) to(loops.roll.gain, Math.min(0.12, v * 0.04), 0.03); },
    event(e) {
      if (!ctx) return; const t = now();
      switch (e.type) {
        case 'cut': if (e.kind >= 7) hiss(900 + R() * 500, 0.7, 0.1, 0.12, { to: 380 }); else if (e.kind === 4) hiss(2300 + R() * 700, 1.1, 0.08, 0.1, { to: 1500 }); else if (e.kind === 3) { hiss(1800 + R() * 900, 1.2, 0.13, 0.09, { to: 800 }); } else if (R() < 0.75) hiss(2600 + R() * 2200 - (e.tall ? 900 : 0), 1.2, 0.035 + Math.min(0.09, e.n * 0.006), 0.05 + R() * 0.05, { to: 1700 }); break;
        case 'rake': hiss(2500, 0.9, 0.17, 0.2, { to: 4300, a: 0.05 }); if (e.n) hiss(5200, 0.8, 0.08, 0.17, { a: 0.07, t: t + 0.05 }); break;
        case 'leafbag': if (R() < 0.8) hiss(3800 + R() * 2200, 1.6, 0.07, 0.05); break;
        case 'snip': hiss(4200, 2.4, 0.2, 0.035); tone('triangle', 1250, 0.1, 0.05, { to: 820 }); if (e.hit) hiss(900, 1, 0.24, 0.08, { t: t + 0.03, to: 300 }); break;
        case 'saw': break;
        case 'scoop': if (e.wet) { hiss(800, 0.8, 0.28, 0.24, { to: 320, a: 0.02 }); for (let i = 0; i < 4; i++) tone('sine', 420 + R() * 500, 0.05, 0.07, { t: t + 0.12 + i * 0.05, to: 900 + R() * 400 }); if (e.n) hiss(420, 2, 0.18, 0.12, { t: t + 0.1, to: 180 }); } else hiss(1400, 0.8, 0.08, 0.12); break;
        case 'spray': if (e.n && R() < 0.3) hiss(1500 + R() * 800, 1.4, 0.05, 0.06); break;
        case 'swing': hiss(700, 0.9, 0.09, 0.14, { to: 1500, a: 0.05 }); if (e.hit) { tone('sine', 150, 0.5, 0.13, { t: t + 0.15, to: 58 }); hiss(1700, 1.1, 0.26, 0.06, { t: t + 0.15, to: 600 }); } break;
        case 'broke': { const w = e.what; if (w === 'mole') { tone('sine', 190, 0.42, 0.15, { t: t + 0.05, to: 62 }); hiss(500, 0.8, 0.22, 0.13, { to: 170 }); tone('square', 900, 0.05, 0.09, { t: t + 0.13, to: 1500 }); } else if (w === 'snowman') hiss(1000, 0.6, 0.4, 0.28, { to: 300 }); else if (w === 'sofa' || w === 'log') { hiss(520, 0.8, 0.5, 0.25, { to: 160 }); tone('triangle', 190, 0.3, 0.12, { to: 80 }); for (let i = 0; i < 5; i++) hiss(1500 + R() * 900, 3, 0.13, 0.03, { t: t + i * 0.035 }); } else { hiss(2600, 0.7, 0.42, 0.3, { to: 800 }); const f = w === 'gnome' ? 1700 : w === 'tyres' ? 170 : 620; for (let i = 0; i < 7; i++) tone('triangle', f * (1 + R() * 1.6), 0.12, 0.12 + R() * 0.25, { t: t + i * 0.03 }); if (w === 'tyres') tone('sine', 95, 0.4, 0.4, { to: 170 }); } break; }
        case 'fuse': hiss(5200, 1.1, 0.1, 1.6, { a: 0.02 }); break;
        case 'boom': tone('sine', 96, 0.95, 0.9, { to: 26 }); hiss(320, 0.5, 0.95, 0.8, { to: 55, type: 'lowpass' }); hiss(2400, 0.5, 0.35, 0.3, { to: 400 }); for (let i = 0; i < 9; i++) hiss(500 + R() * 800, 2, 0.09, 0.05, { t: t + 0.55 + R() * 0.9 }); break;
        case 'full': pluck(392, 0.18, t); pluck(294, 0.18, t + 0.13); break;
        case 'moan': this.ui('no'); break;
        case 'empty': if (e.how === 'cannon') { tone('sine', 130, 0.7, 0.25, { to: 40 }); hiss(700, 0.7, 0.4, 0.2, { to: 200 }); } hiss(900, 0.6, 0.3, 0.42, { to: 260, a: 0.03 }); { const n = Math.min(12, 4 + Math.floor(Math.log2(1 + e.v))); for (let i = 0; i < n; i++) pluck([523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349][i], 0.11, t + 0.12 + i * 0.052, fx, 0.32); if (e.lucky) for (let i = 0; i < 5; i++) pluck(1047 * 1.122 ** (i * 2), 0.13, t + 0.75 + i * 0.07); } break;
        case 'cash': if (['coin', 'net', 'smash', 'wash', 'woods'].includes(e.why)) { if (e.why !== 'coin' && t - coinTime < 0.055) break; if (t - coinTime > 0.9) coinPitch = 0; coinTime = t; const f = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.floor(coinPitch))] / 12); coinPitch += 0.34; tone('sine', f, e.why === 'coin' ? 0.16 : 0.045, 0.12); tone('sine', f * 2, e.why === 'coin' ? 0.08 : 0.02, 0.2, { t: t + 0.03 }); } break;
        case 'buy': hiss(1500, 0.9, 0.2, 0.09, { to: 600 }); tone('sine', 160, 0.3, 0.1, { to: 70 }); [392, 494, 587, 784].forEach((f, i) => pluck(f, 0.17, t + 0.06 + i * 0.065, fx, 0.7)); hiss(5400, 0.8, 0.07, 0.6, { a: 0.1, t: t + 0.14 }); break;
        case 'letter': hiss(3200, 0.8, 0.13, 0.16, { to: 1500 }); for (let i = 0; i < 6; i++) hiss(2100 + R() * 900, 5, 0.17, 0.02, { t: t + 0.18 + i * 0.085 + R() * 0.03 }); tone('sine', 2093, 0.09, 0.5, { t: t + 0.8 }); break;
        case 'find': [659, 784, 988, 1319, 1568].forEach((f, i) => pluck(f, 0.17, t + i * 0.09, fx, 0.8)); break;
        case 'job': [523, 659, 784, 1047].forEach((f, i) => pluck(f, 0.22, t + i * 0.1, fx, 0.9)); break;
        case 'holedone': [[0, 392], [0.18, 494], [0.36, 587], [0.54, 784], [0.9, 659], [1.08, 784], [1.26, 988], [1.62, 1175]].forEach(([d, f]) => { pluck(f, 0.24, t + d, fx, 1.3); pluck(f / 2, 0.14, t + d, fx, 1.5); }); [196, 247, 294, 392].forEach((f) => tone('triangle', f, 0.09, 2.4, { t: t + 1.62, a: 0.05 })); for (let i = 0; i < 70; i++) hiss(1200 + R() * 1600, 1.5, 0.05, 0.03, { t: t + 1.7 + R() * 2.2 }); break;
        case 'whistle': tone('sine', 1500, 0.15, 0.13, { to: 2300, a: 0.02 }); tone('sine', 2300, 0.15, 0.22, { t: t + 0.18, to: 1400, a: 0.02 }); setTimeout(() => ctx && bleat(), 620); break;
        case 'munch': if (R() < 0.5) hiss(1300, 2, 0.06, 0.05); break;
        case 'mole': tone('square', 700, 0.05, 0.07, { to: 1300 }); tone('square', 1000, 0.05, 0.08, { t: t + 0.09, to: 1700 }); hiss(500, 0.8, 0.13, 0.14); break;
        case 'gopher': tone('square', 1100, 0.025, 0.05, { to: 1600 }); tone('square', 1200, 0.025, 0.06, { t: t + 0.08, to: 1800 }); break;
        case 'goat': bleat(0.85 + R() * 0.35); break;
        case 'putt': tone('triangle', 900, 0.25, 0.04, { to: 500 }); hiss(2600, 2, 0.12, 0.02); break;
        case 'cup': [0, 0.07, 0.13, 0.18].forEach((d, i) => tone('triangle', 420 - i * 40, 0.24 - i * 0.04, 0.06, { t: t + d, to: 260 })); [784, 988, 1175, 1568].forEach((f, i) => pluck(f, 0.17, t + 0.35 + i * 0.08)); break;
        case 'lip': tone('triangle', 640, 0.2, 0.05, { to: 420 }); break;
      }
    },
  };
}
