import { clamp } from '../core/math';
import {
  CREW, CREW_SLOTS, GEAR, GEAR_MAX, JOBS, MAPS, PAINTS, SKILLS, TIER_GATE, TRICKS, mapById,
  type CrewId, type GearId, type MapId, type SkillId, type TrickKey, type TrickMod,
} from './content';
import type { RunResult } from './run';

export interface Job { kind: number; tier: number }
export interface Profile {
  v: 1; cash: number; xp: number; level: number; sp: number;
  gear: Record<GearId, number>; skills: Record<SkillId, number>;
  crew: CrewId[]; riding: CrewId[]; paints: string[]; paint: string;
  /** Boss health left as a 0..1 fraction, absent while untouched. Damage carries over between runs. */
  wounds: Partial<Record<MapId, number>>;
  beaten: MapId[]; rematch: Partial<Record<MapId, boolean>>; finished: MapId[];
  map: MapId; best: Partial<Record<MapId, number>>; jobs: Job[]; nextJob: number;
  encore: number; runs: number; music: boolean; sfx: boolean; calm: boolean;
}

export const LEVEL_MAX = 60;
const KEY = 'cart-blanche.save';

export function newProfile(): Profile {
  return {
    v: 1, cash: 0, xp: 0, level: 1, sp: 0,
    gear: Object.fromEntries(GEAR.map((g) => [g.id, 0])) as Profile['gear'],
    skills: Object.fromEntries(SKILLS.map((s) => [s.id, 0])) as Profile['skills'],
    crew: [], riding: [], paints: ['chrome'], paint: 'chrome',
    wounds: {}, beaten: [], rematch: {}, finished: [], map: 'pines', best: {},
    jobs: [{ kind: 0, tier: 0 }, { kind: 1, tier: 0 }, { kind: 2, tier: 0 }], nextJob: 3,
    encore: 0, runs: 0, music: true, sfx: true, calm: false,
  };
}

/** Tolerates missing or damaged saves: anything unknown falls back to a fresh value. */
export function parseProfile(raw: string | null): Profile {
  const base = newProfile();
  if (!raw) return base;
  try {
    const s = JSON.parse(raw);
    if (!s || s.v !== 1) return base;
    const p: Profile = { ...base, ...s, gear: { ...base.gear, ...s.gear }, skills: { ...base.skills, ...s.skills } };
    if (![p.cash, p.xp, p.level, p.sp].every(Number.isFinite) || !MAPS.some((m) => m.id === p.map)) return base;
    if (!Array.isArray(p.jobs) || p.jobs.length !== 3) p.jobs = base.jobs;
    return p;
  } catch { return base; }
}
export const loadProfile = () => { try { return parseProfile(localStorage.getItem(KEY)); } catch { return newProfile(); } };
export const saveProfile = (p: Profile) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: play on without saving */ } };

export const xpNeed = (level: number) => Math.round(70 * Math.pow(level, 1.75));
export const gearCost = (id: GearId, level: number) => { const g = GEAR.find((x) => x.id === id)!; return Math.round((g.base * Math.pow(g.growth, level)) / 5) * 5; };
export const crewSlots = (level: number) => CREW_SLOTS.filter((l) => level >= l).length;
export const mapUnlocked = (p: Profile, id: MapId) => { const i = MAPS.findIndex((m) => m.id === id); return i === 0 || p.beaten.includes(MAPS[i - 1].id); };
export const branchPoints = (p: Profile, b: number) => SKILLS.filter((s) => s.branch === b).reduce((a, s) => a + p.skills[s.id], 0);
export const skillOpen = (p: Profile, id: SkillId) => { const s = SKILLS.find((x) => x.id === id)!; return branchPoints(p, s.branch) >= TIER_GATE[s.tier]; };

