import { TAU } from '../core/math';
import type { MapId } from '../game/content';
import { box, burst, circle, line, oval, pen, poly, shape, tube, type Ctx, type P } from './draw';

/** Boss art in unit space: roughly -1..1, y down. `m` is mood: 0 idle, 1 charging, -1 defeated. */
type Art = (c: Ctx, t: number, m: number) => void;

const eye = (c: Ctx, x: number, y: number, r: number, look: P, m: number, white = '#fff', iris = pen.ink) => {
  shape(c, circle(x, y, r), white, 0.035);
  if (m < 0) { line(c, [[x - r * 0.5, y - r * 0.5], [x + r * 0.5, y + r * 0.5]], iris, 0.045); line(c, [[x + r * 0.5, y - r * 0.5], [x - r * 0.5, y + r * 0.5]], iris, 0.045); return; }
  c.beginPath(); circle(x + look[0] * r * 0.4, y + look[1] * r * 0.4, r * (m > 0 ? 0.32 : 0.45))(c); c.fillStyle = iris; c.fill();
};
const brow = (c: Ctx, x: number, y: number, w: number, tilt: number, col = pen.ink) => line(c, [[x - w, y - tilt], [x + w, y + tilt]], col, 0.08);
const LOOK: P = [-0.8, 0.45];

const mower: Art = (c, t, m) => {
  // Handle, grass bag, deck, spinning teeth, siren.
  tube(c, [[0.45, -0.1], [0.95, -0.95], [1.12, -0.95]], '#c9d6e2', 0.07);
  shape(c, (k) => { k.moveTo(0.45, -0.32); k.quadraticCurveTo(1.2, -0.5, 1.12, 0.12); k.quadraticCurveTo(0.95, 0.42, 0.5, 0.3); k.closePath(); }, '#2b8a4b');
  for (let i = 0; i < 4; i++) line(c, [[0.62 + i * 0.12, -0.36 - i * 0.01], [0.6 + i * 0.14, -0.5 - (i % 2) * 0.1]], '#7ddc5b', 0.05);
  shape(c, (k) => { k.moveTo(-0.95, 0.25); k.quadraticCurveTo(-1.0, -0.5, -0.1, -0.55); k.quadraticCurveTo(0.7, -0.55, 0.7, 0.25); k.closePath(); }, '#ff5a1f');
  shape(c, box(-0.12, -0.72, 0.42, 0.2, 0.05), '#3b3563'); const on = Math.sin(t * 14) > 0;
  shape(c, box(-0.08, -0.92, 0.17, 0.2, 0.06), on ? '#ff2b4a' : '#7a1027'); shape(c, box(0.1, -0.92, 0.17, 0.2, 0.06), on ? '#123a9c' : '#3ab0ff');
  eye(c, -0.62, -0.08, 0.17, LOOK, m, '#fff6a8'); eye(c, -0.2, -0.1, 0.19, LOOK, m, '#fff6a8');
  brow(c, -0.62, -0.3, 0.17, 0.09); brow(c, -0.18, -0.33, 0.18, -0.09);
  shape(c, box(-1.0, 0.24, 1.75, 0.17, 0.05), '#ffd400'); for (let i = 0; i < 6; i++) shape(c, poly([[-0.92 + i * 0.28, 0.25], [-0.8 + i * 0.28, 0.25], [-0.88 + i * 0.28, 0.4], [-1.0 + i * 0.28, 0.4]]), pen.ink, 0);
  const s = Math.cos(t * 40);
  shape(c, poly([[-0.85 * s, 0.48], [0, 0.42], [0.85 * s, 0.5], [0, 0.6]]), '#eef3ff');
  for (const x of [-0.72, 0.5]) { shape(c, circle(x, 0.45, 0.2), '#3b3563'); shape(c, circle(x, 0.45, 0.08), '#fff', 0.03); }
  if (m > 0) shape(c, box(-1.35, 0.0, 0.34, 0.24, 0.02), '#fff', 0.03);
};

