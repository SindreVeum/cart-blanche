import { TAU, lerp } from '../core/math';
import { PAINTS, type CrewId } from '../game/content';
import { box, burst, circle, joint, line, oval, pen, poly, shape, tube, type Ctx, type P } from './draw';

/**
 * Blanche, her cart and her passengers. Local space: metres, y down, origin on the ground between the wheels.
 * Tricks are poses; the renderer eases between them, so a new trick is one entry in `POSES`.
 */
export interface Pose {
  hip: P; torso: number; head: number; hl: P; hr: P; fl: P; fr: P;
  /** Whole-body spin about the hip. */
  roll: number; cart: P; cartRoll: number;
  /** 1 draws her in front of the basket, 0 behind the mesh. */
  over: number; shut: number;
}
const pose = (p: Partial<Pose>): Pose => ({ hip: [-0.12, -0.92], torso: 0.18, head: 0, hl: [0.5, -1.12], hr: [0.66, -1.1], fl: [0.12, -0.52], fr: [0.3, -0.52], roll: 0, cart: [0, 0], cartRoll: 0, over: 0, shut: 0, ...p });

export type PoseId = string;
export const POSES: Record<PoseId, (t: number) => Pose> = {
  ride: (t) => pose({ hip: [-0.12, -0.92 + Math.sin(t * 9) * 0.01] }),
  duck: () => pose({ hip: [-0.2, -0.68], torso: 1.0, head: 0.2, hl: [0.4, -0.98], hr: [0.55, -0.98] }),
  cheer: (t) => pose({ hip: [-0.1, -1.02], torso: 0, hl: [-0.45, -2.15 + Math.sin(t * 14) * 0.08], hr: [0.4, -2.15 + Math.cos(t * 14) * 0.08] }),
  glide: (t) => pose({ hip: [-0.1, -1.05], torso: 0, hl: [0.02, -2.15], hr: [0.6, -1.1], fl: [0.1, -0.55 + Math.sin(t * 5) * 0.04] }),
  spin: () => pose({ hip: [-0.15, -0.84], torso: 0.55, head: 0.2 }),
  sprint: (t) => {
    const a = t * Math.PI, leg = (o: number): P => [-1.42 + Math.cos(a + o) * 0.46, -0.06 - Math.max(0, Math.sin(a + o)) * 0.4];
    return pose({ hip: [-1.42, -0.78 - Math.abs(Math.sin(a)) * 0.07], torso: 0.5, head: -0.2, hl: [-0.84, -1.2], hr: [-0.78, -1.2], fl: leg(0), fr: leg(Math.PI), over: 1 });
  },
  washline: (t) => pose({ hip: [-1.72, -1.42 + Math.sin(t * 12) * 0.07], torso: 1.5, head: -0.5, hl: [-0.84, -1.2], hr: [-0.78, -1.2], fl: [-2.38, -1.4 + Math.sin(t * 16) * 0.16], fr: [-2.4, -1.48 - Math.sin(t * 16) * 0.16], over: 1 }),
  wave: (t) => pose({ hip: [-0.05, -1.62], torso: -0.05, hl: [-0.38, -1.62], hr: [0.42 + Math.sin(t * 13) * 0.12, -2.5], fl: [-0.18, -0.98], fr: [0.14, -0.98], over: 1 }),
  tea: (t) => pose({ hip: [0.28, -1.2], torso: -0.12, head: 0.08, hl: [0.3, -1.42], hr: [0.62, -1.76 + Math.sin(t * 5) * 0.05], fl: [0.9, -0.98 + Math.sin(t * 7) * 0.05], fr: [0.72, -0.72], over: 1 }),
  bell: (t) => pose({ hip: [-0.8 + Math.sin(t * 6) * 0.12, -2.16], torso: Math.PI, head: 0, hl: [-0.86, -1.22], hr: [-0.72, -1.22], fl: [-0.95 + Math.sin(t * 6) * 0.3, -2.86], fr: [-0.62 + Math.sin(t * 6) * 0.3, -2.86], over: 1 }),
  bingo: (t) => { const k = 1 + Math.sin(t * 16) * 0.06; return pose({ hip: [0, -1.95], torso: 0, hl: [-0.62 * k, -2.75], hr: [0.62 * k, -2.75], fl: [-0.55 * k, -1.42], fr: [0.55 * k, -1.42], over: 1 }); },
  under: (t) => pose({ hip: [-0.5, 0.42 + Math.sin(t * 9) * 0.04], torso: 1.45, head: -0.35, hl: [0.02, -0.28], hr: [0.38, -0.28], fl: [-1.15, 0.36], fr: [-1.12, 0.24], over: 1 }),
  luggage: (t) => { const k = Math.min(1, t * 2.2); return pose({ hip: [0, -0.62], torso: 0, head: -0.35, hl: [-0.3, -1.72], hr: [0.35, -1.72], fl: [-0.25, -0.06], fr: [0.25, -0.1], cart: [0.05, -1.75 * k], cartRoll: t * 9, over: 1 }); },
  hip: (t) => pose({ hip: [0, -1.85], torso: 0.1, hl: [-0.7, -2.3], hr: [0.7, -2.3], fl: [-0.45, -1.3], fr: [0.5, -1.35], roll: t * 13, over: 1 }),
  nap: (t) => pose({ hip: [0.08, -1.22], torso: -1.28, head: 0.25, hl: [-0.05, -1.42 + Math.sin(t * 3) * 0.02], hr: [0.02, -1.42 + Math.sin(t * 3) * 0.02], fl: [0.74, -1.24], fr: [0.78, -1.32], over: 1, shut: 1 }),
  cake: (t) => pose({ hip: [-0.05, -1.62], torso: 0, hl: [-0.42, -2.3 + Math.sin(t * 9) * 0.06], hr: [0.5, -2.32], fl: [-0.2, -0.98], fr: [0.16, -0.98], over: 1 }),
  curtain: (t) => { const b = 0.75 + Math.sin(t * 5) * 0.6; return pose({ hip: [-0.05, -1.62], torso: b, head: -0.2, hl: [-0.62, -1.75 - b * 0.2], hr: [0.45, -1.3 - (1 - b) * 0.4], fl: [-0.2, -0.98], fr: [0.16, -0.98], over: 1, shut: b > 0.8 ? 1 : 0 }); },
  will: (t) => pose({ hip: [0, -2.0], torso: Math.PI, head: 0, hl: [-0.35, -1.6], hr: [0.45, -1.62], fl: [-0.2 + Math.sin(t * 7) * 0.1, -2.68], fr: [0.2 + Math.sin(t * 7 + 1) * 0.1, -2.68], over: 1 }),
  flail: (t) => pose({ hip: [0, -0.5], torso: 0.1, hl: [Math.sin(t * 21) * 0.6 - 0.2, -1.4], hr: [Math.cos(t * 17) * 0.6 + 0.2, -1.4], fl: [Math.sin(t * 15) * 0.5, 0.02], fr: [Math.cos(t * 19) * 0.5, 0.02], over: 1 }),
};
const mixP = (a: P, b: P, t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: mixP(a.hip, b.hip, t), torso: lerp(a.torso, b.torso, t), head: lerp(a.head, b.head, t), hl: mixP(a.hl, b.hl, t), hr: mixP(a.hr, b.hr, t), fl: mixP(a.fl, b.fl, t), fr: mixP(a.fr, b.fr, t),
    roll: b.roll, cart: mixP(a.cart, b.cart, t), cartRoll: b.cartRoll, over: b.over, shut: b.shut,
  };
}

