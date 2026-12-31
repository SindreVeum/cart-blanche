import { TAU } from '../core/math';
import { CREW, mapById, type CrewId, type GearId, type MapId, type TrickDef } from '../game/content';
import type { Profile } from '../game/profile';
import { BOSS_ART } from '../render/bosses';
import { POSES, PROP, drawBlanche, drawCart, drawCrew, gearTier, type Look } from '../render/blanche';
import { box, circle, line, oval, pen, poly, shape, tube, type Ctx, type P } from '../render/draw';
import { drawSky } from '../render/scenery';

export const lookOf = (p: Profile): Look => ({ paint: p.paint, wheels: p.gear.wheels, rocket: p.gear.rocket, frame: p.gear.frame, umbrella: p.gear.umbrella, bag: p.gear.bag, riding: p.riding });

/** Gear pictures in a -1..1 box, one design per gear with a tint per tier. */
function gear(c: Ctx, id: GearId, level: number) {
  const t = gearTier(level), hue = ['#c9d6e2', '#ff7a5c', '#12b5a6', '#ffd400'][t];
  switch (id) {
    case 'shoes': for (const [x, y] of [[-0.12, -0.32], [0.1, 0.22]]) { c.save(); c.translate(x, y); shape(c, (k) => { k.moveTo(-0.62, -0.3); k.lineTo(-0.18, -0.3); k.quadraticCurveTo(0.05, -0.02, 0.5, 0); k.quadraticCurveTo(0.72, 0.05, 0.68, 0.2); k.lineTo(-0.62, 0.2); k.closePath(); }, hue); shape(c, box(-0.66, 0.18, 1.36, 0.12, 0.05), '#fff'); for (const i of [0, 1, 2]) line(c, [[-0.16 + i * 0.13, -0.2 + i * 0.08], [-0.02 + i * 0.13, -0.3 + i * 0.08]], pen.ink, 0.05); if (t === 3) for (const i of [0, 1, 2, 3]) shape(c, poly([[-0.5 + i * 0.32, 0.3], [-0.38 + i * 0.32, 0.3], [-0.44 + i * 0.32, 0.44]]), '#fff', 0.03); c.restore(); } break;
    case 'wheels': tube(c, [[0, -0.85], [0, -0.45]], '#c9d6e2', 0.16); shape(c, (k) => { k.moveTo(-0.3, -0.5); k.lineTo(0.3, -0.5); k.lineTo(0.2, 0.2); k.lineTo(-0.2, 0.2); k.closePath(); }, '#c9d6e2'); if (t === 3) { shape(c, oval(0, 0.32, 0.72, 0.24), '#7dfcff'); shape(c, oval(0, 0.3, 0.36, 0.1), '#fff', 0.04); for (const i of [0, 1]) line(c, [[-0.5, 0.7 + i * 0.14], [0.5, 0.7 + i * 0.14]], '#12b5a6', 0.05); } else { shape(c, circle(0, 0.28, 0.56), ['#3b3563', '#ff5a4d', '#ffd400'][t], 0.07); shape(c, circle(0, 0.28, 0.2), '#fff'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; line(c, [[Math.cos(a) * 0.28, 0.28 + Math.sin(a) * 0.28], [Math.cos(a) * 0.42, 0.28 + Math.sin(a) * 0.42]], '#fff', 0.05); } } break;
    case 'frame': { const A: P = [-0.6, 0.5], B: P = [0.6, 0.5], C: P = [0.8, -0.5], D: P = [-0.75, -0.6]; for (let i = 1; i < 6; i++) tube(c, [[D[0] + (C[0] - D[0]) * i / 6, D[1] + (C[1] - D[1]) * i / 6], [A[0] + (B[0] - A[0]) * i / 6, 0.5]], '#fff', 0.05); tube(c, [[-0.7, -0.05], [0.7, 0]], '#fff', 0.05); tube(c, [A, B, C, D, A], hue, 0.13); if (t > 0) for (const q of [A, B, C, D]) shape(c, circle(q[0], q[1], 0.12), '#fff', 0.05); if (t > 1) tube(c, [D, [0, -0.95], C], hue, 0.1); break; }
    case 'springs': for (const x of t ? [-0.4, 0.4] : [0]) { const z: P[] = []; for (let i = 0; i <= 8; i++) z.push([x + (i % 2 ? 0.26 : -0.26), -0.6 + i * 0.15]); tube(c, z, hue, 0.09); shape(c, box(x - 0.36, -0.8, 0.72, 0.18, 0.05), '#fff'); shape(c, box(x - 0.36, 0.62, 0.72, 0.18, 0.05), '#fff'); } break;
    case 'rocket': c.save(); c.rotate(-0.6);
      if (t === 0) { shape(c, box(-0.6, -0.27, 1.1, 0.54, 0.14), '#e4002b'); shape(c, box(-0.2, -0.27, 0.42, 0.54), '#fff'); shape(c, box(-0.8, -0.13, 0.22, 0.26, 0.05), '#fff'); for (const [x, y, r] of [[-1.0, -0.12, 0.1], [-1.02, 0.14, 0.07], [-0.92, 0.02, 0.08]]) shape(c, circle(x, y, r), '#fff', 0.03); }
      else if (t === 1) { shape(c, box(-0.5, -0.28, 1.15, 0.56, 0.24), '#ff3b30'); shape(c, poly([[-0.5, -0.12], [-0.9, -0.3], [-0.9, 0.3], [-0.5, 0.12]]), '#3b3563'); shape(c, box(-0.1, -0.28, 0.35, 0.56), '#fff'); }
      else if (t === 2) for (const i of [-1, 0, 1]) { shape(c, box(-0.6, i * 0.3 - 0.13, 1.0, 0.26, 0.03), ['#ffd400', '#3ad1ff', '#ff5ab0'][i + 1]); shape(c, poly([[0.4, i * 0.3 - 0.17], [0.75, i * 0.3], [0.4, i * 0.3 + 0.17]]), '#fff'); }
      else { shape(c, poly([[-0.85, -0.55], [-0.35, -0.24], [-0.35, 0.24], [-0.85, 0.55]]), '#ff5a4d'); shape(c, (k) => { k.moveTo(-0.7, -0.27); k.lineTo(0.3, -0.27); k.quadraticCurveTo(0.8, -0.2, 0.95, 0); k.quadraticCurveTo(0.8, 0.2, 0.3, 0.27); k.lineTo(-0.7, 0.27); k.closePath(); }, '#fff'); shape(c, circle(0.25, 0, 0.13), '#3ad1ff'); }
      c.restore(); break;
    case 'tank': if (t === 0) { shape(c, box(-0.32, -0.45, 0.64, 1.25, 0.12), '#12b5a6'); shape(c, box(-0.24, -0.8, 0.48, 0.36, 0.08), '#fff'); line(c, [[-0.3, 0.1], [0.3, 0.1]], '#fff', 0.12); } else if (t === 1) { shape(c, poly([[-0.55, -0.5], [0.3, -0.5], [0.6, -0.2], [0.6, 0.75], [-0.55, 0.75]]), '#e4002b'); line(c, [[-0.35, -0.2], [0.38, 0.52]], '#fff', 0.08); line(c, [[0.38, -0.2], [-0.35, 0.52]], '#fff', 0.08); tube(c, [[-0.4, -0.5], [-0.3, -0.78], [0.1, -0.78], [0.2, -0.5]], '#e4002b', 0.08); } else { shape(c, box(-0.62, -0.7, 1.24, 1.45, 0.24), t === 2 ? '#c9d6e2' : '#ffd400'); for (const y of [-0.35, 0.02, 0.4]) line(c, [[-0.6, y], [0.6, y]], pen.ink, 0.06); shape(c, circle(0, -0.02, 0.22), '#fff'); shape(c, poly([[0.05, -0.18], [-0.1, 0.02], [0, 0.02], [-0.05, 0.15], [0.12, -0.05], [0.01, -0.05]]), '#e4002b', 0.02); } break;
    case 'umbrella': { const cols = [['#5b5480', '#8f86d6'], ['#e4002b', '#fff'], ['#ffd400', '#12b5a6'], ['#ff5ab0', '#ffd400']][t]; tube(c, [[0, -0.4], [0, 0.7], [0.14, 0.84], [0.28, 0.7]], '#fff', 0.07); for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.3, b = a + 0.3; shape(c, (k) => { k.moveTo(a, 0.05); k.quadraticCurveTo(a * 0.95, -0.72, 0, -0.78); k.quadraticCurveTo(b * 0.95, -0.72, b, 0.05); k.quadraticCurveTo((a + b) / 2, -0.1, a, 0.05); }, cols[i % 2]); } break; }
    case 'bag': { const s = 0.72 + t * 0.09; c.save(); c.scale(s, s); tube(c, [[-0.4, -0.3], [-0.3, -0.85], [0.3, -0.85], [0.4, -0.3]], '#e8177d', 0.08); shape(c, (k) => { k.moveTo(-0.7, -0.32); k.lineTo(0.7, -0.32); k.quadraticCurveTo(1.0, 0.5, 0.75, 0.8); k.lineTo(-0.75, 0.8); k.quadraticCurveTo(-1.0, 0.5, -0.7, -0.32); }, ['#ffd400', '#12b5a6', '#e8177d', '#b5522b'][t]); if (t === 3) for (let j = 0; j < 3; j++) line(c, [[-0.8, 0.0 + j * 0.27], [0.8, 0.0 + j * 0.27]], '#ffd9c0', 0.05); shape(c, circle(-0.08, -0.32, 0.11), '#fff'); shape(c, circle(0.1, -0.32, 0.11), '#fff'); c.restore(); break; }
  }
}

