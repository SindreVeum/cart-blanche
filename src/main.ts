import '@fontsource/bowlby-one/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/martian-mono/400.css';
import '@fontsource/martian-mono/700.css';
import './ui/style.css';
import { Sound } from './audio';
import { Input } from './core/input';
import { mapById, type CrewId, type GearId, type MapId, type SkillId } from './game/content';
import { Bot } from './game/bot';
import { buyGear, buySkill, deriveStats, encore, loadProfile, mapUnlocked, newProfile, saveProfile, settle, useCrew, usePaint, type Profile } from './game/profile';
import { Run } from './game/run';
import { Terrain } from './game/terrain';
import { World } from './render/world';
import { lookOf, paintArt } from './ui/art';
import { Hud, buildTouch } from './ui/hud';
import * as screens from './ui/screens';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game'), ui = $('ui'), touchEl = $('touch'), live = $('live');
const world = new World(canvas, canvas.getContext('2d', { alpha: false })!), input = new Input(), sound = new Sound(), hud = new Hud($('hud'));

type Mode = 'title' | 'shop' | 'run' | 'paused' | 'receipt' | 'ending';
const STEP = 1 / 120;
const isTouch = matchMedia('(pointer: coarse)').matches;
const courses = new Map<MapId, Terrain>();
const course = (id: MapId) => { if (!courses.has(id)) courses.set(id, new Terrain(mapById(id))); return courses.get(id)!; };

let p: Profile = loadProfile(), mode: Mode = 'title', tab: screens.Tab = 'courses';
let run: Run, bot: Bot | null = null, acc = 0, slow = 1, slowFor = 0, since = 0, endWait = 0, showEnding = false, sure = false;
if (matchMedia('(prefers-reduced-motion: reduce)').matches && !p.runs) p.calm = true;

function applySettings() { sound.music = p.music; sound.sfx = p.sfx; sound.apply(); world.calm = p.calm; document.documentElement.classList.toggle('calm', p.calm); }

function setMode(m: Mode) {
  mode = m; since = 0; ui.dataset.mode = m; input.enabled = m === 'run'; input.clear();
  touchEl.hidden = !(isTouch && m === 'run');
  if (m !== 'run' && m !== 'paused') hud.hide();
}
function show(html: string, focus = true) { ui.innerHTML = html; paintArt(ui, p, 0); if (focus) ui.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true }); }

/** Title-screen demo: a bot with borrowed gear plays the current course. */
function demo() {
  const d = newProfile(); d.level = 20; d.gear = { shoes: 4, wheels: 5, frame: 9, springs: 5, rocket: 4, tank: 4, umbrella: 4, bag: 5 }; d.riding = ['biscuit', 'gus']; d.map = p.map;
  run = new Run(mapById(p.map), deriveStats(d), course(p.map), false, 1, Date.now() & 0xffff); bot = new Bot(0.85, Date.now() & 0xffff); world.reset();
}
function toTitle() { setMode('title'); demo(); sound.play('shop'); show(screens.title(p)); }
function toShop(t = tab) { tab = t; setMode('shop'); sound.play('shop'); show(screens.shop(p, tab)); }
function rerenderShop() {
  const f = document.activeElement as HTMLElement | null, key = f?.dataset.act ? `[data-act="${f.dataset.act}"]${f.dataset.id ? `[data-id="${f.dataset.id}"]` : ''}` : '', y = ui.querySelector('.page')?.scrollTop ?? 0;
  show(screens.shop(p, tab), false);
  const page = ui.querySelector('.page'); if (page) page.scrollTop = y;
  const again = ui.querySelector('[data-act=encore]'); if (again && sure) again.textContent = 'Sure? Gear and cash go';
  if (key) ui.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
}
function startRun() {
  const m = mapById(p.map);
  bot = null; run = new Run(m, deriveStats(p), course(m.id), !p.beaten.includes(m.id) || !!p.rematch[m.id], p.wounds[m.id] ?? 1, Date.now() & 0xffffff);
  world.reset(); acc = 0; slowFor = 0; endWait = 0;
  ui.innerHTML = ''; setMode('run'); hud.start(run, p); sound.play(m.id);
}
function finishRun() {
  const r = run.result(), before = p.beaten.length, rec = settle(p, r);
  saveProfile(p); showEnding = before === 5 && p.beaten.length === 6;
  setMode('receipt'); sound.play('shop'); show(screens.receipt(p, r, rec), false);
  live.textContent = `${Math.floor(r.dist)} metres. ${r.why}.`;
  const n = ui.querySelectorAll('.r-line').length; if (!p.calm) for (let i = 0; i < n; i++) setTimeout(() => mode === 'receipt' && sound.ui('print'), 90 + i * 55);
  if (rec.levelsGained) setTimeout(() => sound.ui('level'), 300 + n * 55);
}
function pause() { if (mode !== 'run') return; setMode('paused'); sound.follow(null); show(screens.paused(p)); }
function resume() { ui.innerHTML = ''; setMode('run'); }