const SKIN = '#f6bf9a', SUIT = '#e8177d', SUIT_D = '#b80d64', HAIR = '#c9b6ff', STRIPE = '#ffffff', BAG = '#ffd400', LENS = '#7fe9ff';

export interface Look { paint: string; wheels: number; rocket: number; frame: number; umbrella: number; bag: number; riding: CrewId[] }
const tier = (l: number) => (l >= 9 ? 3 : l >= 6 ? 2 : l >= 3 ? 1 : 0);
export const gearTier = tier;

export function drawCart(c: Ctx, look: Look, spin: number, front: boolean) {
  const { body, trim } = PAINTS.find((p) => p.id === look.paint) ?? PAINTS[0], ft = tier(look.frame), wt = tier(look.wheels);
  const A: P = [-0.5, -0.4], B: P = [0.58, -0.4], C: P = [0.8, -1.04], D: P = [-0.62, -1.12];
  if (!front) {
    // Far side of the basket and undercarriage.
    c.beginPath(); poly([A, B, C, D])(c); c.fillStyle = 'rgba(27,20,70,.28)'; c.fill();
    tube(c, [[-0.52, -0.16], [0.56, -0.16]], body, 0.05);
    tube(c, [[-0.52, -0.16], [-0.5, -0.42]], body, 0.05);
    tube(c, [[0.5, -0.16], [0.44, -0.42]], body, 0.05);
    if (look.rocket) rocket(c, tier(look.rocket));
    return;
  }
  c.strokeStyle = pen.ink; c.lineWidth = 0.055; c.beginPath();
  const grid = (k: number, w: number, color: string) => {
    c.beginPath();
    for (let i = 1; i < 7; i++) { const u = i / 7; c.moveTo(lerp(D[0], C[0], u) + k, lerp(D[1], C[1], u) + k); c.lineTo(lerp(A[0], B[0], u) + k, lerp(A[1], B[1], u) + k); }
    for (let i = 1; i < 4; i++) { const u = i / 4; c.moveTo(lerp(D[0], A[0], u) + k, lerp(D[1], A[1], u) + k); c.lineTo(lerp(C[0], B[0], u) + k, lerp(C[1], B[1], u) + k); }
    c.strokeStyle = color; c.lineWidth = w; c.stroke();
  };
  grid(0, 0.05, pen.ink); grid(0.006, 0.022, body);
  tube(c, [D, C, B, A, D], body, 0.055);
  tube(c, [D, [-0.82, -1.22]], body, 0.05);
  tube(c, [[-0.9, -1.22], [-0.7, -1.22]], trim, 0.075);
  shape(c, box(-0.12, -0.86, 0.5, 0.24, 0.03), trim, 0.03);
  c.save(); c.translate(0.13, -0.735); c.font = '0.15px "Bowlby One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = trim === '#ffffff' || trim === '#fff3b8' || trim === '#ffd400' ? pen.ink : '#fff'; c.fillText('OMNI', 0, 0); c.restore();
  if (ft >= 1) for (const [x, y] of [A, B, C, D]) shape(c, circle(x, y, 0.045), ft === 3 ? '#ffd400' : '#fff', 0.025);
  if (ft >= 2) tube(c, [C, [1.0, -0.72], [0.62, -0.4]], trim, 0.05);
  for (const x of [-0.44, 0.46]) {
    c.save(); c.translate(x, -0.11);
    if (wt === 3) { shape(c, oval(0, 0.02, 0.17, 0.07), '#7dfcff', 0.03); c.globalAlpha = 0.5; shape(c, oval(0, 0.1, 0.13, 0.03), '#7dfcff', 0); }
    else {
      const r = 0.1 + wt * 0.012;
      c.rotate(spin); shape(c, circle(0, 0, r), ['#3b3563', '#ff5a4d', '#ffd400'][wt], 0.035); shape(c, circle(0, 0, 0.035), '#fff', 0.02); line(c, [[0, 0], [r * 0.8, 0]], pen.ink, 0.02);
    }
    c.restore();
  }
}
function rocket(c: Ctx, t: number) {
  c.save(); c.translate(-0.62, -0.3);
  if (t === 0) { shape(c, box(-0.3, -0.09, 0.4, 0.18, 0.05), '#c21f3a'); shape(c, box(-0.38, -0.045, 0.09, 0.09, 0.02), '#fff'); shape(c, box(-0.2, -0.09, 0.16, 0.18), '#fff', 0.02); }
  else if (t === 1) { shape(c, box(-0.36, -0.11, 0.5, 0.22, 0.09), '#ff3b30'); shape(c, poly([[-0.36, -0.05], [-0.52, -0.12], [-0.52, 0.12], [-0.36, 0.05]]), '#333'); }
  else if (t === 2) for (const y of [-0.13, 0, 0.13]) { shape(c, box(-0.4, y - 0.055, 0.5, 0.11, 0.02), ['#ffd400', '#3ad1ff', '#ff5ab0'][Math.round((y + 0.13) / 0.13)], 0.03); shape(c, poly([[0.1, y - 0.07], [0.24, y], [0.1, y + 0.07]]), '#fff', 0.03); }
  else { shape(c, poly([[-0.62, -0.26], [-0.4, -0.12], [-0.4, 0.12], [-0.62, 0.26]]), '#ff5a4d'); shape(c, box(-0.52, -0.15, 0.7, 0.3, 0.12), '#eef3ff'); shape(c, circle(-0.05, 0, 0.06), '#3ad1ff', 0.03); }
  c.restore();
}

