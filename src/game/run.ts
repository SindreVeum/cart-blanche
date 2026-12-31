import { clamp, damp, lerp, wrap, TAU, rng, type Rng } from '../core/math';
import { FLIP_PTS, type AttackKind, type JobStat, type MapDef, type MapId, type TrickDef, type TrickKey } from './content';
import { trickSlot, type Stats } from './profile';
import { Terrain, type Item, type Surface } from './terrain';

/** One frame of player intent. `press` holds edges since the last step; held keys are booleans. */
export interface Controls {
  left: boolean; right: boolean; up: boolean; down: boolean; space: boolean; rocket: boolean;
  trick: Record<TrickKey, boolean>;
  press: Set<'space' | TrickKey>;
}
export const idle = (): Controls => ({ left: false, right: false, up: false, down: false, space: false, rocket: false, trick: { J: false, K: false, L: false, I: false }, press: new Set() });

export type Phase = 'sprint' | 'ride' | 'air' | 'bail' | 'done';
export type Grade = 'perfect' | 'good' | 'sloppy';
export type RunEvent =
  | { t: 'step' } | { t: 'hop'; perfect: boolean } | { t: 'launch'; speed: number } | { t: 'pop'; lip: boolean }
  | { t: 'trick'; def: TrickDef; pts: number } | { t: 'trickStart'; def: TrickDef } | { t: 'flip'; n: number; back: boolean; pts: number }
  | { t: 'land'; grade: Grade; impact: number; bank: number; moves: number; chain: number } | { t: 'bounce' } | { t: 'tramp' }
  | { t: 'bail'; why: string } | { t: 'saved' } | { t: 'thud'; v: number } | { t: 'splash'; x: number; y: number }
  | { t: 'coin'; x: number; y: number } | { t: 'fuel'; x: number; y: number } | { t: 'balloon'; x: number; y: number } | { t: 'pest'; x: number; y: number; swat: boolean }
  | { t: 'bossIn' } | { t: 'bossHit'; dmg: number; x: number; y: number; swat: boolean } | { t: 'bossDown'; x: number; y: number } | { t: 'bossOut' }
  | { t: 'charge'; kind: AttackKind } | { t: 'fire'; kind: AttackKind } | { t: 'swat'; x: number; y: number } | { t: 'hurt' } | { t: 'ducked' }
  | { t: 'finish' } | { t: 'hypeFull' } | { t: 'done' };

export interface Shot { x: number; y: number; vx: number; vy: number; t: number; homing: boolean; fall: boolean; spin: number }
export interface Grocery { t: number; dur: number; dmg: number; kind: number; swat: boolean; ox: number; oy: number; arc: number }
export interface Boss {
  hp: number; max: number; x: number; y: number; t: number; cool: number; charge: number; kind: AttackKind; next: number;
  shots: Shot[]; beam: number; beamAngle: number; beamDone: boolean; flash: number; dead: number; leaving: boolean;
}
export interface Tumbler { x: number; y: number; vx: number; vy: number; a: number; av: number; still: number }
export interface RunResult {
  map: MapId; dist: number; height: number; points: number; coins: number; pests: number; perfects: number;
  bossLeft: number; bossDown: boolean; finished: boolean; why: string; stats: Record<JobStat, number>;
}

const RADIUS = 1.0;
const emptyStats = (): Record<JobStat, number> => ({ dist: 0, height: 0, air: 0, flips: 0, tricks: 0, perfects: 0, coins: 0, combo: 0, swats: 0, speed: 0, grind: 0, bounces: 0 });

