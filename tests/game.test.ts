import { describe, expect, it } from 'vitest';
import { GEAR, MAPS, SKILLS, TRICKS } from '../src/game/content';
import { Bot, botShop } from '../src/game/bot';
import { addXp, buyGear, buySkill, canEncore, crewSlots, deriveStats, encore, gearCost, mapUnlocked, newProfile, parseProfile, settle, useCrew, xpNeed } from '../src/game/profile';
import { Run, idle } from '../src/game/run';
import { Terrain } from '../src/game/terrain';
import { POSES } from '../src/render/blanche';

const play = (p = newProfile(), seed = 1, skill = 0.6, terrain = new Terrain(MAPS.find((m) => m.id === p.map)!)) => {
  const run = new Run(terrain.map, deriveStats(p), terrain, true, 1, seed), bot = new Bot(skill, seed);
  while (run.phase !== 'done' && run.time < 600) run.step(1 / 120, bot.think(run));
  return run;
};
const airborne = (level = 30) => {
  const p = newProfile(); p.level = level;
  const run = new Run(MAPS[0], deriveStats(p), new Terrain(MAPS[0]), false);
  Object.assign(run, { phase: 'air', x: 200, y: run.terrain.height(200) + 40, vx: 20, vy: 5 });
  return run;
};

describe('courses', () => {
  it.each(MAPS.map((m) => [m.id, m] as const))('%s is well formed and repeatable', (_id, m) => {
    const a = new Terrain(m), b = new Terrain(m);
    expect(a.ys).toEqual(b.ys);
    for (let i = 1; i < a.xs.length; i++) expect(a.xs[i]).toBeGreaterThan(a.xs[i - 1]);
    expect(a.ys.every(Number.isFinite)).toBe(true);
    expect(a.endX).toBeGreaterThan(a.finishX + 200);
    expect(a.items.filter((i) => i.kind === 'coin').length).toBeGreaterThan(20);
  });
});

describe('runs', () => {
  it('always end, with finite results, on every course and with maxed gear', () => {
    for (const m of MAPS) for (const g of [0, 10]) {
      const p = newProfile(); p.map = m.id; p.level = g ? 60 : 1; for (const k of GEAR) p.gear[k.id] = g;
      const run = play(p, 3), r = run.result();
      expect(run.phase).toBe('done');
      expect(r.dist).toBeLessThanOrEqual(m.length + 150);
      expect([r.dist, r.points, r.height].every(Number.isFinite)).toBe(true);
    }
  }, 30000);
  it('doing nothing but pushing drags Blanche off the ramp', () => {
    const run = new Run(MAPS[0], deriveStats(newProfile()), new Terrain(MAPS[0]), true), c = idle(); c.right = true;
    while (run.phase !== 'done' && run.time < 60) run.step(1 / 120, c);
    expect(run.why).toBe('Forgot to get in the cart');
  });
  it('rewards hopping in on the line', () => {
    const hop = (at: number) => { const run = new Run(MAPS[0], deriveStats(newProfile()), new Terrain(MAPS[0]), true); while (run.phase === 'sprint') { const c = idle(); c.right = true; if (run.x > at) c.press.add('space'); run.step(1 / 120, c); } while (run.phase === 'ride') run.step(1 / 120, idle()); return run.speed; };
    expect(hop(16)).toBeGreaterThan(hop(8) + 0.3);
  });
  it('crashes when landing mid trick and banks when released', () => {
    for (const release of [true, false]) {
      const run = airborne(); run.y = run.terrain.height(200) + 9; run.vy = 0;
      for (let i = 0; i < 600 && run.phase === 'air'; i++) {
        const c = idle(); if (i === 12) c.press.add('J'); c.trick.J = i >= 12 && (!release || i < 75);
        run.angle = run.terrain.slope(run.x); run.av = 0; run.step(1 / 120, c);
      }
      expect(run.phase).toBe(release ? 'ride' : 'bail');
      if (release) expect(run.points).toBeGreaterThan(0); else expect(run.points).toBe(0);
    }
  });
  it('gates signature moves behind a full hype meter', () => {
    const run = airborne(), c = idle(); c.trick.I = true;
    c.press.add('I'); for (let i = 0; i < 20; i++) run.step(1 / 120, c); expect(run.trick).toBeNull();
    run.hype = 100; c.press.add('I'); for (let i = 0; i < 2; i++) run.step(1 / 120, c); expect(run.trick?.def.id).toBe('cake'); expect(run.hype).toBe(0);
  });
  it('survives being hit while holding a finished trick', () => {
    const run = airborne(), c = idle(); c.press.add('J'); c.trick.J = true;
    for (let i = 0; i < 90; i++) { run.step(1 / 120, c); c.press = new Set(); if (run.trick?.done) run.moves = []; }
    expect(run.trick?.done).toBe(true);
  });
});