export function drawFlame(c: Ctx, t: number, power: number) {
  c.save(); c.translate(-0.98 - power * 0.12, -0.3);
  const l = 0.7 + power * 1.1 + Math.sin(t * 70) * 0.14;
  shape(c, poly([[0, -0.15], [-l * 0.6, -0.2], [-l, 0], [-l * 0.6, 0.2], [0, 0.15]]), '#ff5a1f', 0);
  shape(c, poly([[0, -0.09], [-l * 0.42, -0.1], [-l * 0.68, 0], [-l * 0.42, 0.1], [0, 0.09]]), '#ffe14a', 0);
  c.restore();
}

/** Passenger bust, about 0.5 m tall, origin at the chest. */
export function drawCrew(c: Ctx, id: CrewId, t: number) {
  const bob = Math.sin(t * 8 + id.length) * 0.015;
  c.save(); c.translate(0, bob);
  const eyes = (x: number, y: number, d = 0.07) => { for (const s of [0, d]) { c.beginPath(); circle(x + s, y, 0.02)(c); c.fillStyle = pen.ink; c.fill(); } };
  switch (id) {
    case 'biscuit':
      shape(c, box(-0.1, -0.1, 0.2, 0.3, 0.08), '#b5622b');
      shape(c, oval(0.02, -0.2, 0.13, 0.11), '#b5622b'); shape(c, oval(0.17, -0.17, 0.11, 0.06), '#d98a4e'); shape(c, oval(-0.09, -0.16, 0.05, 0.12, 0.3), '#7a3c17');
      c.beginPath(); circle(0.27, -0.18, 0.03)(c); c.fillStyle = pen.ink; c.fill(); eyes(0.04, -0.23, 0.06); shape(c, box(-0.11, -0.09, 0.22, 0.05, 0.02), '#3ad1ff', 0.025);
      break;
    case 'dot':
      shape(c, box(-0.13, -0.06, 0.26, 0.28, 0.08), '#2f7de1'); shape(c, circle(0, -0.2, 0.14), '#8a5636'); shape(c, oval(-0.02, -0.31, 0.15, 0.08), '#fff');
      eyes(0.02, -0.2); tube(c, [[0.1, -0.13], [0.34, -0.17]], '#ffc53d', 0.035); shape(c, poly([[0.32, -0.19], [0.46, -0.27], [0.46, -0.07], [0.32, -0.15]]), '#ffc53d', 0.03);
      break;
    case 'walt':
      // Leather flying helmet, goggles pushed up, sheepskin collar and a very long beard.
      shape(c, box(-0.17, -0.06, 0.34, 0.28, 0.08), '#8a5636'); shape(c, circle(0, -0.21, 0.15), '#f2b48c');
      shape(c, poly([[-0.1, -0.13], [0.15, -0.14], [0.1, 0.12], [0.03, 0.2], [-0.05, 0.1]]), '#eef3ff', 0.025); eyes(0.03, -0.21);
      shape(c, (k) => { k.arc(-0.01, -0.24, 0.165, Math.PI * 0.8, -0.12); k.lineTo(-0.02, -0.26); k.lineTo(-0.08, -0.08); k.closePath(); }, '#7a4a26');
      for (const gx of [-0.01, 0.11]) shape(c, circle(gx, -0.34, 0.055), '#ffd400', 0.03); shape(c, oval(0, -0.055, 0.19, 0.045), '#fff3dc', 0.025);
      break;
    case 'mei':
      shape(c, box(-0.13, -0.06, 0.26, 0.28, 0.08), '#ff9f1c'); shape(c, circle(0, -0.2, 0.14), '#f3c9a0'); shape(c, (k) => { k.arc(0, -0.22, 0.15, Math.PI * 0.95, TAU * 0.98); k.closePath(); }, '#5b5480');
      shape(c, circle(-0.1, -0.36, 0.07), '#5b5480'); eyes(0.02, -0.18); line(c, [[0.08, 0.06], [0.3, -0.14 + bob * 4]], '#fff', 0.03); line(c, [[0.28, 0.06], [0.1, -0.12 - bob * 4]], '#fff', 0.03); shape(c, circle(0.2, 0.02, 0.07), '#3ad1ff', 0.03);
      break;
    case 'gus':
      shape(c, oval(0, 0.08, 0.17, 0.15), '#fff'); tube(c, [[0.05, 0], [0.09, -0.2], [0.05, -0.4]], '#fff', 0.09); shape(c, circle(0.07, -0.44, 0.09), '#fff');
      shape(c, poly([[0.14, -0.48], [0.31, -0.42], [0.14, -0.39]]), '#ff9f1c', 0.03); eyes(0.08, -0.46, 0); shape(c, box(-0.02, -0.12, 0.17, 0.06, 0.02), '#e4002b', 0.025);
      break;
    case 'fury':
      shape(c, box(-0.15, -0.08, 0.3, 0.3, 0.08), '#2b2456'); shape(c, (k) => { k.arc(0, -0.2, 0.19, Math.PI * 0.9, TAU + 0.3); k.lineTo(0.12, 0); k.lineTo(-0.2, 0); k.closePath(); }, '#2b2456');
      shape(c, circle(0.03, -0.19, 0.125), '#f6bf9a'); shape(c, box(-0.09, -0.32, 0.24, 0.05, 0.02), '#fff', 0.02); eyes(0.05, -0.19);
      line(c, [[0.0, -0.245], [0.15, -0.225]], pen.ink, 0.025); tube(c, [[0.14, 0.02], [0.32, -0.12]], '#ffd400', 0.03); shape(c, poly([[0.12, 0.07], [0.06, 0.02], [0.15, -0.01]]), '#ff5a4d', 0.02);
      break;
  }
  c.restore();
}

