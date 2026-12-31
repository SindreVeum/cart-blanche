import { TAU, clamp, hash, lerp } from '../core/math';
import type { MapId } from '../game/content';
import type { Terrain, Zone } from '../game/terrain';
import { box, burst, circle, halftone, line, oval, pen, poly, shape, text, tube, type Ctx, type P } from './draw';

/** World-to-screen mapping in CSS pixels. `x,y` is the world point under the anchor. */
export interface View { x: number; y: number; z: number; W: number; H: number; ax: number; ay: number; t: number; lift: number }
export const sx = (v: View, x: number) => (x - v.x) * v.z + v.ax;
export const sy = (v: View, y: number) => v.ay - (y - v.y) * v.z;

export interface Palette { sky: [string, string, string]; dots: string; far: string; mid: string; near: string; top: string; edge: string; dirt: [string, string]; dirtDots: string; liquid: string; foam: string; dust: string }
export const PALETTES: Record<MapId, Palette> = {
  pines: { sky: ['#2bb3d9', '#8fe0dc', '#fff0a6'], dots: 'rgba(255,255,255,.55)', far: '#7fcfb4', mid: '#4cb58c', near: '#2b8f66', top: '#7ddc5b', edge: '#2f9e4c', dirt: ['#2a8a5c', '#0f4a4a'], dirtDots: 'rgba(8,50,60,.5)', liquid: '#2fa8e0', foam: '#dff8ff', dust: '#d9f0a8' },
  pier: { sky: ['#3a3aa8', '#f0568f', '#ffc56b'], dots: 'rgba(255,225,150,.5)', far: '#8f4fb0', mid: '#5c3b9a', near: '#3a2f80', top: '#f0a860', edge: '#b0602f', dirt: ['#8a4632', '#3d1d3f'], dirtDots: 'rgba(40,10,50,.5)', liquid: '#1f7fb8', foam: '#c8f4ff', dust: '#ffe0b0' },
  freezer: { sky: ['#0f2f86', '#3a8fe0', '#c8f6ff'], dots: 'rgba(255,255,255,.5)', far: '#6fb6ee', mid: '#4a8fdc', near: '#2f6cc0', top: '#ffffff', edge: '#a8e4fa', dirt: ['#7cc4ee', '#2a59b0'], dirtDots: 'rgba(255,255,255,.35)', liquid: '#4fd0e8', foam: '#ffffff', dust: '#ffffff' },
  neon: { sky: ['#150a3a', '#4a1682', '#ff4d9e'], dots: 'rgba(255,120,210,.4)', far: '#3a1a78', mid: '#2a1260', near: '#1c0c48', top: '#46ffc8', edge: '#2a2f8a', dirt: ['#241a66', '#0e0830'], dirtDots: 'rgba(120,90,255,.35)', liquid: '#ff4d9e', foam: '#ffd0ea', dust: '#b8a8ff' },
  grill: { sky: ['#2a0a24', '#a31f2e', '#ff9a3a'], dots: 'rgba(255,200,80,.4)', far: '#7a1a30', mid: '#54122c', near: '#380c26', top: '#ff8a2f', edge: '#5e2436', dirt: ['#43203a', '#1a0a1e'], dirtDots: 'rgba(255,90,30,.35)', liquid: '#ff5a1f', foam: '#ffe14a', dust: '#ffb070' },
  lunar: { sky: ['#05061a', '#141a4a', '#4a3f8f'], dots: 'rgba(160,150,255,.3)', far: '#4c4a86', mid: '#6d6aa8', near: '#53508c', top: '#f2eeff', edge: '#b8b2dc', dirt: ['#8f8abc', '#3a3670'], dirtDots: 'rgba(40,36,100,.45)', liquid: '#1a1846', foam: '#8f8ade', dust: '#e6e2ff' },
};

const withPen = (ink: string, w: number, off: number, f: () => void) => { const o = { ...pen }; pen.ink = ink; pen.w = w; pen.off = off; f(); Object.assign(pen, o); };
const fixed = (c: Ctx, fill: string | CanvasPattern | CanvasGradient, path: (c: Ctx) => void) => { c.beginPath(); path(c); c.fillStyle = fill; c.fill(); };

/** Repeats a drawing along a parallax layer. Origin is the layer baseline, y down, unit = 1px at 900px tall. */
function layer(c: Ctx, v: View, par: number, gap: number, base: number, salt: number, draw: (i: number, h: number, h2: number) => void) {
  const S = v.H / 900, off = v.x * par * 14, w = v.W / S;
  const i0 = Math.floor((off - gap * 1.5) / gap), i1 = Math.ceil((off + w + gap * 1.5) / gap);
  for (let i = i0; i <= i1; i++) {
    c.save();
    c.translate((i * gap - off + hash(i, salt + 9) * gap * 0.35) * S, base);
    c.scale(S, S);
    draw(i, hash(i, salt), hash(i, salt + 3));
    c.restore();
  }
}
/** Rolling silhouette along a parallax layer. */
function ridge(c: Ctx, v: View, par: number, base: number, amp: number, color: string, freq: number, jag = false) {
  const S = v.H / 900, off = v.x * par * 14;
  c.beginPath(); c.moveTo(-10, v.H + 10);
  for (let x = -10; x <= v.W + 20; x += jag ? 26 : 16) {
    const u = (x / S + off) * freq, i = Math.floor(u * 3), n = jag ? lerp(hash(i, 5), hash(i + 1, 5), u * 3 - i) : (Math.sin(u) + Math.sin(u * 2.3 + 1) * 0.5 + 1.5) / 3;
    c.lineTo(x, base - n * amp * S);
  }
  c.lineTo(v.W + 20, v.H + 10); c.closePath(); c.fillStyle = color; c.fill();
}

