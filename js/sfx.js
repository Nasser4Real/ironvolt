// Sound effects of the boss fight, all made in code (no audio files).
// stage(ctx) builds a small studio: echo, limiter, and one function per effect. `at` is always a delay in seconds.
// Phone speakers play almost nothing under 150 Hz, so every deep sound also has a distorted, higher layer.

const curve = (k) => Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * k));
const SOFT = curve(1.4), HARD = curve(7);
const kept = new WeakMap(); // noise and echo, made once per audio context
function materials(ctx) {
  if (kept.has(ctx)) return kept.get(ctx);
  const rate = ctx.sampleRate, noise = ctx.createBuffer(1, rate * 2, rate), hall = ctx.createBuffer(2, Math.ceil(rate * 1.7), rate);
  const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  for (let ch = 0; ch < 2; ch++) { const d = hall.getChannelData(ch); let low = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; low += ((Math.random() * 2 - 1) - low) * (0.55 - x * 0.4); d[i] = low * (1 - x) ** 3; } }
  const m = { noise, hall }; kept.set(ctx, m); return m;
}

// The throat of each boss: pitch, flutter of the cords, the three resonances of the mouth, air and scream. Values: start, peak, held, end.
const THROATS = {
  beast: { pitch: [62, 128, 104, 44], flutter: [19, 34, 15, 0.45], mouth: [[[320, 820, 700, 300], 4, 1.5], [[800, 1650, 1350, 700], 6, 1.2], [[2300, 3100, 3100, 2000], 5, 0.55]], air: 0.55, scream: [360, 760, 640, 260], shriek: 0.3 },
  king: { pitch: [98, 205, 182, 84], flutter: [52, 68, 40, 0.24], mouth: [[[480, 760, 730, 450], 5, 1.8], [[950, 1220, 1150, 820], 7, 1.6], [[2500, 2900, 2800, 2300], 6, 0.8]], air: 0.34, scream: [300, 615, 546, 250], shriek: 0.14 },
  kong: { pitch: [84, 158, 120, 58], flutter: [26, 46, 22, 0.5], mouth: [[[300, 980, 720, 340], 4, 1.7], [[700, 1480, 1120, 760], 5, 1.4], [[2100, 2700, 2500, 1900], 5, 0.5]], air: 0.75, scream: [420, 930, 700, 300], shriek: 0.18 },
};

