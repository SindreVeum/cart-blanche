import { TAU, clamp, damp, lerp, smooth } from '../core/math';
import type { Run, RunEvent } from '../game/run';
import { BOSS_ART, drawAmmo, drawGrocery, drawPest } from './bosses';
import { POSES, PROP, drawBlanche, drawCart, drawCrew, drawFlame, mixPose, type Look, type Pose } from './blanche';
import { box, burst, circle, line, oval, pen, poly, shape, text, type Ctx, type P } from './draw';
import { PALETTES, drawSky, drawTerrain, sx, sy, type View } from './scenery';

interface Bit { x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; r: number; color: string; kind: 'puff' | 'chip' | 'spark' | 'coin' | 'drop'; a: number; av: number }
/** x,y are metres relative to the player, so labels keep up at any speed. */
interface Pop { x: number; y: number; t: number; s: string; color: string; size: number; burst: string | null; rot: number }

const CONFETTI = ['#e4002b', '#ffd400', '#12b5a6', '#e8177d', '#2f7de1', '#ffffff'];

/** Draws a Run. Holds only visual state: camera, particles, eased pose, scarf. */
export class World {
  private v: View = { x: 0, y: 0, z: 60, W: 1280, H: 800, ax: 0, ay: 0, t: 0, lift: 0 };
  private bits: Bit[] = []; private pops: Pop[] = [];
  private pose: Pose = POSES.sprint(0); private poseId = 'sprint'; private blend = 1; private from: Pose = this.pose; private poseT = 0;
  private scarf: P[] = []; private spin = 0; private shake = 0; private groundY = 0; private punch = 0; private fresh = true;
  calm = false;

  constructor(private canvas: HTMLCanvasElement, private c: Ctx) {}

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    this.v.W = W; this.v.H = H; this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  reset() { this.bits = []; this.pops = []; this.scarf = []; this.fresh = true; this.shake = 0; this.setPose('sprint', true); }

