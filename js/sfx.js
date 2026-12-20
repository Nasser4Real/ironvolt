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
  sergeant: { pitch: [122, 176, 164, 96], flutter: [84, 92, 78, 0.42], mouth: [[[520, 880, 800, 480], 7, 1.9], [[1250, 1750, 1600, 1100], 9, 1.6], [[2700, 3000, 2950, 2500], 8, 0.9]], air: 0.22, scream: [366, 528, 492, 288], shriek: 0.1 },
  reaper: { pitch: [74, 122, 98, 46], flutter: [22, 30, 16, 0.4], mouth: [[[360, 640, 540, 320], 5, 1.8], [[760, 1060, 930, 660], 6, 1.4], [[2500, 3300, 3000, 2200], 5, 0.6]], air: 1.1, scream: [480, 1180, 940, 340], shriek: 0.24 },
  nukem: { pitch: [128, 226, 196, 104], flutter: [44, 58, 34, 0.26], mouth: [[[560, 900, 840, 480], 5, 1.9], [[1000, 1380, 1260, 900], 7, 1.6], [[2500, 2900, 2750, 2300], 6, 0.8]], air: 0.4, scream: [384, 678, 588, 312], shriek: 0.12 },
  barserker: { pitch: [58, 116, 94, 40], flutter: [30, 46, 24, 0.48], mouth: [[[300, 880, 760, 320], 4, 1.7], [[640, 1520, 1280, 640], 6, 1.4], [[2200, 3300, 3000, 1900], 5, 0.7]], air: 0.7, scream: [300, 880, 720, 240], shriek: 0.28 },
  quagmire: { pitch: [165, 330, 290, 150], flutter: [40, 52, 34, 0.2], mouth: [[[620, 1020, 900, 560], 6, 2], [[1050, 1500, 1350, 1000], 8, 1.6], [[2400, 2850, 2700, 2300], 7, 0.8]], air: 0.3, scream: [495, 990, 870, 450], shriek: 0.1 },
  bravo: { pitch: [104, 208, 178, 92], flutter: [34, 46, 28, 0.22], mouth: [[[540, 900, 820, 480], 5, 2], [[940, 1280, 1180, 860], 7, 1.6], [[2350, 2700, 2600, 2200], 6, 0.75]], air: 0.32, scream: [312, 624, 534, 276], shriek: 0.12 },
  strongbob: { pitch: [230, 470, 420, 210], flutter: [27, 41, 22, 0.45], mouth: [[[760, 1180, 1060, 640], 6, 1.9], [[1500, 2050, 1900, 1300], 7, 1.5], [[2700, 3200, 3050, 2500], 7, 0.8]], air: 0.28, scream: [690, 1410, 1260, 630], shriek: 0.1 },
  chun: { pitch: [290, 610, 540, 270], flutter: [44, 58, 38, 0.14], mouth: [[[720, 1120, 1000, 640], 6, 2], [[1280, 1760, 1600, 1200], 8, 1.5], [[2800, 3300, 3100, 2700], 8, 0.8]], air: 0.34, scream: [870, 1830, 1620, 810], shriek: 0.08 },
  mind: { pitch: [112, 236, 204, 92], flutter: [62, 76, 54, 0.16], mouth: [[[420, 760, 690, 380], 6, 1.9], [[1000, 1500, 1380, 900], 8, 1.5], [[2500, 3100, 2950, 2300], 8, 0.8]], air: 0.5, scream: [360, 720, 640, 300], shriek: 0.06 },
  dog: { pitch: [142, 296, 250, 118], flutter: [24, 34, 19, 0.3], mouth: [[[460, 940, 820, 420], 5, 1.9], [[900, 1500, 1320, 820], 6, 1.5], [[2300, 2700, 2600, 2100], 6, 0.7]], air: 0.36, scream: [420, 880, 760, 350], shriek: 0.05 },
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
    // The cry of an electric machine: short bursts, one long note that shakes, a stutter, then everything rises. big: the whole phrase, or only its start.
    volt(at = 0, len = 1.5, power = 1, big = true) {
      const t0 = now(at), phrase = big // [start, length (shares of len), first pitch, last pitch]
        ? [[0, 0.06, 466, 466], [0.08, 0.06, 740, 740], [0.16, 0.045, 349, 349], [0.22, 0.34, 1245, 932], [0.585, 0.035, 622, 622], [0.64, 0.035, 988, 988], [0.695, 0.035, 622, 622], [0.75, 0.25, 587, 2350]]
        : [[0, 0.13, 466, 466], [0.18, 0.13, 740, 740], [0.36, 0.64, 1245, 831]];
      for (const [from, part, f, to] of phrase) {
        const t = t0 + from * len, d = part * len, long = d > 0.2, pan = long ? 0 : (f % 2 ? 0.4 : -0.4);
        const out = way(t, [[0, 0.0001], [0.006, 1.1 * power], [d * 0.8, 1 * power], [d, 0.0001]], { pan, wet: 0.35 }), mix = ctx.createGain(), hard = dirt(mix);
        for (const [hz, q, loud] of [[950, 2, 0.9], [2100, 4, 1.1], [3900, 5, 0.6]]) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; g.gain.value = loud; mix.connect(b).connect(g).connect(out); }
        const shake = ctx.createGain(); shake.gain.value = long ? 0.55 : 0.8; shake.connect(hard);
        if (long) { const deep = ctx.createGain(); deep.gain.value = 0.45; deep.connect(shake.gain); voice('square', t, d, [[0, 27], [d, 58]], deep); } // the long notes shake faster and faster
        const tone = voice('square', t, d, [[0, f], [d, to]], shake), bend = ctx.createGain(); bend.gain.value = f * 0.9; bend.connect(tone.frequency); voice('square', t, d, [[0, f * 1.5], [d, to * 1.5]], bend); // one wave bends the other: metal
        const low = ctx.createGain(); low.gain.value = 0.5; low.connect(shake); voice('sawtooth', t, d, [[0, f / 4], [d, to / 4]], low);
        const air = ctx.createGain(); air.gain.value = 0.35; air.connect(shake); hiss(t, d, 'highpass', [[0, 2600]], 0.7, air);
      }
    },
    // An arm that cuts the air, then stops dead.
    whip(at = 0, power = 1, pan = 0) {
      const t = now(at); hiss(t, 0.13, 'bandpass', [[0, 500], [0.1, 4600], [0.13, 2600]], 1.4, way(t, [[0, 0.0001], [0.09, 0.75 * power], [0.13, 0.0001]], { pan: -pan, wet: 0.25 }));
      hiss(t + 0.1, 0.06, 'highpass', [[0, 1500]], 0.6, dirt(way(t + 0.1, [[0, 0.0001], [0.002, 0.45 * power], [0.055, 0.0001]], { pan, wet: 0.5 })));
    },
    // Two fingers that snap.
    snap(at = 0, power = 1) { const t = now(at); hiss(t, 0.05, 'bandpass', [[0, 2300]], 3, way(t, [[0, 0.0001], [0.002, 1.1 * power], [0.045, 0.0001]], { wet: 0.6 })); voice('sine', t, 0.04, [[0, 1700], [0.04, 900]], way(t, [[0, 0.0001], [0.002, 0.25 * power], [0.038, 0.0001]], { wet: 0.5 })); },
    // A crowd that screams: breath, and many voices that slide.
    cheer(at = 0, len = 2, power = 1) {
      const t = now(at), out = way(t, [[0, 0.0001], [len * 0.2, 0.24 * power], [len * 0.6, 0.2 * power], [len, 0.0001]], { wet: 0.8 }); hiss(t, len, 'bandpass', [[0, 900], [len * 0.3, 1700], [len, 1100]], 0.8, out);
      for (let i = 0; i < 9; i++) { const d = Math.random() * len * 0.4, l = 0.5 + Math.random() * (len * 0.5 - 0.1), f = 520 + i * 95; voice('triangle', t + d, l, [[0, f], [l * 0.4, f * 1.5], [l, f * 1.1]], way(t + d, [[0, 0.0001], [l * 0.3, 0.035 * power], [l, 0.0001]], { pan: i % 2 ? 0.7 : -0.7, wet: 0.8 })); }
    },
    // The band: a bass line, a drum and snaps. One beat lasts 0.57 s, like the lights of the stage.
    groove(at = 0, beats = 8, power = 1) {
      const B = 0.57, bass = [0, null, 0, 3, 5, null, 5, 6, 7, null, 5, 3, 0, null, -2, null];
      for (let i = 0; i < beats; i++) { const t = now(at + i * B); if (i % 2) this.snap(at + i * B, 0.3 * power); else voice('sine', t, 0.16, [[0, 170], [0.15, 52]], way(t, [[0, 0.0001], [0.004, 0.4 * power], [0.15, 0.0001]], { wet: 0.1 })); }
      for (let i = 0; i < beats * 2; i++) { const n = bass[i % 16], t = now(at + i * B / 2); if (n === null) continue; const b = ctx.createBiquadFilter(); b.type = 'lowpass'; shape(b.frequency, t, [[0, 1100], [0.2, 320]]); b.connect(way(t, [[0, 0.0001], [0.008, 0.22 * power], [0.2, 0.0001]], { wet: 0.15 })); voice('sawtooth', t, 0.21, [[0, 110 * 2 ** (n / 12)]], b); voice('square', t, 0.21, [[0, 220 * 2 ** (n / 12)]], b); }
    },
    // A jump through space: the air closes, then opens again.
    blink(at = 0, power = 1, pan = 0) {
      const t = now(at); voice('sine', t, 0.2, [[0, 320], [0.08, 2400], [0.2, 180]], way(t, [[0, 0.0001], [0.07, 0.22 * power], [0.2, 0.0001]], { pan, wet: 0.8 })); hiss(t, 0.16, 'bandpass', [[0, 700], [0.08, 5200], [0.16, 900]], 3, way(t, [[0, 0.0001], [0.07, 0.4 * power], [0.16, 0.0001]], { pan, wet: 0.5 }));
    },
    // A wave of pure will: it falls from high to very low and shakes the room.
    pulse(at = 0, power = 1) {
      const t = now(at); voice('sine', t, 0.8, [[0, 760], [0.12, 190], [0.8, 38]], way(t, [[0, 0.0001], [0.015, 0.6 * power], [0.3, 0.34 * power], [0.8, 0.0001]], { wet: 0.6 })); hiss(t, 0.5, 'lowpass', [[0, 3000], [0.5, 160]], 2, way(t, [[0, 0.0001], [0.02, 0.4 * power], [0.5, 0.0001]], { wet: 0.7 }));
    },
    // A thought that sings: two pure notes that tremble, too close to each other.
    mind(at = 0, len = 2, power = 1) {
      const t = now(at), to = way(t, [[0, 0.0001], [len * 0.3, 0.13 * power], [len * 0.75, 0.1 * power], [len, 0.0001]], { wet: 1 }), steps = Math.ceil(len / 0.04);
      for (const [f, off] of [[440, 0], [466, 1.3], [659, 2.1]]) { const bend = []; for (let i = 0; i <= steps; i++) { const d = i / steps; bend.push([d * len, f * (1 + 0.5 * d * d) * (1 + 0.018 * Math.sin(d * len * 36 + off))]); } voice('sine', t, len, bend, to); }
    },
    // A spring that is let go: one note that swings up and down until it is quiet. high: 1 is low, 1.5 a small one.
    boing(at = 0, power = 1, high = 1) {
      const t = now(at), f = 150 * high, bend = []; for (let i = 0; i <= 28; i++) { const s = i * 0.025; bend.push([s, f * (1 + 0.5 * Math.exp(-s * 4.5) * Math.cos(s * 62) + 0.35 * s)]); }
      voice('triangle', t, 0.7, bend, way(t, [[0, 0.0001], [0.006, 0.5 * power], [0.2, 0.24 * power], [0.69, 0.0001]], { wet: 0.3 })); voice('square', t, 0.45, bend.map(([s, v]) => [s, v * 2]).slice(0, 18), way(t, [[0, 0.0001], [0.004, 0.06 * power], [0.44, 0.0001]], { wet: 0.2 }));
    },
    // Rubber that is pulled: it climbs, and it creaks.
    pull(at = 0, len = 1, power = 1) {
      const t = now(at), to = way(t, [[0, 0.0001], [len * 0.2, 0.09 * power], [len * 0.92, 0.16 * power], [len, 0.0001]], { wet: 0.3 }); voice('triangle', t, len, [[0, 130], [len, 560]], to); voice('sawtooth', t, len, [[0, 131], [len, 566]], way(t, [[0, 0.0001], [len * 0.9, 0.035 * power], [len, 0.0001]], { wet: 0.2 }));
      for (let d = 0.05, i = 0; d < len - 0.06; d += 0.11 - 0.05 * d / len, i++) hiss(t + d, 0.04, 'bandpass', [[0, 900 + 1500 * d / len], [0.04, 1300 + 1900 * d / len]], 9, way(t + d, [[0, 0.0001], [0.008, (0.25 + (i % 3) * 0.1) * power], [0.038, 0.0001]], { wet: 0.3 }));
    },
    // A dog next to you.
    woof(at = 0, power = 1) {
      const t = now(at), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 720; b.Q.value = 1.4; b.connect(way(t, [[0, 0.0001], [0.012, 0.7 * power], [0.09, 0.4 * power], [0.17, 0.0001]], { wet: 0.4 }));
      const d = dirt(b), g = ctx.createGain(); g.gain.value = 0.5; g.connect(d); voice('sawtooth', t, 0.17, [[0, 150], [0.045, 290], [0.17, 105]], g); hiss(t, 0.12, 'bandpass', [[0, 1100], [0.12, 500]], 1, g);
    },
    // A very small guitar: chords that skip.
    strum(at = 0, power = 1) {
      const chords = [[0, 4, 7, 12], [5, 9, 12, 17], [7, 11, 14, 19], [0, 4, 7, 12]];
      [[0, 0, 1], [0.3, 0, 0.6], [0.45, 0, 0.8], [0.75, 1, 1], [1.05, 1, 0.6], [1.2, 1, 0.8], [1.5, 2, 1], [1.8, 2, 0.6], [1.95, 2, 0.8], [2.25, 3, 1], [2.55, 3, 0.7]].forEach(([d, k, loud], n) => chords[k].forEach((s, i) => {
        const t = now(at + d + (n % 3 === 1 ? 3 - i : i) * 0.013), f = 392 * 2 ** (s / 12), to = way(t, [[0, 0.0001], [0.003, 0.11 * loud * power], [0.09, 0.045 * loud * power], [0.34, 0.0001]], { pan: 0.2, wet: 0.3 }); voice('triangle', t, 0.34, [[0, f]], to); voice('sine', t, 0.15, [[0, f * 2]], way(t, [[0, 0.0001], [0.003, 0.04 * loud * power], [0.14, 0.0001]], { wet: 0.2 }));
      }));
    },
    // A large gong: notes that do not belong together and die slowly.
    gong(at = 0, power = 1) {
      const t = now(at); for (const [k, loud, len] of [[1, 0.3, 2.4], [1.47, 0.22, 2], [2.09, 0.2, 1.6], [2.56, 0.14, 1.2], [3.39, 0.12, 0.9], [4.2, 0.08, 0.6]]) voice('sine', t, len, [[0, 178 * k * 1.02], [0.3, 178 * k]], way(t, [[0, 0.0001], [0.012, loud * power], [len, 0.0001]], { wet: 0.7 }));
      hiss(t, 0.5, 'bandpass', [[0, 2600], [0.5, 1200]], 1, way(t, [[0, 0.0001], [0.02, 0.12 * power], [0.48, 0.0001]], { wet: 0.7 }));
    },
    // Strings that are plucked: five notes, a slow phrase.
    zither(at = 0, power = 1) {
      for (const [d, n, loud] of [[0, 0, 1], [0.28, 7, 0.8], [0.56, 9, 0.9], [0.7, 12, 0.8], [0.98, 9, 0.7], [1.4, 7, 0.9], [1.68, 4, 0.8], [1.82, 2, 0.6], [2.1, 4, 0.8], [2.66, 0, 1], [2.72, 7, 0.6], [2.78, 12, 0.6]]) {
        const t = now(at + d), f = 293.7 * 2 ** (n / 12), to = way(t, [[0, 0.0001], [0.004, 0.3 * loud * power], [0.12, 0.12 * loud * power], [0.8, 0.0001]], { pan: n / 24 - 0.25, wet: 0.5 }); voice('triangle', t, 0.8, [[0, f * 1.03], [0.05, f]], to); voice('sawtooth', t, 0.12, [[0, f * 2]], way(t, [[0, 0.0001], [0.003, 0.05 * loud * power], [0.11, 0.0001]], { wet: 0.3 }));
      }
    },
    // Bubbles: round notes that rise, in small groups.
    bubbles(at = 0, len = 1, power = 1) {
      for (let d = 0; d < len; d += 0.03 + Math.random() * 0.09) { const t = now(at + d), f = 320 + Math.random() * 900, l = 0.04 + Math.random() * 0.06; voice('sine', t, l, [[0, f], [l, f * 2.1]], way(t, [[0, 0.0001], [0.006, 0.28 * power * (0.4 + Math.random() * 0.6)], [l, 0.0001]], { pan: Math.random() * 1.4 - 0.7, wet: 0.5 })); }
    },
    // A squeezebox plays a short tune of sailors, two times three notes to a bar.
    shanty(at = 0, power = 1) {
      const tune = [0, 4, 7, 9, null, 7, 5, 7, 5, 4, 2, null, 0, 2, 4, 7, null, 4, 2, 4, -1, 0, null, null], step = 0.165;
      tune.forEach((n, i) => {
        const t = now(at + i * step), low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 2300;
        if (n !== null) { const len = tune[i + 1] === null ? step * 1.9 : step * 0.9; low.connect(way(t, [[0, 0.0001], [0.03, 0.1 * power], [len * 0.8, 0.08 * power], [len, 0.0001]], { pan: 0.15, wet: 0.35 })); for (const k of [1, 1.008, 2]) voice(k === 2 ? 'triangle' : 'square', t, len, [[0, 392 * 2 ** (n / 12) * k]], low); }
        if (i % 3 === 0) voice('triangle', t, 0.16, [[0, i % 6 ? 294 : 196]], way(t, [[0, 0.0001], [0.01, 0.16 * power], [0.15, 0.0001]], { pan: -0.2, wet: 0.2 }));
      });
    },
    // Muscles that swell: the creak of a balloon under pressure.
    swell(at = 0, len = 0.4, power = 1) {
      const t = now(at), out = way(t, [[0, 0.0001], [len * 0.7, 0.4 * power], [len, 0.0001]], { wet: 0.3 }), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 6; shape(b.frequency, t, [[0, 420], [len, 1900]]); b.connect(dirt(out));
      voice('sawtooth', t, len, [[0, 38], [len * 0.8, 130], [len, 150]], b); voice('square', t, len, [[0, 210], [len, 620]], b);
    },
    // The alarm of a parked car.
    caralarm(at = 0, len = 1.6, power = 1) {
      const t = now(at), out = way(t, [[0, 0.0001], [0.02, 0.075 * power], [len * 0.8, 0.06 * power], [len, 0.0001]], { pan: 0.5, wet: 0.7 });
      for (let d = 0, i = 0; d < len - 0.05; d += 0.17, i++) voice('square', t + d, 0.15, [[0, i % 2 ? 690 : 920], [0.14, i % 2 ? 700 : 930]], out);
    },
    // A dog, far away.
    bark(at = 0, power = 1) {
      const t = now(at), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 950; b.Q.value = 2; b.connect(way(t, [[0, 0.0001], [0.015, 0.5 * power], [0.09, 0.3 * power], [0.15, 0.0001]], { pan: -0.6, wet: 0.9 }));
      const d = dirt(b), g = ctx.createGain(); g.gain.value = 0.5; g.connect(d); voice('sawtooth', t, 0.15, [[0, 260], [0.04, 430], [0.15, 170]], g); hiss(t, 0.12, 'bandpass', [[0, 1400], [0.12, 700]], 1, g);
    },
    crickets(at = 0, len = 3, power = 1) { for (let d = 0, i = 0; d < len; d += 0.42 + (i % 3) * 0.09, i++) for (let k = 0; k < 3; k++) { const t = now(at + d + k * 0.045); voice('sine', t, 0.035, [[0, 4300 + (i % 2) * 260]], way(t, [[0, 0.0001], [0.008, 0.035 * power], [0.034, 0.0001]], { pan: i % 2 ? 0.7 : -0.7, wet: 0.4 })); } },
    // One jump of lightning from one side to the other.
    dash(at = 0, power = 1, pan = 0) {
      const t = now(at); hiss(t, 0.17, 'bandpass', [[0, 700], [0.05, 5200], [0.16, 900]], 1.2, way(t, [[0, 0.0001], [0.03, 0.8 * power], [0.16, 0.0001]], { pan, wet: 0.4 }));
      voice('sawtooth', t, 0.15, [[0, 240], [0.05, 2300], [0.14, 160]], dirt(way(t, [[0, 0.0001], [0.02, 0.14 * power], [0.14, 0.0001]], { pan: -pan, wet: 0.5 })));
    },
    // A machine that fills with power: notes that climb over a rising tone.
    charge(at = 0, len = 1.2, power = 1) {
      const t = now(at); voice('sawtooth', t, len, [[0, 110], [len * 0.9, 880], [len, 820]], dirt(way(t, [[0, 0.0001], [len * 0.8, 0.11 * power], [len, 0.0001]], { wet: 0.5 }), SOFT));
      for (let i = 0; i < 12; i++) { const d = t + len * (i / 12) ** 0.8, f = 440 * 2 ** ([0, 4, 7, 12][i % 4] / 12 + Math.floor(i / 4) * 0.5); voice('square', d, 0.09, [[0, f]], way(d, [[0, 0.0001], [0.005, 0.1 * power], [0.085, 0.0001]], { pan: i % 2 ? 0.5 : -0.5, wet: 0.5 })); }
    },
    // A heart monitor.
    beep(at = 0, power = 1) { const t = now(at); voice('sine', t, 0.11, [[0, 1046]], way(t, [[0, 0.0001], [0.006, 0.12 * power], [0.07, 0.1 * power], [0.105, 0.0001]], { wet: 0.35 })); },
    // A high voltage line.
    hum(at = 0, len = 2, power = 1) { const t = now(at), to = way(t, [[0, 0.0001], [len * 0.2, 0.07 * power], [len * 0.8, 0.07 * power], [len, 0.0001]], { wet: 0.2 }), d = dirt(to); voice('sawtooth', t, len, [[0, 100]], d); voice('sawtooth', t, len, [[0, 100.7]], d); voice('square', t, len, [[0, 400]], to); },
    // The whistle of a drill sergeant: two close, high notes with a small ball that rolls inside.
    whistle(at = 0, len = 0.4, power = 1) {
      const t = now(at), roll = ctx.createGain(), to = way(t, [[0, 0.0001], [0.02, 0.13 * power], [len * 0.8, 0.12 * power], [len, 0.0001]], { wet: 0.55 }); roll.gain.value = 0.6; roll.connect(to);
      const depth = ctx.createGain(); depth.gain.value = 0.4; depth.connect(roll.gain); voice('sine', t, len, [[0, 34], [len, 40]], depth);
      for (const f of [2350, 2480]) voice('triangle', t, len, [[0, f * 0.86], [0.04, f], [len * 0.8, f * 1.02], [len, f * 0.8]], roll);
      hiss(t, len, 'bandpass', [[0, 2600]], 3, roll);
    },
    // An air raid siren that climbs and falls.
    siren(at = 0, len = 1.4, power = 1) {
      const t = now(at), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.value = 1100;
      b.connect(way(t, [[0, 0.0001], [0.15, 0.16 * power], [len * 0.7, 0.2 * power], [len, 0.0001]], { wet: 0.8 }));
      for (const k of [1, 1.2, 1.006]) voice('sawtooth', t, len, [[0, 260 * k], [len * 0.45, 720 * k], [len * 0.7, 700 * k], [len, 330 * k]], b);
    },
    // Steam leaves a valve.
    steam(at = 0, len = 0.6, power = 1) {
      for (const pan of [-0.7, 0.7]) { const t = now(at + (pan > 0 ? 0.04 : 0)); hiss(t, len, 'bandpass', [[0, 6800], [len, 2600]], 0.9, way(t, [[0, 0.0001], [0.012, 0.42 * power], [len * 0.4, 0.2 * power], [len, 0.0001]], { pan, wet: 0.35 })); }
    },
    // A death bell: the odd, slow tones of a church bell.
    bell(at = 0, power = 1) {
      const t = now(at);
      [[0.5, 0.2, 2.6], [1, 0.26, 2.1], [1.19, 0.2, 1.7], [1.5, 0.13, 1.3], [2, 0.2, 1.2], [2.52, 0.1, 0.8], [3.01, 0.09, 0.6], [4.2, 0.07, 0.4]].forEach(([k, loud, len]) => { for (const off of [0, 1.6]) voice('sine', t, len + 0.05, [[0, 294 * k + off]], way(t, [[0, 0.0001], [0.004, loud * power], [len, 0.0001]], { wet: 0.6 })); });
      hiss(t, 0.05, 'bandpass', [[0, 2600]], 1, way(t, [[0, 0.0001], [0.001, 0.5 * power], [0.045, 0.0001]], { wet: 0.4 }));
    },
    // A ghost: three thin voices that slide and tremble, with wind inside.
    wail(at = 0, len = 1.2, power = 1) {
      const t = now(at), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 3; shape(b.frequency, t, [[0, 600], [len * 0.4, 1500], [len, 700]]);
      b.connect(way(t, [[0, 0.0001], [len * 0.25, 0.3 * power], [len * 0.65, 0.26 * power], [len, 0.0001]], { wet: 0.9 }));
      [1, 1.19, 1.498].forEach((k, i) => { const o = voice('sawtooth', t, len, [[0, 330 * k], [len * 0.4, 590 * k], [len, 290 * k]], b), g = ctx.createGain(); g.gain.value = 9 + i * 4; g.connect(o.frequency); voice('sine', t, len, [[0, 5 + i]], g); });
      hiss(t, len, 'bandpass', [[0, 700], [len * 0.4, 1900], [len, 600]], 6, b);
    },
    // Walls that fall: a low roll and stones that knock.
    crumble(at = 0, len = 1.6, power = 1) {
      const t = now(at), to = dirt(way(t, [[0, 0.0001], [0.06, 0.55 * power], [len * 0.5, 0.3 * power], [len, 0.0001]], { wet: 0.4 }), SOFT); hiss(t, len, 'lowpass', [[0, 700], [len, 220]], 1, to);
      for (let i = 0; i < len * 11; i++) { const d = Math.random() * len * 0.9, k = now(at + d), f = 120 + Math.random() * 260; voice('triangle', k, 0.08, [[0, f * 1.6], [0.07, f]], way(k, [[0, 0.0001], [0.002, 0.3 * power * (1 - d / len)], [0.07, 0.0001]], { pan: Math.random() * 1.4 - 0.7, wet: 0.3 })); }
    },
    // Fire that cracks.
    crackle(at = 0, len = 2, power = 1) {
      const t = now(at); hiss(t, len, 'bandpass', [[0, 500], [len, 620]], 0.8, way(t, [[0, 0.0001], [len * 0.2, 0.07 * power], [len * 0.8, 0.06 * power], [len, 0.0001]]));
      for (let d = 0; d < len; d += 0.03 + Math.random() * 0.13) { const k = now(at + d); hiss(k, 0.02, 'bandpass', [[0, 1500 + Math.random() * 3500]], 3, way(k, [[0, 0.0001], [0.001, (0.1 + Math.random() * 0.35) * power], [0.018, 0.0001]], { pan: Math.random() - 0.5, wet: 0.15 })); }
    },
    // The blades of a helicopter that passes.
    rotor(at = 0, len = 2, power = 1) {
      for (let d = 0; d < len; d += 0.085) { const t = now(at + d), v = Math.sin(d / len * Math.PI) * power, pan = d / len * 1.4 - 0.7; hiss(t, 0.06, 'lowpass', [[0, 900], [0.06, 300]], 2, way(t, [[0, 0.0001], [0.006, 1.4 * v + 0.0002], [0.055, 0.0001]], { pan, wet: 0.2 })); }
    },
    // Melted metal that falls and boils.
    pour(at = 0, len = 2, power = 1) {
      const t = now(at), env = (k) => [[0, 0.0001], [len * 0.15, k * power], [len * 0.8, k * 0.8 * power], [len, 0.0001]]; hiss(t, len, 'bandpass', [[0, 900], [len * 0.5, 1500], [len, 800]], 0.9, way(t, env(0.2), { pan: 0.35, wet: 0.3 })); hiss(t, len, 'lowpass', [[0, 260], [len, 200]], 1, way(t, env(0.3), { pan: 0.35 }));
      for (let d = 0.1; d < len - 0.15; d += 0.06 + Math.random() * 0.14) { const k = now(at + d), f = 180 + Math.random() * 260; voice('sine', k, 0.09, [[0, f], [0.08, f * 2.1]], way(k, [[0, 0.0001], [0.01, 0.16 * power], [0.085, 0.0001]], { pan: 0.35, wet: 0.2 })); }
    },
    // Big wheels: one heavy click for each tooth.
    gears(at = 0, teeth = 6, power = 1) {
      for (let i = 0; i < teeth; i++) { const t = now(at + i * 0.28), k = i % 2 ? 0.84 : 1, to = way(t, [[0, 0.0001], [0.002, 0.2 * power], [0.16, 0.0001]], { pan: -0.4, wet: 0.45 }); for (const f of [310, 467, 811]) voice('triangle', t, 0.17, [[0, f * k]], to); hiss(t, 0.03, 'bandpass', [[0, 1900]], 2, to); }
    },
    // An old taxi: two notes that do not go well together, short then long.
    horn(at = 0, power = 1, pan = 0) {
      for (const [d, len] of [[0, 0.11], [0.17, 0.3]]) { const t = now(at + d), b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 0.9; b.frequency.value = 1250; b.connect(way(t, [[0, 0.0001], [0.012, 0.3 * power], [len - 0.03, 0.26 * power], [len, 0.0001]], { pan, wet: 0.5 })); for (const f of [415, 523, 418]) voice('sawtooth', t, len, [[0, f * 0.96], [0.03, f], [len, f * 0.985]], b); }
    },
    // Planes that pass over: engines that are not quite in tune.
    planes(at = 0, len = 3, power = 1) {
      const t = now(at), b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = 2; shape(b.frequency, t, [[0, 320], [len * 0.5, 900], [len, 260]]); b.connect(way(t, [[0, 0.0001], [len * 0.5, 0.16 * power], [len, 0.0001]], { wet: 0.4 }));
      for (const f of [98, 101.5, 147, 151]) voice('sawtooth', t, len, [[0, f * 1.04], [len * 0.5, f], [len, f * 0.93]], b);
    },
    // Shells that burst far away.
    flak(at = 0, shots = 3, power = 1) {
      for (let i = 0; i < shots; i++) { const t = now(at + i * 0.31 + Math.random() * 0.12), v = power * (0.6 + Math.random() * 0.4), to = dirt(way(t, [[0, 0.0001], [0.005, 0.5 * v], [0.09, 0.2 * v], [0.4, 0.0001]], { pan: i % 2 ? 0.6 : -0.6, wet: 0.7 }), SOFT); voice('sine', t, 0.3, [[0, 210], [0.12, 80], [0.3, 55]], to); hiss(t, 0.4, 'lowpass', [[0, 1600], [0.4, 240]], 1, to); }
    },
    // Thunder: a crack that tears, then a long roll. The middle of the sound is what a phone can play.
    thunder(at = 0, power = 1) {
      const t = now(at);
      hiss(t, 0.16, 'highpass', [[0, 1400], [0.15, 600]], 0.7, way(t, [[0, 0.0001], [0.003, 0.7 * power * power], [0.05, 0.2 * power * power], [0.15, 0.0001]], { pan: 0.2, wet: 0.5 }));
      const roll = dirt(way(t, [[0, 0.0001], [0.03, 1.1 * power], [0.22, 0.4 * power], [0.4, 0.8 * power], [0.75, 0.28 * power], [1, 0.45 * power], [1.7, 0.0001]], { pan: -0.2, wet: 0.7 }), SOFT);
      hiss(t, 1.7, 'lowpass', [[0, 900], [0.4, 420], [1.7, 160]], 0.9, roll); hiss(t, 1.4, 'bandpass', [[0, 340], [1.4, 170]], 1.2, roll);
    },
    // Teeth of a skull.
    chatter(at = 0, len = 0.5, power = 1) {
      for (let i = 0; i < len / 0.06; i++) {
        const t = now(at + i * 0.06 + Math.random() * 0.012), f = 900 + (i % 2) * 260 + Math.random() * 120, pan = i % 4 < 2 ? -0.6 : 0.6;
        voice('triangle', t, 0.035, [[0, f * 1.6], [0.01, f]], way(t, [[0, 0.0001], [0.001, 0.34 * power], [0.03, 0.0001]], { pan, wet: 0.25 }));
        hiss(t, 0.02, 'bandpass', [[0, 2900]], 2, way(t, [[0, 0.0001], [0.001, 0.4 * power], [0.018, 0.0001]], { pan, wet: 0.2 }));
      }
    },
    // A bomb that falls: a whistle that goes down and grows.
    bombfall(at = 0, len = 0.8, power = 1) {
      const t = now(at), to = way(t, [[0, 0.004], [len * 0.9, 0.2 * power], [len, 0.0001]], { wet: 0.4 });
      for (const k of [1, 1.006, 2]) { const g = ctx.createGain(); g.gain.value = k > 1.5 ? 0.25 : 0.6; g.connect(to); voice('triangle', t, len, [[0, 2100 * k], [len, 620 * k]], g); }
      hiss(t, len, 'bandpass', [[0, 3000], [len, 900]], 3, to);
    },
    // The great explosion: a crack, then a long roll of thunder that slowly goes away.
    nuke(at = 0, len = 2.2, power = 1) {
      const t = now(at);
      voice('sine', t, len, [[0, 130], [0.4, 48], [len, 30]], way(t, [[0, 0.0001], [0.01, 0.7 * power], [len, 0.0001]], { wet: 0.2 }));
      const body = dirt(way(t, [[0, 0.0001], [0.02, 0.5 * power], [len * 0.35, 0.3 * power], [len, 0.0001]], { wet: 0.6 })); hiss(t, len, 'lowpass', [[0, 2600], [0.3, 900], [len, 140]], 0.7, body);
      for (let i = 0; i < 7; i++) { const d = t + 0.1 + i * len * 0.11 + Math.random() * 0.08; hiss(d, 0.3, 'bandpass', [[0, 420 + Math.random() * 300], [0.28, 160]], 1.2, way(d, [[0, 0.0001], [0.02, 0.7 * power / (1 + i * 0.4)], [0.28, 0.0001]], { pan: Math.random() * 1.4 - 0.7, wet: 0.5 })); }
    },
    // A short burst of a machine gun.
    gun(at = 0, shots = 3, power = 1) {
      for (let i = 0; i < shots; i++) {
        const t = now(at + i * 0.068), pan = i % 2 ? 0.45 : -0.45;
        hiss(t, 0.09, 'lowpass', [[0, 6500], [0.08, 500]], 0.8, way(t, [[0, 0.0001], [0.001, 0.8 * power], [0.085, 0.0001]], { pan, wet: 0.4 }));
        voice('square', t, 0.06, [[0, 310], [0.05, 90]], way(t, [[0, 0.0001], [0.001, 0.3 * power], [0.055, 0.0001]], { pan, wet: 0.2 }));
      }
    },
    // A counter of radiation: dry clicks at random.
    geiger(at = 0, len = 1.5, power = 1) { for (let d = 0; d < len; d += 0.03 + Math.random() * 0.16) { const t = now(at + d); hiss(t, 0.012, 'bandpass', [[0, 3800]], 1.5, way(t, [[0, 0.0001], [0.001, 0.4 * power], [0.011, 0.0001]], { pan: 0.4, wet: 0.1 })); } },
    // Light on a pair of glasses.
    glint(at = 0, power = 1) { [2093, 3136, 4186].forEach((f, i) => { const t = now(at + i * 0.05); voice('sine', t, 0.5, [[0, f]], way(t, [[0, 0.0001], [0.003, 0.07 * power], [0.45, 0.0001]], { pan: i * 0.4 - 0.4, wet: 0.7 })); }); },
    // A heavy blade dragged on the floor.
    scrape(at = 0, len = 0.7, power = 1) {
      const t = now(at), to = way(t, [[0, 0.0001], [len * 0.2, 0.42 * power], [len * 0.8, 0.3 * power], [len, 0.0001]], { pan: 0.3, wet: 0.4 }), shake = ctx.createGain(); shake.gain.value = 0.5; shake.connect(to);
      voice('sawtooth', t, len, [[0, 46], [len, 71]], shake.gain);
      hiss(t, len, 'bandpass', [[0, 2300], [len, 3600]], 7, shake); hiss(t, len, 'bandpass', [[0, 1150], [len, 1700]], 9, shake);
    },
    // One cut: air that tears, then steel that rings.
    slash(at = 0, power = 1) {
      const t = now(at);
      hiss(t, 0.28, 'bandpass', [[0, 900], [0.12, 6800], [0.28, 1500]], 1.4, way(t, [[0, 0.0001], [0.1, 1.1 * power], [0.27, 0.0001]], { pan: -0.2, wet: 0.5 }));
      for (const [k, len] of [[1, 0.9], [1.47, 0.7], [2.09, 0.5]]) voice('triangle', t + 0.08, len, [[0, 1860 * k]], way(t + 0.08, [[0, 0.0001], [0.004, 0.09 * power / k], [len - 0.05, 0.0001]], { wet: 0.7 }));
    },
    // Dark voices, far away: a minor chord with one sour note.
    choir(at = 0, len = 2.2, power = 1) {
      const t = now(at), to = way(t, [[0, 0.0001], [len * 0.25, 0.3 * power], [len * 0.7, 0.24 * power], [len, 0.0001]], { wet: 1 });
      for (const [f, q, loud] of [[620, 6, 1], [1050, 8, 0.7], [2600, 8, 0.25]]) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = loud; b.connect(g).connect(to); [147, 174.6, 220, 233.1, 293.7].forEach((n, i) => { for (const off of [-1.2, 1.4]) voice('sawtooth', t, len, [[0, n + off], [len, (n + off) * (i % 2 ? 0.985 : 1)]], b); }); }
    },
    // Two beats of a huge heart. The second layer makes it audible on a phone.
    heart(at = 0, power = 1) {
      for (const [late, loud] of [[0, 1], [0.24, 0.7]]) {
        const t = now(at + late), v = loud * power;
        voice('sine', t, 0.22, [[0, 120], [0.06, 62], [0.2, 45]], way(t, [[0, 0.0001], [0.008, 0.6 * v], [0.2, 0.0001]], { wet: 0.2 }));
        voice('triangle', t, 0.14, [[0, 330], [0.05, 190], [0.13, 140]], dirt(way(t, [[0, 0.0001], [0.006, 0.12 * v], [0.12, 0.0001]], { wet: 0.3 }), SOFT));
      }
    },
    // A motor in a joint.
    servo(at = 0, len = 0.15, power = 1) { const t = now(at); voice('square', t, len, [[0, 420], [len * 0.6, 980], [len, 760]], way(t, [[0, 0.0001], [0.01, 0.06 * power], [len, 0.0001]], { pan: 0.3, wet: 0.2 })); },
    // A roll on a military drum, with a last strong hit.
    snare(at = 0, len = 0.8, power = 1) {
      const n = Math.round(len / 0.055);
      for (let i = 0; i <= n; i++) {
        const t = now(at + i * 0.055), loud = (i === n ? 0.8 : 0.16 + 0.24 * i / n) * power, end = i === n ? 0.2 : 0.06;
        hiss(t, end, 'bandpass', [[0, 3400], [end, 1900]], 0.7, way(t, [[0, 0.0001], [0.002, loud], [end, 0.0001]], { pan: i % 2 ? 0.2 : -0.2, wet: 0.3 }));
        voice('triangle', t, 0.07, [[0, 300], [0.06, 185]], way(t, [[0, 0.0001], [0.002, loud * 0.5], [0.065, 0.0001]], { wet: 0.2 }));
      }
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
