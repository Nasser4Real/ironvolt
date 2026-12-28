// The live 3D exercises: the athletic man or woman drawn on the graphics chip, at the full sharpness of the screen. Drag to turn.
// Files: img/live/man.bin and woman.bin (the bodies) and img/live/<exercise>.bin (its movement and its gear), made by lab/live.js.
// Both move the same way. Where the gear is fitted on the body (belts, bands), she has her own file: img/live/woman/<exercise>.bin.
// Same look as the pictures: three tones per color, a dark contour, gym tiles and a shadow under him.
import { LIVE } from './config.js';
import { TUBES, tubeAt, tubeFaces } from './flesh.js';

const FOLDER = 'img/live/';
let who = 'man', own = new Set(); // the body shown, and the exercises where the woman has her own file (known once her body is open)
export const canLive = () => LIVE.on && typeof DecompressionStream === 'function' && typeof WebGL2RenderingContext === 'function';

const address = (name) => `${FOLDER}${name.split('/').map(encodeURIComponent).join('/')}.bin`;
export const liveFile = (id) => address(who === 'woman' && own.has(id) ? 'woman/' + id : id);
export const setBody = (sex) => { who = sex === 'f' ? 'woman' : 'man'; }; // from the profile
// Before asking for liveFile(): the woman's body knows which exercises have her own file.
export const bodyReady = async () => { if (who === 'woman' && canLive()) try { own = new Set((await open('woman')).own); } catch { /* the shared files, then */ } };

// ---------- files ----------
const files = new Map();
function open(name) {
  if (!files.has(name)) {
    const p = (async () => {
      const res = await fetch(address(name));
      if (!res.ok) throw new Error(`${name}: ${res.status}`);
      return read(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    })();
    files.set(name, p); p.catch(() => files.delete(name)); // try again next time
    if (files.size > 8) for (const k of files.keys()) if (k !== 'man' && k !== 'woman' && k !== name) { files.delete(k); break; }
  }
  return files.get(name);
}
// The body chosen in the profile, and the movement of an exercise for it.
async function openBoth(id) {
  if (who === 'man') return Promise.all([open('man'), open(id)]);
  const body = await open('woman'); own = new Set(body.own); return [body, await open(own.has(id) ? 'woman/' + id : id)];
}
// A file: the length of its header, the header (JSON), then numbers cut in planes (low bytes, high bytes) and kept as differences.
function read(buffer) {
  const b = new Uint8Array(buffer), len = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len)));
  let at = 4 + len;
  const i16 = (n) => { const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = b[at + i] | (b[at + n + i] << 8); at += 2 * n; return o; };
  const delta = (n, step = 1) => { const o = i16(n); for (let i = step; i < n; i++) o[i] += o[i - step]; return o; };
  const mesh = ([n, nt]) => {
    const pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), bone = new Uint16Array(n * 4), info = new Uint16Array(n * 6);
    const into = (a, k, of, src) => { for (let i = 0; i < n; i++) a[i * of + k] = src[i]; };
    for (let k = 0; k < 3; k++) into(pos, k, 4, delta(n));
    for (let k = 0; k < 3; k++) { into(nor, k, 4, new Int8Array(buffer, at, n)); at += n; }
    for (let k = 0; k < 5; k++) into(info, k, 6, delta(n)); // color, form, group, limb, flags
    for (let k = 0; k < 3; k++) into(bone, k, 4, delta(n)); // two bones and the share of the second (thousandths)
    return { n, pos, nor, bone, info, tri: new Uint16Array(delta(nt, 3).buffer) };
  };
  const f = { ...head, mesh: mesh(head.size) };
  if (!head.n) return f;
  // The matrices: for each bone, 12 numbers, each a list over the key frames.
  const q = i16(head.bones * 12 * head.n), M = (f.tracks = new Float32Array(q.length));
  let i = 0;
  for (let k = 0; k < head.bones; k++) for (let c = 0; c < 12; c++) {
    let p = 0, d = 0; const s = head.scale[k][c < 9 ? 0 : 1];
    for (let n = 0; n < head.n; n++) { d = ((d + q[i++]) << 16) >> 16; p = ((p + d) << 16) >> 16; M[(n * head.bones + k) * 12 + c] = p * s; }
  }
  if (head.loose) f.looseMeshes = head.loose.map(mesh);
  return f;
}