/** The whole game rules, free of rendering, audio and DOM. Step it at a fixed rate and drain `events`. */
export class Run {
  phase: Phase = 'sprint';
  x = 1.5; y = 0; vx = 0; vy = 0; angle = 0; av = 0;
  /** Speed along the ground while sprinting or riding. */
  s = 0;
  time = 0; airT = 0; rot = 0; flips = 0; stride = 0; duck = 0;
  fuel: number; glide: number; gliding = false; burning = false; hype = 0;
  trick: { def: TrickDef; t: number; done: boolean; extra: number; move: { name: string; pts: number } | null } | null = null;
  recover = 0; sinceTrick = 9;
  moves: { name: string; pts: number }[] = [];
  chain = 0; points = 0; surface: Surface = 'ground';
  body: Tumbler | null = null; cart: Tumbler | null = null;
  boss: Boss | null = null; groceries: Grocery[] = [];
  events: RunEvent[] = [];
  stats = emptyStats();
  maxH = 0; pests = 0; bossDown = false; finished = false; why = 'Rolled to a stop';
  saves: number;
  items: Item[];
  private buffer = new Map<string, number>();
  private used = new Map<string, number>();
  private slow = 0; private finishT = 0; private bossSeen = false; private bossFrac: number; private itemFrom = 0; private hypeTold = false;
  private r: Rng;

  constructor(readonly map: MapDef, readonly st: Stats, readonly terrain: Terrain, bossAlive: boolean, bossFrac = 1, seed = 1) {
    this.fuel = st.fuel; this.glide = st.glide; this.saves = st.saves;
    this.items = terrain.items.map((i) => ({ ...i }));
    this.items.sort((a, b) => a.x - b.x);
    this.bossSeen = !bossAlive; this.bossFrac = bossFrac;
    this.r = rng(seed);
    this.y = terrain.height(this.x);
  }

  get dist() { return Math.max(0, (this.body ? this.body.x : this.x) - this.terrain.lipX); }
  get speed() { return this.body ? Math.hypot(this.body.vx, this.body.vy) : Math.hypot(this.vx, this.vy); }
  get altitude(): number { const b: { x: number; y: number } = this.body ?? this; return Math.max(0, b.y - this.terrain.height(b.x)); }
  get spinning() { return Math.abs(this.av) > 3 || this.sinceTrick < 0.35; }
  get multiplier() { return Math.min(8, 1 + 0.25 * Math.max(0, this.moves.length - 1)); }
  get pot() { return this.moves.reduce((a, m) => a + m.pts, 0); }

  private emit(e: RunEvent) { this.events.push(e); }
  private pressed(k: 'space' | TrickKey, within = 0.16) {
    const at = this.buffer.get(k);
    if (at === undefined || this.time - at > within) return false;
    this.buffer.delete(k); return true;
  }

  step(dt: number, c: Controls) {
    if (this.phase === 'done') return;
    this.time += dt;
    this.sinceTrick += dt;
    for (const k of c.press) this.buffer.set(k, this.time);
    this.duck = damp(this.duck, c.down && !this.trick && (this.phase === 'ride' || this.phase === 'air') ? 1 : 0, 18, dt);
    this.burning = false; this.gliding = false;
    if (this.phase === 'sprint') this.sprint(dt, c);
    else if (this.phase === 'ride') this.ride(dt, c);
    else if (this.phase === 'air') this.fly(dt, c);
    else this.tumble(dt);
    if (this.phase === 'ride' || this.phase === 'air') this.pickups();
    this.bossStep(dt);
    if (this.phase !== 'sprint') {
      this.maxH = Math.max(this.maxH, this.phase === 'air' ? this.altitude : 0);
      this.stats.speed = Math.max(this.stats.speed, this.speed * 3.6);
    }
    if (this.finished && (this.finishT += dt) > 2.4 && this.phase !== 'bail') return this.end();
    if (!this.finished && this.x >= this.terrain.finishX && (this.phase === 'ride' || this.phase === 'air')) { this.finished = true; this.why = 'Crossed the finish line'; this.emit({ t: 'finish' }); }
  }