describe('progression', () => {
  it('spends only what you have', () => {
    const p = newProfile(); expect(buyGear(p, 'shoes')).toBe(false);
    p.cash = gearCost('shoes', 0); expect(buyGear(p, 'shoes')).toBe(true); expect(p.cash).toBe(0); expect(p.gear.shoes).toBe(1);
    p.gear.shoes = 10; p.cash = 1e9; expect(buyGear(p, 'shoes')).toBe(false);
  });
  it('keeps deeper skills shut until the branch has points', () => {
    const p = newProfile(); p.sp = 10; expect(buySkill(p, 'getaway')).toBe(false);
    for (let i = 0; i < 3; i++) buySkill(p, 'laps'); expect(buySkill(p, 'getaway')).toBe(true); expect(p.sp).toBe(6);
  });
  it('limits crew to the seats available', () => {
    const p = newProfile(); p.level = 5; p.cash = 1e6; expect(crewSlots(5)).toBe(1);
    expect(useCrew(p, 'biscuit')).toBe('hired'); expect(useCrew(p, 'dot')).toBe('hired'); expect(p.riding).toEqual(['biscuit']); expect(useCrew(p, 'dot')).toBe(false);
  });
  it('carries boss wounds between runs and opens the next course on a kill', () => {
    const p = newProfile(), r = { ...play().result(), bossLeft: 0.4, bossDown: false }; settle(p, r); expect(p.wounds.pines).toBeCloseTo(0.4); expect(mapUnlocked(p, 'pier')).toBe(false);
    const rec = settle(p, { ...r, bossDown: true, bossLeft: 0 }); expect(rec.unlocked).toBe('Pier Pressure'); expect(mapUnlocked(p, 'pier')).toBe(true); expect(p.wounds.pines).toBeUndefined();
  });
  it('levels up across several thresholds at once', () => { const p = newProfile(); expect(addXp(p, xpNeed(1) + xpNeed(2) + 5)).toBe(2); expect([p.level, p.sp, p.xp]).toEqual([3, 2, 5]); });
  it('second childhood resets the story but keeps skills and level', () => {
    const p = newProfile(); expect(encore(p)).toBe(false); p.beaten = MAPS.map((m) => m.id); p.level = 30; p.skills.laps = 5; p.gear.shoes = 9;
    expect(canEncore(p)).toBe(true); encore(p); expect([p.encore, p.level, p.skills.laps, p.gear.shoes, p.beaten.length]).toEqual([1, 30, 5, 0, 0]);
  });
  it('recovers from broken saves', () => { for (const s of [null, 'nope', '{"v":9}', '{"v":1,"cash":null}', '{"v":1,"map":"atlantis"}']) expect(parseProfile(s)).toEqual(newProfile()); expect(parseProfile('{"v":1,"cash":50}').cash).toBe(50); });
  it('a bot can finish the whole story', () => {
    const p = newProfile(), T = new Map(MAPS.map((m) => [m.id, new Terrain(m)]));
    for (let n = 0; n < 160 && p.beaten.length < 6; n++) { const run = new Run(T.get(p.map)!.map, deriveStats(p), T.get(p.map)!, true, p.wounds[p.map] ?? 1, n), bot = new Bot(0.6, n); while (run.phase !== 'done') run.step(1 / 120, bot.think(run)); settle(p, run.result()); botShop(p); }
    expect(p.beaten).toHaveLength(6);
  }, 60000);
});

it('every trick has a pose, a unique input and a sane level', () => {
  for (const t of TRICKS) expect(POSES[t.id], t.id).toBeTypeOf('function');
  expect(new Set(TRICKS.map((t) => t.key + t.mod)).size).toBe(TRICKS.length);
  expect(new Set(SKILLS.map((s) => s.id)).size).toBe(15);
});