export function stage(ctx, volume = 0.9) {
  const { noise, hall } = materials(ctx);
  const main = ctx.createGain(), dry = ctx.createGain(), echo = ctx.createGain(), room = ctx.createConvolver(), press = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper();
  room.buffer = hall; echo.gain.value = 0.5; clip.curve = SOFT; main.gain.value = volume;
  press.threshold.value = -16; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.16;
  // Less rumble, more voice: what a phone can really play.
  const tune = [['highpass', 42, 0], ['lowshelf', 130, -6], ['peaking', 900, 5], ['highshelf', 3000, 4]].map(([type, f, gain]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; return b; });
  tune.reduce((a, b) => a.connect(b)); tune.at(-1).connect(press);
  dry.connect(tune[0]); echo.connect(room).connect(tune[0]); press.connect(clip).connect(main).connect(ctx.destination);

  const now = (at) => ctx.currentTime + at;
  // Volume over time: points are [seconds, value].
  const shape = (param, t, points, curved = true) => {
    param.setValueAtTime(Math.max(0.0001, points[0][1]), t + points[0][0]);
    for (const [s, v] of points.slice(1)) curved ? param.exponentialRampToValueAtTime(Math.max(0.0001, v), t + s) : param.linearRampToValueAtTime(v, t + s);
  };
  // Where a sound goes: volume, left-right position, share of echo.
  const way = (t, env, { pan = 0, wet = 0.25 } = {}) => {
    const g = ctx.createGain(), w = ctx.createGain(); shape(g.gain, t, env); w.gain.value = wet;
    let last = g;
    if (pan && ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = pan; g.connect(last); }
    last.connect(dry); last.connect(w).connect(echo);
    return g;
  };
  const voice = (type, t, len, freq, to) => { const o = ctx.createOscillator(); o.type = type; shape(o.frequency, t, freq); o.connect(to); o.start(t); o.stop(t + len); return o; };
  const hiss = (t, len, type, freq, q, to) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; shape(f.frequency, t, freq);
    s.connect(f).connect(to); s.start(t, Math.random() * 1.5); s.stop(t + len); return f;
  };
  const dirt = (to, k = HARD) => { const w = ctx.createWaveShaper(); w.curve = k; w.oversample = '2x'; w.connect(to); return w; };

  const fx = {
    // A huge foot: deep drop, body, crack, and gravel after it.
    stomp(at = 0, power = 1) {
      const t = now(at);
      voice('sine', t, 0.6, [[0, 150], [0.09, 62], [0.55, 34]], way(t, [[0, 0.0001], [0.006, 0.7 * power], [0.55, 0.0001]], { wet: 0.15 }));
      voice('triangle', t, 0.35, [[0, 420], [0.1, 150], [0.35, 85]], dirt(way(t, [[0, 0.0001], [0.004, 0.5 * power], [0.32, 0.0001]], { wet: 0.4 })));
      hiss(t, 0.3, 'lowpass', [[0, 3200], [0.25, 160]], 0.8, way(t, [[0, 0.0001], [0.003, 1.3 * power], [0.28, 0.0001]], { wet: 0.5 }));
      for (let i = 0; i < 5 * power; i++) { const d = t + 0.12 + i * 0.055 + Math.random() * 0.03; hiss(d, 0.05, 'bandpass', [[0, 900 + Math.random() * 1600]], 3, way(d, [[0, 0.0001], [0.004, 0.16 * power / (1 + i * 0.4)], [0.045, 0.0001]], { pan: Math.random() * 1.4 - 0.7, wet: 0.3 })); }
    },
    // Iron plates shaking against each other.
    rattle(at = 0, power = 1) {
      for (let i = 0; i < 6; i++) {
        const t = now(at + i * 0.045 + Math.random() * 0.02), base = 520 + Math.random() * 700, to = way(t, [[0, 0.0001], [0.002, 0.12 * power / (1 + i * 0.3)], [0.22, 0.0001]], { pan: i % 2 ? 0.7 : -0.7, wet: 0.5 });
        for (const k of [1, 2.76, 5.4]) voice('square', t, 0.24, [[0, base * k]], to);
      }
    },
    // Opening: shutters, then a battle alarm of our own.
    alarm(at = 0) {
      const t = now(at);
      hiss(t, 0.5, 'bandpass', [[0, 300], [0.4, 5200]], 1.2, way(t, [[0, 0.0001], [0.3, 0.4], [0.48, 0.0001]], { wet: 0.4 }));
      [196, 233, 277, 330, 277, 330, 392, 466].forEach((f, i) => { const s = t + i * 0.065; for (const [k, p] of [[1, -0.4], [1.5, 0.4]]) voice('square', s, 0.07, [[0, f * k]], way(s, [[0, 0.0001], [0.004, 0.24], [0.062, 0.0001]], { pan: p, wet: 0.3 })); });
    },
    // The machines dragged away: grinding metal, rumble and wind, to both sides.
    drag(at = 0, len = 1.2) {
      const t = now(at);
      for (const side of [-0.8, 0.8]) {
        const g = dirt(way(t, [[0, 0.0001], [0.12, 0.2], [len * 0.7, 0.34], [len, 0.0001]], { pan: side, wet: 0.35 }));
        const shake = ctx.createGain(); shake.gain.value = 0.35; shake.connect(g);
        voice('square', t, len, [[0, 13 + side * 2], [len, 34]], shake.gain);
        hiss(t, len, 'bandpass', [[0, 420 + side * 90], [len, 1900 + side * 300]], 5, shake);
        voice('sawtooth', t, len, [[0, 110 + side * 5], [len, 235 + side * 9]], shake);
      }
      hiss(t, len + 0.1, 'bandpass', [[0, 350], [len * 0.8, 3800]], 0.8, way(t, [[0, 0.0001], [len * 0.75, 0.42], [len, 0.0001]], { wet: 0.5 }));
    },
    // Something large is coming: a low, sour chord and two heartbeats.
    menace(at = 0, len = 1.3) {
      const t = now(at), low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.Q.value = 5; shape(low.frequency, t, [[0, 180], [len, 900]]);
      low.connect(way(t, [[0, 0.0001], [len * 0.6, 0.2], [len, 0.24], [len + 0.12, 0.0001]], { wet: 0.6 }));
      for (const f of [73.4, 74.6, 110, 155.6]) voice('sawtooth', t, len + 0.15, [[0, f]], low);
      hiss(t, 0.8, 'bandpass', [[0, 2400], [0.75, 240]], 1.4, way(t, [[0, 0.0001], [0.35, 0.34], [0.78, 0.0001]], { pan: 0.4, wet: 0.5 }));
    },
    // The build-up that sucks the air in before the flash.
    riser(at = 0, len = 0.55) {
      const t = now(at);
      hiss(t, len, 'bandpass', [[0, 500], [len, 7500]], 2, way(t, [[0, 0.004], [len * 0.95, 0.42], [len, 0.0001]], { wet: 0.2 }));
      for (const k of [1, 1.5]) voice('sawtooth', t, len, [[0, 110 * k], [len, 880 * k]], way(t, [[0, 0.003], [len * 0.95, 0.11], [len, 0.0001]], { wet: 0.2 }));
    },
    // Flash: deep drop, crash and a bright hit.
    impact(at = 0) {
      const t = now(at);
      voice('sine', t, 1.1, [[0, 210], [0.25, 60], [1.1, 30]], way(t, [[0, 0.0001], [0.005, 0.8], [1.05, 0.0001]], { wet: 0.2 }));
      voice('sawtooth', t, 0.5, [[0, 330], [0.3, 82], [0.5, 60]], dirt(way(t, [[0, 0.0001], [0.004, 0.42], [0.48, 0.0001]], { wet: 0.5 })));
      hiss(t, 1.2, 'highpass', [[0, 2600], [1.1, 6000]], 0.5, way(t, [[0, 0.0001], [0.003, 0.4], [1.15, 0.0001]], { wet: 0.4 }));
      for (const k of [1, 1.34, 1.79, 2.41]) voice('square', t, 0.5, [[0, 392 * k]], way(t, [[0, 0.0001], [0.003, 0.05], [0.45, 0.0001]], { wet: 0.6 }));
    },
    // The roar: a rough throat, breath, a mouth that opens and closes, and a scream on top.
    // beat: seconds between two blows on the chest. Each blow cuts the voice for an instant, and leaves room for the drum.
    roar(at = 0, len = 1.4, power = 1, who = 'beast', beat = 0) {
      const v = THROATS[who], path = (p, k = 1) => [[0, p[0] * k], [len * 0.2, p[1] * k], [len * 0.62, p[2] * k], [len, p[3] * k]];
      const t = now(at), cut = (to) => { if (!beat) return to; const g = ctx.createGain(); g.gain.setValueAtTime(1, t); for (let s = beat; s < len - 0.2; s += beat) { g.gain.setTargetAtTime(0.07, t + s - 0.02, 0.005); g.gain.setTargetAtTime(1, t + s + 0.036, 0.01); } g.connect(to); return g; };
      const env = cut(way(t, [[0, 0.0001], [0.05, 1.5 * power], [len * 0.6, 1.6 * power], [len, 0.0001]], { wet: beat ? 0.3 : 0.55 }));
      const throat = ctx.createGain(); throat.gain.value = 0.55;
      const mouth = dirt(throat);
      for (const [f, q, loud] of v.mouth) {
        const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.Q.value = q; shape(b.frequency, t, path(f)); g.gain.value = loud; throat.connect(b).connect(g).connect(env);
      }
      const chest = ctx.createBiquadFilter(), cg = ctx.createGain(); chest.type = 'lowpass'; chest.frequency.value = 260; cg.gain.value = 0.35; throat.connect(chest).connect(cg).connect(env);
      const growl = ctx.createGain(); growl.gain.value = 0.5; growl.connect(mouth);          // cords that flutter
      const flutter = ctx.createGain(); flutter.gain.value = v.flutter[3]; flutter.connect(growl.gain);
      voice('sawtooth', t, len, [[0, v.flutter[0]], [len * 0.2, v.flutter[1]], [len, v.flutter[2]]], flutter);
      for (const k of [1, 1.013, 0.5]) { const g = ctx.createGain(); g.gain.value = 0.5; g.connect(growl); voice('sawtooth', t, len, path(v.pitch, k), g); }
      const air = ctx.createGain(); air.gain.value = v.air; air.connect(growl); hiss(t, len, 'lowpass', [[0, 900], [len * 0.2, 4200], [len, 500]], 0.7, air);
      const ring = ctx.createGain(), scream = way(t, [[0, 0.0001], [len * 0.16, v.shriek * power], [len * 0.55, v.shriek * 0.8 * power], [len * 0.9, 0.0001]], { wet: 0.8 }); ring.gain.value = 0; ring.connect(dirt(cut(scream)));
      voice('sine', t, len, [[0, 170], [len, 120]], ring.gain); voice('sawtooth', t, len, path(v.scream), ring);
    },
    // A fist on a huge chest: a hollow knock with a slap on top.
    drum(at = 0, power = 1, pan = 0) {
      const t = now(at);
      voice('sine', t, 0.24, [[0, 260], [0.05, 135], [0.22, 92]], way(t, [[0, 0.0001], [0.003, 0.7 * power], [0.22, 0.0001]], { pan: pan / 2, wet: 0.2 }));
      voice('triangle', t, 0.16, [[0, 760], [0.04, 430], [0.15, 330]], dirt(way(t, [[0, 0.0001], [0.002, 0.42 * power], [0.14, 0.0001]], { pan, wet: 0.45 }), SOFT));
      hiss(t, 0.06, 'bandpass', [[0, 1500], [0.05, 700]], 1.2, way(t, [[0, 0.0001], [0.001, 1.1 * power], [0.055, 0.0001]], { pan, wet: 0.3 }));
    },
    // A short "hoo" of an ape.
    hoot(at = 0, len = 0.2, power = 1) {
      const t = now(at), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 4; shape(b.frequency, t, [[0, 340], [len * 0.4, 620], [len, 360]]);
      b.connect(way(t, [[0, 0.0001], [len * 0.25, 0.9 * power], [len, 0.0001]], { wet: 0.5 }));
      for (const k of [1, 2.01]) voice('sawtooth', t, len, [[0, 150 * k], [len * 0.4, 290 * k], [len, 165 * k]], b);
      hiss(t, len, 'bandpass', [[0, 500], [len * 0.4, 900], [len, 450]], 2, b);
    },
    // Heavy chains: many small links knocking together, left and right.
    chain(at = 0, len = 0.8, power = 1) {
      const n = Math.max(4, Math.round(len * 26));
      for (let i = 0; i < n; i++) {
        const t = now(at + (i + Math.random() * 0.8) / n * len), base = 1150 + Math.random() * 1500, loud = (0.05 + Math.random() * 0.07) * power, to = way(t, [[0, 0.0001], [0.0015, loud], [0.09, 0.0001]], { pan: Math.random() * 1.6 - 0.8, wet: 0.35 });
        voice('square', t, 0.1, [[0, base]], to); voice('triangle', t, 0.1, [[0, base * 2.32]], to);
        hiss(t, 0.03, 'bandpass', [[0, 4200]], 2, way(t, [[0, 0.0001], [0.001, loud * 2.2], [0.028, 0.0001]], { wet: 0.2 }));
      }
    },
    // An iron weight hits the ground and rings.
    clang(at = 0, power = 1) {
      const t = now(at);
      [[1, 0.3, 1.1], [1.52, 0.2, 0.9], [2.44, 0.2, 0.7], [3.83, 0.12, 0.45], [5.9, 0.08, 0.3]].forEach(([k, loud, len]) => { for (const off of [0, 2.5]) voice('triangle', t, len + 0.05, [[0, 236 * k + off]], way(t, [[0, 0.0001], [0.002, loud * power], [len, 0.0001]], { wet: 0.5 })); });
      hiss(t, 0.06, 'highpass', [[0, 2200]], 0.7, way(t, [[0, 0.0001], [0.001, 0.7 * power], [0.055, 0.0001]], { wet: 0.4 }));
    },
    // Lightning: a buzz cut into random pieces, and dry cracks.
    zap(at = 0, len = 0.6, power = 1) {
      const t = now(at), cut = ctx.createGain(), to = way(t, [[0, 0.0001], [0.01, 0.3 * power], [len * 0.7, 0.2 * power], [len, 0.0001]], { wet: 0.4 }); cut.connect(to);
      for (let d = 0; d < len; d += 0.018 + Math.random() * 0.03) cut.gain.setValueAtTime(Math.random() < 0.45 ? 0.05 : 0.4 + Math.random() * 0.6, t + d);
      const buzz = dirt(cut), g = ctx.createGain(); g.gain.value = 0.4; g.connect(buzz); voice('sawtooth', t, len, [[0, 118], [len, 97]], g); voice('square', t, len, [[0, 1770], [len, 900]], g);
      hiss(t, len, 'highpass', [[0, 3200]], 0.7, cut);
      for (let i = 0; i < len * 7; i++) { const d = t + Math.random() * len; hiss(d, 0.03, 'highpass', [[0, 1800]], 0.5, way(d, [[0, 0.0001], [0.001, 0.5 * power], [0.025, 0.0001]], { pan: i % 2 ? 0.7 : -0.7, wet: 0.5 })); }
    },
    // One letter of the title lands. n goes from 0 to 1 along the name.
    letter(at = 0, n = 0) {
      const t = now(at), f = [220, 262, 294, 330, 392, 440, 523, 587, 659, 784, 880][Math.round(n * 10)];
      voice('square', t, 0.1, [[0, f * 1.5], [0.02, f]], way(t, [[0, 0.0001], [0.003, 0.2], [0.09, 0.0001]], { pan: n * 1.2 - 0.6, wet: 0.3 }));
      hiss(t, 0.06, 'lowpass', [[0, 2400], [0.05, 200]], 1, way(t, [[0, 0.0001], [0.002, 0.3], [0.055, 0.0001]], { pan: n * 1.2 - 0.6, wet: 0.2 }));
    },
    // The whole title is there: an anvil and a dark chord.
    stamp(at = 0) {
      const t = now(at);
      for (const k of [1, 2.76, 5.4, 8.9]) voice('triangle', t, 1, [[0, 415 * k]], way(t, [[0, 0.0001], [0.002, 0.16 / Math.sqrt(k)], [0.95 / Math.sqrt(k), 0.0001]], { wet: 0.6 }));
      for (const f of [110, 165, 220, 262]) voice('square', t, 0.75, [[0, f]], way(t, [[0, 0.0001], [0.005, 0.07], [0.7, 0.0001]], { wet: 0.4 }));
    },
    // Typing in the text box.
    type(at = 0, deep = false) { const t = now(at); voice('square', t, 0.03, [[0, deep ? 520 : 680]], way(t, [[0, 0.0001], [0.002, 0.12], [0.028, 0.0001]], { wet: 0.05 })); },
    // Waiting: a slow, low breath.
    breath(at = 0) {
      const t = now(at);
      hiss(t, 1.5, 'bandpass', [[0, 260], [0.6, 620], [1.5, 220]], 2.5, way(t, [[0, 0.0001], [0.5, 0.4], [1.45, 0.0001]], { wet: 0.4 }));
      const g = ctx.createGain(); g.gain.value = 0.5; g.connect(dirt(way(t, [[0, 0.0001], [0.35, 0.16], [1.3, 0.0001]], { wet: 0.3 })));
      voice('square', t, 1.35, [[0, 17], [1.3, 11]], g.gain); voice('sawtooth', t, 1.35, [[0, 64], [0.5, 82], [1.3, 50]], g);
    },
    // The player accepts the fight.
    fight(at = 0) {
      const t = now(at);
      [330, 494, 659, 988].forEach((f, i) => { const s = t + i * 0.05; voice('square', s, 0.2, [[0, f]], way(s, [[0, 0.0001], [0.003, 0.12], [i === 3 ? 0.2 : 0.06, 0.0001]], { wet: 0.4 })); });
      fx.stomp(at, 0.7);
    },
    // Silence everything, also what is still planned.
    stop(after = 0.06) { const t = ctx.currentTime; main.gain.setValueAtTime(main.gain.value, t); main.gain.linearRampToValueAtTime(0, t + after); setTimeout(() => main.disconnect(), after * 1000 + 50); },
  };
  return fx;
}
