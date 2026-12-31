/** Plays a whole career with a bot and prints the pacing. Usage: npm run balance -- [skill] [seed] */
import { MAPS, mapById } from '../src/game/content';
import { Bot, botShop } from '../src/game/bot';
import { deriveStats, newProfile, settle } from '../src/game/profile';
import { Run } from '../src/game/run';
import { Terrain } from '../src/game/terrain';

const skill = Number(process.argv[2] ?? 0.6), seed = Number(process.argv[3] ?? 1);
const verbose = !process.argv.includes('--brief');
const p = newProfile(), courses = new Map(MAPS.map((m) => [m.id, new Terrain(m)]));
let total = 0, sinceMap = 0;
for (let n = 1; n <= 400 && p.beaten.length < MAPS.length; n++) {
  const map = mapById(p.map), run = new Run(map, deriveStats(p), courses.get(p.map)!, true, p.wounds[p.map] ?? 1, seed * 1000 + n);
  const bot = new Bot(skill, seed * 77 + n);
  while (run.phase !== 'done' && run.time < 400) run.step(1 / 120, bot.think(run));
  total += run.time + 12; sinceMap++;
  const r = run.result(), rec = settle(p, r), id = map.id;
  if (verbose && (sinceMap <= 3 || n % 4 === 0 || rec.bossDown)) console.log(
    `${String(n).padStart(3)} ${id.padEnd(8)} ${r.dist.toFixed(0).padStart(5)}m h${r.height.toFixed(0).padStart(3)} v${r.stats.speed.toFixed(0).padStart(4)} air${r.stats.air.toFixed(1)} t${run.time.toFixed(0).padStart(3)}s tr${r.stats.tricks} fl${r.stats.flips} pts${r.points.toFixed(0).padStart(6)} $${rec.cash} lv${p.level} boss${(r.bossLeft * 100).toFixed(0)}% ${r.why}`);
  if (rec.bossDown) { console.log(`== ${map.boss.name} beaten: run ${n} (${sinceMap} on this map), ${(total / 60).toFixed(0)} min in, level ${p.level}, gear ${Object.values(p.gear).join('/')}`); sinceMap = 0; }
  botShop(p);
}
console.log(`skill ${skill}: ${p.beaten.length}/6 bosses, ${p.runs} runs, ${(total / 60).toFixed(0)} min, level ${p.level}, cash ${p.cash}`);
