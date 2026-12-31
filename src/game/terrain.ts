import { rng, hash, lerp, type Rng } from '../core/math';
import type { Feature, MapDef } from './content';

export type Surface = 'ground' | 'gap' | 'boost' | 'bounce' | 'rail';
export type ItemKind = 'coin' | 'fuel' | 'balloon' | 'pest';
export interface Item { kind: ItemKind; x: number; y: number; taken: boolean; seed: number }
export interface Zone { from: number; to: number; kind: Exclude<Surface, 'ground'> }

const STEP = 0.5;

/**
 * The course is a height function sampled as a polyline with strictly increasing x.
 * Lips are near-vertical drops. The same map always builds the same course, so it can be learned.
 */
export class Terrain {
  xs: number[] = [];
  ys: number[] = [];
  zones: Zone[] = [];
  items: Item[] = [];
  /** x of the painted hop line, the point of no return and the lip of the first ramp. */
  hopX = 16;
  tooLateX = 0;
  lipX = 0;
  finishX = 0;
  private hint = 0;
  private scatteredTo = 0;
  private r: Rng;

  constructor(readonly map: MapDef) {
    this.r = rng(map.seed);
    this.start();
    this.finishX = this.lipX + map.length;
    let last: Feature | '' = '';
    while (this.endX < this.finishX - 60) { last = this.feature(last); this.scatter(); }
    this.flat(this.finishX + 400 - this.endX, map.trend * 0.4);
  }
  get endX() { return this.xs[this.xs.length - 1]; }
  get endY() { return this.ys[this.ys.length - 1]; }

  private add(x: number, y: number) { this.xs.push(x); this.ys.push(y); }

  /** Append a curve given its slope (dy/dx) as a function of 0..1 progress. */
  private curve(len: number, slope: (t: number) => number) {
    const n = Math.max(1, Math.round(len / STEP)), d = len / n;
    let x = this.endX, y = this.endY;
    for (let i = 0; i < n; i++) { y += slope((i + 0.5) / n) * d; x += d; this.add(x, y); }
  }
  private flat(len: number, down = this.map.trend) { this.curve(len, () => -down); }

  private start() {
    const m = this.map;
    this.add(-30, 0);
    this.add(0, 0);
    this.flat(this.hopX, 0);
    // The trapezoid slope profile integrates to 0.62 of full steepness.
    const steep = 0.95, len = m.hill / (steep * 0.62);
    this.curve(len, (t) => -steep * Math.min(1, t / 0.38, (1 - t) / 0.38));
    this.flat(5, 0);
    this.tooLateX = this.endX - 2;
    this.kicker(4 + m.hill * 0.06, m.ramp, 2.5);
    this.lipX = this.endX - 0.02;
    this.landing(26);
  }
  /** Curved ramp of height h up to `angle`, then a drop to `below` metres under where the ramp began. */
  private kicker(h: number, angle: number, below: number) {
    const s = Math.tan(angle);
    this.curve(h / (s * 0.62), (t) => s * Math.min(1, t / 0.76));
    this.add(this.endX + 0.02, this.endY - h - below);
  }
  /** Down-slope that rewards matching your angle. */
  private landing(len: number) { this.curve(len, (t) => -0.42 * Math.sin(Math.PI * t) - this.map.trend); }

