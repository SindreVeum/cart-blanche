import { clamp, hash } from './core/math';
import { mapById, type MapId } from './game/content';
import type { Run, RunEvent } from './game/run';

/** Everything you hear is synthesised here: short effects, three noise loops and a small step sequencer. */
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface Song { root: number; scale: number[]; chords: number[]; bass: number[]; lead: OscillatorType; bassType: OscillatorType; swing: number; density: number; kick: number[]; snare: number[]; hat: number }
/** Steps are sixteenths. Chords are scale degrees, one per bar; the melody is generated from a seeded two-bar motif. */
const SONGS: Record<MapId | 'shop', Song> = {
  shop: { root: 60, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 3, 4], bass: [0, 6, 8, 14], lead: 'triangle', bassType: 'triangle', swing: 0.22, density: 0.4, kick: [0, 8], snare: [4, 12], hat: 2 },
  pines: { root: 62, scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 3, 0, 4], bass: [0, 3, 6, 8, 11, 14], lead: 'square', bassType: 'triangle', swing: 0.18, density: 0.5, kick: [0, 7, 8], snare: [4, 12], hat: 2 },
  pier: { root: 57, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 4], bass: [0, 4, 8, 12], lead: 'square', bassType: 'sawtooth', swing: 0.1, density: 0.55, kick: [0, 4, 8, 12], snare: [4, 12], hat: 2 },
  freezer: { root: 64, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], bass: [0, 10], lead: 'sine', bassType: 'triangle', swing: 0, density: 0.62, kick: [0, 10], snare: [8], hat: 4 },
  neon: { root: 53, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, 5, 6], bass: [0, 2, 3, 6, 8, 10, 11, 14], lead: 'sawtooth', bassType: 'sawtooth', swing: 0, density: 0.5, kick: [0, 4, 8, 12], snare: [4, 12], hat: 1 },
  grill: { root: 52, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, 4], bass: [0, 2, 4, 6, 8, 10, 12, 14], lead: 'sawtooth', bassType: 'square', swing: 0, density: 0.6, kick: [0, 3, 6, 8, 11], snare: [4, 12, 15], hat: 1 },
  lunar: { root: 55, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 4, 2], bass: [0, 6, 12], lead: 'sine', bassType: 'sine', swing: 0, density: 0.45, kick: [0, 11], snare: [8], hat: 4 },
};

export class Sound {
  private ac: AudioContext | null = null;
  private master!: GainNode; private mus!: GainNode; private fx!: GainNode; private noise!: AudioBuffer; private echo!: DelayNode;
  private loops: Record<'wind' | 'roll' | 'burn', { g: GainNode; f: BiquadFilterNode }> | null = null;
  private song: MapId | 'shop' = 'shop'; private step = 0; private next = 0; private timer = 0; private tense = false;
  music = true; sfx = true;