export function buyGear(p: Profile, id: GearId) {
  const l = p.gear[id], c = gearCost(id, l);
  if (l >= GEAR_MAX || p.cash < c) return false;
  p.cash -= c; p.gear[id]++; return true;
}
export function buySkill(p: Profile, id: SkillId) {
  const s = SKILLS.find((x) => x.id === id)!;
  if (p.sp < 1 || p.skills[id] >= s.max || !skillOpen(p, id)) return false;
  p.sp--; p.skills[id]++; return true;
}
/** Buys the crew member if needed, otherwise toggles whether they ride. */
export function useCrew(p: Profile, id: CrewId): 'hired' | 'on' | 'off' | false {
  const c = CREW.find((x) => x.id === id)!;
  if (!p.crew.includes(id)) {
    if (p.level < c.level || p.cash < c.cost) return false;
    p.cash -= c.cost; p.crew.push(id);
    if (p.riding.length < crewSlots(p.level)) p.riding.push(id);
    return 'hired';
  }
  if (p.riding.includes(id)) { p.riding = p.riding.filter((x) => x !== id); return 'off'; }
  if (p.riding.length >= crewSlots(p.level)) return false;
  p.riding.push(id); return 'on';
}
export function usePaint(p: Profile, id: string) {
  const c = PAINTS.find((x) => x.id === id)!;
  if (!p.paints.includes(id)) { if (p.cash < c.cost) return false; p.cash -= c.cost; p.paints.push(id); }
  p.paint = id; return true;
}

export interface Stats {
  sprint: number; hopZone: number; hopBoost: number; friction: number; drag: number; slopePull: number;
  impact: number; window: number; level: number; pop: number; bounce: number;
  thrust: number; fuel: number; glide: number; fall: number; bag: number; swat: number;
  points: number; quick: number; cash: number; xp: number; hype: number; saves: number; magnet: number;
  bossHp: number; tricks: Map<string, (typeof TRICKS)[number]>;
}
export const trickSlot = (key: TrickKey, mod: TrickMod) => key + mod;

export function deriveStats(p: Profile): Stats {
  const g = p.gear, s = p.skills, on = (c: CrewId) => p.riding.includes(c);
  const showbiz = (1 + p.beaten.length * 0.1) * (1 + p.encore * 0.5);
  return {
    sprint: (8 + g.shoes * 0.9) * (1 + s.laps * 0.06),
    hopZone: 1.4 * (1 + s.getaway * 0.2), hopBoost: 1.22 + s.getaway * 0.04,
    friction: Math.pow(0.88, g.wheels), drag: 1 - s.tuck * 0.08, slopePull: 1 + s.downhill * 0.06,
    impact: (20 + g.frame * 3.2) * (1 + s.knickers * 0.08), window: 1 + s.hands * 0.12, level: s.ear,
    pop: (4.6 + g.springs * 0.5) * (1 + s.chicken * 0.12), bounce: Math.min(0.88, (0.28 + g.springs * 0.05) * (1 + s.chicken * 0.05)),
    thrust: g.rocket ? 10 + g.rocket * 3 : 0, fuel: g.rocket ? (0.9 + g.tank * 0.32) * (on('walt') ? 1.45 : 1) : 0,
    glide: g.umbrella ? (0.7 + g.umbrella * 0.42) * (on('gus') ? 1.5 : 1) : 0, fall: 5.6 - g.umbrella * 0.32,
    bag: 8 * Math.pow(1.72, g.bag) * (on('fury') ? 1.4 : 1), swat: 1 + s.swat * 0.4,
    points: (1 + s.crowd * 0.1) * (on('dot') ? 1.25 : 1), quick: 1 - s.quick * 0.06,
    cash: (1 + s.coupon * 0.12) * showbiz, xp: (1 + s.fan * 0.12) * (1 + p.encore * 0.5), hype: 1 + s.encore * 0.2,
    saves: s.wind + (on('mei') ? 1 : 0), magnet: on('biscuit') ? 6 : 1.5,
    bossHp: Math.pow(3, p.encore) * (p.rematch[p.map] ? 2.5 : 1),
    tricks: new Map(TRICKS.filter((t) => t.level <= p.level).map((t) => [trickSlot(t.key, t.mod), t])),
  };
}

export const jobTarget = (j: Job) => JOBS[j.kind].base + JOBS[j.kind].step * j.tier;
export const jobText = (j: Job) => JOBS[j.kind].text(jobTarget(j));
export const jobReward = (j: Job, p: Profile) => ({
  cash: Math.round((60 * (1 + j.tier) * mapById(p.map).cash) / 5) * 5,
  xp: Math.round(40 * (1 + j.tier) * (1 + p.level * 0.12)),
});