/** Finds every `canvas[data-art]` under root and paints it at device resolution. */
export function paintArt(root: ParentNode, p: Profile, t: number, only?: string) {
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-art]').forEach((cv) => {
    const [kind, id] = cv.dataset.art!.split(':');
    if (only && kind !== only) return;
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * d)) cv.width = Math.round(w * d);
    if (cv.height !== Math.round(h * d)) cv.height = Math.round(h * d);
    const c = cv.getContext('2d')!; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.globalAlpha = 1;
    const old = { ...pen };
    if (kind === 'gear') { c.translate(w / 2, h / 2); const s = Math.min(w, h) * 0.44; c.scale(s, s); pen.w = 0.055; pen.off = 0.035; gear(c, id as GearId, p.gear[id as GearId]); }
    else if (kind === 'crew') { const lock = !p.crew.includes(id as CrewId) && p.level < CREW.find((x) => x.id === id)!.level; c.translate(w * 0.46, h * 0.68); const s = h * 1.12; c.scale(s, s); pen.w = 0.022; pen.off = 0.012; if (lock) c.filter = 'brightness(0) opacity(.35)'; drawCrew(c, id as CrewId, t); c.filter = 'none'; }
    else if (kind === 'boss' || kind === 'map') {
      const map = mapById(id as MapId);
      if (kind === 'map') { drawSky(c, { x: 60, y: 0, z: 20, W: w, H: h, ax: 0, ay: h * 0.6, t, lift: 0 }, map.id); c.translate(w * 0.76, h * 0.5); const s = h * 0.27; c.scale(s, s); }
      else { c.translate(w / 2, h * 0.52); const s = Math.min(w, h) * 0.34; c.scale(s, s); }
      pen.w = 0.05; BOSS_ART[map.id](c, t, p.beaten.includes(map.id) && kind === 'map' && !p.rematch[map.id] ? -1 : 0);
    } else if (kind === 'cart' || kind === 'trick') {
      const tr = kind === 'trick' ? id : 'ride', pose = POSES[tr](t % 6), s = kind === 'cart' ? Math.min(w / 3.1, h / 3.0) : h / 4.1;
      c.translate(w * (tr === 'washline' ? 0.66 : 0.5), h * (kind === 'cart' ? 0.88 : tr === 'under' ? 0.72 : 0.92)); c.scale(s, s);
      const look = lookOf(p), up: P = [Math.sin(pose.torso), -Math.cos(pose.torso)], n: P = [pose.hip[0] + up[0] * 0.5, pose.hip[1] + up[1] * 0.5];
      const scarf = Array.from({ length: 6 }, (_, i): P => [n[0] - 0.05 - i * 0.12, n[1] + 0.02 + Math.sin(t * 6 - i) * 0.03 * i]);
      const ex = { prop: PROP[tr] ?? '', t: t % 6, umbrella: look.umbrella, bag: look.bag, scarf, mood: 0.6 };
      const cart = (f: boolean) => { c.save(); c.translate(pose.cart[0], pose.cart[1]); if (pose.cartRoll) { c.translate(0, -0.7); c.rotate(pose.cartRoll); c.translate(0, 0.7); } drawCart(c, look, t * 3, f); if (!f && kind === 'cart') look.riding.forEach((q, i) => { c.save(); c.translate([0.46, 0.18, -0.36][i], -1.02); drawCrew(c, q, t + i); c.restore(); }); c.restore(); };
      if (pose.over) { cart(false); cart(true); drawBlanche(c, pose, ex); } else { cart(false); drawBlanche(c, pose, ex); cart(true); }
    }
    Object.assign(pen, old);
  });
}

export const keysOf = (t: TrickDef) => (t.mod === 'up' ? ['↑', t.key] : t.mod === 'down' ? ['↓', t.key] : [t.key]);

const svg = (d: string, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const ICON = {
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  check: svg('<path d="M4 13l5 5L20 6"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  music: svg('<path d="M9 18V6l11-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15" r="2.5"/>'),
  sound: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.500-4H4z"/><path d="M16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>'),
  calm: svg('<path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
};