const windows = (c: Ctx, x: number, y: number, w: number, h: number, cols: number, rows: number, salt: number, on: string[], off: string) => {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = hash(i * 31 + j, salt); c.fillStyle = k > 0.45 ? on[Math.floor(k * 97) % on.length] : off; c.fillRect(x + (i + 0.25) * (w / cols), y + (j + 0.25) * (h / rows), (w / cols) * 0.5, (h / rows) * 0.45); }
};

export function drawSky(c: Ctx, v: View, id: MapId) {
  const p = PALETTES[id], { W, H, t } = v, S = H / 900, hz = clamp(H * 0.5 + v.lift * 0.35, H * 0.34, H * 1.5);
  const g = c.createLinearGradient(0, hz - H * 0.85, 0, hz + H * 0.05);
  g.addColorStop(0, p.sky[0]); g.addColorStop(0.55, p.sky[1]); g.addColorStop(1, p.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // Halftone screen that thickens toward the horizon, like a cheap colour flyer.
  for (const [k, d] of [[0.34, 0.16], [0.2, 0.24], [0.08, 0.34]] as const) { c.fillStyle = halftone(c, p.dots, 9, d); c.fillRect(0, hz - H * k, W, H * k + H); }

  const sunX = W * 0.76 - (v.x * 0.02) % 40, sunY = hz - H * 0.42;
  if (id === 'pines') { fixed(c, '#ffd400', circle(sunX, sunY, 74 * S)); fixed(c, halftone(c, '#ff9f1c', 8, 0.28), circle(sunX, sunY, 74 * S)); }
  if (id === 'pier') { fixed(c, '#fff0a0', circle(W * 0.62, hz - H * 0.12, 150 * S)); fixed(c, halftone(c, '#ff8a5a', 9, 0.3), circle(W * 0.62, hz - H * 0.12, 150 * S)); }
  if (id === 'freezer') for (let k = 0; k < 3; k++) { c.beginPath(); for (let x = 0; x <= W; x += 24) { const y = H * (0.12 + k * 0.07) + v.lift * 0.1 + Math.sin(x / (170 * S) + t * 0.35 + k * 1.4) * 38 * S; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = ['rgba(90,255,200,.32)', 'rgba(130,200,255,.35)', 'rgba(255,140,230,.25)'][k]; c.lineWidth = 46 * S; c.stroke(); }
  if (id === 'neon') { fixed(c, '#ffe9a8', circle(W * 0.8, H * 0.2 + v.lift * 0.1, 62 * S)); fixed(c, halftone(c, '#ff9f5a', 8, 0.25), circle(W * 0.8, H * 0.2 + v.lift * 0.1, 62 * S)); }
  if (id === 'lunar' || id === 'neon' || id === 'grill') for (let i = 0; i < 70; i++) {
    const x = (((hash(i, 1) * W * 1.2 - v.x * (0.1 + hash(i, 4) * 0.3)) % (W * 1.1)) + W * 1.1) % (W * 1.1), up = id === 'grill';
    const y = up ? (((hash(i, 2) * H - t * (20 + hash(i, 6) * 60)) % H) + H) % H : hash(i, 2) * hz * 0.85, r = (1 + hash(i, 3) * 2) * S * (Math.sin(t * 2 + i) * 0.25 + 1);
    c.fillStyle = up ? (i % 3 ? '#ffb21f' : '#ff5a1f') : i % 9 ? '#fff' : '#ffd400'; c.beginPath(); circle(x, y, r)(c); c.fill();
  }
  if (id === 'lunar') withPen('#0b0a2a', 4 * S, 3 * S, () => {
    // Home, with an OmniMart you can see from space.
    c.save(); c.translate(W * 0.74, H * 0.26 + v.lift * 0.08); c.scale(S, S); c.rotate(-0.3);
    shape(c, circle(0, 0, 118), '#2f8fe8', 4);
    c.save(); c.beginPath(); circle(0, 0, 118)(c); c.clip();
    for (const [x, y, a, b] of [[-50, -30, 62, 36], [46, 34, 50, 44], [20, -84, 60, 22], [-60, 74, 40, 20]]) fixed(c, '#4fc46a', oval(x, y, a, b, 0.4));
    fixed(c, halftone(c, 'rgba(10,10,60,.55)', 9, 0.32), circle(52, 46, 130)); c.restore();
    shape(c, box(-30, -52, 74, 26, 4), '#e4002b', 3); text(c, 'OMNI', 7, -38, 16, '#fff', '#fff', 0);
    c.restore();
  });
  const cloud = id === 'pines' ? '#ffffff' : id === 'pier' ? '#ffd9c0' : id === 'freezer' ? '#e8fbff' : id === 'grill' ? '#5a1830' : '';
  if (cloud) layer(c, v, 0.05, 520, hz - H * 0.42 + v.lift * 0.12, 40, (_i, a, b) => {
    c.translate(0, -b * 190); const s = 0.6 + a * 0.7; c.scale(s, s);
    const path = (k: Ctx) => { k.moveTo(-110, 0); k.quadraticCurveTo(-130, -46, -78, -46); k.quadraticCurveTo(-52, -98, 2, -74); k.quadraticCurveTo(52, -104, 78, -50); k.quadraticCurveTo(134, -48, 110, 0); k.closePath(); };
    fixed(c, cloud, path); fixed(c, halftone(c, p.sky[1], 8, 0.22), (k) => { k.moveTo(-110, 0); k.quadraticCurveTo(0, -46, 110, 0); k.closePath(); });
  });
  backdrop(c, v, id, hz);
}

function backdrop(c: Ctx, v: View, id: MapId, hz: number) {
  const p = PALETTES[id], S = v.H / 900, t = v.t, L = v.lift;
  const far = hz + L * 0.1, mid = hz + 70 * S + L * 0.28, near = hz + 150 * S + L * 0.55;
  const ink = (f: () => void, col = p.near) => withPen(col, 4, 3, f);
  switch (id) {
    case 'pines':
      ridge(c, v, 0.06, far, 150, p.far, 0.006); ridge(c, v, 0.13, mid, 120, p.mid, 0.009);
      layer(c, v, 0.22, 330, mid + 6 * S, 1, (i, a) => ink(() => {
        const wall = ['#ffe3b8', '#ffc9c0', '#cdeee6', '#fff'][Math.floor(a * 4)], roof = ['#e8604c', '#5a7fd6', '#d1498b'][i % 3 < 0 ? 0 : i % 3];
        shape(c, box(-92, -86, 184, 96), wall); shape(c, poly([[-112, -84], [-62, -146], [66, -146], [112, -84]]), roof);
        shape(c, box(-66, -62, 44, 34, 4), '#8fe0f0'); shape(c, box(8, -66, 30, 74, 4), roof); shape(c, box(52, -62, 26, 34, 4), '#8fe0f0');
        for (const x of [-130, 130]) shape(c, oval(x, -4, 34, 24), p.near);
      }));
      layer(c, v, 0.34, 270, near, 2, (_i, a) => ink(() => { const h = 120 + a * 90; shape(c, box(-8, -40, 16, 60), '#8a5636'); for (let k = 0; k < 3; k++) shape(c, poly([[-52 + k * 11, -30 - k * h * 0.26], [0, -h * 0.55 - k * h * 0.26], [52 - k * 11, -30 - k * h * 0.26]]), k % 2 ? '#39a873' : p.near); }, '#15574a'));
      break;
    case 'pier':
      c.fillStyle = '#2f8fc4'; c.fillRect(0, far, v.W, v.H); c.fillStyle = halftone(c, '#ffb199', 9, 0.22); c.fillRect(0, far, v.W, 46 * S);
      for (let i = 0; i < 26; i++) { const y = far + 14 * S + hash(i, 1) * 240 * S, x = ((hash(i, 2) * v.W * 1.3 - v.x * 2 + Math.sin(t + i) * 8) % (v.W * 1.3) + v.W * 1.3) % (v.W * 1.3); line(c, [[x, y], [x + 40 * S, y]], 'rgba(255,235,190,.6)', 3 * S); }
      layer(c, v, 0.12, 900, mid, 3, (i, a) => ink(() => {
        if (((i % 2) + 2) % 2) {
          for (const s of [-1, 1]) tube(c, [[0, -250], [s * 90, 0]], '#ffd9ec', 9);
          c.save(); c.translate(0, -250); c.rotate(t * 0.25 + a);
          shape(c, circle(0, 0, 178), null, 9); for (let k = 0; k < 10; k++) { const q = (k / 10) * TAU; line(c, [[0, 0], [Math.cos(q) * 178, Math.sin(q) * 178]], '#ffd9ec', 5); }
          for (let k = 0; k < 10; k++) { const q = (k / 10) * TAU; c.save(); c.translate(Math.cos(q) * 178, Math.sin(q) * 178); c.rotate(-t * 0.25 - a); shape(c, box(-19, 0, 38, 30, 8), ['#ffd400', '#46d6c8', '#ff5a7a'][k % 3]); c.restore(); }
          shape(c, circle(0, 0, 22), '#ffd400'); c.restore();
        } else {
          const y = (x: number) => -110 - Math.sin(x / 72) * 92 - Math.sin(x / 31) * 18;
          for (let x = -330; x <= 330; x += 44) line(c, [[x, y(x)], [x, 0]], '#c98adf', 5);
          const tr: P[] = []; for (let x = -340; x <= 340; x += 14) tr.push([x, y(x)]); line(c, tr, p.near, 16); line(c, tr, '#ffd400', 8);
          const u = ((t * 90) % 640) - 320; for (let k = 0; k < 3; k++) { c.save(); c.translate(u - k * 32, y(u - k * 32) - 12); c.rotate(Math.atan2(y(u - k * 32 + 6) - y(u - k * 32 - 6), 12)); shape(c, box(-14, -13, 28, 20, 6), '#ff5a7a'); c.restore(); }
        }
      }));
      layer(c, v, 0.26, 360, near - 20 * S, 4, (i, a) => ink(() => {
        const col = ['#ff5a7a', '#46d6c8', '#ffd400'][((i % 3) + 3) % 3];
        shape(c, box(-80, -84, 160, 110), '#fff3dc'); shape(c, box(-60, -58, 120, 46, 4), '#4b2a7a');
        for (let k = 0; k < 6; k++) shape(c, (q) => { q.moveTo(-96 + k * 32, -112); q.lineTo(-64 + k * 32, -112); q.lineTo(-64 + k * 32, -80); q.arc(-80 + k * 32, -80, 16, 0, Math.PI); q.closePath(); }, k % 2 ? '#fff' : col, 3);
        text(c, ['CHIPS', 'EELS', 'PRIZES', 'TEETH'][Math.floor(a * 4)], 0, -34, 22, '#ffd400', '#fff', 0);
      }));
      break;
    case 'freezer':
      ridge(c, v, 0.05, far, 260, p.far, 0.0055, true); ridge(c, v, 0.1, mid, 170, p.mid, 0.008, true);
      layer(c, v, 0.2, 380, mid + 14 * S, 5, (i, a) => ink(() => {
        const k = ((i % 3) + 3) % 3;
        if (k === 0) { shape(c, poly([[-84, -150], [84, -150], [66, 20], [-66, 20]]), '#ffd9ec'); shape(c, box(-94, -172, 188, 30, 10), '#ff5a9e'); text(c, 'VANILLA-ISH', 0, -74, 19, '#e4002b', '#fff', 4); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, -172, 84, 20, 0, Math.PI, 0); c.fill(); }
        else if (k === 1) { shape(c, box(-62, -230, 124, 250, 14), '#c8f0ff'); shape(c, box(-48, -214, 96, 200, 6), '#2f6cc0'); for (let q = 0; q < 4; q++) { shape(c, box(-40, -190 + q * 48, 34, 32, 4), ['#ffd400', '#ff5a7a', '#7ddc5b', '#fff'][(q + i) & 3], 3); shape(c, box(4, -190 + q * 48, 34, 32, 4), ['#fff', '#7ddc5b', '#ff5a7a', '#ffd400'][(q + i) & 3], 3); } }
        else { c.rotate(-0.1 + a * 0.2); shape(c, box(-76, -130, 152, 150, 18), '#46b85c'); text(c, 'PEAS', 0, -84, 34, '#fff', '#1f6b38', 7); for (let q = 0; q < 6; q++) shape(c, circle(-46 + q * 18, -34 - (q % 2) * 14, 11), '#a8f07a', 3); }
      }));
      ridge(c, v, 0.32, near + 30 * S, 90, '#e8fbff', 0.012);
      break;
    case 'neon': {
      layer(c, v, 0.06, 130, far + 60 * S, 6, (i, a, b) => { const h = 180 + a * 300, w = 90 + b * 40; c.fillStyle = p.far; c.fillRect(-w / 2, -h, w, h + 400); windows(c, -w / 2, -h, w, h, 5, Math.round(h / 32), i, ['#ff7ac0', '#ffd86b', '#7de0ff'], '#45238c'); });
      layer(c, v, 0.15, 230, mid + 60 * S, 7, (i, a, b) => ink(() => {
        const h = 190 + a * 260, w = 150 + b * 40, col = ['#46ffc8', '#ff4d9e', '#ffd400', '#4dc3ff'][((i % 4) + 4) % 4];
        c.fillStyle = p.mid; c.fillRect(-w / 2, -h, w, h + 400); windows(c, -w / 2, -h + 70, w, h - 40, 4, 8, i + 50, ['#ffb86b', '#ff7ac0'], '#38197a');
        const sign = ['NOODLES', 'TEETH 4 U', 'BINGO', 'SOCKS', 'EGGS 24H', 'NAPS'][Math.floor(b * 6)], fl = hash(Math.floor(t * 9) + i * 7, 3) > 0.06 ? 1 : 0.3;
        c.globalAlpha = 0.25 * fl; c.fillStyle = col; c.beginPath(); c.roundRect(-w * 0.52, -h + 4, w * 1.04, 62, 14); c.fill(); c.globalAlpha = 1;
        shape(c, box(-w * 0.46, -h + 12, w * 0.92, 46, 8), '#150a3a', 3); c.strokeStyle = col; c.lineWidth = 4; c.globalAlpha = fl; c.stroke(); text(c, sign, 0, -h + 36, 21, col, col, 0); c.globalAlpha = 1;
      }));
      layer(c, v, 0.3, 300, near + 10 * S, 8, (i, a) => ink(() => {
        const col = ['#ff4d9e', '#ffd400', '#46ffc8'][((i % 3) + 3) % 3];
        shape(c, box(-88, -76, 176, 120), '#4a2496'); shape(c, poly([[-104, -72], [-84, -112], [84, -112], [104, -72]]), col); shape(c, box(-66, -58, 132, 40, 4), '#ffd86b');
        for (let k = 0; k < 3; k++) { const y = -128 - ((t * 24 + k * 30 + a * 50) % 90); c.globalAlpha = clamp((-y - 120) / 20, 0, 1) * clamp((230 + y) / 90, 0, 0.6); fixed(c, '#ffd0ea', circle(-20 + k * 20 + Math.sin(t * 2 + k) * 6, y, 9 + k * 3)); c.globalAlpha = 1; }
        for (let k = 0; k < 4; k++) shape(c, oval(-66 + k * 44, -58 + Math.sin(t * 2 + k) * 2, 11, 14), '#ff5a4d', 3);
      }, '#0e0830'));
      break;
    }
    case 'grill':
      layer(c, v, 0.05, 1100, far + 40 * S, 9, () => {
        fixed(c, p.far, (k) => { k.moveTo(-520, 120); k.quadraticCurveTo(-170, -80, -110, -400); k.lineTo(110, -400); k.quadraticCurveTo(170, -80, 520, 120); k.closePath(); });
        fixed(c, '#ff7a1f', (k) => { k.moveTo(-108, -400); k.lineTo(108, -400); k.lineTo(76, -300); k.lineTo(48, -352); k.lineTo(20, -190); k.lineTo(-12, -340); k.lineTo(-44, -250); k.lineTo(-70, -350); k.closePath(); });
        for (let k = 0; k < 5; k++) { const u = (t * 0.16 + k / 5) % 1; c.globalAlpha = 0.5 * (1 - u); fixed(c, k % 2 ? '#7a2a3a' : '#c23a30', circle(Math.sin(k * 2 + u * 3) * 46, -420 - u * 240, 40 + u * 76)); } c.globalAlpha = 1;
      });
      ridge(c, v, 0.13, mid, 170, p.mid, 0.009, true);
      layer(c, v, 0.23, 420, mid + 50 * S, 10, (i, a) => ink(() => {
        const k = ((i % 3) + 3) % 3; c.rotate(-0.14 + a * 0.28);
        if (k === 0) { tube(c, [[0, 40], [0, -290]], '#ffd9a0', 9); for (let q = 0; q < 5; q++) shape(c, q % 2 ? oval(0, -80 - q * 42, 34, 18) : box(-32, -98 - q * 42, 64, 36, 8), ['#c8502f', '#7ddc5b', '#d1498b', '#ffd400', '#c8502f'][q]); }
        else if (k === 1) { shape(c, (q) => { q.moveTo(-46, 30); q.lineTo(-50, -120); q.quadraticCurveTo(-46, -160, -20, -176); q.lineTo(20, -176); q.quadraticCurveTo(46, -160, 50, -120); q.lineTo(46, 30); q.closePath(); }, '#e4002b'); shape(c, poly([[-15, -176], [-7, -228], [7, -228], [15, -176]]), '#fff'); shape(c, box(-49, -110, 98, 64), '#fff3dc', 3); text(c, 'HOT!', 0, -77, 27, '#e4002b', '#fff', 0); }
        else { tube(c, [[0, 40], [0, -160]], '#c9b8d8', 12); for (const x of [-28, 0, 28]) tube(c, [[x, -160], [x, -262]], '#c9b8d8', 10); shape(c, box(-40, -176, 80, 30, 12), '#c9b8d8'); }
      }, '#200618'));
      ridge(c, v, 0.34, near + 40 * S, 80, p.near, 0.013, true);
      break;
    case 'lunar':
      ridge(c, v, 0.05, far + 30 * S, 130, p.far, 0.006); ridge(c, v, 0.12, mid + 10 * S, 100, p.mid, 0.01);
      layer(c, v, 0.2, 340, mid + 70 * S, 11, (i, a) => ink(() => {
        const k = ((i % 3) + 3) % 3;
        if (k === 0) { shape(c, (q) => { q.arc(0, 0, 96, Math.PI, 0); q.closePath(); }, '#d6d2f6'); for (let q = 0; q < 3; q++) shape(c, box(-62 + q * 44, -48, 28, 26, 6), '#ffd86b', 3); shape(c, box(-60, -124, 120, 32, 6), '#e4002b'); text(c, 'OMNIMART', 0, -107, 17, '#fff', '#fff', 0); }
        else if (k === 1) for (let q = 0; q < 5; q++) { c.save(); c.translate(-90 + q * 42, 0); c.rotate(-0.05 + a * 0.1); shape(c, poly([[-24, -52], [30, -56], [22, -16], [-16, -16]]), '#c9d6e2', 3); shape(c, circle(-12, -5, 6), '#53508c', 3); shape(c, circle(18, -5, 6), '#53508c', 3); c.restore(); }
        else { tube(c, [[0, 20], [0, -220]], '#c8c3ee', 9); tube(c, [[-52, -220], [52, -220]], '#c8c3ee', 9); for (const x of [-52, 52]) { shape(c, box(x - 24, -230, 48, 16, 5), '#ffe9a8'); c.globalAlpha = 0.14; fixed(c, '#ffe9a8', poly([[x - 20, -214], [x + 20, -214], [x + 74, 40], [x - 74, 40]])); c.globalAlpha = 1; } }
      }, '#2a2760'));
      break;
  }
}

/** Roadside objects standing on the course itself, in metres. */
function prop(c: Ctx, id: MapId, k: number, t: number, s: number) {
  const n = Math.floor(k * 4);
  switch (id) {
    case 'pines':
      if (n === 0) { tube(c, [[0, 0], [0, -0.75]], '#fff', 0.08); shape(c, box(-0.3, -1.1, 0.6, 0.36, 0.16), '#e4002b'); shape(c, box(0.18, -1.35, 0.05, 0.3), '#ffd400', 0.03); }
      else if (n === 1) { tube(c, [[0.03, 0], [0.0, -0.7]], '#ff9f1c', 0.03); shape(c, oval(0.05, -0.85, 0.33, 0.2, -0.2), '#ff7ab8'); tube(c, [[-0.2, -0.95], [-0.36, -1.2], [-0.2, -1.42]], '#ff7ab8', 0.07); shape(c, poly([[-0.24, -1.5], [-0.42, -1.34], [-0.16, -1.36]]), pen.ink, 0.02); }
      else if (n === 2) { for (const x of [-0.6, 0, 0.6]) shape(c, oval(x, -0.35, 0.44, 0.42), '#3aa35b'); for (const [x, y] of [[-0.6, -0.5], [0.1, -0.35], [0.5, -0.6]]) shape(c, circle(x, y, 0.07), '#ff5ab0', 0.03); }
      else { for (let i = 0; i < 5; i++) shape(c, poly([[-1 + i * 0.42, 0], [-1 + i * 0.42, -0.7], [-0.83 + i * 0.42, -0.88], [-0.66 + i * 0.42, -0.7], [-0.66 + i * 0.42, 0]]), '#fff'); }
      break;
    case 'pier':
      if (n === 0) { tube(c, [[0, 0], [0, -2.4]], '#46d6c8', 0.1); for (const x of [-0.35, 0.35]) shape(c, circle(x, -2.45, 0.2), '#fff0a0'); tube(c, [[-0.35, -2.3], [0.35, -2.3]], '#46d6c8', 0.06); }
      else if (n === 1) { shape(c, box(-0.32, -0.8, 0.64, 0.8, 0.08), '#e4002b'); shape(c, box(-0.38, -0.95, 0.76, 0.18, 0.06), '#fff'); shape(c, poly([[-0.1, -0.95], [0.2, -1.3], [0.34, -1.2], [0.1, -0.95]]), '#ffe27a', 0.03); }
      else if (n === 2) { tube(c, [[0, 0], [0, -1.7]], '#fff', 0.06); for (let i = 0; i < 4; i++) shape(c, (q) => { const a = -1 + i * 0.5; q.moveTo(0, -2.2); q.lineTo(a, -1.55); q.lineTo(a + 0.5, -1.55); q.closePath(); }, i % 2 ? '#fff' : '#ff5a7a', 0.035); }
      else { shape(c, box(-0.5, -0.4, 1, 0.4, 0.04), '#b0703a'); shape(c, box(-0.36, -0.78, 0.8, 0.38, 0.04), '#d08a48'); line(c, [[-0.4, -0.2], [0.4, -0.2]], pen.ink, 0.03); }
      break;
    case 'freezer':
      if (n === 0) { shape(c, circle(0, -0.4, 0.44), '#fff'); shape(c, circle(0.02, -1.0, 0.3), '#fff'); shape(c, poly([[-0.02, -1.0], [-0.42, -0.93], [0, -0.9]]), '#ff9f1c', 0.03); for (const x of [-0.12, 0.08]) shape(c, circle(x, -1.1, 0.03), pen.ink, 0.01); shape(c, box(-0.24, -1.42, 0.48, 0.2, 0.03), '#e4002b'); }
      else if (n === 1) { tube(c, [[0, 0], [0, -1.2]], '#c9d6e2', 0.07); c.save(); c.translate(0, -1.5); shape(c, burst(0.6, 0.45, 12, 0.1), '#ffd400'); text(c, '−18°', 0, 0.02, 0.32, '#e4002b', '#fff', 0); c.restore(); }
      else if (n === 2) { for (const [x, h] of [[-0.4, 0.9], [0, 1.5], [0.38, 0.7]]) shape(c, poly([[x - 0.24, 0], [x - 0.06, -h], [x + 0.24, 0]]), '#bdf3ff'); }
      else { shape(c, box(-0.55, -0.62, 1.1, 0.62, 0.05), '#ffb51f'); text(c, 'FISH', 0, -0.32, 0.28, '#fff', pen.ink, 0.07); }
      break;
    case 'neon':
      if (n === 0) { tube(c, [[0, 0], [0, -2.2], [0.5, -2.5]], '#5a63c9', 0.07); shape(c, oval(0.5, -2.2 + Math.sin(t * 2 + s) * 0.03, 0.24, 0.3), '#ff5a4d'); line(c, [[0.5, -1.9], [0.5, -1.7]], '#ffd400', 0.05); }
      else if (n === 1) { shape(c, box(-0.42, -1.6, 0.84, 1.6, 0.06), '#e4002b'); shape(c, box(-0.32, -1.48, 0.46, 1.05, 0.03), '#7dfcff'); for (let i = 0; i < 9; i++) { c.fillStyle = ['#ff4d9e', '#ffd400', '#5a63c9'][i % 3]; c.fillRect(-0.28 + (i % 3) * 0.14, -1.4 + Math.floor(i / 3) * 0.32, 0.09, 0.2); } }
      else if (n === 2) { shape(c, box(-0.62, -0.8, 1.24, 0.8, 0.05), '#4a2496'); shape(c, poly([[-0.8, -1.15], [0.8, -1.15], [0.68, -0.78], [-0.68, -0.78]]), '#46ffc8'); text(c, 'NOODLE', 0, -0.4, 0.22, '#ffd400', '#fff', 0); }
      else { shape(c, poly([[-0.2, 0], [0.2, 0], [0.05, -0.7], [-0.05, -0.7]]), '#ff8a2f'); shape(c, box(-0.28, -0.08, 0.56, 0.1, 0.03), '#ff8a2f'); line(c, [[-0.12, -0.32], [0.12, -0.32]], '#fff', 0.09); }
      break;
    case 'grill':
      if (n === 0) { shape(c, poly([[-0.6, 0], [-0.45, -0.6], [-0.05, -0.85], [0.4, -0.5], [0.6, 0]]), '#3b2440'); line(c, [[-0.25, -0.1], [-0.05, -0.42], [0.18, -0.2]], '#ff7a1f', 0.07); }
      else if (n === 1) { tube(c, [[0, 0.1], [0.12, -1.9]], '#ffd9a0', 0.06); for (let i = 0; i < 4; i++) shape(c, i % 2 ? oval(0.05 + i * 0.02, -0.55 - i * 0.32, 0.25, 0.13) : box(-0.2 + i * 0.02, -0.68 - i * 0.32, 0.5, 0.26, 0.07), ['#c8502f', '#7ddc5b', '#c8502f', '#ffd400'][i]); }
      else if (n === 2) { shape(c, box(-0.2, -0.85, 0.4, 0.85, 0.1), '#ffd400'); shape(c, poly([[-0.07, -0.85], [-0.03, -1.12], [0.03, -1.12], [0.07, -0.85]]), '#fff'); text(c, 'M', 0, -0.44, 0.24, '#e4002b', '#fff', 0); }
      else for (let i = 0; i < 3; i++) shape(c, (q) => { const x = -0.3 + i * 0.3, h = 0.6 + Math.sin(t * 11 + i * 2 + s) * 0.18; q.moveTo(x - 0.17, 0); q.quadraticCurveTo(x - 0.14, -h * 0.6, x, -h); q.quadraticCurveTo(x + 0.16, -h * 0.5, x + 0.17, 0); }, i % 2 ? '#ffe14a' : '#ff7a1f', 0.03);
      break;
    case 'lunar':
      if (n === 0) { tube(c, [[0, 0], [0, -1.5]], '#c9d6e2', 0.07); shape(c, box(-0.38, -2.15, 0.76, 0.74, 0.08), '#2f7de1'); text(c, 'P', 0, -1.76, 0.5, '#fff', '#fff', 0); }
      else if (n === 1) { shape(c, poly([[-0.5, -0.85], [0.62, -0.95], [0.45, -0.32], [-0.36, -0.32]]), '#c9d6e2'); for (const x of [-0.28, 0.36]) shape(c, circle(x, -0.1, 0.09), '#3b3563', 0.035); tube(c, [[-0.5, -0.85], [-0.72, -1.0]], '#e4002b', 0.06); }
      else if (n === 2) { tube(c, [[0, 0], [0, -2.0]], '#fff', 0.05); shape(c, box(0.02, -2.0, 0.95, 0.56, 0.02), '#e4002b'); text(c, 'SALE', 0.5, -1.72, 0.26, '#ffd400', '#fff', 0); }
      else shape(c, poly([[-0.55, 0], [-0.4, -0.4], [0.1, -0.58], [0.5, -0.25], [0.6, 0]]), '#b8b2dc');
      break;
  }
}

export function drawTerrain(c: Ctx, v: View, T: Terrain, id: MapId) {
  const p = PALETTES[id], x0 = v.x - v.ax / v.z - 2, x1 = x0 + v.W / v.z + 4, z = v.z;
  const i0 = T.indexAt(x0), pts: P[] = [];
  const skip = z < 22 ? 3 : z < 34 ? 2 : 1;
  for (let i = i0; i < T.xs.length && T.xs[i] < x1 + 2; i++) {
    const lip = i > 0 && T.xs[i] - T.xs[i - 1] < 0.1, pre = i + 1 < T.xs.length && T.xs[i + 1] - T.xs[i] < 0.1;
    if (i % skip === 0 || lip || pre || i === i0) pts.push([sx(v, T.xs[i]), sy(v, T.ys[i])]);
  }
  if (pts.length < 2) return;

  // Props behind the course edge.
  for (let k = Math.floor(x0 / 9) - 1; k < x1 / 9 + 1; k++) {
    const x = k * 9 + hash(k, 21) * 6, h = hash(k, 22);
    if (h < 0.35 || x < 3 || T.zoneAt(x) || Math.abs(T.slope(x)) > 0.32 || Math.abs(x - T.lipX) < 14) continue;
    c.save(); c.translate(sx(v, x), sy(v, T.height(x)) + 0.05 * z); c.rotate(-T.slope(x) * 0.5); c.scale(z * 1.15, z * 1.15); prop(c, id, hash(k, 23), v.t, k); c.restore();
  }

  const bottom = v.H + 40, body = (k: Ctx) => { k.moveTo(pts[0][0], bottom); for (const q of pts) k.lineTo(q[0], q[1]); k.lineTo(pts[pts.length - 1][0], bottom); k.closePath(); };
  const y0 = Math.min(...pts.map((q) => q[1]));
  const g = c.createLinearGradient(0, y0, 0, Math.max(y0 + 200, v.H)); g.addColorStop(0, p.dirt[0]); g.addColorStop(1, p.dirt[1]);
  fixed(c, g, body);
  c.save(); c.beginPath(); body(c); c.clip();
  c.fillStyle = halftone(c, p.dirtDots, 9, 0.3); c.fillRect(0, y0 + 60, v.W, bottom);
  // The turf is the profile stroked twice inside its own clip.
  c.lineJoin = 'round'; const edge = () => { c.beginPath(); poly(pts, false)(c); };
  c.lineWidth = clamp(z * 0.95, 12, 60); c.strokeStyle = p.edge; edge(); c.stroke();
  c.lineWidth = clamp(z * 0.55, 8, 34); c.strokeStyle = p.top; edge(); c.stroke();
  c.restore();
  c.lineWidth = clamp(z * 0.06, 1.6, 4); c.strokeStyle = pen.ink; c.lineJoin = 'round'; edge(); c.stroke();

  for (const q of T.zones) if (q.to > x0 && q.from < x1) zone(c, v, T, q, id);
  markers(c, v, T);
}

function zone(c: Ctx, v: View, T: Terrain, q: Zone, id: MapId) {
  const p = PALETTES[id], z = v.z, a = sx(v, q.from), b = sx(v, q.to), y = sy(v, T.height(q.from + 0.1)), w = b - a, t = v.t;
  c.save();
  if (q.kind === 'gap') {
    const wave = (o: number, k: Ctx) => { k.moveTo(a, y + 2.4 * z); k.lineTo(a, y + o); for (let i = 0; i <= 24; i++) k.lineTo(a + (w * i) / 24, y + o + Math.sin(i * 1.1 + t * 3 + o) * z * 0.05); k.lineTo(b, y + 2.4 * z); k.closePath(); };
    fixed(c, p.liquid, (k) => wave(-0.04 * z, k));
    fixed(c, halftone(c, p.foam, 9, 0.2), (k) => wave(0.35 * z, k));
    c.beginPath(); for (let i = 0; i <= 24; i++) { const X = a + (w * i) / 24, Y = y + Math.sin(i * 1.1 + t * 3) * z * 0.05; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.strokeStyle = p.foam; c.lineWidth = z * 0.1; c.stroke();
  } else if (q.kind === 'boost') {
    const th = -T.slope(q.from + 1); c.translate(a, y); c.rotate(th); c.scale(z, z); const L = q.to - q.from;
    shape(c, box(0, -0.1, L, 0.24, 0.05), '#2b2456');
    for (let i = 0; i < L - 0.8; i += 1) { const on = Math.floor(t * 12 - i) % 4 === 0; shape(c, poly([[i + 0.2, -0.07], [i + 0.55, -0.07], [i + 0.85, 0.02], [i + 0.55, 0.11], [i + 0.2, 0.11], [i + 0.5, 0.02]]), on ? '#fff' : '#ffd400', 0); }
  } else if (q.kind === 'bounce') {
    c.translate(a, y); c.scale(z, z); const L = q.to - q.from;
    for (let i = 0; i < 6; i++) line(c, [[0.25 + i * 0.55, 0.1], [0.4 + i * 0.55, -0.12], [0.25 + i * 0.55, -0.2]], '#c9d6e2', 0.05);
    shape(c, box(0, -0.42, L, 0.34, 0.14), '#ffb8d6'); for (let i = 1; i < 6; i++) line(c, [[i * L / 6, -0.38], [i * L / 6, -0.12]], '#e4709f', 0.03);
    shape(c, box(0.15, -0.62, 0.75, 0.24, 0.1), '#fff');
  } else {
    const th = -T.slope(q.from + 1); c.translate(a, y); c.rotate(th); c.scale(z, z); const L = (q.to - q.from) / Math.cos(th);
    for (let i = 0.5; i < L; i += 2.2) tube(c, [[i, 0.5], [i, -0.02]], '#c9d6e2', 0.07);
    tube(c, [[0, 0], [L, 0]], '#ffd400', 0.09);
  }
  c.restore();
}

function markers(c: Ctx, v: View, T: Terrain) {
  const z = v.z, at = (x: number, f: () => void) => { if (Math.abs(sx(v, x) - v.W / 2) > v.W) return; c.save(); c.translate(sx(v, x), sy(v, T.height(x))); c.scale(z, z); f(); c.restore(); };
  // Painted hop line at the top of the hill.
  at(T.hopX, () => { shape(c, box(-1.3, -0.04, 2.6, 0.22, 0.04), '#fff', 0.035); for (let i = 0; i < 4; i++) shape(c, poly([[-1.15 + i * 0.65, -0.03], [-0.85 + i * 0.65, -0.03], [-1.0 + i * 0.65, 0.17], [-1.3 + i * 0.65, 0.17]]), '#e4002b', 0); tube(c, [[0, 0], [0, -2.5]], '#fff', 0.06); shape(c, box(-0.75, -3.1, 1.5, 0.68, 0.08), '#e4002b'); text(c, 'HOP IN', 0, -2.75, 0.32, '#fff', '#fff', 0); });
  at(T.lipX, () => { c.translate(0, 0); tube(c, [[-0.05, 0.1], [-0.05, -1.3]], '#fff', 0.05); shape(c, poly([[-0.05, -1.3], [0.75 + Math.sin(v.t * 6) * 0.08, -1.05], [-0.05, -0.8]]), '#ffd400'); });
  const x0 = Math.floor((v.x - 60 - T.lipX) / 100);
  for (let k = Math.max(1, x0); k < x0 + 40; k++) if (k * 100 < T.map.length) at(T.lipX + k * 100, () => { tube(c, [[0, 0], [0, -1.1]], '#fff', 0.05); shape(c, box(-0.5, -1.5, 1, 0.46, 0.06), '#ffd400'); text(c, String(k * 100), 0, -1.26, 0.27, pen.ink, pen.ink, 0); });
  at(T.finishX, () => {
    for (const s of [-3, 3]) tube(c, [[s, 0], [s, -5.4]], '#c9d6e2', 0.14);
    shape(c, box(-3.4, -6.5, 6.8, 1.35, 0.12), '#e4002b', 0.07); text(c, 'CHECKOUT', 0, -5.8, 0.78, '#fff', '#fff', 0);
    for (let i = 0; i < 16; i++) for (const j of [0, 1]) { c.fillStyle = (i + j) % 2 ? pen.ink : '#fff'; c.fillRect(-3.36 + i * 0.42, -5.12 + j * 0.22, 0.42, 0.22); }
  });
}