const leave = (next: () => void) => () => { if (showEnding) { showEnding = false; setMode('ending'); show(screens.ending); } else next(); };
const ACT: Record<string, (id: string) => void> = {
  start: () => startRun(), go: () => startRun(), again: leave(startRun), shop: leave(() => toShop()), title: () => toTitle(),
  tab: (id) => { tab = id as screens.Tab; rerenderShop(); ui.querySelector('.page')!.scrollTop = 0; },
  pause: () => pause(), resume: () => resume(), restart: () => startRun(),
  quit: () => { ui.innerHTML = ''; run.why = 'Went home early'; finishRun(); },
  music: () => { p.music = !p.music; }, sfx: () => { p.sfx = !p.sfx; }, calm: () => { p.calm = !p.calm; },
  map: (id) => { if (mapUnlocked(p, id as MapId)) p.map = id as MapId; },
  rematch: (id) => { p.rematch[id as MapId] = true; p.map = id as MapId; },
  gear: (id) => buyOr(buyGear(p, id as GearId)), skill: (id) => buyOr(buySkill(p, id as SkillId)), crew: (id) => buyOr(!!useCrew(p, id as CrewId)), paint: (id) => buyOr(usePaint(p, id)),
  // Selling every upgrade takes a second, deliberate press.
  encore: () => { if (sure) { encore(p); sure = false; } else sure = true; },
};
const buyOr = (ok: boolean) => sound.ui(ok ? 'buy' : 'no');
const QUIET = new Set(['gear', 'skill', 'crew', 'paint']);

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!b || (b as HTMLButtonElement).disabled) return;
  sound.unlock(); applySettings();
  const a = b.dataset.act!; if (!QUIET.has(a)) sound.ui('tap');
  if (a !== 'encore') sure = false;
  const was = mode; ACT[a]?.(b.dataset.id ?? '');
  applySettings(); saveProfile(p);
  if (mode !== was) return;
  if (mode === 'shop' && a !== 'tab') rerenderShop();
  else if (['music', 'sfx', 'calm'].includes(a)) ui.querySelectorAll<HTMLElement>(`[data-act="${a}"]`).forEach((x) => x.setAttribute('aria-pressed', String(p[a as 'music'])));
});
addEventListener('pointerdown', () => { sound.unlock(); applySettings(); }, { passive: true });
input.onKey = (code, e) => {
  sound.unlock(); applySettings();
  if (mode === 'run') { if (code === 'Escape' || code === 'KeyP') pause(); else if (code === 'KeyR') startRun(); return; }
  if (mode === 'paused') { if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); resume(); } else if (code === 'KeyR') startRun(); return; }
  // Guard against keys still being mashed from the run that just ended.
  if (mode === 'receipt' && since > 0.7) { if (code === 'Enter' || code === 'Space' || code === 'KeyR') { e.preventDefault(); ACT.again(''); } else if (code === 'KeyB' || code === 'Escape') ACT.shop(''); }
  if (mode === 'shop' && code === 'Escape') toTitle();
};
addEventListener('blur', () => pause());
document.addEventListener('visibilitychange', () => { sound.suspend(document.hidden); if (document.hidden) pause(); });
addEventListener('resize', () => { world.resize(); if (mode !== 'run') paintArt(ui, p, 0); });

function drain(quiet: boolean) {
  for (const e of run.events) {
    world.on(e, run);
    if (quiet) continue;
    sound.on(e);
    const b = run.map.boss;
    if (e.t === 'bossIn') hud.announce(b.name, `“${b.intro}”`);
    else if (e.t === 'bossDown') { hud.announce(`${b.name} defeated`, `“${b.defeat}”`, 'win', 3200); slowFor = 1.1; slow = 0.28; }
    else if (e.t === 'bail' && run.boss?.leaving) hud.announce(b.name, `“${b.taunt}”`);
    else if (e.t === 'finish') hud.announce('Checkout reached', 'The whole course, end to end.', 'win');
    else if (e.t === 'trickStart' && e.def.sig) { slowFor = 0.5; slow = 0.45; }
    else if (e.t === 'land' && e.grade === 'perfect' && e.moves > 2) { slowFor = 0.12; slow = 0.35; }
    else if (e.t === 'bail') { slowFor = 0.35; slow = 0.4; }
  }
  run.events.length = 0;
}

let last = performance.now(), artAt = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; since += dt;
  const playing = mode === 'run', demoing = mode === 'title';
  if (mode === 'shop') {
    if (now - artAt > 50 && !p.calm) { artAt = now; paintArt(ui, p, now / 1000, tab === 'gear' ? 'cart' : tab === 'tricks' ? 'trick' : tab === 'crew' ? 'crew' : 'none'); }
    return;
  }
  let step = 0;
  if (playing || demoing) {
    if (slowFor > 0) slowFor -= dt;
    step = dt * (slowFor > 0 && playing && !p.calm ? slow : 1);
    acc += step;
    while (acc >= STEP) { acc -= STEP; run.step(STEP, bot ? bot.think(run) : input.read()); }
    drain(demoing);
    if (demoing && run.phase === 'done') demo();
    if (playing) { hud.update(run, p, isTouch); sound.follow(run); if (run.phase === 'done' && (endWait += dt) > 0.5) { sound.follow(null); finishRun(); } }
  } else if (mode === 'receipt') step = dt;
  world.draw(run, demoing ? { ...lookOf(p), rocket: 5, umbrella: 6, wheels: 5, riding: ['biscuit', 'gus'] } : lookOf(p), step, { shiftX: demoing && innerWidth > 800 ? 0.74 : 0.5 });
}

buildTouch(touchEl, input); world.resize(); applySettings(); toTitle();
void document.fonts.load('40px "Bowlby One"').then(() => paintArt(ui, p, 0));
requestAnimationFrame(frame);

// Test and debugging hook, development builds only.
if (import.meta.env.DEV) Object.assign(window, { cb: { Bot, get run() { return run; }, get p() { return p; }, get mode() { return mode; }, set: (f: (p: Profile) => void) => { f(p); saveProfile(p); }, toShop, startRun, finishRun, autoplay: (s = 0.9) => { bot = new Bot(s, 7); }, world } });