  private feature(last: Feature | ''): Feature {
    const mix = (Object.entries(this.map.mix) as [Feature, number][]).filter(([k]) => k !== last || k === 'roll');
    const r = this.r;
    let n = r() * mix.reduce((a, b) => a + b[1], 0), f: Feature = 'roll';
    for (const [k, w] of mix) { n -= w; if (n <= 0) { f = k; break; } }
    switch (f) {
      case 'roll': {
        const waves = 1 + Math.floor(r() * 3), amp = 0.12 + r() * 0.16;
        this.curve(waves * (18 + r() * 10), (t) => -amp * Math.sin(t * waves * Math.PI * 2) - this.map.trend);
        break;
      }
      case 'kicker': {
        this.flat(8);
        const h = 1.6 + r() * 2.2, a = 0.4 + r() * 0.28;
        this.kicker(h, a, 1);
        this.coinArc(this.endX, this.endY + h + 1, a);
        this.landing(20 + r() * 12);
        break;
      }
      case 'mega': {
        this.curve(40, (t) => -0.62 * Math.sin(Math.PI * t));
        const h = 6 + r() * 4, a = 0.7 + r() * 0.2;
        this.kicker(h, a, 2);
        this.coinArc(this.endX, this.endY + h + 2, a);
        this.landing(44);
        break;
      }
      case 'gap': {
        this.flat(6);
        const h = 1.8 + r() * 1.4;
        this.kicker(h, 0.5, 1.6);
        const from = this.endX;
        this.coinArc(from, this.endY + h + 1.6, 0.5);
        this.flat(12 + r() * 14, 0);
        this.zones.push({ from, to: this.endX, kind: 'gap' });
        // Shallow bank so slow carts can still crawl out.
        this.curve(6, (t) => 0.42 * Math.sin(Math.PI * t));
        this.landing(18);
        break;
      }
      case 'drop': {
        this.flat(5);
        const s = 0.35 + r() * 0.4;
        this.curve(26 + r() * 22, (t) => -s * Math.sin(Math.PI * t));
        this.curve(8, (t) => 0.3 * Math.sin(Math.PI * t));
        break;
      }
      case 'bounce': {
        this.flat(12);
        const from = this.endX;
        this.flat(3.4, 0);
        this.zones.push({ from, to: this.endX, kind: 'bounce' });
        for (let i = 0; i < 6; i++) this.item('coin', from + 4 + i * 3, this.endY + 5 + i * 1.4);
        this.flat(22);
        break;
      }
      case 'boost': {
        this.flat(6);
        const from = this.endX, a = 0.42 + r() * 0.2;
        this.flat(9);
        this.zones.push({ from, to: this.endX, kind: 'boost' });
        this.kicker(2.4, a, 1);
        this.coinArc(this.endX, this.endY + 3.4, a);
        this.landing(26);
        break;
      }
      case 'rail': {
        this.flat(6);
        this.curve(6, (t) => 0.62 * Math.sin(Math.PI * t));
        const from = this.endX;
        this.flat(16 + r() * 22, 0.05);
        this.zones.push({ from, to: this.endX, kind: 'rail' });
        for (let x = from + 2; x < this.endX; x += 2.4) this.item('coin', x, this.height(x) + 0.9);
        this.add(this.endX + 0.02, this.endY - 2.2);
        this.landing(18);
        break;
      }
    }
    return f;
  }

  private item(kind: ItemKind, x: number, y: number) {
    this.items.push({ kind, x, y, taken: false, seed: hash(this.items.length, this.map.seed) });
  }
  private coinArc(x: number, y: number, a: number) {
    const v = 15 + this.r() * 9, g = this.map.gravity, T = (2 * v * Math.sin(a)) / g;
    for (let i = 1; i <= 7; i++) {
      const t = (i / 8) * T * 1.05;
      this.item('coin', x + v * Math.cos(a) * t, y + v * Math.sin(a) * t - 0.5 * g * t * t + 0.6);
    }
  }
  private scatter() {
    const r = this.r, floaty = 12 / this.map.gravity;
    if (!this.scatteredTo) this.scatteredTo = this.lipX + 30;
    for (; this.scatteredTo < this.endX - 10; this.scatteredTo += 30 + r() * 24) {
      const x = this.scatteredTo, base = this.height(x), p = r();
      const h = lerp(6, 26, r() * r()) * floaty;
      if (p < 0.42) this.item('balloon', x, base + h);
      else if (p < 0.6) this.item('fuel', x, base + h * 0.7);
      else if (p < 0.84) this.item('pest', x, base + h);
      else for (let i = 0; i < 6; i++) this.item('coin', x + i * 2, base + h + Math.sin(i) * 0.8);
    }
  }

  /** Index of the sample at or before x. */
  indexAt(x: number) {
    const xs = this.xs, i = this.hint;
    if (i < xs.length - 1 && x >= xs[i] && x <= xs[i + 1]) return i;
    let lo = 0, hi = xs.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid - 1; }
    return (this.hint = lo);
  }
  height(x: number) {
    const i = this.indexAt(x), a = this.xs[i], b = this.xs[i + 1];
    return lerp(this.ys[i], this.ys[i + 1], Math.min(1, Math.max(0, (x - a) / (b - a))));
  }
  slope(x: number) {
    let i = this.indexAt(x);
    // Never report the vertical face of a lip.
    if (this.xs[i + 1] - this.xs[i] < 0.1) i = Math.min(i + 1, this.xs.length - 2);
    return Math.atan2(this.ys[i + 1] - this.ys[i], this.xs[i + 1] - this.xs[i]);
  }
  zoneAt(x: number): Zone | undefined { return this.zones.find((z) => x >= z.from && x <= z.to); }
}
