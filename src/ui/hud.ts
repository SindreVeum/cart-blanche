import { clamp, num } from '../core/math';
import type { Profile } from '../game/profile';
import type { Run } from '../game/run';
import type { Action, Input } from '../core/input';
import { ICON } from './art';

/** In-run overlay. Built once per run, then only changed text and widths are written. */
export class Hud {
  private el: Record<string, HTMLElement> = {}; private seen = new Map<string, string>(); private banner = 0;
  constructor(private root: HTMLElement) {}

  start(run: Run, p: Profile) {
    const m = run.map, alive = !p.beaten.includes(m.id) || p.rematch[m.id];
    this.seen.clear();
    this.root.innerHTML = `
      <div class="h-dist"><b data-k="dist">0</b><span>m</span><small data-k="best"></small></div>
      <div class="h-mid">
        <div class="h-course" data-k="course"><i data-k="prog"></i>${alive ? `<em style="left:${(m.boss.at / m.length) * 100}%">BOSS</em>` : ''}</div>
        <div class="h-boss" data-k="boss"><strong>${m.boss.name}</strong><div class="bar"><i data-k="bosshp"></i></div></div>
      </div>
      <div class="h-right"><span data-k="speed">0</span><small>km/h</small><button class="icon" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>
      <div class="h-gauges">
        ${run.st.fuel ? '<label data-k="gfuel">Rocket <kbd>Shift</kbd><div class="bar fuel"><i data-k="fuel"></i></div></label>' : ''}
        ${run.st.glide ? '<label data-k="gglide">Umbrella <kbd>Space</kbd><div class="bar glide"><i data-k="glide"></i></div></label>' : ''}
        <label data-k="ghype">Hype ${p.level >= 10 ? '<kbd>I</kbd>' : ''}<div class="bar hype"><i data-k="hype"></i></div></label>
      </div>
      <div class="h-combo" data-k="combo"><div data-k="moves"></div><b data-k="pot"></b></div>
      <div class="h-hint" data-k="hint"></div>
      <div class="h-alt" data-k="alt"></div>
      <div class="h-banner" data-k="banner"></div>`;
    this.el = {};
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.el[e.dataset.k!] = e));
    this.set('best', p.best[m.id] ? `best ${num(p.best[m.id]!)} m` : m.name);
    this.root.hidden = false;
  }
  hide() { this.root.hidden = true; clearTimeout(this.banner); }
  private set(k: string, v: string) { if (this.seen.get(k) !== v && this.el[k]) { this.seen.set(k, v); this.el[k].textContent = v; } }
  private width(k: string, f: number) { const v = `scaleX(${clamp(f, 0, 1).toFixed(3)})`; if (this.seen.get(k) !== v && this.el[k]) { this.seen.set(k, v); this.el[k].style.transform = v; } }
  private cls(k: string, c: string, on: boolean) { const id = k + '.' + c, v = String(on); if (this.seen.get(id) !== v && this.el[k]) { this.seen.set(id, v); this.el[k].classList.toggle(c, on); } }

  update(run: Run, p: Profile, touch: boolean) {
    this.set('dist', num(run.dist)); this.set('speed', String(Math.round(run.speed * 3.6)));
    this.width('prog', run.dist / run.map.length);
    const b = run.boss, on = !!b && !b.leaving;
    this.cls('boss', 'on', on); this.cls('course', 'off', on);
    if (b) this.width('bosshp', b.hp / b.max);
    this.width('fuel', run.fuel / (run.st.fuel || 1)); this.width('glide', run.glide / (run.st.glide || 1)); this.width('hype', run.hype / 100);
    this.cls('ghype', 'full', run.hype >= 100 && p.level >= 10); this.cls('gfuel', 'low', run.fuel <= 0.01); this.cls('gglide', 'low', run.glide <= 0.01);
    const n = run.moves.length;
    this.cls('combo', 'on', n > 0);
    if (n) { this.set('moves', (n > 4 ? '… ' : '') + run.moves.slice(-4).map((m) => m.name).join(' + ')); this.set('pot', `${num(run.pot)} × ${run.multiplier.toFixed(2).replace(/0$/, '').replace(/\.0$/, '')}`); }
    const alt = run.altitude; this.cls('alt', 'on', alt > 25 && run.phase === 'air'); this.set('alt', `${Math.round(alt)} m up`);
    const h = this.hint(run, p, touch); this.cls('hint', 'on', !!h); if (h) this.set('hint', h);
  }

  /** Teach one thing at a time, and only while it is relevant. */
  private hint(run: Run, p: Profile, touch: boolean): string {
    const T = run.terrain, space = touch ? 'JUMP' : 'Space';
    if (run.phase === 'sprint' && p.runs < 6) {
      if (run.x > T.hopX - 7) return `${space} at the HOP IN line!`;
      return touch ? 'Hold ▶ to push the cart' : 'Hold → to push the cart';
    }
    if (p.runs > 9 || run.phase === 'bail' || run.phase === 'done') return '';
    const b = run.boss;
    if (b && !b.dead && !b.leaving) return b.shots.length ? 'Spin to swat it back!' : b.beam > 0 ? '' : p.runs < 9 ? 'Land tricks to throw groceries at the boss' : '';
    if (run.phase === 'ride' && run.dist === 0 && p.runs < 5) return p.runs < 2 ? '' : `Tap ${space} right at the lip for a bigger launch`;
    if (run.phase === 'air' && run.airT > 0.15) {
      if (p.runs === 0) return run.airT < 1.3 && !run.trick && !run.moves.length ? 'Hold J for a trick, let go before you land' : 'Match the slope with ← →';
      if (p.runs === 1) return 'Tricks: J, K. Spin: ← →. Land flat.';
      if (p.runs < 6 && run.st.glide > 0 && run.vy < -4 && !run.trick) return `Hold ${space} to open the umbrella`;
      if (p.runs < 6 && run.st.fuel > 0 && run.fuel === run.st.fuel) return 'Shift fires the rocket where the cart points';
      if (p.runs < 5 && run.vy < -5) return `Tap ${space} as you touch down to bounce`;
    }
    return '';
  }
  announce(title: string, line: string, tone: 'boss' | 'win' = 'boss', ms = 2600) {
    const e = this.el.banner; if (!e) return;
    e.className = `h-banner on ${tone}`; e.innerHTML = `<strong>${title}</strong><span>${line}</span>`;
    clearTimeout(this.banner); this.banner = window.setTimeout(() => e.classList.remove('on'), ms);
  }
}

/** On-screen controls for touch devices, feeding the same Input as the keyboard. */
export function buildTouch(root: HTMLElement, input: Input) {
  const b = (a: Action, label: string, cls = '', name = label) => `<button class="${cls}" data-a="${a}" aria-label="${name}">${label}</button>`;
  root.innerHTML = `<div class="t-left">${b('up', '▲', 'up', 'Trick up')}${b('left', '◀', 'left', 'Lean back')}${b('right', '▶', 'right', 'Push, lean forward')}${b('down', '▼', 'down', 'Duck')}</div>
    <div class="t-right">${b('J', 'J', 'j')}${b('K', 'K', 'k')}${b('L', 'L', 'l')}${b('I', 'I', 'i', 'Signature trick')}${b('rocket', 'BURN', 'rocket')}${b('space', 'JUMP', 'space')}</div>`;
  root.querySelectorAll<HTMLButtonElement>('button').forEach((el) => {
    const a = el.dataset.a as Action, off = (e: PointerEvent) => { input.up(a, 't' + e.pointerId); el.classList.remove('on'); };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } input.down(a, 't' + e.pointerId); el.classList.add('on'); });
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}
