/** End-to-end checks in a real browser against the dev server. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome', headless: true }), p = await (await browser.newContext({ viewport: { width: 1440, height: 860 } })).newPage(), errors: string[] = [];
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const cb = (f: string) => p.evaluate(`(() => { const cb = window.cb; return ${f}; })()`) as Promise<any>;
await p.goto(process.env.URL ?? 'http://localhost:5188'); await p.waitForFunction(() => 'cb' in window);
// Keyboard-only start, pause, resume.
await p.keyboard.press('Enter'); assert.equal(await cb('cb.mode'), 'run');
await p.keyboard.press('Escape'); assert.equal(await cb('cb.mode'), 'paused'); const t0 = await cb('cb.run.time'); await p.waitForTimeout(200); assert.equal(await cb('cb.run.time'), t0);
await p.keyboard.press('Escape'); assert.equal(await cb('cb.mode'), 'run');
await p.keyboard.press('Escape'); await p.click('[data-act=quit]'); assert.equal(await cb('cb.mode'), 'receipt');
await p.waitForTimeout(900); await p.keyboard.press('b'); assert.equal(await cb('cb.mode'), 'shop');
// Buying, toggling, saving, reloading.
await cb('cb.set(p => { p.cash = 1000; p.sp = 1; })'); await p.click('[data-id=gear]'); await p.click('[data-act=gear][data-id=shoes]'); assert.equal(await cb('cb.p.gear.shoes'), 1); assert.equal(await cb('cb.p.cash'), 960);
await p.click('[data-id=skills]'); await p.click('[data-act=skill][data-id=laps]'); assert.equal(await cb('cb.p.skills.laps'), 1);
await p.click('.shop [data-act=music]'); assert.equal(await cb('cb.p.music'), false);
await p.reload(); await p.waitForFunction(() => 'cb' in window); assert.deepEqual(await cb('[cb.p.gear.shoes, cb.p.cash, cb.p.music]'), [1, 960, false]);
// Final boss kill leads to the ending once, then rematch and prestige.
await cb("cb.set(p => { p.map = 'lunar'; p.beaten = ['pines','pier','freezer','neon','grill']; p.level = 30; for (const k in p.gear) p.gear[k] = 10; p.wounds.lunar = 0.01; })"); await cb('cb.startRun()');
await cb("(() => { const r = cb.run; r.phase = 'air'; r.x = r.terrain.lipX + 1010; r.y = r.terrain.height(r.x) + 60; r.vx = 40; cb.autoplay(0.95); })()");
await p.waitForFunction(() => (window as any).cb.run.bossDown, undefined, { timeout: 25000 }); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/kill.png' });
// Frame cost while a busy scene is on screen.
const cost = await p.evaluate(async () => { const cb = (window as any).cb, look = { paint: 'gold', wheels: 9, rocket: 9, frame: 9, umbrella: 9, bag: 9, riding: ['gus', 'dot', 'walt'] }; const a = performance.now(); for (let i = 0; i < 120; i++) cb.world.draw(cb.run, look, 1 / 60); return (performance.now() - a) / 120; });
await cb('cb.finishRun()'); await p.waitForTimeout(900); await p.screenshot({ path: '.shots/kill-receipt.png' });
await p.click('[data-act=shop]'); assert.equal(await cb('cb.mode'), 'ending'); await p.screenshot({ path: '.shots/ending.png' }); await p.click('[data-act=shop]');
assert.equal(await cb('cb.mode'), 'shop'); await p.click('[data-id=courses]'); await p.click('[data-act=rematch][data-id=pines]'); assert.equal(await cb('cb.p.rematch.pines'), true);
await p.locator('.encore').scrollIntoViewIfNeeded(); await p.screenshot({ path: '.shots/encore.png' }); await p.click('[data-act=encore]'); assert.equal(await cb('cb.p.encore'), 0); await p.click('[data-act=encore]'); assert.deepEqual(await cb('[cb.p.encore, cb.p.beaten.length, cb.p.gear.shoes, cb.p.map]'), [1, 0, 0, 'pines']);
await p.click('[data-id=tricks]'); await p.waitForTimeout(700); await p.locator('.tricks li').nth(9).scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.screenshot({ path: '.shots/sigs.png' });
await browser.close(); assert.deepEqual(errors, []);
console.log(`flow ok, ${cost.toFixed(2)} ms script time per frame`);
