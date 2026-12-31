import { wrap } from '../core/math';
import { rng } from '../core/math';
import { GEAR, MAPS, SKILLS, CREW, type TrickKey } from './content';
import { buyGear, buySkill, gearCost, mapUnlocked, useCrew, type Profile } from './profile';
import { idle, type Controls, type Run } from './run';

/**
 * A middling player. Used by the balance tool, the tests and the title-screen demo.
 * `skill` 0..1 controls how greedy and how precise it is.
 */
export class Bot {
  private r; private hold: TrickKey | null = null; private spin = 0; private miss = 0; private wasAir = false; private hopAt = 0; private popped = false;
  constructor(private skill = 0.6, seed = 1) { this.r = rng(seed); this.hopAt = (this.r() - 0.5) * 7 * (1 - skill); }

  /** Seconds until the cart meets the ground if nothing changes. */
  private fallTime(run: Run) {
    const g = run.map.gravity;
    for (let t = 0.05; t < 6; t += 0.05) if (run.y + run.vy * t - 0.5 * g * t * t <= run.terrain.height(run.x + run.vx * t)) return t;
    return 6;
  }
  think(run: Run): Controls {
    const c = idle(), T = run.terrain;
    if (run.phase === 'sprint') {
      c.right = true;
      if (run.x > T.hopX + this.hopAt) { c.press.add('space'); c.space = true; }
      return c;
    }
    if (run.phase === 'ride') {
      this.wasAir = false; this.hold = null; this.spin = 0;
      c.down = true;
      const ahead = T.height(run.x + Math.max(1, run.vx * 0.1)) < run.y - 0.8;
      if (ahead && !this.popped && this.r() < this.skill) c.press.add('space');
      this.popped = ahead;
      c.rocket = run.s < 16 && T.slope(run.x) > -0.1 && run.dist > 20;
      return c;
    }
    if (run.phase !== 'air') return c;
    const left = this.fallTime(run);
    if (!this.wasAir) { this.wasAir = true; this.miss = (this.r() - 0.5) * 0.9 * (1 - this.skill); this.spin = left > 1.7 && this.r() < this.skill ? (this.r() < 0.6 ? 1 : -1) : 0; }
    const beam = run.boss && run.boss.beam > 0 && run.boss.beam < 0.8;
    if (beam && this.r() < 0.4 + this.skill * 0.6) { c.down = true; }
    else if (this.hold) {
      const tr = run.trick;
      if (!tr || (tr.done && left < 3) || left < 0.3) this.hold = null; else c.trick[this.hold] = true;
    } else if (left > 0.95 && this.r() < 0.05 + this.skill * 0.12) {
      const pool = [...run.st.tricks.values()].filter((t) => (t.sig ? run.hype >= 100 : true) && t.time * run.st.quick + 0.35 < left);
      const def = pool.find((t) => t.sig) ?? pool[Math.floor(this.r() * pool.length)];
      if (def) { this.hold = def.key; c.trick[def.key] = true; c.press.add(def.key); c.up = def.mod === 'up'; c.down = def.mod === 'down'; }
    }
    // Spin only while there is time to finish the rotation, then line up with the slope.
    const target = T.slope(run.x + run.vx * left) + this.miss, need = Math.abs(run.rot) % (Math.PI * 2);
    if (this.spin && left > (Math.PI * 2 - need) / 6 + 0.45) { c.left = this.spin > 0; c.right = this.spin < 0; }
    else {
      const off = wrap(run.angle + run.av * 0.12 - target);
      if (Math.abs(off) > 0.12) { c.left = off < 0; c.right = off > 0; }
    }
    c.rocket = run.fuel > 0 && Math.abs(wrap(run.angle)) < 0.7 && (run.vy < 4 || run.fuel > 1);
    if (left < 1.2 && run.vy < 0 && !this.hold) c.space = true;
    if (left < 0.1 && run.vx > 10 && this.r() < this.skill) c.press.add('space');
    return c;
  }
}

/** Spend everything sensibly: cheapest upgrade first, with a nudge toward what the next boss needs. */
export function botShop(p: Profile) {
  const next = [...MAPS].reverse().find((m) => mapUnlocked(p, m.id))!;
  p.map = next.id;
  for (const s of SKILLS) while (buySkill(p, s.id));
  for (const c of CREW) if (!p.crew.includes(c.id)) useCrew(p, c.id);
  for (;;) {
    const best = GEAR.map((g) => ({ id: g.id, c: gearCost(g.id, p.gear[g.id]) * (g.id === 'bag' ? 0.7 : 1) }))
      .filter((g) => p.gear[g.id] < 10).sort((a, b) => a.c - b.c)[0];
    if (!best || !buyGear(p, best.id)) return;
  }
}