const gull: Art = (c, t, m) => {
  const f = Math.sin(t * (m > 0 ? 18 : 8)) * 0.5;
  const wing = (s: number, col: string) => shape(c, (k) => { k.moveTo(-0.15, -0.1); k.quadraticCurveTo(0.35, -0.75 * s - f * 0.9, 1.35, -0.6 * s - f * 1.5); k.quadraticCurveTo(1.05, -0.2 * s - f, 0.95, -0.05 - f * 0.8); k.quadraticCurveTo(0.6, 0.25, 0.25, 0.25); k.closePath(); }, col);
  wing(1.15, '#8f9bb8');
  shape(c, poly([[0.55, 0.15], [1.15, 0.05], [1.1, 0.35], [0.6, 0.4]]), '#dfe6f2');
  shape(c, oval(0.08, 0.16, 0.66, 0.46, 0.12), '#fff');
  // Pinstripe waistcoat and chain.
  c.save(); c.beginPath(); oval(0.08, 0.16, 0.66, 0.46, 0.12)(c); c.clip();
  c.fillStyle = '#2b2456'; c.fillRect(-0.32, 0.02, 0.92, 0.7); for (let i = 0; i < 8; i++) line(c, [[-0.28 + i * 0.12, 0], [-0.24 + i * 0.12, 0.7]], '#8f86d6', 0.018); c.restore();
  shape(c, oval(0.08, 0.16, 0.66, 0.46, 0.12), null);
  line(c, [[-0.38, 0.08], [-0.2, 0.3], [0.05, 0.12]], pen.ink, 0.09); line(c, [[-0.38, 0.08], [-0.2, 0.3], [0.05, 0.12]], '#ffd400', 0.05);
  shape(c, circle(-0.42, -0.32, 0.36), '#fff');
  shape(c, (k) => { k.moveTo(-0.66, -0.36); k.quadraticCurveTo(-1.2, -0.42, -1.3, -0.16); k.quadraticCurveTo(-1.28, 0.0, -1.14, -0.04); k.lineTo(-0.64, -0.14); k.closePath(); }, '#ff9f1c');
  line(c, [[-0.66, -0.22], [-1.18, -0.16]], pen.ink, 0.035);
  shape(c, box(-1.28, -0.14 + (m > 0 ? 0.1 : 0), 0.34, 0.07, 0.02), '#ffe27a', 0.03); shape(c, box(-1.16, -0.1 + (m > 0 ? 0.1 : 0), 0.32, 0.07, 0.02), '#ffe27a', 0.03);
  eye(c, -0.56, -0.42, 0.12, LOOK, m); brow(c, -0.56, -0.55, 0.14, 0.07);
  shape(c, oval(-0.4, -0.62, 0.52, 0.09, 0.06), '#3b3563'); shape(c, (k) => { k.moveTo(-0.7, -0.64); k.quadraticCurveTo(-0.68, -1.0, -0.45, -0.94); k.quadraticCurveTo(-0.15, -1.02, -0.1, -0.6); k.closePath(); }, '#3b3563'); line(c, [[-0.69, -0.69], [-0.11, -0.65]], '#e4002b', 0.09);
  wing(0.7, '#c3ccdf');
  for (const x of [0.12, 0.32]) { tube(c, [[x, 0.6], [x + 0.06, 0.84]], '#ff9f1c', 0.05); }
};