  private sprint(dt: number, c: Controls) {
    const T = this.terrain, st = this.st, hill = this.x > T.hopX, th = T.slope(this.x);
    const cap = st.sprint * (hill ? 1.35 : 1);
    if (c.right) this.s = this.s < cap ? Math.min(cap, this.s + (6 + st.sprint * 0.9) * dt) : this.s;
    else this.s = Math.max(0, this.s - 7 * dt);
    if (hill) this.s += -this.map.gravity * Math.sin(th) * 0.35 * dt;
    const before = Math.floor(this.stride);
    this.stride += this.s * dt * 0.75;
    if (Math.floor(this.stride) !== before) this.emit({ t: 'step' });
    this.x += this.s * Math.cos(th) * dt;
    this.follow();
    if (this.pressed('space') && this.s > 1) {
      const perfect = Math.abs(this.x - T.hopX) <= st.hopZone;
      this.s *= perfect ? st.hopBoost : Math.abs(this.x - T.hopX) < 5 ? 1.08 : 1;
      this.phase = 'ride';
      this.emit({ t: 'hop', perfect });
    } else if (this.x > T.tooLateX) this.crash('Forgot to get in the cart', true);
  }

  private follow() {
    const th = this.terrain.slope(this.x);
    this.y = this.terrain.height(this.x);
    this.vx = this.s * Math.cos(th); this.vy = this.s * Math.sin(th);
    this.angle = th;
  }

  private lipSoon() {
    const { xs } = this.terrain, end = this.x + Math.max(1, this.vx * 0.13);
    for (let i = this.terrain.indexAt(this.x); i < xs.length - 1 && xs[i] < end; i++) if (xs[i + 1] - xs[i] < 0.1 && xs[i] >= this.x - 0.05) return true;
    return false;
  }

  private ride(dt: number, c: Controls) {
    const T = this.terrain, st = this.st, m = this.map, g = m.gravity, th = T.slope(this.x);
    const zone = T.zoneAt(this.x), was = this.surface;
    this.surface = zone?.kind ?? 'ground';
    const rail = this.surface === 'rail';
    let a = -g * Math.sin(th) * (th < 0 ? st.slopePull : 1);
    if (!rail) a -= m.friction * st.friction * g * Math.cos(th);
    a -= m.drag * st.drag * (c.down ? 0.6 : 1) * this.s * this.s;
    // Extra resistance at a crawl, so a dying run ends instead of creeping along forever.
    if (this.s < 15 && !rail) a -= 1.4 * (1 - this.s / 15);
    if (this.surface === 'boost' && this.s < 75) a += 34;
    if (this.surface === 'gap') {
      a -= 9 + this.s * 0.35;
      if (was !== 'gap') this.emit({ t: 'splash', x: this.x, y: this.y });
      if (this.s < 5) return this.crash(m.gap === 'lava' ? 'Slow-cooked' : 'Went for a paddle', true);
    }
    if (c.rocket && this.fuel > 0) { this.fuel = Math.max(0, this.fuel - dt); a += st.thrust; this.burning = true; }
    if (this.finished) a -= 14;
    this.s += a * dt;
    if (rail) { this.stats.grind += this.s * dt; this.points += this.s * dt * 5 * st.points; this.addHype(9 * dt); }
    if (this.s <= 0.4) { this.s = Math.max(0, this.s); this.slow += dt; if (this.slow > 0.45) return this.end(); } else this.slow = 0;

    if (this.surface === 'bounce') {
      this.launchFrom(th, Math.max(12, st.pop * 1.7));
      this.stats.bounces++;
      return this.emit({ t: 'tramp' });
    }
    if (this.pressed('space', 0.1) && this.s > 1) {
      const lip = this.lipSoon();
      this.launchFrom(th, st.pop * (this.duck > 0.8 ? 1.3 : 1) * (lip ? 1.3 : 1));
      if (lip) { this.addHype(8); this.points += 40 * st.points; }
      return this.emit({ t: 'pop', lip });
    }
    this.vx = this.s * Math.cos(th); this.vy = this.s * Math.sin(th);
    const nx = this.x + this.vx * dt, ground = T.height(nx), free = this.y + this.vy * dt - 0.5 * g * dt * dt;
    this.x = nx;
    if (ground < free - 0.004) { this.y = free; this.vy -= g * dt; this.takeOff(); }
    else { this.y = ground; this.angle = wrap(this.angle + wrap(T.slope(nx) - this.angle) * Math.min(1, dt * 30)); }
  }

