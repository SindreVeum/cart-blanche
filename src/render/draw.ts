import { TAU } from '../core/math';

export type Ctx = CanvasRenderingContext2D;
export type P = [number, number];

/** Outline ink. Every sprite is "printed": a flat fill nudged off-register, then a dark key line. */
export const INK = '#1b1446';
export const pen = { ink: INK, w: 0.045, off: 0.022 };

export function shape(c: Ctx, path: (c: Ctx) => void, fill: string | null, w = pen.w) {
  if (fill) {
    c.save(); c.translate(pen.off, pen.off); c.beginPath(); path(c); c.fillStyle = fill; c.fill(); c.restore();
  }
  if (w > 0) { c.beginPath(); path(c); c.lineWidth = w; c.strokeStyle = pen.ink; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
export const poly = (pts: P[], close = true) => (c: Ctx) => { pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); };
export const circle = (x: number, y: number, r: number) => (c: Ctx) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
export const oval = (x: number, y: number, rx: number, ry: number, a = 0) => (c: Ctx) => { c.moveTo(x + rx * Math.cos(a), y + rx * Math.sin(a)); c.ellipse(x, y, rx, ry, a, 0, TAU); };
export const box = (x: number, y: number, w: number, h: number, r = 0) => (c: Ctx) => c.roundRect(x, y, w, h, r);
export function line(c: Ctx, pts: P[], color: string, w: number) {
  c.beginPath(); poly(pts, false)(c); c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
/** A tube with an outline: used for limbs, poles and necks. */
export function tube(c: Ctx, pts: P[], color: string, w: number) {
  line(c, pts, pen.ink, w + pen.w * 2);
  c.save(); c.translate(pen.off * 0.6, pen.off * 0.6); line(c, pts, color, w); c.restore();
}
export const burst = (r: number, inner: number, n: number, rot = 0) => (c: Ctx) => {
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU, q = i % 2 ? inner : r;
    if (i) c.lineTo(Math.cos(a) * q, Math.sin(a) * q); else c.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath();
};

const tones = new Map<string, CanvasPattern>();
/** Halftone dot screen as a repeating pattern, in device pixels. */
export function halftone(c: Ctx, color: string, size = 7, dot = 0.3): CanvasPattern {
  const key = color + size + dot;
  let p = tones.get(key);
  if (!p) {
    const t = document.createElement('canvas'), k = Math.round(size * 2);
    t.width = t.height = k;
    const g = t.getContext('2d')!;
    g.fillStyle = color;
    for (const [x, y] of [[0, 0], [k, 0], [0, k], [k, k], [k / 2, k / 2]]) { g.beginPath(); g.arc(x, y, size * dot, 0, TAU); g.fill(); }
    p = c.createPattern(t, 'repeat')!;
    tones.set(key, p);
  }
  return p;
}
export function text(c: Ctx, s: string, x: number, y: number, size: number, fill: string, stroke = pen.ink, w = size * 0.2) {
  c.font = `${size}px "Bowlby One"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (w) { c.strokeStyle = stroke; c.lineWidth = w; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y);
}
/** Two-bone IK: returns the joint between a and b. */
export function joint(a: P, b: P, l1: number, l2: number, bend: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.max(Math.hypot(dx, dy), 0.001), (l1 + l2) * 0.999);
  const base = Math.atan2(dy, dx), k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return [a[0] + Math.cos(base + k * bend) * l1, a[1] + Math.sin(base + k * bend) * l1];
}