// ---------- the floor: rubber tiles with a few flecks (as in lab/scenes.js) ----------
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), tone = (...c) => [...c.map(rgb), rgb(c[2])].flat().concat(0);
const FLOOR = [tone('#08090f', '#08090f', '#08090f'), tone('#101220', '#181b2b', '#1f2335'), tone('#0e101c', '#151827', '#1b1f30'), tone('#2c3146', '#3a4058', '#454c66'), tone('#3d2440', '#6e2a52', '#8a3463')];
function floor({ at: [cx, cz], size: [sx, sz], slide, per, many }) {
  const boxes = [], T = slide ? per / many : sx / Math.round(sx / 0.5), nz = Math.round(sz / T) || 1, D = sz / nz, x0 = cx - sx / 2, z0 = cz - sz / 2, long = slide ? sx + per : sx;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const box = (x, y, z, w, h, d, m) => boxes.push([x, y, z, w, h, d, m]);
  box(x0 + long / 2, 0.005, cz, long, 0.01, sz, 0);
  for (let i = 0; i < Math.ceil(long / T - 1e-6); i++) for (let j = 0; j < nz; j++) box(x0 + (i + 0.5) * T, 0.012, z0 + (j + 0.5) * D, T - 0.014, 0.004, D - 0.014, slide ? 1 : 1 + ((i + j) % 2));
  const span = slide ? per : sx, flecks = Array.from({ length: Math.round(span * sz * 30) }, () => [rnd() * span, z0 + 0.02 + rnd() * (sz - 0.04), 3 + (rnd() > 0.67)]);
  for (let p = 0; p < Math.ceil(long / span - 1e-6); p++) for (const [x, z, m] of flecks) if (slide || (x > 0.03 && x < sx - 0.03)) box(x0 + p * span + x, 0.0145, z, 0.022, 0.002, 0.022, m);
  const n = boxes.length * 24, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), info = new Uint16Array(n * 6), tri = new Uint32Array(boxes.length * 36);
  let v = 0, t = 0;
  for (const [x, y, z, w, h, d, m] of boxes) for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const k = v; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; pos.set([x + (c[0] * w) / 2, y + (c[1] * h) / 2, z + (c[2] * d) / 2], v * 3); nor[v * 4 + a] = 127 * s; info[v * 6] = m; info[v * 6 + 4] = 4; v++; }
    tri.set([k, k + 1, k + 2, k, k + 2, k + 3], t); t += 6;
  }
  return { n, pos, nor, info, tri, bone: null };
}