  private launchFrom(th: number, pop: number) {
    this.vx = this.s * Math.cos(th) - pop * Math.sin(th) * 0.5;
    this.vy = this.s * Math.sin(th) + pop * Math.cos(th);
    this.y += 0.05;
    this.takeOff();
  }
  private takeOff() {
    this.phase = 'air'; this.airT = 0; this.rot = 0; this.flips = 0; this.av = 0; this.surface = 'ground';
    this.emit({ t: 'launch', speed: this.speed });
  }

  private fly(dt: number, c: Controls) {
    const st = this.st, g = this.map.gravity;
    this.airT += dt;
    this.stats.air = Math.max(this.stats.air, this.airT);
    // Rotation: snappy, with a little natural settling toward the direction of travel.
    const want = (c.left ? 1 : 0) - (c.right ? 1 : 0);
    if (want) this.av = clamp(this.av + want * 24 * dt, -6.6, 6.6);
    else {
      this.av = damp(this.av, 0, 7, dt);
      const lead = this.vy < 0 && this.altitude < 14 ? this.terrain.slope(this.x + this.vx * 0.25) : Math.atan2(this.vy, this.vx) * 0.5;
      this.av += wrap(lead - this.angle) * (0.9 + st.level * 3.2) * dt * (Math.abs(wrap(lead - this.angle)) < 1.3 ? 4 : 0);
    }
    this.angle += this.av * dt; this.rot += this.av * dt;
    if (Math.abs(this.rot) > TAU * (this.flips + 1) - 0.75) {
      this.flips++;
      const pts = FLIP_PTS * (1 + 0.35 * Math.min(7, this.flips - 1)) * st.points;
      this.moves.push({ name: this.rot > 0 ? 'Backflip' : 'Frontflip', pts });
      this.addHype(9); this.toss(0.7);
      this.emit({ t: 'flip', n: this.flips, back: this.rot > 0, pts });
    }
    this.tricks(dt, c);

    let ax = 0, ay = -g;
    if (c.rocket && this.fuel > 0) {
      this.fuel = Math.max(0, this.fuel - dt); this.burning = true;
      ax += Math.cos(this.angle) * st.thrust; ay += Math.sin(this.angle) * st.thrust;
    }
    if (c.space && this.glide > 0 && this.vy < 0 && !this.trick && this.airT > 0.2) {
      this.gliding = true; this.glide = Math.max(0, this.glide - dt);
      this.vy = damp(this.vy, -st.fall * (g / 12), 5, dt); ay = 0; ax += 1.6;
    }
    const v = Math.hypot(this.vx, this.vy), k = this.map.drag * st.drag * (c.down && !this.trick ? 0.6 : 1) * v;
    this.vx += (ax - this.vx * k) * dt; this.vy += (ay - this.vy * k) * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const ground = this.terrain.height(this.x);
    if (this.y <= ground) this.touchDown(ground);
  }