export interface RiderExtras { prop: string; t: number; umbrella: number; bag: number; scarf: P[] | null; mood: number }

export function drawBlanche(c: Ctx, p: Pose, x: RiderExtras, layer: 'back' | 'front' | 'all' = 'all') {
  c.save();
  if (p.roll) { c.translate(p.hip[0], p.hip[1]); c.rotate(p.roll); c.translate(-p.hip[0], -p.hip[1]); }
  const up: P = [Math.sin(p.torso), -Math.cos(p.torso)];
  const neck: P = [p.hip[0] + up[0] * 0.5, p.hip[1] + up[1] * 0.5], sh: P = [p.hip[0] + up[0] * 0.42, p.hip[1] + up[1] * 0.42];
  const flip = Math.cos(p.torso) < -0.2 ? -1 : 1;
  const limb = (from: P, to: P, l: number, bend: number, col: string, w: number, end: 'hand' | 'foot') => {
    const j = joint(from, to, l, l, bend * flip), d = Math.hypot(to[0] - from[0], to[1] - from[1]), k = Math.min(1, (l * 2) / Math.max(d, 0.001));
    const tip: P = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
    tube(c, [from, j, tip], col, w);
    line(c, [[from[0], from[1]], j, tip], STRIPE, 0.022);
    if (end === 'hand') shape(c, circle(tip[0], tip[1], 0.062), SKIN, 0.035);
    else {
      const a = Math.atan2(tip[1] - j[1], tip[0] - j[0]) - Math.PI / 2;
      c.save(); c.translate(tip[0], tip[1]); c.rotate(a * 0.75);
      shape(c, (k2) => { k2.moveTo(-0.07, -0.05); k2.lineTo(0.05, -0.05); k2.quadraticCurveTo(0.21, 0, 0.2, 0.07); k2.lineTo(-0.08, 0.07); k2.closePath(); }, '#fff', 0.035);
      line(c, [[-0.07, 0.065], [0.19, 0.065]], '#e4002b', 0.03);
      c.restore();
    }
    return tip;
  };
  if (layer !== 'front') {
    limb([p.hip[0] - 0.02, p.hip[1]], p.fl, 0.36, -1, SUIT_D, 0.15, 'foot');
    limb(sh, p.hl, 0.33, 1, SUIT_D, 0.11, 'hand');
  }
  if (layer === 'front') { c.restore(); return; }

  limb([p.hip[0] + 0.03, p.hip[1]], p.fr, 0.36, -1, SUIT, 0.16, 'foot');
  // Torso: a rounded tracksuit with a white zip and pearls.
  c.save(); c.translate(p.hip[0], p.hip[1]); c.rotate(p.torso);
  shape(c, (k) => { k.moveTo(-0.17, 0.08); k.quadraticCurveTo(-0.24, -0.22, -0.13, -0.46); k.quadraticCurveTo(0.02, -0.55, 0.14, -0.45); k.quadraticCurveTo(0.24, -0.2, 0.17, 0.08); k.quadraticCurveTo(0, 0.14, -0.17, 0.08); }, SUIT);
  line(c, [[0.09, -0.44], [0.13, -0.2], [0.1, 0.06]], STRIPE, 0.03);
  for (let i = 0; i < 5; i++) shape(c, circle(-0.07 + i * 0.05, -0.455 + Math.sin((i / 4) * Math.PI) * 0.05, 0.026), '#fff', 0.014);
  c.restore();
  // Scarf, simulated in world space and handed over as local points.
  if (x.scarf) { tube(c, x.scarf, '#12b5a6', 0.09); }

  c.save(); c.translate(neck[0], neck[1]); c.rotate(p.torso * (flip < 0 ? 1 : 0.35) + p.head);
  shape(c, circle(-0.2, -0.37, 0.13), HAIR); line(c, [[-0.26, -0.42], [-0.17, -0.44], [-0.14, -0.35]], pen.ink, 0.02);
  shape(c, circle(0, -0.2, 0.235), HAIR);
  shape(c, (k) => { k.ellipse(0.05, -0.17, 0.195, 0.2, 0, 0, TAU); }, SKIN);
  shape(c, (k) => { k.moveTo(-0.17, -0.22); k.quadraticCurveTo(-0.05, -0.46, 0.2, -0.33); k.quadraticCurveTo(0.05, -0.32, -0.02, -0.24); k.quadraticCurveTo(-0.1, -0.18, -0.17, -0.22); }, HAIR, 0.03);
  line(c, [[-0.2, -0.22], [0.0, -0.22]], '#5b2a86', 0.06);
  for (const gx of [0.03, 0.2]) {
    shape(c, circle(gx, -0.21, 0.092), p.shut ? '#ffe9a8' : LENS, 0.045);
    if (p.shut) line(c, [[gx - 0.05, -0.2], [gx, -0.18], [gx + 0.05, -0.2]], pen.ink, 0.025);
    else { c.beginPath(); circle(gx + 0.025, -0.205, x.mood < 0 ? 0.022 : 0.036)(c); c.fillStyle = pen.ink; c.fill(); c.beginPath(); circle(gx - 0.035, -0.245, 0.02)(c); c.fillStyle = '#fff'; c.fill(); }
  }
  shape(c, circle(0.24, -0.13, 0.04), '#f2a37e', 0.025);
  if (x.mood < 0) shape(c, oval(0.13, -0.045, 0.05, 0.06), '#6b0f2b', 0.03);
  else shape(c, (k) => { k.moveTo(0.05, -0.08); k.quadraticCurveTo(0.14, -0.04, 0.21, -0.08); k.quadraticCurveTo(0.15, 0.03 + x.mood * 0.03, 0.05, -0.08); }, '#e4002b', 0.022);
  shape(c, circle(-0.13, -0.09, 0.032), '#ffd400', 0.02);
  c.restore();

  const tip = limb(sh, p.hr, 0.33, 1, SUIT, 0.12, 'hand');
  const el = joint(sh, p.hr, 0.33, 0.33, flip);
  // Handbag swings from the elbow and grows with its tier.
  c.save(); c.translate(el[0], el[1]); if (p.roll) c.rotate(-p.roll * 0.2);
  const b = 0.8 + tier(x.bag) * 0.22;
  line(c, [[-0.05, 0.12], [0, 0], [0.05, 0.12]], pen.ink, 0.025); shape(c, box(-0.1 * b, 0.11, 0.2 * b, 0.15 * b, 0.03), BAG, 0.03); shape(c, circle(0, 0.13, 0.018), '#fff', 0.015);
  c.restore();
  drawProp(c, x, tip, p);
  c.restore();
}