// ---------- shaders ----------
const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n';
const MOVE = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in uvec4 aBone; layout(location=3) in uvec4 aInfo; layout(location=4) in uvec2 aMore;
uniform sampler2D uBones; uniform float uUnit, uSlide; uniform int uOne;
void turn(int b, vec3 p, out vec3 q, out vec3 n) {
  vec4 a = texelFetch(uBones, ivec2(0, b), 0), c = texelFetch(uBones, ivec2(1, b), 0), d = texelFetch(uBones, ivec2(2, b), 0);
  q = a.xyz * p.x + c.xyz * p.y + d.xyz * p.z + vec3(a.w, c.w, d.w);
  n = cross(c.xyz, d.xyz) * aNor.x + cross(d.xyz, a.xyz) * aNor.y + cross(a.xyz, c.xyz) * aNor.z;
}
vec3 world(out vec3 n) {
  vec3 p = aPos * uUnit, q;
  if (uOne == 1) { n = aNor; return p - vec3(uSlide, 0, 0); }
  turn(int(aBone.x), p, q, n);
  if (aBone.z > 0u) { vec3 q2, n2; turn(int(aBone.y), p, q2, n2); float w = float(aBone.z) / 1000.0; q = mix(q, q2, w); n = mix(n, n2, w); }
  return q;
}`;
// First pass: what is seen at each point (depth, direction, part, color).
const V1 = HEAD + MOVE + `
uniform mat4 uView; uniform vec3 uScale; uniform mat4 uLight; uniform ivec4 uBase;
out vec3 vN; out float vZ; out vec4 vL; out float vX; flat out uvec2 vId;
void main() {
  vec3 n = vec3(0); vec3 q = world(n); vec4 e = uView * vec4(q, 1.0);
  vN = mat3(uView) * n; vZ = e.z; vX = q.x; vL = uLight * vec4(q, 1.0);
  uint form = aInfo.y == 0u ? 0u : aInfo.y + uint(uBase.y), flags = aMore.x;
  vId = uvec2((aInfo.z + uint(uBase.z)) | ((aInfo.w + uint(uBase.w)) << 12) | (flags << 24), (aInfo.x + uint(uBase.x)) | (form << 8));
  gl_Position = vec4(e.x * uScale.x, e.y * uScale.y, -e.z * uScale.z, 1.0);
}`;
const F1 = HEAD + `
in vec3 vN; in float vZ; in vec4 vL; in float vX; flat in uvec2 vId; uniform usampler2D uShadow; uniform vec2 uClip; uniform float uShade; out uvec4 o;
void main() {
  if (vX < uClip.x || vX > uClip.y) discard;
  vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
  float s = 0.0;
  if ((vId.x >> 26 & 1u) == 1u && uShade > 0.0) { vec3 l = vL.xyz * 0.5 + 0.5; l.z -= 0.0012; for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) s += uintBitsToFloat(texture(uShadow, l.xy + (vec2(float(i), float(j)) - 2.0) * 0.0006).r) < l.z ? 1.0 : 0.0; s /= 25.0; }
  o = uvec4(floatBitsToUint(vZ), uint(n.x * 32767.0 + 32768.0) | (uint(n.y * 32767.0 + 32768.0) << 16), vId.x, vId.y | (uint(s * 15.0 + 0.5) << 24));
}`;
const VS = HEAD + MOVE + 'uniform mat4 uLight; void main() { vec3 n; gl_Position = uLight * vec4(world(n), 1.0); if ((aMore.x & 4u) == 4u) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }';
const FS = HEAD + 'out uvec4 o; void main() { o = uvec4(floatBitsToUint(gl_FragCoord.z)); }'; // kept in a plain picture and compared by hand: the built-in way fails on some phones
// Second pass: the tones, the creases between muscles and the contour. Normals of the body are melted over uSoft pixels, so no joint shows.
const V2 = HEAD + 'out vec2 vUv; void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }';
const F2 = HEAD + `
uniform usampler2D uG; uniform sampler2D uTones; uniform float uSoft, uZoom, uLine, uEdge; out vec4 o;
const vec3 L = vec3(-0.4971, 0.6779, 0.5423); const float NEAR = 0.06, GAP = 0.035;
vec3 dirOf(uvec4 g) { vec2 a = (vec2(float(g.y & 65535u), float(g.y >> 16)) - 32768.0) / 32767.0; return vec3(a, sqrt(max(0.0, 1.0 - dot(a, a)))); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(uG, 0) - 1; uvec4 g = texelFetch(uG, p, 0); bool on = g.z != 0xffffffffu; float z = uintBitsToFloat(g.x); uint flags = on ? g.z >> 24 : 0u, form = g.w >> 8 & 0xffffu; vec4 c = vec4(0);
  float cut = 0.0;
  bool line = false;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398; vec2 v = vec2(cos(a), sin(a)); ivec2 q = p + ivec2(round(v * uLine)); if (q.x < 0 || q.y < 0 || q.x > top.x || q.y > top.y) continue;
    uvec4 h = texelFetch(uG, q, 0); if (h.z == 0xffffffffu) continue; uint f = h.z >> 24; float dz = uintBitsToFloat(h.x) - z;
    if ((f & 4u) == 0u && (!on || ((h.z & 4095u) != (g.z & 4095u) && (dz > GAP || (((flags | f) & 2u) == 2u && (h.z >> 12 & 4095u) != (g.z >> 12 & 4095u) && dz > 0.0))))) line = true;
    if (form != 0u && (i & 1) == 0) { h = texelFetch(uG, clamp(p + ivec2(round(v * uLine * 0.6)), ivec2(0), top), 0); uint k = h.w >> 8 & 0xffffu; if (h.z != 0xffffffffu && k != 0u && k != form && abs(uintBitsToFloat(h.x) - z) < NEAR) cut = 1.0; }
  }
  if (line) { o = vec4(0.0824, 0.0588, 0.1412, 1.0); return; }
  if (!on) { o = vec4(0); return; }
  vec3 n = dirOf(g);
  if ((flags & 1u) == 1u) {
    vec3 s = n;
    for (int i = 1; i < 56; i++) {
      float r = uSoft * sqrt(float(i) / 56.0), a = float(i) * 2.399963; ivec2 q = p + ivec2(round(vec2(cos(a), sin(a)) * r)); if (q.x < 0 || q.y < 0 || q.x > top.x || q.y > top.y) continue;
      uvec4 h = texelFetch(uG, q, 0); if (h.z == 0xffffffffu || (h.z >> 24 & 1u) == 0u || abs(uintBitsToFloat(h.x) - z) > NEAR) continue;
      float m = r / uZoom * 55.0; s += dirOf(h) / (1.0 + m * m);
    }
    n = normalize(s);
  }
  float d = dot(n, L), e = uEdge; int m = int(g.w & 255u);
  vec4 lo = texelFetch(uTones, ivec2(0, m), 0), mid = texelFetch(uTones, ivec2(1, m), 0), hi = texelFetch(uTones, ivec2(2, m), 0), shine = texelFetch(uTones, ivec2(3, m), 0);
  float t = smoothstep(0.12 - e, 0.12 + e, d) + smoothstep(0.62 - e, 0.62 + e, d); if (cut > 0.0 && shine.a < 0.5) t = max(0.0, t - 1.0);
  c.rgb = t < 1.0 ? mix(lo.rgb, mid.rgb, t) : mix(mid.rgb, hi.rgb, t - 1.0);
  if (shine.a > 0.5) c.rgb = mix(c.rgb, shine.rgb, smoothstep(0.92, 0.94, d));
  c.rgb = mix(c.rgb, vec3(0.0275, 0.0314, 0.0549), float(g.w >> 24 & 15u) / 15.0);
  o = vec4(c.rgb, 1.0);
}`;
const F3 = HEAD + 'in vec2 vUv; uniform sampler2D uPic; uniform int uBig; out vec4 o; void main() { o = uBig > 0 ? texelFetch(uPic, ivec2(gl_FragCoord.xy) / uBig, 0) : texture(uPic, vUv); }';

export const SHADERS = { V1, F1, VS, FS, V2, F2, F3 }; // for the lab: its picture is drawn the same way

// ---------- drawing ----------
const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
let gl = null, G = null, made = null; // the context, everything made with it, for the whole life of the app, and the programs being made
function compile() { // asks for the four programs without waiting: the phone makes them in the background
  gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) throw new Error('no WebGL 2');
  made = [[V1, F1], [VS, FS], [V2, F2], [V2, F3]].map((two) => {
    const p = gl.createProgram(), parts = two.map((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); return { p, parts };
  });
}
function start() {
  if (!made) compile();
  const [see, cast, shade, last] = made.map(({ p, parts }) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { made = null; throw new Error(gl.getProgramInfoLog(p) || parts.map((s) => gl.getShaderInfoLog(s)).join(' ')); }
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  });
  made = null;
  const texture = (filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  G = { see, cast, shade, last, bones: texture(gl.NEAREST), tones: texture(gl.NEAREST), pic: texture(gl.LINEAR), seen: texture(gl.NEAREST), shadow: texture(gl.NEAREST), empty: gl.createVertexArray(), depth: gl.createRenderbuffer(), fb: gl.createFramebuffer(), fbPic: gl.createFramebuffer(), fbShadow: gl.createFramebuffer(), w: 0, h: 0, meshes: new Set() };
  gl.bindTexture(gl.TEXTURE_2D, G.shadow); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32UI, LIVE.shadow, LIVE.shadow);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbShadow); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.shadow, 0);
  const deep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, LIVE.shadow, LIVE.shadow); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
  gl.depthFunc(gl.LESS);
}
function size(w, h) { // the hidden pictures of the two passes
  if (G.w === w && G.h === h) return;
  G.w = w; G.h = h;
  gl.bindTexture(gl.TEXTURE_2D, G.seen); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, w, h, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, null);
  gl.bindTexture(gl.TEXTURE_2D, G.pic); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindRenderbuffer(gl.RENDERBUFFER, G.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.seen, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, G.depth);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbPic); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.pic, 0);
}
function upload(m) {
  const vao = gl.createVertexArray(), bufs = [], put = (target, data) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); };
  gl.bindVertexArray(vao);
  const float = m.pos instanceof Float32Array;
  put(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, float ? gl.FLOAT : gl.SHORT, false, float ? 12 : 8, 0);
  put(gl.ARRAY_BUFFER, m.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0);
  if (m.bone) { put(gl.ARRAY_BUFFER, m.bone); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_SHORT, 8, 0); } else gl.vertexAttribI4ui(2, 0, 0, 0, 0);
  put(gl.ARRAY_BUFFER, m.info); gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_SHORT, 12, 0); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_SHORT, 12, 8);
  put(gl.ELEMENT_ARRAY_BUFFER, m.tri); gl.bindVertexArray(null);
  return { vao, bufs, count: m.tri.length, type: m.tri instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, free() { gl.deleteVertexArray(vao); bufs.forEach((b) => gl.deleteBuffer(b)); } };
}
// The band of every frame in one mesh; each frame draws its own part.
function join(list) {
  const n = list.reduce((a, m) => a + m.n, 0), nt = list.reduce((a, m) => a + m.tri.length, 0), out = { n, pos: new Int16Array(n * 4), nor: new Int8Array(n * 4), info: new Uint16Array(n * 6), tri: new Uint32Array(nt), bone: null }, parts = [];
  let v = 0, t = 0;
  for (const m of list) { out.pos.set(m.pos, v * 4); out.nor.set(m.nor, v * 4); out.info.set(m.info, v * 6); for (let i = 0; i < m.tri.length; i++) out.tri[t + i] = m.tri[i] + v; parts.push([t * 4, m.tri.length]); v += m.n; t += m.tri.length; }
  return [out, parts];
}
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const viewOf = (yaw, pitch, [x, y, z]) => { const c = Math.cos(pitch), s = Math.sin(pitch), d = Math.cos(yaw), e = Math.sin(yaw); return mul(mul([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1], [d, 0, e, 0, 0, 1, 0, 0, -e, 0, d, 0, 0, 0, 0, 1]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]); };
// The light of the shadow, almost straight above (as in the pictures).
function lightOf([x, , z]) {
  const l = Math.hypot(0.25, 1, 0.35), d = [0.25 / l, 1 / l, 0.35 / l], a = Math.hypot(d[1], d[0]), u = [d[1] / a, -d[0] / a, 0], v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], R = 2.6, H = 4, o = (w) => -(w[0] * x + w[2] * z);
  return new Float32Array([u[0] / R, v[0] / R, -d[0] / H, 0, u[1] / R, v[1] / R, -d[1] / H, 0, u[2] / R, v[2] / R, -d[2] / H, 0, o(u) / R, o(v) / R, -o(d) / H, 1]);
}

let now = null, asked = 0, loop = 0, quality = 1, slow = 0, look = LIVE.look; // now: what is on the screen
export const setLook = (n) => { look = Math.max(0, Math.min(LIVE.grain.length - 1, Math.round(n) || 0)); if (now) now.dirty = true; return look; }; // for the lab
function build(body, ex) {
  const tones = [...body.mats, ...ex.mats, ...FLOOR], pal = new Uint8Array(tones.length * 16);
  tones.forEach((t, i) => { for (let k = 0; k < 4; k++) pal.set([t[k * 3], t[k * 3 + 1], t[k * 3 + 2], k < 3 || t[12] ? 255 : 0], (i * 4 + k) * 4); });
  gl.bindTexture(gl.TEXTURE_2D, G.tones); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 4, tones.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, pal);
  const g = [body.mats.length, body.forms, body.groups, body.limbs], more = [];
  if (G.body?.of !== body) { // the other body
    G.body?.all.forEach((m) => m.free());
    const flesh = (body.tubes || []).map((t) => { const n = (TUBES[t.shape].rings + 1) * TUBES[t.shape].seg, m = { pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), info: new Uint16Array(n * 6), bone: null, tri: new Uint16Array(tubeFaces(t.shape).flat()) }; for (let i = 0; i < n; i++) m.info.set(t.info, i * 6); return { ...upload(m), unit: 1, one: 1, base: [0, 0, 0, 0], tube: t, pos: m.pos, nor: m.nor }; });
    G.body = { of: body, all: [{ ...upload(body.mesh), unit: body.unit, one: 0, base: [0, 0, 0, 0] }, ...flesh] };
  }
  G.meshes.forEach((m) => m.free()); G.meshes.clear();
  const add = (m, o) => { const u = { ...upload(m), unit: 1, one: 0, base: g, ...o }; G.meshes.add(u); more.push(u); };
  if (ex.mesh.n) add(ex.mesh, { unit: ex.unit });
  if (ex.looseMeshes) { const [m, parts] = join(ex.looseMeshes); if (m.n) add(m, { unit: ex.unit, one: 1, parts }); }
  if (!ex.ground.own) add(floor(ex.ground), { one: 1, base: [body.mats.length + ex.mats.length, 0, 4000, 4000], floor: ex.ground });
  return { draws: [...G.body.all, ...more], bones: new Float32Array(ex.bones * 12), light: lightOf(ex.at) };
}
// The bones between two key frames. A piece that jumps or hides (steps, rope) does not glide.
function bonesAt(S, u) {
  const { ex } = S, a = Math.floor(u) % ex.n, b = (a + 1) % ex.n, f = u - Math.floor(u), T = ex.tracks, o = S.scene.bones, A = a * ex.bones * 12, B = b * ex.bones * 12;
  for (let k = 0; k < ex.bones; k++) {
    const i = A + k * 12, j = B + k * 12, q = k * 12; let w = f;
    if (ex.snap !== undefined && k >= ex.snap && (Math.hypot(T[i + 9] - T[j + 9], T[i + 10] - T[j + 10], T[i + 11] - T[j + 11]) > 0.2 || (!T[i] && !T[i + 1] && !T[i + 2]) || (!T[j] && !T[j + 1] && !T[j + 2]))) w = 0;
    const m = (c) => T[i + c] + (T[j + c] - T[i + c]) * w;
    o[q] = m(0); o[q + 1] = m(1); o[q + 2] = m(2); o[q + 3] = m(9); o[q + 4] = m(3); o[q + 5] = m(4); o[q + 6] = m(5); o[q + 7] = m(10); o[q + 8] = m(6); o[q + 9] = m(7); o[q + 10] = m(8); o[q + 11] = m(11);
  }
  return [a, f];
}
// The muscles between two bones follow them: their points are worked out again (js/flesh.js).
function bend(S) {
  const o = S.scene.bones, bone = (k, up = 0) => { const q = k * 12; return [o[q], o[q + 1], o[q + 2], 0, o[q + 4], o[q + 5], o[q + 6], 0, o[q + 8], o[q + 9], o[q + 10], 0, o[q + 3] - o[q + 4] * up, o[q + 7] - o[q + 5] * up, o[q + 11] - o[q + 6] * up, 1]; };
  gl.bindVertexArray(null);
  for (const m of S.scene.draws) if (m.tube) {
    const { shape, side, a, up, b } = m.tube; let i = 0;
    tubeAt(shape, side, bone(a, up), bone(b), (x, y, z, p, q, r) => { m.pos[i * 3] = x; m.pos[i * 3 + 1] = y; m.pos[i * 3 + 2] = z; m.nor[i * 4] = p * 127; m.nor[i * 4 + 1] = q * 127; m.nor[i * 4 + 2] = r * 127; i++; });
    [m.pos, m.nor].forEach((data, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.bufs[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); });
  }
}
function draw(S) {
  const { ex, body } = S, box = canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), cw = Math.max(2, Math.round(box.width * dpr)), ch = Math.max(2, Math.round(box.height * dpr));
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const big = look ? Math.max(2, Math.round(LIVE.grain[look] * dpr)) : 0; // side of a drawn pixel, in pixels of the screen
  const ss = big ? 1 / big : Math.min(2, LIVE.pixels / Math.sqrt(cw * ch)) * quality, w = Math.ceil(cw * ss), h = Math.ceil(ch * ss); size(w, h);
  const zoom = Math.min(cw / S.fit[0], ch / S.fit[1]) * ss, [frame, f] = bonesAt(S, (S.t / ex.seconds) * ex.n), view = viewOf(S.yaw, S.pitch, S.at), g = ex.ground;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.bones); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, ex.bones, 0, gl.RGBA, gl.FLOAT, S.scene.bones);
  bend(S);
  const slide = g.slide ? (((g.slide[frame] + (g.slide[frame + 1] - g.slide[frame]) * f) % g.per) + g.per) % g.per : 0;
  const all = ({ u }) => { for (const m of S.scene.draws) {
    gl.uniform1f(u.uUnit, m.unit); gl.uniform1i(u.uOne, m.one); gl.uniform1f(u.uSlide, m.floor ? slide : 0); if (u.uBase) gl.uniform4i(u.uBase, ...m.base);
    if (u.uClip) { const c = m.floor?.slide ? [m.floor.at[0] - m.floor.size[0] / 2, m.floor.at[0] + m.floor.size[0] / 2] : [-1e3, 1e3]; gl.uniform2f(u.uClip, ...c); }
    gl.bindVertexArray(m.vao); const [at, count] = m.parts ? m.parts[frame] : [0, m.count]; if (count) gl.drawElements(gl.TRIANGLES, count, m.type, at);
  } };
  gl.enable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbShadow); gl.viewport(0, 0, LIVE.shadow, LIVE.shadow); gl.clearBufferuiv(gl.COLOR, 0, [0x3f800000, 0, 0, 0]); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(G.cast.p); gl.uniform1i(G.cast.u.uBones, 0); gl.uniformMatrix4fv(G.cast.u.uLight, false, S.scene.light); all(G.cast);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.viewport(0, 0, w, h); gl.clearBufferuiv(gl.COLOR, 0, [0, 0, 0xffffffff, 0]); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(G.see.p); let u = G.see.u; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.shadow); gl.uniform1i(u.uBones, 0); gl.uniform1i(u.uShadow, 1); gl.uniform1f(u.uShade, g.own && !g.shade ? 0 : 1);
  gl.uniformMatrix4fv(u.uView, false, view); gl.uniformMatrix4fv(u.uLight, false, S.scene.light); gl.uniform3f(u.uScale, (2 * zoom) / w, (2 * zoom) / h, 1 / 12); all(G.see);
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(G.empty);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbPic); gl.useProgram(G.shade.p); u = G.shade.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.seen); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.tones);
  gl.uniform1i(u.uG, 0); gl.uniform1i(u.uTones, 1); gl.uniform1f(u.uSoft, LIVE.melt * zoom); gl.uniform1f(u.uZoom, zoom); gl.uniform1f(u.uEdge, big ? 0.001 : 0.045); gl.uniform1f(u.uLine, Math.max(1, LIVE.line * zoom)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.useProgram(G.last.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.pic); gl.uniform1i(G.last.u.uPic, 0); gl.uniform1i(G.last.u.uBig, big); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
export const liveNow = () => now && { ex: now.ex, scene: now.scene, set play(v) { now.play = v; }, set t(v) { now.t = v; }, set yaw(v) { now.yaw = v; }, set pitch(v) { now.pitch = v; }, get pitch() { return now.pitch; }, draw: () => draw(now) }; // for tests
// How much of the scene the card shows (meters): all of the body from every side, and the gear as long as the body stays big enough.
function frameIt(S) {
  const { ex } = S, s = Math.sin(S.pitch), c = Math.cos(S.pitch), need = ([R, up, down]) => [2 * R, (up + down) * c + 1.6 * R * s], b = need(ex.body), g = need(ex.gear), far = LIVE.gear;
  S.fit = [0, 1].map((i) => Math.max(b[i], Math.min(g[i], b[i] * far)) * LIVE.margin); S.fit[0] = Math.max(S.fit[0], 1.2);
  S.at = [ex.at[0], ex.at[1] + (Math.min(ex.gear[1], ex.body[1] * far) > ex.body[1] ? (Math.min(ex.gear[1], ex.body[1] * far) - ex.body[1]) / 2 : 0), ex.at[2]];
}
let before = 0;
function tick(ms) {
  loop = 0;
  if (!now || !canvas.isConnected || document.hidden) { before = 0; return; } // starts again with resume()
  const dt = before ? ms - before : 16; before = ms;
  if (now.play) now.t += Math.min(100, dt) / 1000;
  // A phone that cannot follow gets a little less detail.
  if (dt > 26 && dt < 100) { if (++slow > 40 && quality > 0.5) { quality *= 0.8; slow = 0; } } else if (slow) slow--;
  const seen = canvas.getBoundingClientRect();
  if (seen.bottom > 0 && seen.top < innerHeight && (now.play || now.dirty)) { now.dirty = false; try { draw(now); } catch (e) { return fail(now, e); } }
  loop = requestAnimationFrame(tick);
}
const resume = () => { if (!loop && now && canvas.isConnected && !document.hidden) { before = 0; loop = requestAnimationFrame(tick); } };
function fail(S, e) { console.warn('Live 3D:', e); canvas.remove(); now = null; S.holder.classList.remove('loading'); S.failed(); }
if (canvas) {
  canvas.setAttribute('role', 'img');
  document.addEventListener('visibilitychange', resume);
  // The phone can take the graphics chip back: everything is made again.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G = made = null; });
  canvas.addEventListener('webglcontextrestored', () => { const S = now; if (S) try { start(); S.scene = build(S.body, S.ex); S.dirty = true; } catch (e) { fail(S, e); } });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (!now) return; drag = [e.clientX, e.clientY, now.yaw, now.pitch]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag || !now) return; now.yaw = drag[2] - (e.clientX - drag[0]) * 0.011; now.pitch = Math.max(0.06, Math.min(1.35, drag[3] + (e.clientY - drag[1]) * 0.008)); now.dirty = true; if (Math.abs(e.clientX - drag[0]) > 12) now.holder.classList.add('turned'); });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false }); // the page stays still while the figure turns
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
}
// Prepares what every exercise needs (the body, the programs, a first tiny picture), so the first tap has little left to do.
export async function readyLive(id) {
  if (!canLive() || G || made || asked) return;
  try {
    const [body, ex] = await openBoth(id);
    if (G || made || asked) return; // the user was faster
    compile(); await new Promise((r) => setTimeout(r, LIVE.wait));
    if (G || asked || document.hidden) return;
    start(); await new Promise((r) => setTimeout(r));
    if (!G || asked) return;
    const S = { body, ex, t: 0, yaw: ex.cam[0], pitch: ex.cam[1] };
    S.scene = build(body, ex); frameIt(S); draw(S);
  } catch (e) { console.warn('Live 3D:', e); } // showLive tries again, and shows the picture if it still fails
}
// The finger is on an exercise: its file is opened during the tap.
export const soonLive = (id) => { if (canLive()) openBoth(id).catch(() => {}); };
// Shows an exercise in `holder`. failed: called when it cannot be drawn.
export async function showLive(holder, id, { name, play = true, failed }) {
  const turn = ++asked, keep = now?.id === id && now.who === who ? now : null; // the same page drawn again: same angle, same moment
  canvas.setAttribute('aria-label', `${name}, live 3D demonstration. Drag to turn.`);
  if (keep) { keep.holder = holder; keep.failed = failed; keep.dirty = true; holder.append(canvas); return resume(); }
  now = null; holder.classList.add('loading');
  const S = { id, who, holder, failed, play, t: 0, dirty: true };
  try {
    [S.body, S.ex] = await openBoth(id);
    if (turn !== asked || !holder.isConnected) return;
    if (!G) start();
    S.scene = build(S.body, S.ex); [S.yaw, S.pitch] = S.ex.cam; frameIt(S);
    holder.classList.remove('loading'); holder.append(canvas); now = S; draw(S); resume();
  } catch (e) { if (turn === asked) fail(S, e); }
}