  private tricks(dt: number, c: Controls) {
    this.recover = Math.max(0, this.recover - dt);
    if (this.trick) {
      const tr = this.trick, need = tr.def.time * this.st.quick;
      tr.t += dt;
      if (!tr.done && tr.t >= need) {
        tr.done = true;
        const n = this.used.get(tr.def.id) ?? 0, here = this.moves.filter((m) => m.name === tr.def.name).length;
        this.used.set(tr.def.id, n + 1);
        const pts = tr.def.pts * Math.max(0.4, 1 - n * 0.05) * Math.pow(0.6, here) * this.st.points;
        this.moves.push((tr.move = { name: tr.def.name, pts }));
        this.stats.tricks++;
        if (!tr.def.sig) this.addHype(9 + tr.def.time * 11);
        this.toss(Math.pow(tr.def.pts / 80, 0.6));
        this.emit({ t: 'trick', def: tr.def, pts });
      } else if (tr.done && tr.extra < 2) {
        // Holding on for longer keeps paying, up to double again.
        const add = Math.min(dt / need, 2 - tr.extra) * 0.5;
        tr.extra += add; tr.move!.pts += tr.def.pts * add * this.st.points * 0.5;
      }
      if (!c.trick[tr.def.key]) { this.trick = null; this.recover = 0.1; }
      return;
    }
    if (this.recover > 0 || this.airT < 0.08) return;
    for (const k of ['I', 'J', 'K', 'L'] as TrickKey[]) {
      if (!c.trick[k] || !this.pressed(k, 0.25)) continue;
      const mod = c.up ? 'up' : c.down ? 'down' : '';
      const def = this.st.tricks.get(trickSlot(k, mod)) ?? this.st.tricks.get(trickSlot(k, ''));
      if (!def || (def.sig && this.hype < 100)) continue;
      if (def.sig) { this.hype = 0; this.hypeTold = false; }
      this.trick = { def, t: 0, done: false, extra: 0, move: null }; this.sinceTrick = 0;
      return this.emit({ t: 'trickStart', def });
    }
  }
  private addHype(n: number) {
    this.hype = Math.min(100, this.hype + n * this.st.hype);
    if (this.hype >= 100 && !this.hypeTold) { this.hypeTold = true; this.emit({ t: 'hypeFull' }); }
  }

  private touchDown(ground: number) {
    const T = this.terrain, st = this.st, th = T.slope(this.x);
    this.y = ground;
    const tx = Math.cos(th), ty = Math.sin(th);
    const vt = this.vx * tx + this.vy * ty, vn = Math.max(0, this.vx * ty - this.vy * tx);
    const off = Math.abs(wrap(this.angle - th)), surf = T.zoneAt(this.x)?.kind ?? 'ground';
    const skip = this.airT < 0.18 && !this.trick;
    if (skip) { this.phase = 'ride'; this.s = Math.max(0, vt); return; }

    let grade: Grade = off < 0.2 * st.window ? 'perfect' : off < 0.52 * st.window ? 'good' : 'sloppy';
    let why = '';
    if (this.trick) why = `Landed mid ${this.trick.def.name}`;
    else if (off > 1.0 * st.window) why = 'Landed on the wrong side of the cart';
    else if (vn > st.impact) why = 'The frame gave up';
    else if (vt < -2) why = 'Went backwards';
    if (surf === 'bounce' && !this.trick && off < 1.4) why = '';
    if (why) {
      if (this.saves <= 0) return this.crash(why);
      this.saves--; this.trick = null; grade = 'sloppy'; this.emit({ t: 'saved' });
    } else if (vn > st.impact * 0.8 && grade !== 'sloppy') grade = 'sloppy';

    const n = this.moves.length;
    this.chain = grade === 'perfect' ? this.chain + 1 : grade === 'good' ? this.chain : 0;
    const bank = this.pot * this.multiplier * (grade === 'perfect' ? 1.5 : grade === 'good' ? 1 : 0.5) * (1 + Math.min(10, this.chain) * 0.1);
    this.points += bank;
    this.stats.combo = Math.max(this.stats.combo, n);
    this.stats.flips += this.flips;
    this.moves = [];
    if (grade === 'perfect') {
      this.stats.perfects++; this.addHype(12); this.toss(1);
      this.glide = Math.min(st.glide, this.glide + st.glide * 0.35);
    }
    this.emit({ t: 'land', grade, impact: vn, bank, moves: n, chain: this.chain });
    this.s = Math.max(0, vt * (grade === 'perfect' ? 1 : grade === 'good' ? 0.95 : 0.72) + vn * (grade === 'perfect' ? 0.28 : grade === 'good' ? 0.1 : 0));
    this.av = 0; this.phase = 'ride';
    if (surf === 'bounce') {
      this.launchFrom(th, Math.max(12, Math.min(26, vn * 0.95) + st.pop * 0.4));
      this.stats.bounces++;
      return this.emit({ t: 'tramp' });
    }
    if (!this.finished && grade !== 'sloppy' && surf !== 'gap' && this.pressed('space', 0.18) && vn > 3) {
      this.angle = th;
      this.launchFrom(th, vn * st.bounce + st.pop * 0.7);
      this.stats.bounces++;
      this.emit({ t: 'bounce' });
    }
  }