  /** Browsers only allow audio after a gesture, so this is called from the first key or tap. */
  unlock() {
    if (this.ac) { if (this.ac.state === 'suspended') void this.ac.resume(); return; }
    try { this.ac = new AudioContext(); } catch { return; }
    const a = this.ac, comp = a.createDynamicsCompressor();
    this.master = a.createGain(); this.master.gain.value = 0.8; this.master.connect(comp); comp.connect(a.destination);
    this.mus = a.createGain(); this.fx = a.createGain(); this.mus.connect(this.master); this.fx.connect(this.master);
    this.echo = a.createDelay(1); this.echo.delayTime.value = 0.28; const fb = a.createGain(); fb.gain.value = 0.3; this.echo.connect(fb); fb.connect(this.echo); this.echo.connect(this.mus);
    this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number) => {
      const s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = a.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.fx); s.start(); return { g, f: fl };
    };
    this.loops = { wind: loop('bandpass', 500, 0.8), roll: loop('bandpass', 1400, 1.6), burn: loop('lowpass', 420, 0.5) };
    this.apply();
    this.next = a.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }
  apply() { if (!this.ac) return; const t = this.ac.currentTime; this.mus.gain.setTargetAtTime(this.music ? 0.3 : 0, t, 0.05); this.fx.gain.setTargetAtTime(this.sfx ? 0.75 : 0, t, 0.03); }
  suspend(on: boolean) { if (!this.ac) return; if (on) void this.ac.suspend(); else void this.ac.resume(); }
  play(song: MapId | 'shop') { if (song !== this.song) { this.song = song; this.step = 0; } this.tense = false; }
  dispose() { clearInterval(this.timer); void this.ac?.close(); }

  private tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine', to = f, out: AudioNode = this.fx) {
    const a = this.ac!, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, at); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.02);
  }
  private hiss(at: number, len: number, vol: number, f: number, type: BiquadFilterType = 'highpass', to = f, out: AudioNode = this.fx) {
    const a = this.ac!, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, at); if (to !== f) fl.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(at, Math.random()); s.stop(at + len + 0.02);
  }

  private schedule() {
    const a = this.ac!; if (a.state !== 'running') return;
    if (this.next < a.currentTime - 0.3) this.next = a.currentTime + 0.05;
    const s = SONGS[this.song], bpm = (this.song === 'shop' ? 104 : mapById(this.song).bpm) * (this.tense ? 1.12 : 1), dur = 60 / bpm / 4;
    while (this.next < a.currentTime + 0.14) {
      const i = this.step % 16, bar = Math.floor(this.step / 16), at = this.next + (i % 2 ? dur * s.swing : 0);
      if (this.music) this.beat(s, i, bar, at, dur);
      this.next += dur; this.step++;
    }
  }
  private beat(s: Song, i: number, bar: number, at: number, dur: number) {
    const m = this.mus, chord = s.chords[bar % s.chords.length];
    const deg = (n: number) => s.root + s.scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
    if (s.kick.includes(i) || (this.tense && i % 4 === 0)) this.tone(130, at, 0.16, 0.8, 'sine', 42, m);
    if (s.snare.includes(i)) { this.hiss(at, 0.13, 0.34, 1700, 'highpass', 1700, m); this.tone(210, at, 0.09, 0.22, 'triangle', 130, m); }
    if (i % s.hat === 0) this.hiss(at, i % 4 === 2 ? 0.07 : 0.025, 0.12, 8000, 'highpass', 8000, m);
    if (s.bass.includes(i)) this.tone(hz(deg(chord + (i === 14 || i === 11 ? 4 : 0)) - 24), at, dur * 1.8, s.bassType === 'sawtooth' || s.bassType === 'square' ? 0.2 : 0.46, s.bassType, undefined, m);
    if (i === 0 || i === 6) for (const o of [0, 2, 4]) this.tone(hz(deg(chord + o)), at, dur * (i ? 3 : 5), 0.055, 'triangle', undefined, m);
    // Two-bar motif, varied every fourth repeat, resting on chord tones for the strong beats.
    const salt = s.root * 7 + (Math.floor(bar / 2) % 4 === 3 ? 1 : 0), k = i + (bar % 2) * 16;
    if (bar % 8 >= 2 && hash(k, salt) < s.density * (i % 2 ? 0.55 : 1)) {
      const n = i % 4 === 0 ? [0, 2, 4, 7][Math.floor(hash(k, salt + 2) * 4)] : Math.floor(hash(k, salt + 3) * 8), f = hz(deg(chord + n) + 12), vol = s.lead === 'sine' || s.lead === 'triangle' ? 0.2 : 0.065;
      this.tone(f, at, dur * (1.2 + hash(k, 5) * 1.6), vol, s.lead, undefined, m); this.tone(f, at, dur, vol * 0.4, 'sine', undefined, this.echo);
    }
  }

  /** Continuous sounds that follow the cart. Pass null to silence them. */
  follow(run: Run | null) {
    if (!this.ac || !this.loops) return;
    const t = this.ac.currentTime, set = (k: 'wind' | 'roll' | 'burn', v: number, f?: number) => { this.loops![k].g.gain.setTargetAtTime(v, t, 0.06); if (f) this.loops![k].f.frequency.setTargetAtTime(f, t, 0.08); };
    if (!run || run.phase === 'done') { set('wind', 0); set('roll', 0); set('burn', 0); return; }
    const v = run.speed, ground = run.phase === 'ride' || run.phase === 'sprint';
    set('wind', run.phase === 'air' ? clamp(v / 90, 0, 0.42) : clamp(v / 260, 0, 0.12), 300 + v * 16);
    set('roll', ground ? clamp(run.s / 60, 0, 0.3) * (0.7 + Math.random() * 0.6) : 0, run.surface === 'rail' ? 3600 : 800 + v * 26);
    set('burn', run.burning ? 0.75 : 0, 300 + run.st.thrust * 12);
    this.tense = !!run.boss && !run.boss.dead && !run.boss.leaving;
  }

  private last = 0; private coinRun = 0;
  on(e: RunEvent) {
    if (!this.ac || !this.sfx) return;
    const t = this.ac.currentTime, T = (f: number, len: number, vol: number, type?: OscillatorType, to?: number, d = 0) => this.tone(f, t + d, len, vol, type, to), N = (len: number, vol: number, f: number, type?: BiquadFilterType, to?: number, d = 0) => this.hiss(t + d, len, vol, f, type, to);
    switch (e.t) {
      case 'step': N(0.05, 0.16, 900, 'bandpass'); break;
      case 'hop': T(220, 0.14, 0.25, 'triangle', 480); N(0.12, 0.25, 2600, 'bandpass'); if (e.perfect) { T(784, 0.12, 0.18, 'square', 784, 0.08); T(1175, 0.2, 0.18, 'square', 1175, 0.16); } break;
      case 'pop': T(190, 0.2, 0.35, 'triangle', 620); if (e.lip) T(990, 0.14, 0.16, 'square', 1320, 0.06); break;
      case 'trickStart': N(0.16, 0.2, 700, 'bandpass', 2400); break;
      case 'trick': if (e.def.sig) [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, 0.3, 0.16, 'square', f, i * 0.07)); else { T(660, 0.09, 0.16, 'square'); T(990, 0.14, 0.16, 'square', 990, 0.07); } break;
      case 'flip': N(0.22, 0.24, 500, 'bandpass', 1900); T(440 + e.n * 60, 0.12, 0.14, 'square', 660 + e.n * 90); break;
      case 'land': N(0.12, clamp(0.12 + e.impact * 0.03, 0, 0.7), 420, 'lowpass'); T(120, 0.14, clamp(e.impact * 0.04, 0.1, 0.6), 'sine', 48); if (e.grade === 'perfect') { T(880, 0.1, 0.15, 'triangle'); T(1319, 0.22, 0.17, 'triangle', 1319, 0.08); } if (e.bank > 0) this.register(0.1); break;
      case 'bounce': case 'tramp': T(140, 0.34, 0.45, 'sine', 560); T(280, 0.3, 0.18, 'triangle', 880, 0.03); break;
      case 'bail': N(0.5, 0.6, 1800, 'bandpass', 260); T(420, 0.6, 0.28, 'sawtooth', 70); for (let i = 0; i < 5; i++) T(1500 + Math.random() * 1700, 0.12, 0.1, 'square', 900, 0.05 + i * 0.07); break;
      case 'saved': T(392, 0.1, 0.2, 'square'); T(784, 0.25, 0.2, 'square', 784, 0.09); break;
      case 'thud': if (t - this.last > 0.09) { this.last = t; T(110, 0.13, clamp(e.v * 0.05, 0.1, 0.5), 'sine', 45); N(0.08, 0.22, 600, 'lowpass'); } break;
      case 'splash': N(0.6, 0.5, 2400, 'bandpass', 500); break;
      case 'coin': this.coinRun = t - this.last < 0.5 ? Math.min(12, this.coinRun + 1) : 0; this.last = t; T(988 * Math.pow(2, this.coinRun / 24), 0.06, 0.13, 'square'); T(1319 * Math.pow(2, this.coinRun / 24), 0.16, 0.13, 'square', undefined, 0.05); break;
      case 'fuel': T(330, 0.25, 0.2, 'triangle', 990); break;
      case 'balloon': N(0.07, 0.5, 1500); T(500, 0.12, 0.2, 'triangle', 900); break;
      case 'pest': T(e.swat ? 900 : 300, 0.16, 0.2, 'sawtooth', e.swat ? 1500 : 130); N(0.08, 0.3, 1200, 'bandpass'); break;
      case 'bossIn': T(98, 0.9, 0.35, 'sawtooth', 92); T(147, 0.9, 0.25, 'sawtooth', 139); T(104, 1.1, 0.35, 'sawtooth', 60, 0.5); break;
      case 'charge': T(e.kind === 'beam' ? 1400 : 300, 0.35, 0.12, 'square', e.kind === 'beam' ? 1900 : 620); break;
      case 'fire': if (e.kind === 'beam') { T(1800, 0.3, 0.22, 'sawtooth', 200); N(0.25, 0.25, 3000); } else N(0.16, 0.26, 900, 'bandpass', 2600); break;
      case 'bossHit': N(0.09, 0.4, 900, 'bandpass'); T(e.swat ? 330 : 240, 0.1, 0.25, 'square', 110); break;
      case 'swat': T(700, 0.08, 0.2, 'square', 1400); break;
      case 'ducked': N(0.18, 0.3, 3200, 'bandpass', 900); break;
      case 'hurt': T(260, 0.25, 0.32, 'sawtooth', 90); N(0.12, 0.35, 700, 'lowpass'); break;
      case 'bossDown': for (let i = 0; i < 6; i++) { N(0.4, 0.45, 900, 'lowpass', 120, i * 0.13); T(160 - i * 14, 0.3, 0.3, 'sine', 40, i * 0.13); } [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => T(f, 0.24, 0.16, 'square', f, 0.8 + i * 0.1)); break;
      case 'finish': [784, 988, 1175, 1568].forEach((f, i) => T(f, 0.3, 0.17, 'square', f, i * 0.1)); break;
      case 'hypeFull': [659, 831, 988, 1319].forEach((f, i) => T(f, 0.14, 0.13, 'triangle', f, i * 0.05)); break;
    }
  }
  private register(d = 0) { const t = this.ac!.currentTime + d; this.hiss(t, 0.05, 0.2, 4000); this.tone(1760, t + 0.05, 0.3, 0.1, 'triangle'); this.tone(2217, t + 0.05, 0.3, 0.07, 'triangle'); }
  ui(kind: 'tap' | 'buy' | 'no' | 'level' | 'print') {
    if (!this.ac || !this.sfx) return;
    const t = this.ac.currentTime;
    if (kind === 'tap') this.tone(520, t, 0.05, 0.13, 'square', 680);
    else if (kind === 'buy') this.register();
    else if (kind === 'no') { this.tone(170, t, 0.1, 0.18, 'square'); this.tone(140, t + 0.09, 0.14, 0.18, 'square'); }
    else if (kind === 'print') this.hiss(t, 0.05, 0.14, 2400, 'bandpass');
    else [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.09, 0.22, 0.15, 'square'));
  }
}
