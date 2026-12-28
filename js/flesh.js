// The muscles that run from one bone to another, worked out again in every pose: the lats (from the ribs, under the armpit, onto
// the upper arm) and the woman's glutes (from the pelvis onto the thigh). Each is a soft tube along a curve between bones 'a' and 'b'.
// Used by js/live3d.js, and by the lab. A bone is a 4x4 matrix, column by column. Meters.
// pts: [bone, place, half width, half thickness]. A lat's places on the arm: [down from the shoulder, toward the ribs].
export const TUBES = {
  // The glute is full and round when standing. As the hip bends it is stretched over the bone: longer and flatter, one line with the back
  // of the thigh. `bent`: the same points with the thigh at BENT radians forward.
  seat: { rings: 45, seg: 26, pts: [['a', [0.062, 0.045, -0.02], 0.05, 0.04], ['a', [0.074, -0.015, -0.044], 0.077, 0.07], ['a', [0.079, -0.075, -0.054], 0.084, 0.08], ['a', [0.084, -0.13, -0.046], 0.082, 0.073], ['b', [0, -0.15, -0.026], 0.07, 0.054], ['b', [0, -0.25, -0.004], 0.05, 0.034]],
    bent: [[[0.062, 0.045, -0.016], 0.05, 0.038], [[0.072, -0.004, -0.032], 0.073, 0.06], [[0.08, -0.052, -0.026], 0.08, 0.067], [[0.086, -0.084, 0.018], 0.081, 0.064], [[0, -0.14, -0.026], 0.074, 0.054], [[0, -0.25, -0.004], 0.05, 0.034]] },
  man: { rings: 26, seg: 16, pts: [['a', [0.112, -0.05, -0.04], 0.04, 0.03], ['a', [0.14, 0.03, -0.034], 0.05, 0.042], ['a', [0.156, 0.095, -0.032], 0.045, 0.041], ['b', [0.08, 0.028], 0.036, 0.035], ['b', [0.165, 0.012], 0.014, 0.014]] },
  woman: { rings: 26, seg: 16, pts: [['a', [0.09, 0.03, -0.03], 0.024, 0.02], ['a', [0.12, 0.066, -0.032], 0.036, 0.029], ['a', [0.143, 0.105, -0.03], 0.038, 0.033], ['b', [0.075, 0.021], 0.029, 0.028], ['b', [0.155, 0.01], 0.012, 0.012]] },
};
const BENT = 1.6;
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dir = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z], point = (m, x, y, z) => plus(dir(m, x, y, z), [m[12], m[13], m[14]], 1);
// The points of a tube, ring after ring: put(x, y, z, then its direction). side: 1 left, -1 right.
export function tubeAt(shape, side, a, b, put) {
  const { rings, seg, pts, bent } = TUBES[shape], seat = shape === 'seat', O = [b[12], b[13], b[14]], down = dir(b, 0, -1, 0); let face, X, z;
  if (seat) X = norm(plus(dir(a, 1, 0, 0), dir(b, 1, 0, 0), 1));
  else { // the side of the arm that faces the ribs
    const q = plus(point(a, side * 0.12, 0.02, -0.035), O, -1); face = norm(plus(plus(q, down, -dot(q, down)), dir(b, -side, 0, -0.3), 0.02)); z = norm(dir(a, side * 0.45, 0, -0.9));
  }
  // How far the hip is bent: 0 standing, 1 at BENT; a little under 0 with the leg behind, where the muscle is short and full.
  const f = seat ? Math.max(-0.2, Math.min(1, Math.atan2(dot(down, dir(a, 0, 0, 1)), -dot(down, dir(a, 0, 1, 0))) / BENT)) : 0, mix = (x, y) => x + (y - x) * f;
  const now = bent ? pts.map(([w, p, u, v], i) => [w, p.map((x, k) => mix(x, bent[i][0][k])), mix(u, bent[i][1]), mix(v, bent[i][2])]) : pts;
  const K = now.map(([w, p, u, v]) => [...(w === 'a' ? point(a, side * p[0], p[1], p[2]) : seat ? point(b, side * p[0], p[1], p[2]) : plus(plus(O, down, p[0]), face, p[1])), u, v]), Q = [K[0], ...K, K.at(-1)], L = K.length - 1, e = seat ? 0.02 : 0.04;
  const at = (u) => { const i = Math.min(L - 1, Math.floor(u)), t = u - i, o = [0, 0, 0, 0, 0]; for (let k = 0; k < 5; k++) { const A = Q[i][k], B = Q[i + 1][k], C = Q[i + 2][k], D = Q[i + 3][k]; o[k] = 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); } return o; };
  for (let i = 0; i <= rings; i++) {
    const u = (L * i) / rings, c = at(u), T = norm(plus(at(Math.min(L, u + e)), at(Math.max(0, u - e)), -1)); let x;
    if (seat) { x = norm(plus(X, T, -dot(X, T))); z = cross(x, T); } else { z = norm(plus(z, T, -dot(z, T))); x = cross(z, T); } // the flat side turns with the curve, without a twist
    for (let j = 0; j < seg; j++) { const g = (j / seg) * Math.PI * 2, p = Math.cos(g), q = Math.sin(g), n = norm(plus([x[0] * (p / c[3]), x[1] * (p / c[3]), x[2] * (p / c[3])], z, q / c[4])); put(c[0] + x[0] * c[3] * p + z[0] * c[4] * q, c[1] + x[1] * c[3] * p + z[1] * c[4] * q, c[2] + x[2] * c[3] * p + z[2] * c[4] * q, n[0], n[1], n[2]); }
  }
}
export function tubeFaces(shape) {
  const { rings, seg } = TUBES[shape], t = []; for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); t.push([a, b, b + seg], [a, b + seg, a + seg]); } return t;
}