const lolly: Art = (c, t, m) => {
  shape(c, box(-0.13, 0.7, 0.26, 0.6, 0.12), '#e8b878');
  const arm = (s: number) => { const w = Math.sin(t * 5 + s) * 0.12; tube(c, [[s * 0.55, 0.1], [s * 0.98, 0.05 + w], [s * 1.12, -0.32 + w - (m > 0 ? 0.35 : 0)]], '#bdf3ff', 0.09); for (const o of [-0.35, 0, 0.35]) tube(c, [[s * 1.12, -0.32 + w - (m > 0 ? 0.35 : 0)], [s * 1.12 + Math.sin(o) * 0.22, -0.56 + w - (m > 0 ? 0.35 : 0)]], '#bdf3ff', 0.05); };
  arm(1); arm(-1);
  const path = (k: Ctx) => { k.moveTo(-0.62, 0.8); k.lineTo(-0.62, -0.5); k.quadraticCurveTo(-0.6, -1.12, 0, -1.14); k.quadraticCurveTo(0.14, -1.14, 0.24, -1.1); k.quadraticCurveTo(0.2, -0.9, 0.38, -0.88); k.quadraticCurveTo(0.42, -0.7, 0.62, -0.68); k.lineTo(0.62, 0.8); k.closePath(); };
  shape(c, path, '#ff5a9e');
  c.save(); c.beginPath(); path(c); c.clip(); c.fillStyle = '#ffd34d'; c.fillRect(-0.7, -0.28, 1.4, 0.5); c.fillStyle = '#35c7f0'; c.fillRect(-0.7, 0.22, 1.4, 0.7);
  c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-0.5, -0.9, 0.12, 1.5); c.restore(); shape(c, path, null);
  for (let i = 0; i < 6; i++) shape(c, poly([[-0.62 + i * 0.207, 0.78], [-0.415 + i * 0.207, 0.78], [-0.52 + i * 0.207, 1.02 + (i % 2) * 0.16 + Math.sin(t * 3 + i) * 0.02]]), '#bdf3ff', 0.035);
  eye(c, -0.32, -0.28, 0.2, LOOK, m); eye(c, 0.16, -0.28, 0.2, LOOK, m);
  shape(c, poly([[-0.6, -0.56], [-0.12, -0.42], [-0.16, -0.32], [-0.6, -0.42]]), '#eafcff', 0.035); shape(c, poly([[0.44, -0.56], [-0.02, -0.42], [0.02, -0.32], [0.44, -0.42]]), '#eafcff', 0.035);
  shape(c, (k) => { k.moveTo(-0.38, 0.2); k.quadraticCurveTo(-0.08, m > 0 ? 0.02 : 0.08, 0.24, 0.2); k.quadraticCurveTo(-0.06, m > 0 ? 0.62 : 0.4, -0.38, 0.2); }, '#5b0f3c');
  for (let i = 0; i < 4; i++) shape(c, poly([[-0.28 + i * 0.12, 0.17], [-0.18 + i * 0.12, 0.16], [-0.23 + i * 0.12, 0.27]]), '#eafcff', 0.02);
};

