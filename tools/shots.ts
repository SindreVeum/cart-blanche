/** Screenshots against the dev server. Usage: npx vite-node tools/shots.ts [set ...] ; sets: ui, maps, tricks, bosses, small */
import { chromium, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const URL = process.env.URL ?? 'http://localhost:5188', OUT = '.shots';
const sets = process.argv.slice(2).length ? process.argv.slice(2) : ['ui', 'maps'];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors: string[] = [];
const open = async (w = 1440, h = 860, touch = false) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(URL); await p.waitForFunction(() => 'cb' in window); await p.waitForTimeout(500);
  return p;
};
const rich = (p: Page, map: string) => p.evaluate((map) => (window as any).cb.set((q: any) => {
  Object.assign(q, { level: 30, sp: 4, cash: 48250, runs: 20, map, crew: ['biscuit', 'gus', 'dot', 'mei', 'walt', 'fury'], riding: ['biscuit', 'gus', 'dot'], paint: 'ketchup', paints: ['chrome', 'ketchup'], beaten: ['pines', 'pier', 'freezer', 'neon', 'grill'] });
  for (const k in q.gear) q.gear[k] = 6; q.gear.frame = 9; q.gear.bag = 1; q.rematch = { pines: true, pier: true, freezer: true, neon: true, grill: true }; q.skills.laps = 3; q.skills.crowd = 4; q.skills.quick = 2;
}), map);
const shot = (p: Page, n: string) => p.screenshot({ path: `${OUT}/${n}.png` });
/** Advance the sim quickly without rendering, driven by the bot, until `until` holds. */
const skip = (p: Page, until: string) => p.evaluate(async (until) => {
  const cb = (window as any).cb, b = new cb.Bot(0.95, 5), ok = new Function('r', `return ${until}`);
  for (let i = 0; i < 40000 && !ok(cb.run) && cb.run.phase !== 'done' && cb.run.phase !== 'bail'; i++) { cb.run.step(1 / 120, b.think(cb.run)); cb.run.events.length = 0; }
  cb.autoplay(0.95); return `${cb.run.phase} ${cb.run.dist | 0}m`;
}, until);

const jobs: Record<string, () => Promise<void>> = {
  async ui() {
    const p = await open(); await p.waitForTimeout(2500); await shot(p, 'title');
    await p.click('[data-act=start]'); await p.waitForTimeout(700); await shot(p, 'sprint');
    await p.keyboard.down('ArrowRight'); await p.waitForFunction(() => (window as any).cb.run.x > 15.5); await p.keyboard.press('Space'); await p.keyboard.up('ArrowRight');
    await p.waitForFunction(() => (window as any).cb.run.phase === 'air' && (window as any).cb.run.airT > 0.3); await shot(p, 'first-air');
    await p.waitForFunction(() => (window as any).cb.mode === 'receipt', undefined, { timeout: 40000 }); await p.waitForTimeout(1600); await shot(p, 'receipt-first');
    await rich(p, 'pier'); await p.evaluate(() => (window as any).cb.toShop('courses'));
    for (const t of ['courses', 'gear', 'skills', 'crew', 'tricks']) { await p.click(`[data-act=tab][data-id=${t}]`); await p.waitForTimeout(250); await shot(p, 'shop-' + t); }
  },
  async maps() {
    await Promise.all(['pines', 'pier', 'freezer', 'neon', 'grill', 'lunar'].map(async (m) => {
      const p = await open(); await rich(p, m); await p.evaluate(() => (window as any).cb.startRun());
      await skip(p, 'r.dist > 45'); await p.waitForTimeout(700); await shot(p, 'map-' + m);
      await skip(p, 'r.boss && r.boss.t > 1.2'); await p.waitForTimeout(1100); await shot(p, 'boss-' + m); await p.close();
    }));
  },
  async small() {
    const p = await open(844, 390, true); await shot(p, 'm-title'); await p.tap('[data-act=start]'); await p.waitForTimeout(500); await shot(p, 'm-run');
    const q = await open(390, 844, true); await rich(q, 'pines'); await q.evaluate(() => (window as any).cb.toShop('gear')); await q.waitForTimeout(300); await shot(q, 'm-gear');
  },
};
await Promise.all(sets.map((s) => jobs[s]()));
await browser.close();
console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].join('\n') : 'no page errors');
