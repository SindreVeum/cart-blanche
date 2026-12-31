import { idle, type Controls } from '../game/run';
import type { TrickKey } from '../game/content';

export type Action = 'left' | 'right' | 'up' | 'down' | 'space' | 'rocket' | TrickKey;
const MAP: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'space', ShiftLeft: 'rocket', ShiftRight: 'rocket', KeyE: 'rocket',
  KeyJ: 'J', KeyK: 'K', KeyL: 'L', KeyI: 'I', KeyZ: 'J', KeyX: 'K', KeyC: 'L', KeyV: 'I',
};
const EDGE = new Set<Action>(['space', 'J', 'K', 'L', 'I']);

/** Keyboard and touch both feed one set of held actions plus press edges. */
export class Input {
  private held = new Map<Action, Set<string>>();
  private press: Controls['press'] = new Set();
  enabled = false;
  onKey: (code: string, e: KeyboardEvent) => void = () => {};

  constructor() {
    addEventListener('keydown', (e) => {
      if (!e.repeat) this.onKey(e.code, e);
      const a = MAP[e.code];
      if (!a || !this.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.down(a, e.code);
    });
    addEventListener('keyup', (e) => { const a = MAP[e.code]; if (a) this.up(a, e.code); });
    addEventListener('blur', () => this.clear());
  }
  down(a: Action, source: string) {
    if (!this.held.has(a)) this.held.set(a, new Set());
    this.held.get(a)!.add(source);
    if (EDGE.has(a)) this.press.add(a as 'space' | TrickKey);
  }
  up(a: Action, source: string) { this.held.get(a)?.delete(source); }
  clear() { this.held.clear(); this.press.clear(); }
  private on(a: Action) { return (this.held.get(a)?.size ?? 0) > 0; }

  /** Current intent. Press edges are handed over once and then forgotten. */
  read(): Controls {
    const c = idle();
    c.left = this.on('left'); c.right = this.on('right'); c.up = this.on('up'); c.down = this.on('down'); c.space = this.on('space'); c.rocket = this.on('rocket');
    for (const k of ['J', 'K', 'L', 'I'] as TrickKey[]) c.trick[k] = this.on(k);
    c.press = this.press; this.press = new Set();
    return c;
  }
}