const checkout: Art = (c, t, m) => {
  tube(c, [[0.5, -0.7], [0.5, -1.2]], '#c9d6e2', 0.06); shape(c, circle(0.5, -1.27, 0.13), Math.sin(t * 12) > 0 || m > 0 ? '#ff2b4a' : '#5b1030');
  if (m > 0) { c.globalAlpha = 0.35; c.beginPath(); circle(0.5, -1.27, 0.32)(c); c.fillStyle = '#ff2b4a'; c.fill(); c.globalAlpha = 1; }
  shape(c, box(-0.55, 0.15, 1.2, 0.85, 0.06), '#5a63c9'); shape(c, box(-0.98, 0.1, 1.75, 0.18, 0.05), '#c9d6e2');
  shape(c, box(-0.72, -0.85, 1.4, 0.95, 0.12), '#eef3ff'); shape(c, box(-0.6, -0.74, 1.16, 0.72, 0.06), m < 0 ? '#1130b8' : '#1c1147');
  if (m < 0) { c.fillStyle = '#fff'; c.font = '0.2px "Martian Mono"'; c.textAlign = 'center'; c.fillText(':( 0x71', -0.02, -0.34); }
  else {
    const col = m > 0 ? '#ff2b4a' : '#46ffc8', b = Math.sin(t * 3.1) > 0.96 ? 0.02 : 0.14;
    c.fillStyle = col; c.fillRect(-0.42, -0.56, 0.2, b); c.fillRect(0.14, -0.56, 0.2, b);
    line(c, [[-0.46, -0.66], [-0.18, -0.58]], col, 0.05); line(c, [[0.4, -0.66], [0.12, -0.58]], col, 0.05);
    line(c, Array.from({ length: 9 }, (_, i): P => [-0.36 + i * 0.08, -0.22 + Math.sin(i * 1.5 + t * 22) * (m > 0 ? 0.1 : 0.035)]), col, 0.045);
  }
  shape(c, box(-0.42, 0.36, 0.5, 0.12, 0.03), pen.ink, 0.03);
  const l = 0.5 + Math.sin(t * 2) * 0.12;
  shape(c, (k) => { k.moveTo(-0.36, 0.42); k.lineTo(0.02, 0.42); k.quadraticCurveTo(0.1 + Math.sin(t * 6) * 0.1, 0.42 + l / 2, 0.02, 0.42 + l); for (let i = 0; i < 4; i++) k.lineTo(0.02 - (i + 0.5) * 0.095, 0.42 + l + (i % 2 ? 0 : 0.05)); k.quadraticCurveTo(-0.28 + Math.sin(t * 6) * 0.1, 0.42 + l / 2, -0.36, 0.42); }, '#fff', 0.035);
  for (let i = 0; i < 4; i++) line(c, [[-0.26, 0.52 + i * 0.09], [-0.06, 0.52 + i * 0.09]], '#9a94c4', 0.022);
  shape(c, box(0.22, 0.4, 0.3, 0.34, 0.03), '#1c1147', 0.035); for (let i = 0; i < 9; i++) { c.fillStyle = '#ffd400'; c.fillRect(0.26 + (i % 3) * 0.08, 0.45 + Math.floor(i / 3) * 0.09, 0.05, 0.05); }
  tube(c, [[-0.8, 0.12], [-1.12, -0.1], [-1.08, -0.42]], '#c9d6e2', 0.07); shape(c, poly([[-1.26, -0.42], [-0.92, -0.42], [-0.98, -0.66], [-1.2, -0.66]]), '#ff5a4d');
  for (const s of [-0.35, 0.42]) { shape(c, poly([[s - 0.12, 1.0], [s + 0.12, 1.0], [s + 0.17, 1.14], [s - 0.17, 1.14]]), '#3b3563'); shape(c, poly([[s - 0.1, 1.16], [s + 0.1, 1.16], [s, 1.42 + Math.sin(t * 40 + s) * 0.08]]), '#7dfcff', 0); }
};