  private crash(why: string, onFoot = false) {
    this.why = why; this.phase = 'bail'; this.trick = null; this.moves = []; this.burning = false;
    const v = Math.max(2, this.vx);
    this.body = { x: this.x, y: this.y + 1, vx: v * 0.92, vy: Math.max(3, Math.abs(this.vy) * 0.35 + v * 0.16), a: this.angle, av: -5 - v * 0.12, still: 0 };
    this.cart = { x: this.x + (onFoot ? 0.8 : 0), y: this.y + 0.4, vx: v * (onFoot ? 1.05 : 0.7), vy: Math.max(3.5, Math.abs(this.vy) * 0.42), a: this.angle, av: 4 + v * 0.1, still: 0 };
    this.emit({ t: 'bail', why });
    if (this.boss && !this.boss.dead) this.boss.leaving = true;
  }

  private tumble(dt: number) {
    const g = this.map.gravity;
    for (const [i, b] of [this.body!, this.cart!].entries()) {
      b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.av * dt;
      const h = this.terrain.height(b.x) + (i ? 0.3 : 0.22);
      if (b.y < h) {
        const th = this.terrain.slope(b.x), wet = this.terrain.zoneAt(b.x)?.kind === 'gap';
        const tx = Math.cos(th), ty = Math.sin(th), vt = b.vx * tx + b.vy * ty, vn = b.vx * ty - b.vy * tx;
        b.y = h;
        if (!i && vn > 2.5) this.emit({ t: 'thud', v: vn });
        const up = vn > 1.6 && !wet ? vn * 0.42 : 0, keep = Math.exp(-(wet ? 6 : 1.5) * dt) * (vn > 1.6 ? 0.88 : 1), nt = vt * keep;
        b.vx = nt * tx - up * ty; b.vy = nt * ty + up * tx;
        b.av = up ? -nt * 0.5 + (i ? 2 : -1) : damp(b.av, 0, 8, dt);
      }
      b.still = Math.hypot(b.vx, b.vy) < 1.1 ? b.still + dt : 0;
    }
    this.slow += dt;
    if (this.body!.still > 0.45 || this.slow > 5.5) this.end();
  }

  private end() { if (this.boss && !this.boss.dead) this.emit({ t: 'bossOut' }); this.phase = 'done'; this.emit({ t: 'done' }); }