export interface Receipt {
  lines: { label: string; qty: string; amount: number }[];
  cash: number; xp: number; levelsGained: number; newTricks: string[];
  jobs: { text: string; cash: number; xp: number }[];
  record: boolean; bossDown: boolean; unlocked: string | null;
}

export function addXp(p: Profile, xp: number) {
  let gained = 0;
  p.xp += Math.round(xp);
  while (p.level < LEVEL_MAX && p.xp >= xpNeed(p.level)) { p.xp -= xpNeed(p.level); p.level++; p.sp++; gained++; }
  if (p.level >= LEVEL_MAX) p.xp = 0;
  return gained;
}

/** Turns a finished run into money, XP, jobs and unlocks. The only place rewards are granted. */
export function settle(p: Profile, r: RunResult): Receipt {
  const map = mapById(r.map), st = deriveStats(p), k = map.cash * st.cash;
  const lines: Receipt['lines'] = [];
  const line = (label: string, qty: string, amount: number) => { if (amount >= 1) lines.push({ label, qty, amount: Math.round(amount) }); };
  line('Mileage', `${Math.floor(r.dist).toLocaleString('en-US')} m`, r.dist * 0.3 * k);
  line('Altitude', `${Math.floor(r.height)} m`, r.height * 1.2 * k);
  line('Showmanship', `${Math.floor(r.points).toLocaleString('en-US')} pts`, Math.pow(r.points, 0.82) * 0.09 * k);
  line('Loose change', `${r.coins} ×`, r.coins * 1.5 * k);
  line('Birds bothered', `${r.pests} ×`, r.pests * 6 * k);

  const firstKill = r.bossDown && !p.beaten.includes(r.map);
  const wasLocked = MAPS.filter((m) => !mapUnlocked(p, m.id)).map((m) => m.id);
  if (r.bossDown) {
    line(`Boss: ${map.boss.name}`, '1 ×', (firstKill ? 300 : 220) * k);
    if (firstKill) p.beaten.push(r.map);
    p.rematch[r.map] = false;
    delete p.wounds[r.map];
  } else if (r.bossLeft < 1) p.wounds[r.map] = clamp(r.bossLeft, 0.01, 1);
  if (r.finished) {
    const first = !p.finished.includes(r.map);
    line(first ? 'First finish' : 'Finish line', '1 ×', (first ? 300 : 80) * k);
    if (first) p.finished.push(r.map);
  }

  const record = r.dist > (p.best[r.map] ?? 0) && p.runs > 0;
  p.best[r.map] = Math.max(p.best[r.map] ?? 0, Math.floor(r.dist));

  let cash = lines.reduce((a, l) => a + l.amount, 0);
  const depth = MAPS.indexOf(map);
  let xp = (r.dist * 0.22 + Math.pow(r.points, 0.8) * 0.35 + r.perfects * 6) * (1 + depth * 0.35) * st.xp;
  if (r.bossDown) xp += (firstKill ? 350 : 200) * (depth + 1) * st.xp;

  const jobs: Receipt['jobs'] = [];
  p.jobs = p.jobs.map((j) => {
    if (r.stats[JOBS[j.kind].stat] < jobTarget(j)) return j;
    const w = jobReward(j, p);
    jobs.push({ text: jobText(j), ...w });
    cash += w.cash; xp += w.xp;
    const n = p.nextJob++;
    return { kind: n % JOBS.length, tier: Math.floor(n / JOBS.length) };
  });

  const before = p.level;
  p.cash += cash;
  p.runs++;
  const levelsGained = addXp(p, xp);
  const newTricks = TRICKS.filter((t) => t.level > before && t.level <= p.level).map((t) => t.name);
  const opened = MAPS.find((m) => wasLocked.includes(m.id) && mapUnlocked(p, m.id));
  return { lines, cash, xp: Math.round(xp), levelsGained, newTricks, jobs, record, bossDown: r.bossDown, unlocked: opened?.name ?? null };
}

export const canEncore = (p: Profile) => p.beaten.length === MAPS.length;
/** Prestige: keep level, skills, crew and paint. Start the story again, richer and against tougher bosses. */
export function encore(p: Profile) {
  if (!canEncore(p)) return false;
  const fresh = newProfile();
  p.encore++; p.cash = 0; p.gear = fresh.gear; p.beaten = []; p.wounds = {}; p.rematch = {}; p.finished = []; p.map = 'pines';
  return true;
}