const grill: Art = (c, t, m) => {
  for (const s of [-1, 1]) tube(c, [[s * 0.4, 0.4], [s * 0.62, 1.05]], '#8a84ad', 0.07);
  shape(c, circle(0.66, 1.05, 0.14), '#ff5a4d');
  for (let i = 0; i < 5; i++) { const x = -0.6 + i * 0.3, h = 0.3 + Math.sin(t * 13 + i * 2) * 0.12 + (m > 0 ? 0.25 : 0); shape(c, (k) => { k.moveTo(x - 0.13, -0.12); k.quadraticCurveTo(x - 0.1, -0.12 - h * 0.7, x + Math.sin(t * 8 + i) * 0.06, -0.2 - h); k.quadraticCurveTo(x + 0.13, -0.12 - h * 0.6, x + 0.13, -0.12); }, i % 2 ? '#ffd400' : '#ff7a1f', 0); }
  shape(c, (k) => { k.arc(0, 0.02, 0.86, 0, Math.PI); k.closePath(); }, '#3b3563');
  // Glowing grate mouth.
  shape(c, (k) => { k.moveTo(-0.6, 0.16); k.lineTo(0.6, 0.16); k.quadraticCurveTo(0.48, 0.62, 0, 0.64); k.quadraticCurveTo(-0.48, 0.62, -0.6, 0.16); }, m > 0 ? '#ffe14a' : '#ff7a1f'); for (let i = 0; i < 6; i++) line(c, [[-0.46 + i * 0.184, 0.18], [-0.38 + i * 0.152, 0.55]], pen.ink, 0.05);
  shape(c, box(-0.94, -0.08, 1.88, 0.16, 0.06), '#c9d6e2');
  const lift = m > 0 ? 0.28 : 0.1 + Math.sin(t * 6) * 0.04;
  c.save(); c.translate(0, -lift); shape(c, (k) => { k.arc(0, -0.08, 0.86, Math.PI, 0); k.closePath(); }, '#e4002b');
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-0.46, -0.52, 0.1, 0.24, 0.7, 0, TAU); c.fill();
  eye(c, -0.36, -0.38, 0.19, LOOK, m, '#fff6a8'); eye(c, 0.12, -0.38, 0.19, LOOK, m, '#fff6a8'); brow(c, -0.38, -0.6, 0.2, 0.1); brow(c, 0.14, -0.6, 0.2, -0.1);
  // Apron-green drill hat made from an oven mitt band.
  shape(c, oval(0, -0.88, 0.78, 0.12), '#4d7a3a'); shape(c, (k) => { k.moveTo(-0.38, -0.9); k.quadraticCurveTo(-0.34, -1.35, 0, -1.3); k.quadraticCurveTo(0.34, -1.35, 0.38, -0.9); k.closePath(); }, '#4d7a3a'); line(c, [[-0.37, -0.95], [0.37, -0.95]], '#ffd400', 0.08);
  c.restore();
  const w = Math.sin(t * 7) * 0.15;
  tube(c, [[-0.82, 0.1], [-1.15, -0.05 + w]], '#8a84ad', 0.07); for (const o of [-0.09, 0.09]) tube(c, [[-1.15, -0.05 + w], [-1.42, -0.18 + w + o * (m > 0 ? 2.5 : 1)]], '#eef3ff', 0.045);
  tube(c, [[0.82, 0.1], [1.15, 0.0 - w]], '#8a84ad', 0.07); shape(c, box(1.05, -0.42 - w, 0.3, 0.42, 0.04), '#eef3ff'); for (const i of [0, 1, 2]) line(c, [[1.12 + i * 0.08, -0.36 - w], [1.12 + i * 0.08, -0.14 - w]], pen.ink, 0.03);
};

