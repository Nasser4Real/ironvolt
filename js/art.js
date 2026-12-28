// Icons and the body map, drawn for this app.
import { PARTS, THEME, tierOf, THEMES, DEFAULT_THEME } from './config.js';
import { BODY } from './body.js';

const P = {
  menu: '<path d="M4 6h16M4 12h10M4 18h16"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  bolt: '<path d="M13.5 2 5 13.5h5.5L9.5 22 19 10h-6z" fill="currentColor" stroke="none"/>',
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  body: '<circle cx="12" cy="5" r="2.5"/><path d="M6 10.5 12 9l6 1.5M12 9v6m0 0-3 6m3-6 3 6"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5c0 3 1.3 4.5 3.7 5M16 5h3.5c0 3-1.3 4.5-3.7 5M12 13v4m-4 3h8m-6-3h4"/>',
  back: '<path d="m14.5 5-7 7 7 7"/>',
  next: '<path d="m9.5 5 7 7-7 7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/>',
  lock: '<rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  skull: '<path d="M12 3a8 8 0 0 0-5 14.2V20h10v-2.8A8 8 0 0 0 12 3zM10 20v-2m4 2v-2"/><circle cx="9" cy="11.5" r="1.4" fill="currentColor"/><circle cx="15" cy="11.5" r="1.4" fill="currentColor"/>',
  star: '<path d="m12 3.5 2.6 5.5 6 .8-4.4 4.1 1.1 6L12 17l-5.300 2.900 1.100-6-4.400-4.100 6-.8z"/>',
  weight: '<path d="M3 12h18M6.500 7v10M17.500 7v10M4 9v6M20 9v6"/>',
  shield: '<path d="M12 3 5 6v5.500c0 4.500 3 7.500 7 9.500 4-2 7-5 7-9.500V6z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11.5V16M12 8v.1"/>',
  dev: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
  run: '<circle cx="15" cy="4.500" r="2"/><path d="m8 9 4-2 3 3 3.500 1M12 7l-2 6 4 3v5M10 13l-2 4H4"/>',
  ring: '<circle cx="12" cy="15" r="5.500"/><path d="M8 2v9M16 2v9"/>',
  arm: '<path d="M6 20c0-6 1-10 3-16h4l1 4-3 1-1 4c2-2 9-3 10 2s-5 5-14 5z"/>',
  gym: '<path d="M4 20V5M20 20V5M2 20h4M18 20h4M2 10h20M7 7v6M17 7v6M9.500 17h5"/>',
  bars: '<path d="M4 21V4M20 21V4M2.500 6h19M9 6v4M15 6v4"/>',
  band: '<path d="M7 4c-3 0-4 2-4 8s1 8 4 8 3-3 5-3 2 3 5 3 4-2 4-8-1-8-4-8-3 3-5 3-2-3-5-3z"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  flame: '<path d="M12 3c.5 4 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1.500-3.500 2-5.500 1.500.8 2 2 2 3C12 9.500 12.500 6 12 3z"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  share: '<path d="M8.500 10H6v10.500h12V10h-2.500M12 15V3.500M8.500 7 12 3.500 15.500 7"/>',
  addhome: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M12 8.500v7M8.500 12h7"/>',
  dots: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3.500" stroke-linecap="round"/>',
  trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>',
};
export const icon = (n, size = 22) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.star}</svg>`;

// The colors of the app, from THEMES.
export function setTheme(id) {
  Object.assign(THEME, THEMES[id] || THEMES[DEFAULT_THEME]);
  const css = document.documentElement.style;
  css.setProperty('--accent', THEME.accent); css.setProperty('--cyan', THEME.link); css.setProperty('--glow', THEME.glow);
}

// The body: each shape is stored once in the page, then reused by every drawing.
let sex = 'm';
export function setFigure(s) {
  sex = s === 'f' ? 'w' : 'm';
  if (document.getElementById('mf-body')) return;
  const box = document.createElement('div');
  box.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(BODY).flatMap(([f, parts]) => Object.entries(parts).map(([p, d]) => `<path id="${f}-${p}" d="${d}"/>`)).join('')}</defs></svg>`;
  document.body.append(box.firstChild);
}
const view = (side, x, paint) => `<g transform="translate(${x} 4)">${Object.keys(BODY[sex + side]).map((p) => `<use href="#${sex + side}-${p}" ${p === 'body' ? 'class="base"' : paint(p)}/>`).join('')}</g>`;
const GAP = 244; // distance between the front and the back
// The whole figure, not trained yet, for the character screen.
export const figure = () => `<svg viewBox="0 0 496 530" aria-hidden="true">${view('f', 126, () => 'class="new"')}${view('b', 126 + GAP, () => 'class="new"')}</svg>`;

// paint(muscle) gives { color, glow } or null for a muscle that is not involved. side: 'f' or 'b' to draw only the front or the back.
function body(paint, cls, side) {
  const one = (p) => { const x = paint(p); return x ? `style="fill:${x.color};color:${x.color}"${x.glow ? ' class="lit"' : ''}` : 'class="rest-part"'; };
  return side ? `<svg class="bodymap ${cls}" viewBox="0 0 252 530" aria-hidden="true">${view(side, 126, one)}</svg>`
    : `<svg class="bodymap ${cls}" viewBox="0 0 496 530" aria-hidden="true">${view('f', 126, one)}${view('b', 126 + GAP, one)}</svg>`;
}
// Training of one day. values: 0..1 for each muscle, from dark to the main color of the app.
export const bodyMap = (values, cls = '', side = null) => body((p) => (values[p] == null ? null
  : { color: `color-mix(in srgb,${THEME.accent} ${Math.round(16 + 84 * Math.min(1, values[p]))}%,#3a4359)`, glow: values[p] >= 1 }), cls, side);
// Levels. parts: state.parts. Every muscle has the color of its level, on the shared scale.
export const levelMap = (parts, cls = '') => body((p) => (parts[p].xp > 0 ? { color: tierOf(parts[p].level)[1], glow: parts[p].level >= 15 } : null), cls);
// The muscles of one exercise: the main ones bright, the helping ones dim. side: 'f', 'b', or null for both.
const BEHIND = ['reardelt', 'rotatorcuff', 'uppertraps', 'lowertraps', 'lats', 'teresmajor', 'lowerback', 'triceps', 'hamstrings', 'glutes', 'calves'];
export const exerciseMap = (e, cls = 'mini', side = BEHIND.includes(e.main[0]) ? 'b' : 'f') => bodyMap(Object.fromEntries(Object.entries(e.parts).map(([p, v]) => [p, v >= 1 || e.category === 'cardio' ? 1 : v >= 0.5 ? 0.45 : 0.2])), cls, side);