  private pickups() {
    const cy = this.y + 0.7, mag = this.st.magnet;
    while (this.itemFrom < this.items.length && this.items[this.itemFrom].x < this.x - 12) this.itemFrom++;
    for (let i = this.itemFrom; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.x > this.x + 12) break;
      if (it.taken) continue;
      const d = Math.hypot(it.x - this.x, it.y - cy);
      if (d > (it.kind === 'coin' ? mag : 1.9)) continue;
      it.taken = true;
      const at = { x: it.x, y: it.y };
      if (it.kind === 'coin') { this.stats.coins++; this.emit({ t: 'coin', ...at }); }
      else if (it.kind === 'fuel') { this.fuel = Math.min(this.st.fuel, this.fuel + this.st.fuel * 0.45); this.glide = Math.min(this.st.glide, this.glide + this.st.glide * 0.45); this.addHype(6); this.emit({ t: 'fuel', ...at }); }
      else if (it.kind === 'balloon') {
        const k = Math.sqrt(this.map.gravity / 12), vy = Math.max(this.vy, 0) + 8.5 * k;
        if (this.phase === 'ride') { this.phase = 'air'; this.airT = 0; this.rot = 0; this.flips = 0; }
        this.vy = vy; this.addHype(6); this.emit({ t: 'balloon', ...at });
      } else if (this.spinning) { this.pests++; this.stats.swats++; this.addHype(8); this.emit({ t: 'pest', ...at, swat: true }); }
      else { this.vx *= 0.86; this.s *= 0.86; this.moves = this.moves.slice(0, -1); this.emit({ t: 'pest', ...at, swat: false }); }
    }
  }

  // ---- Boss ----------------------------------------------------------------

  private toss(power: number, swat = false, ox = 0, oy = 1) {
    const b = this.boss;
    if (!b || b.dead || b.leaving) return;
    const dmg = this.st.bag * power * (1 + 0.06 * this.moves.length) * (swat ? this.st.swat : 1) * (0.92 + this.r() * 0.16);
    this.groceries.push({ t: 0, dur: 0.38 + this.r() * 0.14, dmg, kind: Math.floor(this.r() * 5), swat, ox, oy, arc: 1.5 + this.r() * 2 });
  }

  private bossStep(dt: number) {
    const def = this.map.boss;
    if (!this.boss) {
      if (this.bossSeen || this.dist < def.at || (this.phase !== 'ride' && this.phase !== 'air')) return;
      this.bossSeen = true;
      const max = def.hp * this.st.bossHp;
      this.boss = { hp: max * this.bossFrac, max, x: this.x + 45, y: this.y + 16, t: 0, cool: 2.4, charge: 0, kind: 'aim', next: 0, shots: [], beam: 0, beamAngle: 0, beamDone: true, flash: 0, dead: 0, leaving: false };
      this.emit({ t: 'bossIn' });
    }
    const b = this.boss;
    b.t += dt; b.flash = Math.max(0, b.flash - dt * 5);
    const p = this.body ?? this;
    // The boss rides in the player's frame of reference so speed never outruns the fight.
    b.x += p.vx * dt; b.y += p.vy * dt;
    if (b.dead) { b.dead += dt; b.y -= (6 + b.dead * 16) * dt; if (b.dead > 2.2) this.boss = null; return; }
    if (b.leaving) { b.x += 16 * dt; b.y += 14 * dt; return; }
    const gx = p.x + 8.5 + Math.sin(b.t * 0.9) * 1.6 + def.size;
    const gy = Math.max(p.y + 2.4 + Math.sin(b.t * 1.7) * 1.3, this.terrain.height(gx) + def.size + 1.2);
    b.x = damp(b.x, gx, 3.2, dt); b.y = damp(b.y, gy, 3.6, dt);

    for (const q of this.groceries) q.t += dt / q.dur;
    for (const q of this.groceries.filter((q) => q.t >= 1)) this.hurtBoss(q.dmg, q.swat);
    this.groceries = this.groceries.filter((q) => q.t < 1);
    if (b.dead) return;
    this.shots(dt, b);
    if (this.phase === 'bail') return;

    if (b.beam > 0) {
      b.beam -= dt;
      if (!b.beamDone && b.beam <= 0.28) {
        b.beamDone = true; this.emit({ t: 'fire', kind: 'beam' });
        if (this.duck > 0.55) { this.addHype(8); this.toss(0.8); this.emit({ t: 'ducked' }); } else this.hurt();
      }
      return;
    }
    b.cool -= dt;
    if (b.charge > 0) {
      b.charge -= dt;
      if (b.charge <= 0) this.fire(b);
    } else if (b.cool <= 0) {
      const rage = b.hp / b.max < 0.35 ? 0.72 : 1;
      b.kind = def.attacks[b.next++ % def.attacks.length]; b.cool = def.cooldown * rage * (0.85 + this.r() * 0.3) + 0.6;
      this.emit({ t: 'charge', kind: b.kind });
      if (b.kind === 'beam') { b.beam = 1.15; b.beamDone = false; } else b.charge = 0.55;
    }
  }
  private fire(b: Boss) {
    const dx = this.x - b.x, dy = this.y + 0.7 - b.y, a = Math.atan2(dy, dx);
    const shot = (ang: number, sp: number, homing = false, rise = 0) => b.shots.push({
      x: b.x, y: b.y, vx: this.vx + Math.cos(ang) * sp, vy: (this.phase === 'air' ? this.vy : 0) + Math.sin(ang) * sp + rise,
      t: 0, homing, fall: this.phase === 'air' || rise > 0, spin: 4 + this.r() * 6,
    });
    if (b.kind === 'aim') shot(a, 13);
    else if (b.kind === 'lob') { const T = Math.hypot(dx, dy) / 9; shot(a, 9, false, this.phase === 'air' ? 0 : 0.5 * this.map.gravity * T); }
    else if (b.kind === 'spread') for (const o of [-0.22, 0, 0.22]) shot(a + o, 12);
    else if (b.kind === 'homing') { shot(a + 0.9, 9, true); shot(a - 0.9, 9, true); }
    this.emit({ t: 'fire', kind: b.kind });
  }
  private shots(dt: number, b: Boss) {
    const cy = this.y + 0.7, g = this.map.gravity, live = this.phase === 'ride' || this.phase === 'air';
    b.shots = b.shots.filter((q) => {
      q.t += dt;
      if (q.homing && live) {
        const a = Math.atan2(cy - q.y, this.x - q.x), pvy = this.phase === 'air' ? this.vy : 0;
        q.vx = damp(q.vx, this.vx + Math.cos(a) * 11, 3.4, dt); q.vy = damp(q.vy, pvy + Math.sin(a) * 11, 3.4, dt);
      } else if (q.fall) q.vy -= g * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      const d = Math.hypot(q.x - this.x, q.y - cy);
      if (live && d < RADIUS + 0.9 && this.spinning) {
        this.stats.swats++; this.addHype(7); this.toss(1.3, true, q.x - this.x, q.y - this.y);
        this.emit({ t: 'swat', x: q.x, y: q.y }); return false;
      }
      if (live && d < RADIUS) { this.hurt(); return false; }
      return q.t < 3.2 && q.y > this.terrain.height(q.x) - 0.3;
    });
  }
  private hurt() {
    this.vx *= 0.84; this.s *= 0.84; if (this.phase === 'air') this.vy -= 2;
    this.hype = Math.max(0, this.hype - 18); if (this.hype < 100) this.hypeTold = false;
    this.moves = this.moves.slice(0, Math.floor(this.moves.length / 2)); this.chain = 0;
    this.emit({ t: 'hurt' });
  }
  private hurtBoss(dmg: number, swat: boolean) {
    const b = this.boss!;
    if (b.dead) return;
    b.hp -= dmg; b.flash = 1;
    this.emit({ t: 'bossHit', dmg, x: b.x, y: b.y, swat });
    if (b.hp <= 0) {
      b.hp = 0; b.dead = 0.01; b.shots = []; this.bossDown = true; this.groceries = [];
      this.s += 6; this.vx += 6; this.fuel = this.st.fuel; this.glide = this.st.glide;
      this.emit({ t: 'bossDown', x: b.x, y: b.y });
    }
  }
  /** Where a thrown grocery is right now, for drawing. */
  groceryPos(q: Grocery) {
    const b = this.boss!, e = q.t;
    return { x: lerp(this.x + q.ox, b.x, e), y: lerp(this.y + q.oy, b.y, e) + Math.sin(e * Math.PI) * q.arc };
  }

  result(): RunResult {
    const s = this.stats;
    s.dist = this.dist; s.height = this.maxH;
    const b = this.boss;
    return {
      map: this.map.id, dist: Math.min(this.dist, this.map.length + 150), height: this.maxH, points: this.points, coins: s.coins, pests: this.pests, perfects: s.perfects,
      bossLeft: this.bossDown ? 0 : b ? b.hp / b.max : this.bossFrac, bossDown: this.bossDown, finished: this.finished, why: this.why, stats: s,
    };
  }
}