const chairman: Art = (c, t, m) => {
  for (let i = 0; i < 5; i++) { const x = -0.62 + i * 0.31, y = 1.18 - Math.abs(i - 2) * 0.03; tube(c, [[0, 0.92], [x, y]], '#c9d6e2', 0.06); shape(c, circle(x, y + 0.07, 0.075), '#3b3563', 0.035); shape(c, poly([[x - 0.06, y + 0.16], [x + 0.06, y + 0.16], [x, y + 0.36 + Math.sin(t * 38 + i) * 0.08]]), '#ff8a3d', 0); }
  tube(c, [[0, 0.5], [0, 0.95]], '#c9d6e2', 0.12);
  const back = (k: Ctx) => { k.moveTo(-0.55, 0.36); k.quadraticCurveTo(-0.86, -0.4, -0.6, -1.05); k.quadraticCurveTo(0, -1.36, 0.6, -1.05); k.quadraticCurveTo(0.86, -0.4, 0.55, 0.36); k.closePath(); };
  shape(c, back, '#7a1f33'); c.save(); c.beginPath(); back(c); c.clip();
  c.strokeStyle = '#4c0f20'; c.lineWidth = 0.035; for (let i = -6; i < 8; i++) { c.beginPath(); c.moveTo(i * 0.27 - 0.8, -1.3); c.lineTo(i * 0.27 + 0.8, 0.5); c.moveTo(i * 0.27 + 0.8, -1.3); c.lineTo(i * 0.27 - 0.8, 0.5); c.stroke(); } c.restore(); shape(c, back, null);
  for (const [x, y] of [[-0.38, -0.92], [0, -1.04], [0.38, -0.92], [-0.5, 0.1], [0.5, 0.1]]) shape(c, circle(x, y, 0.045), '#ffd400', 0.025);
  const col = m > 0 ? '#ff2b4a' : '#ffe14a';
  eye(c, -0.27, -0.5, 0.19, LOOK, m, col); eye(c, 0.22, -0.5, 0.19, LOOK, m, col); brow(c, -0.28, -0.74, 0.2, 0.11); brow(c, 0.24, -0.74, 0.2, -0.11);
  shape(c, circle(0.22, -0.5, 0.25), null, 0.05); line(c, [[0.46, -0.44], [0.56, 0.05]], '#ffd400', 0.025);
  shape(c, (k) => { k.moveTo(0, -0.22); k.quadraticCurveTo(-0.4, -0.34, -0.55, -0.04); k.quadraticCurveTo(-0.25, -0.02, 0, -0.14); k.quadraticCurveTo(0.25, -0.02, 0.55, -0.04); k.quadraticCurveTo(0.4, -0.34, 0, -0.22); }, '#fff');
  if (m > 0) shape(c, oval(0, 0.05, 0.17, 0.11), '#2b0612');
  shape(c, box(-0.72, 0.3, 1.44, 0.28, 0.13), '#93283f');
  for (const s of [-1, 1]) { const w = s < 0 && m > 0 ? -0.35 : Math.sin(t * 4 + s) * 0.05; tube(c, [[s * 0.66, 0.36], [s * 0.94, 0.12], [s * 0.96, -0.12 + w]], '#c9d6e2', 0.07); shape(c, box(s * 0.96 - 0.24, -0.22 + w, 0.48, 0.14, 0.06), '#3b3563'); }
  shape(c, box(-0.26, 0.37, 0.52, 0.14, 0.03), '#ffd400', 0.03); c.fillStyle = pen.ink; c.font = '0.1px "Bowlby One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CHAIRMAN', 0.01, 0.45);
};

export const BOSS_ART: Record<MapId, Art> = { pines: mower, pier: gull, freezer: lolly, neon: checkout, grill, lunar: chairman };