  private bit(p: Partial<Bit> & { x: number; y: number }) {
    if (this.bits.length > 420) this.bits.shift();
    this.bits.push({ vx: 0, vy: 0, g: 0, t: 0, life: 0.6, r: 0.15, color: '#fff', kind: 'puff', a: Math.random() * TAU, av: (Math.random() - 0.5) * 12, ...p });
  }
  private spray(n: number, x: number, y: number, speed: number, p: Partial<Bit>, vx = 0, vy = 0) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7); this.bit({ x, y, vx: vx + Math.cos(a) * s, vy: vy + Math.sin(a) * s, ...p, life: (p.life ?? 0.6) * (0.6 + Math.random() * 0.8), r: (p.r ?? 0.15) * (0.6 + Math.random() * 0.8) }); }
  }
  pop(s: string, x: number, y: number, color = '#fff', size = 26, b: string | null = null) {
    if (this.pops.length > 14) this.pops.shift();
    this.pops.push({ x: x - this.v.x, y: y - this.v.y, t: 0, s, color, size, burst: b, rot: (Math.random() - 0.5) * 0.16 });
  }

  on(e: RunEvent, run: Run) {
    const { x, y, vx, vy } = run, pal = PALETTES[run.map.id];
    switch (e.t) {
      case 'step': this.spray(2, x - 1.5, y + 0.05, 1.6, { color: pal.dust, vy: 1, life: 0.4 }); break;
      case 'hop': this.pop(e.perfect ? 'Clean getaway!' : 'In!', x, y + 2.8, e.perfect ? '#ffd400' : '#fff', e.perfect ? 34 : 24); break;
      case 'pop': if (e.lip) this.pop('Lip pop!', x, y + 2.4, '#7fe9ff', 26); this.spray(6, x, y, 3, { color: pal.dust }); break;
      case 'flip': this.pop(e.n > 1 ? `${e.back ? 'Back' : 'Front'}flip ×${e.n}` : e.back ? 'Backflip' : 'Frontflip', x, y + 3, '#7fe9ff', 24 + Math.min(12, e.n * 2)); break;
      case 'trick': this.pop(e.def.name, x, y + 3.2, e.def.sig ? '#ff8ad8' : '#ffd400', e.def.sig ? 44 : 28, e.def.sig ? '#e4002b' : null); if (e.def.sig) { this.confetti(x, y + 1.5, 40, vx, vy); this.shake = 0.3; } break;
      case 'land':
        this.spray(Math.min(22, 5 + e.impact), x, y + 0.05, 2 + e.impact * 0.22, { color: pal.dust, r: 0.22 }, vx * 0.3, 1);
        this.shake = Math.max(this.shake, Math.min(0.5, e.impact * 0.018));
        if (e.moves > 0 || e.grade === 'perfect') this.pop({ perfect: e.chain > 1 ? `Perfect ×${e.chain}` : 'Perfect!', good: 'Nice', sloppy: 'Sloppy' }[e.grade], x, y + 2.2, { perfect: '#ffd400', good: '#fff', sloppy: '#ff9a8a' }[e.grade], e.grade === 'perfect' ? 34 : 22, e.grade === 'perfect' ? '#e4002b' : null);
        if (e.grade === 'perfect') this.spray(12, x, y + 0.1, 7, { color: '#ffd400', kind: 'spark', life: 0.4 }, vx * 0.6, 2);
        break;
      case 'bounce': case 'tramp': this.pop('Boing!', x, y + 1.6, '#ffb8d6', 30); this.spray(10, x, y, 5, { color: '#ffb8d6' }); break;
      case 'bail': this.pop('Oof!', x, y + 3, '#fff', 48, '#e4002b'); this.shake = 0.7; this.spray(16, x, y + 1, 7, { kind: 'chip', color: '#c9d6e2', g: 14, life: 1.2, r: 0.1 }, vx * 0.5, 4); break;
      case 'saved': this.pop('Saved!', x, y + 2.6, '#7ddc5b', 36, '#1b1446'); break;
      case 'thud': this.shake = Math.min(0.5, e.v * 0.03); if (run.body) this.spray(7, run.body.x, run.body.y, 3, { color: pal.dust, r: 0.22 }); break;
      case 'splash': this.spray(26, e.x, e.y, 7, { kind: 'drop', color: pal.liquid, g: 16, life: 0.9, r: 0.13 }, vx * 0.35, 6); break;
      case 'coin': this.spray(4, e.x, e.y, 3, { kind: 'spark', color: '#ffd400', life: 0.3 }, vx * 0.7, vy * 0.7); break;
      case 'fuel': this.pop('Refill', e.x, e.y + 1, '#7ddc5b', 22); this.spray(10, e.x, e.y, 5, { color: '#7ddc5b' }, vx * 0.6, vy * 0.6); break;
      case 'balloon': this.pop('Pop!', e.x, e.y + 0.6, '#fff', 24); this.spray(14, e.x, e.y, 7, { kind: 'chip', color: '#ff5a7a', g: 9, r: 0.1, life: 0.8 }); break;
      case 'pest': this.pop(e.swat ? 'Swatted!' : 'Bonk', e.x, e.y + 0.8, e.swat ? '#7ddc5b' : '#ff9a8a', 24); this.spray(12, e.x, e.y, 5, { kind: 'chip', color: '#c9d6e2', g: 3, life: 1.1, r: 0.12 }, vx * 0.5, vy * 0.5); break;
      case 'bossHit': { const big = e.dmg > (run.boss?.max ?? 1) * 0.05; this.pop(String(Math.round(e.dmg)), e.x + (Math.random() - 0.5) * 2, e.y + 1.8, e.swat ? '#7ddc5b' : '#fff', big ? 38 : 26, big ? '#e4002b' : null); this.spray(9, e.x, e.y, 9, { kind: 'chip', color: CONFETTI[Math.floor(Math.random() * 6)], g: 12, r: 0.12 }, vx, vy); this.shake = Math.max(this.shake, 0.15); break; }
      case 'bossDown': this.pop('Refunded!', e.x, e.y + 3, '#ffd400', 64, '#e4002b'); this.shake = 1; this.confetti(e.x, e.y, 90, vx, vy); this.spray(40, e.x, e.y, 14, { color: '#ffb21f', r: 0.5, life: 0.9 }, vx, vy); break;
      case 'swat': this.pop('Return to sender', e.x, e.y + 1.4, '#7ddc5b', 24); this.spray(8, e.x, e.y, 8, { kind: 'spark', color: '#fff', life: 0.3 }, vx, vy); break;
      case 'hurt': this.pop('Ow', x, y + 2.4, '#ff9a8a', 30); this.shake = 0.5; this.punch = 1; break;
      case 'ducked': this.pop('Ducked!', x, y + 2, '#7ddc5b', 26); break;
      case 'finish': this.confetti(x + 4, y + 5, 120, vx * 0.7, 6); break;
    }
  }
  private confetti(x: number, y: number, n: number, vx: number, vy: number) { for (let i = 0; i < n; i++) this.spray(1, x, y, 13, { kind: 'chip', color: CONFETTI[i % 6], g: 7, life: 2, r: 0.14 }, vx, vy + 3); }

  private setPose(id: string, snap = false) {
    if (id === this.poseId && !snap) return;
    this.from = this.pose; this.poseId = id; this.blend = snap ? 1 : 0; this.poseT = 0;
  }
  private choosePose(run: Run) {
    if (run.phase === 'sprint') return 'sprint';
    if (run.trick) return run.trick.def.id;
    if (run.gliding) return 'glide';
    if (run.duck > 0.4) return 'duck';
    if (run.finished) return 'cheer';
    if (run.phase === 'air' && Math.abs(run.av) > 3) return 'spin';
    return 'ride';
  }

  /** Advance the visuals by dt and paint. `frozen` keeps the picture but stops time. */
  draw(run: Run, look: Look, dt: number, opts: { shiftX?: number } = {}) {
    const { v, c } = this, b = run.body ?? run, alt = run.altitude, speed = run.speed, S = v.H / 900;
    v.t += dt;
    // Camera: pull back with speed and height, keep the ground in frame for as long as it helps.
    const want = clamp(74 - speed * 0.52 - alt * 0.95, 20, 74) * S, bossy = run.boss && !run.boss.leaving ? 0.84 : 1;
    const tz = Math.max(want * bossy, 15 * S), ground = run.terrain.height(b.x + 4);
    if (this.fresh) { v.z = tz; v.x = b.x; v.y = b.y; this.groundY = ground; this.fresh = false; }
    v.z = damp(v.z, tz, 1.8, dt);
    v.ax = v.W * (opts.shiftX ?? 0.33); v.ay = v.H * (alt > 6 ? 0.52 : 0.64);
    v.x = b.x; v.y = damp(v.y, b.y, 14, dt); if (Math.abs(v.y - b.y) > 3) v.y = b.y + Math.sign(v.y - b.y) * 3;
    this.groundY = damp(this.groundY, ground, 2, dt);
    v.lift = clamp((v.y - this.groundY) * v.z * 0.55, -120 * S, v.H * 1.6);
    this.shake = Math.max(0, this.shake - dt * 1.6); this.punch = Math.max(0, this.punch - dt * 3);
    const k = this.calm ? 0 : this.shake * this.shake * 26 * S;

    c.save();
    drawSky(c, v, run.map.id);
    c.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    drawTerrain(c, v, run.terrain, run.map.id);
    this.items(run);
    this.shadow(run);
    this.paintBits(dt, 'under');
    if (run.boss) this.drawBoss(run);
    this.player(run, look, dt);
    this.paintBits(dt, 'over');
    if (run.boss) this.projectiles(run);
    this.speedLines(speed);
    this.paintPops(dt);
    c.restore();
    if (this.punch > 0) { c.fillStyle = `rgba(228,0,43,${this.punch * 0.22})`; c.fillRect(0, 0, v.W, v.H); }
  }

  private items(run: Run) {
    const { v, c } = this, x0 = v.x - v.ax / v.z - 2, x1 = x0 + v.W / v.z + 4;
    for (const it of run.items) {
      if (it.x > x1 && it.x - x1 > 40) break;
      if (it.taken || it.x < x0 || it.x > x1) continue;
      const bob = Math.sin(v.t * 3 + it.seed * 9) * 0.12;
      c.save(); c.translate(sx(v, it.x), sy(v, it.y + bob)); const z = Math.max(v.z, 24); c.scale(z, z);
      if (it.kind === 'coin') { const w = Math.abs(Math.cos(v.t * 4 + it.x * 0.4)); shape(c, oval(0, 0, 0.27 * Math.max(0.18, w), 0.27), '#ffd400'); if (w > 0.4) shape(c, oval(0, 0, 0.15 * w, 0.16), '#ffb51f', 0.02); }
      else if (it.kind === 'fuel') { shape(c, box(-0.3, -0.36, 0.6, 0.75, 0.08), '#7ddc5b'); shape(c, box(-0.12, -0.52, 0.24, 0.17, 0.03), '#fff'); shape(c, poly([[0.06, -0.22], [-0.15, 0.06], [0, 0.06], [-0.07, 0.29], [0.16, -0.01], [0.01, -0.01]]), '#ffd400', 0.03); }
      else if (it.kind === 'balloon') { const cols = ['#ff5a7a', '#ffd400', '#3ad1ff']; for (let i = 0; i < 3; i++) { const bx = (i - 1) * 0.42, by = i === 1 ? -0.55 : -0.2; line(c, [[bx, by + 0.4], [0, 0.95]], pen.ink, 0.025); shape(c, oval(bx, by, 0.36, 0.44), cols[(i + Math.floor(it.seed * 3)) % 3]); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(bx - 0.13, by - 0.16, 0.06, 0.11, 0.5, 0, TAU); c.fill(); } }
      else { c.scale(1.5, 1.5); drawPest(c, run.map.id, v.t + it.seed * 9); }
      c.restore();
    }
  }

  private shadow(run: Run) {
    const { v, c } = this, b = run.body ?? run, h = run.altitude, y = run.terrain.height(b.x);
    c.save(); c.translate(sx(v, b.x), sy(v, y)); c.rotate(-run.terrain.slope(b.x)); c.scale(v.z, v.z);
    c.globalAlpha = 0.34 / (1 + h * 0.07); c.fillStyle = pen.ink; c.beginPath(); c.ellipse(0, 0.03, 0.8 + Math.min(1.4, h * 0.05), 0.11, 0, 0, TAU); c.fill(); c.restore();
  }

  private player(run: Run, look: Look, dt: number) {
    const { v, c } = this, t = v.t;
    const z = Math.max(v.z, 34 * Math.min(1.2, v.H / 900));
    this.spin += (run.s / 0.11) * dt * (run.phase === 'air' ? 0.6 : 1);
    this.poseT += dt; this.blend = Math.min(1, this.blend + dt * 9);

    if (run.body && run.cart) {
      this.setPose('flail'); this.pose = POSES.flail(run.body.still > 0.1 ? 0 : t);
      const { cart, body } = run;
      c.save(); c.translate(sx(v, cart.x), sy(v, cart.y - 0.3)); c.scale(z, z); c.translate(0, -0.6); c.rotate(-cart.a); c.translate(0, 0.6); drawCart(c, look, this.spin, false); this.crew(look, t); drawCart(c, look, this.spin, true); c.restore();
      c.save(); c.translate(sx(v, body.x), sy(v, body.y)); c.scale(z, z); c.rotate(-body.a); c.translate(0, 0.7); drawBlanche(c, this.pose, { prop: '', t, umbrella: 0, bag: look.bag, scarf: null, mood: -1 }); c.restore();
      return;
    }
    this.setPose(this.choosePose(run));
    const target = POSES[this.poseId](this.poseId === 'sprint' ? run.stride : this.poseT);
    this.pose = this.blend < 1 ? mixPose(this.from, target, smooth(this.blend)) : target;
    const p = this.pose, prop = run.trick ? PROP[run.trick.def.id] ?? '' : run.gliding ? 'umbrella' : '';
    const mood = run.trick || run.gliding || run.finished ? 1 : run.phase === 'air' && run.vy < -14 ? -1 : 0.4;
    const jit = run.phase === 'ride' && !this.calm ? Math.sin(t * 60) * Math.min(0.025, run.s * 0.0008) : 0;

    c.save(); c.translate(sx(v, run.x), sy(v, run.y + jit)); c.scale(z, z);
    // Rotate around the centre of the cart, not its wheels, so flips read as flips.
    c.translate(0, -0.7); c.rotate(-run.angle); c.translate(0, 0.7);
    const scarf = this.stepScarf(run, p, dt), ex = { prop, t: this.poseT, umbrella: look.umbrella, bag: look.bag, scarf, mood };
    const cart = (front: boolean) => { c.save(); c.translate(p.cart[0], p.cart[1]); if (p.cartRoll) { c.translate(0, -0.7); c.rotate(p.cartRoll); c.translate(0, 0.7); } if (!front && run.burning) drawFlame(c, t, clamp(run.st.thrust / 40, 0, 1)); drawCart(c, look, this.spin, front); if (!front) this.crew(look, t); c.restore(); };
    if (p.over) { cart(false); cart(true); drawBlanche(c, p, ex); } else { cart(false); drawBlanche(c, p, ex); cart(true); }
    c.restore();

    const back = { x: run.x - Math.cos(run.angle) * 1.4, y: run.y + 0.3 - Math.sin(run.angle) * 1.4 };
    if (run.burning && Math.random() < 0.8) this.bit({ ...back, vx: run.vx * 0.3, vy: run.vy * 0.3 + 1, color: Math.random() < 0.4 ? '#ffb21f' : '#f2eeff', r: 0.28, life: 0.7 });
    if (run.surface === 'rail' && run.phase === 'ride') this.spray(2, run.x, run.y, 6, { kind: 'spark', color: '#ffe14a', life: 0.3 }, run.vx * 0.4, 3);
    else if (run.phase === 'ride' && run.s > 14 && Math.random() < run.s * 0.012) this.bit({ x: run.x - 0.5, y: run.y + 0.1, vx: run.vx * 0.3, vy: 1.2, color: PALETTES[run.map.id].dust, r: 0.17 });
  }
  private crew(look: Look, t: number) { const slots = [0.46, 0.18, -0.36]; look.riding.forEach((id, i) => { this.c.save(); this.c.translate(slots[i], -1.02); drawCrew(this.c, id, t + i); this.c.restore(); }); }

  /** A short rope in cart-local space, blown back by the relative wind. */
  private stepScarf(run: Run, p: Pose, dt: number): P[] {
    const up: P = [Math.sin(p.torso), -Math.cos(p.torso)], root: P = [p.hip[0] + up[0] * 0.5 - 0.05, p.hip[1] + up[1] * 0.5 + 0.02];
    if (this.scarf.length !== 6) this.scarf = Array.from({ length: 6 }, (_, i): P => [root[0] - i * 0.13, root[1]]);
    const wind = Math.min(1, run.speed / 22), a = run.angle, t = this.v.t;
    // World wind direction rotated into the cart's frame (y down).
    const w = Math.hypot(run.vx, run.vy) || 1, wx = -(run.vx / w), wy = run.vy / w, lx = wx * Math.cos(a) - wy * Math.sin(a), ly = wx * Math.sin(a) + wy * Math.cos(a);
    this.scarf[0] = root;
    for (let i = 1; i < 6; i++) {
      const q = this.scarf[i], pr = this.scarf[i - 1];
      const tx = pr[0] + (lx * wind - 0.15) * 0.15, ty = pr[1] + (ly * wind + (1 - wind) * 0.9) * 0.15 + Math.sin(t * 17 - i * 1.1) * 0.035 * (0.4 + wind);
      const f = 1 - Math.exp(-dt * (34 - i * 3)); q[0] = lerp(q[0], tx, f); q[1] = lerp(q[1], ty, f);
      const d = Math.hypot(q[0] - pr[0], q[1] - pr[1]) || 1, m = 0.135 / d; if (d > 0.135) { q[0] = pr[0] + (q[0] - pr[0]) * m; q[1] = pr[1] + (q[1] - pr[1]) * m; }
    }
    return this.scarf;
  }

  private drawBoss(run: Run) {
    const { v, c } = this, b = run.boss!, size = run.map.boss.size, z = Math.max(v.z, 24);
    if (b.dead && Math.random() < 0.6) this.spray(2, b.x, b.y, 6, { color: Math.random() < 0.5 ? '#3b3563' : '#ffb21f', r: 0.4 });
    c.save(); c.translate(sx(v, b.x), sy(v, b.y)); c.scale(z * size, z * size); c.rotate(b.dead ? b.dead * 3 : Math.sin(b.t * 1.3) * 0.07 + (b.charge > 0 ? -0.12 : 0));
    const sq = 1 + b.flash * 0.1; c.scale(sq, 2 - sq);
    const o = pen.w; pen.w = 0.04;
    BOSS_ART[run.map.id](c, v.t, b.dead ? -1 : b.charge > 0 || b.beam > 0 ? 1 : 0);
    pen.w = o;
    if (b.flash > 0.5) { c.globalAlpha = (b.flash - 0.5) * 1.2; shape(c, burst(1.25, 0.8, 11, b.t), '#fff', 0); c.globalAlpha = 1; }
    c.restore();
  }
  private projectiles(run: Run) {
    const { v, c } = this, b = run.boss!, z = Math.max(v.z, 28);
    for (const q of b.shots) { c.save(); c.translate(sx(v, q.x), sy(v, q.y)); c.scale(z * 1.7, z * 1.7); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); circle(0, 0, 0.5)(c); c.fill(); c.rotate(q.homing || run.map.boss.ammo === 'icicle' ? Math.atan2(-(q.vy - run.vy), q.vx - run.vx) + Math.PI : q.t * q.spin); drawAmmo(c, run.map.boss.ammo, q.t); c.restore(); }
    for (const q of run.groceries) { const p = run.groceryPos(q); c.save(); c.translate(sx(v, p.x), sy(v, p.y)); c.scale(z * 1.5, z * 1.5); c.rotate(q.t * 14); drawGrocery(c, q.kind); c.restore(); }
    if (b.beam > 0 && !b.leaving && !b.dead) {
      const x0 = sx(v, b.x), y0 = sy(v, b.y), x1 = sx(v, run.x), y1 = sy(v, run.y + 1.35), a = Math.atan2(y1 - y0, x1 - x0), L = v.W * 1.5, hot = b.beamDone;
      c.save(); c.translate(x0, y0); c.rotate(a);
      if (hot) { const w = z * 0.5 * (b.beam / 0.28); c.fillStyle = '#ff2b4a'; c.fillRect(0, -w, L, w * 2); c.fillStyle = '#fff'; c.fillRect(0, -w * 0.45, L, w * 0.9); }
      else { c.globalAlpha = 0.45 + 0.4 * Math.sin(b.t * 34); c.strokeStyle = '#ff2b4a'; c.lineWidth = 4; c.setLineDash([22, 14]); c.lineDashOffset = -b.t * 160; c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.stroke(); }
      c.restore();
      if (!hot) { c.save(); c.translate(sx(v, run.x), sy(v, run.y + 3.4)); text(c, 'DUCK! ↓', 0, 0, 34 * (v.H / 900), '#ffd400'); c.restore(); }
    }
  }

  private paintBits(dt: number, layer: 'under' | 'over') {
    const { v, c } = this;
    if (layer === 'under') {
      for (const b of this.bits) { b.t += dt; b.vy -= b.g * dt; const k = Math.exp(-(b.kind === 'puff' ? 2.6 : 0.7) * dt); b.vx *= k; b.vy *= b.g ? 1 : k; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.av * dt; }
      this.bits = this.bits.filter((b) => b.t < b.life);
    }
    for (const b of this.bits) {
      if ((b.kind === 'puff') !== (layer === 'under')) continue;
      const u = b.t / b.life, X = sx(v, b.x), Y = sy(v, b.y), r = Math.max(2, b.r * v.z);
      if (X < -60 || X > v.W + 60) continue;
      if (b.kind === 'puff') { c.globalAlpha = 0.85 * (1 - u); c.fillStyle = b.color; c.beginPath(); c.arc(X, Y, r * (0.6 + u * 1.5), 0, TAU); c.fill(); c.globalAlpha = 1; }
      else if (b.kind === 'chip') { c.save(); c.translate(X, Y); c.rotate(b.a); c.scale(1, Math.cos(b.a * 1.7)); c.globalAlpha = Math.min(1, (1 - u) * 3); c.fillStyle = b.color; c.fillRect(-r, -r * 0.6, r * 2, r * 1.2); c.restore(); }
      else if (b.kind === 'drop') { c.fillStyle = b.color; c.beginPath(); c.arc(X, Y, r * (1 - u * 0.6), 0, TAU); c.fill(); }
      else { const l = 0.045; line(c, [[X, Y], [X - b.vx * v.z * l, Y + b.vy * v.z * l]], b.color, Math.max(1.5, 4 * (1 - u))); }
    }
  }

  private paintPops(dt: number) {
    const { v, c } = this, S = Math.max(0.62, v.H / 900);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.15);
    // Newest label keeps its place; older ones shuffle up out of its way.
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const p of [...this.pops].reverse()) {
      const k = Math.min(1, p.t / 0.13), size = p.size * S * (k < 1 ? 0.5 + 0.7 * k : 1 + 0.2 * Math.max(0, 1 - (p.t - 0.13) * 8));
      const half = Math.min(v.W * 0.45, size * p.s.length * 0.4 + 12), X = clamp(v.ax + p.x * v.z - p.t * 40 * S, half, v.W - half); let Y = clamp(v.ay - p.y * v.z - p.t * 46 * S, 130 * S, v.H - 170 * S);
      for (const q of placed) if (Math.abs(q.x - X) < q.w + half && Math.abs(q.y - Y) < (q.h + size) * 0.62) Y = q.y - (q.h + size) * 0.62;
      placed.push({ x: X, y: Y, w: half, h: size });
      c.save(); c.translate(X, Y); c.rotate(p.rot); c.globalAlpha = clamp((1.15 - p.t) * 4, 0, 1);
      if (p.burst) { const w = size * Math.max(1.7, p.s.length * 0.42); c.save(); c.scale(w / size, 1); shape(c, burst(size * 1.35, size * 1.0, 13, p.rot * 4), p.burst, 0); c.restore(); }
      text(c, p.s, 0, 0, size, p.color);
      c.restore();
    }
  }

  private speedLines(speed: number) {
    if (speed < 26 || this.calm) return;
    const { v, c } = this, n = Math.min(26, (speed - 24) * 0.55);
    c.globalAlpha = Math.min(0.32, (speed - 24) * 0.009);
    for (let i = 0; i < n; i++) { const y = ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1 * v.H, l = 90 + speed * 2.4, x = v.W - (((v.t * speed * 42 + i * 317) % (v.W + l * 2))); line(c, [[x, y], [x + l, y]], '#fff', 2 + (i % 3)); }
    c.globalAlpha = 1;
  }
}