function drawProp(c: Ctx, x: RiderExtras, tip: P, p: Pose) {
  const t = x.t;
  c.save();
  if (x.prop === 'tea') {
    c.translate(tip[0] + 0.05, tip[1] - 0.04);
    shape(c, (k) => { k.moveTo(-0.09, -0.08); k.lineTo(0.09, -0.08); k.quadraticCurveTo(0.08, 0.06, 0, 0.06); k.quadraticCurveTo(-0.08, 0.06, -0.09, -0.08); }, '#fff', 0.03); shape(c, circle(0.12, -0.03, 0.035), null, 0.03);
    for (const o of [0, 1]) line(c, [0, 1, 2, 3].map((i): P => [-0.03 + o * 0.06 + Math.sin(t * 6 + i + o) * 0.025, -0.13 - i * 0.07]), 'rgba(255,255,255,.85)', 0.025);
  } else if (x.prop === 'umbrella') {
    const lv = tier(x.umbrella), r = 0.75 + lv * 0.2, cols = [['#3b3563', '#5b5480'], ['#e4002b', '#fff'], ['#ffd400', '#12b5a6'], ['#ff5ab0', '#ffd400']][lv];
    c.translate(p.hl[0], p.hl[1]); c.rotate(Math.sin(t * 4) * 0.06);
    tube(c, [[0, 0.1], [0, -0.55]], '#fff', 0.03);
    c.translate(0, -0.5);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = -r + (i / n) * 2 * r, b = -r + ((i + 1) / n) * 2 * r;
      shape(c, (k) => { k.moveTo(a, 0); k.quadraticCurveTo(a * 0.9, -r * 0.62, 0, -r * 0.66); k.quadraticCurveTo(b * 0.9, -r * 0.62, b, 0); k.quadraticCurveTo((a + b) / 2, -0.12, a, 0); }, cols[i % 2], 0.035);
    }
    shape(c, circle(0, -r * 0.7, 0.04), '#fff', 0.025);
  } else if (x.prop === 'nap') {
    c.fillStyle = '#fff'; c.strokeStyle = pen.ink; c.lineWidth = 0.05; c.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; c.globalAlpha = 1 - u; c.font = `${0.2 + u * 0.25}px "Bowlby One"`; c.strokeText('Z', -0.5 - u * 0.5, -1.7 - u); c.fillText('Z', -0.5 - u * 0.5, -1.7 - u); }
  } else if (x.prop === 'cake') {
    c.translate(tip[0], tip[1] - 0.06);
    shape(c, box(-0.42, -0.24, 0.84, 0.24, 0.04), '#ff8ad8'); shape(c, box(-0.3, -0.44, 0.6, 0.2, 0.04), '#fff'); shape(c, box(-0.19, -0.6, 0.38, 0.16, 0.04), '#ffd400');
    for (let i = 0; i < 7; i++) { const cx = -0.36 + i * 0.12, cy = Math.abs(cx) > 0.3 ? -0.24 : Math.abs(cx) > 0.19 ? -0.44 : -0.6; line(c, [[cx, cy], [cx, cy - 0.12]], '#3ad1ff', 0.03); shape(c, oval(cx, cy - 0.17, 0.025, 0.05 + Math.sin(t * 30 + i) * 0.015), '#ff9f1c', 0.015); }
    c.translate(0, -1.0); shape(c, burst(0.34 + Math.sin(t * 20) * 0.08, 0.14, 8, t * 4), '#ffe14a', 0.03);
  } else if (x.prop === 'curtain') {
    const o = Math.min(1, t * 2);
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      shape(c, (k) => { k.moveTo(2.2, -3.3); k.lineTo(lerp(0.2, 1.25, o), -3.3); k.quadraticCurveTo(1.5 + Math.sin(t * 5) * 0.08, -1.8, lerp(0.3, 1.8, o), -0.6); k.lineTo(2.3, -0.5); k.closePath(); }, '#c21f3a', 0.05);
      for (const f of [1.55, 1.8, 2.02]) line(c, [[f, -3.25], [f + 0.18, -0.65]], '#8c1029', 0.05);
      c.restore();
    }
    shape(c, (k) => { k.moveTo(-2.3, -3.5); k.lineTo(2.3, -3.5); k.lineTo(2.3, -3.1); for (let i = 0; i < 6; i++) { const e = 2.3 - (i + 1) * (4.6 / 6); k.quadraticCurveTo(e + 0.38, -2.75, e, -3.1); } k.closePath(); }, '#ffd400', 0.05);
  } else if (x.prop === 'will') {
    const len = Math.min(2.2, 0.4 + t * 1.8), x0 = 0.05, y0 = p.hr[1];
    shape(c, (k) => { k.moveTo(x0 - 0.35, y0); k.lineTo(x0 + 0.35, y0); k.quadraticCurveTo(x0 + 0.45 + Math.sin(t * 6) * 0.15, y0 + len / 2, x0 + 0.3, y0 + len); k.lineTo(x0 - 0.4, y0 + len); k.quadraticCurveTo(x0 - 0.25 + Math.sin(t * 6) * 0.15, y0 + len / 2, x0 - 0.35, y0); }, '#fff', 0.04);
    for (let i = 1; i < len / 0.14; i++) line(c, [[x0 - 0.22, y0 + i * 0.14], [x0 + (i % 3 ? 0.22 : 0.05), y0 + i * 0.14]], '#7a74a8', 0.025);
  }
  c.restore();
}

/** Trick id to the prop drawn with it. */
export const PROP: Record<string, string> = { tea: 'tea', nap: 'nap', cake: 'cake', curtain: 'curtain', will: 'will' };