/** Enemy projectiles, about 0.5 m across. */
export function drawAmmo(c: Ctx, kind: string, t: number) {
  switch (kind) {
    case 'gnome': shape(c, oval(0, 0.18, 0.2, 0.2), '#2f7de1'); shape(c, circle(0, -0.04, 0.14), '#f6bf9a'); shape(c, oval(0, 0.1, 0.14, 0.14), '#fff'); shape(c, poly([[-0.17, -0.08], [0.17, -0.08], [0.03, -0.45]]), '#e4002b'); break;
    case 'fish': shape(c, poly([[0.18, 0], [0.42, -0.17], [0.42, 0.17]]), '#5aa9d6'); shape(c, oval(-0.04, 0, 0.32, 0.16), '#8fd3ee'); shape(c, circle(-0.2, -0.04, 0.04), '#fff', 0.02); line(c, [[-0.04, -0.09], [0.02, 0], [-0.04, 0.09]], pen.ink, 0.025); break;
    case 'icicle': shape(c, poly([[-0.42, 0], [0.24, -0.13], [0.32, 0], [0.24, 0.13]]), '#d6f8ff'); break;
    case 'barcode': shape(c, box(-0.3, -0.2, 0.6, 0.4, 0.03), '#fff'); for (let i = 0; i < 9; i++) { c.fillStyle = pen.ink; c.fillRect(-0.24 + i * 0.055, -0.14, i % 3 ? 0.018 : 0.036, 0.28); } break;
    case 'sausage': shape(c, (k) => { k.moveTo(-0.3, -0.1); k.quadraticCurveTo(0, 0.1, 0.3, -0.1); k.arc(0.32, 0, 0.1, -1.4, 1.6); k.quadraticCurveTo(0, 0.3, -0.3, 0.1); k.arc(-0.32, 0, 0.1, 1.6, 4.6); }, '#b5421f'); for (const x of [-0.15, 0, 0.15]) line(c, [[x - 0.03, 0.0], [x + 0.03, 0.13]], '#5e1c0b', 0.03); shape(c, burst(0.2, 0.08, 6, t * 9), '#ffb21f', 0); break;
    default: shape(c, circle(0, 0, 0.28), '#ffd400'); shape(c, circle(0, 0, 0.2), '#ffb51f', 0.025); c.fillStyle = pen.ink; c.font = '0.24px "Bowlby One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 0.01);
  }
}
/** What Blanche throws back. */
export function drawGrocery(c: Ctx, kind: number) {
  if (kind === 0) { shape(c, box(-0.13, -0.18, 0.26, 0.36, 0.03), '#e4002b'); shape(c, box(-0.13, -0.07, 0.26, 0.14), '#fff', 0.025); }
  else if (kind === 1) { shape(c, circle(0, 0, 0.23), '#3aa35b'); for (const a of [-0.1, 0.02, 0.13]) line(c, [[a, -0.18], [a + 0.03, 0.18]], '#1f6b38', 0.035); }
  else if (kind === 2) { shape(c, box(-0.38, -0.075, 0.76, 0.15, 0.07), '#e8a852'); for (let i = 0; i < 4; i++) line(c, [[-0.24 + i * 0.15, -0.05], [-0.18 + i * 0.15, 0.05]], '#a8661f', 0.03); }
  else if (kind === 3) { shape(c, poly([[-0.13, -0.12], [0, -0.26], [0.13, -0.12], [0.13, 0.22], [-0.13, 0.22]]), '#fff'); shape(c, box(-0.13, 0, 0.26, 0.12), '#2f7de1', 0.025); }
  else { shape(c, oval(0, 0.06, 0.16, 0.22), '#ffb51f'); for (const o of [-0.4, 0, 0.4]) shape(c, poly([[-0.06, -0.12], [Math.sin(o) * 0.3, -0.42], [0.06, -0.12]]), '#2b8a4b', 0.025); }
}
export function drawPest(c: Ctx, map: MapId, t: number) {
  const f = Math.sin(t * 16) * 0.18;
  if (map === 'neon' || map === 'lunar') {
    shape(c, box(-0.24, -0.12, 0.48, 0.26, 0.08), '#5a63c9'); shape(c, circle(-0.1, 0.02, 0.08), '#ff2b4a', 0.03); line(c, [[0, -0.12], [0, -0.26]], pen.ink, 0.04); line(c, [[-0.34 * Math.cos(t * 50), -0.27], [0.34 * Math.cos(t * 50), -0.27]], '#fff', 0.05);
  } else {
    const col = map === 'grill' ? '#4a3a5c' : map === 'freezer' ? '#bdf3ff' : '#8f86d6';
    shape(c, poly([[0.0, 0], [0.42, -0.24 - f], [0.3, 0.06]]), col); shape(c, oval(0, 0.04, 0.27, 0.17), col); shape(c, circle(-0.22, -0.1, 0.13), col); shape(c, poly([[-0.33, -0.12], [-0.5, -0.06], [-0.32, -0.03]]), '#ff9f1c', 0.03); shape(c, circle(-0.25, -0.12, 0.035), '#fff', 0.02); shape(c, poly([[-0.05, 0], [0.26, -0.32 - f * 1.4], [0.18, 0.05]]), '#fff', 0.035);
  }
}
