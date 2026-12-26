/**
 * The controllers: what a browser calls their parts, what those parts do in the game, and how somebody shows the game one
 * that it does not know: a steering wheel, an old joystick, or a browser that has mixed things up.
 */
import { PAD_MOVES, type PadMove, type PadSigns } from '../ui/types.ts';

// what can be held down: one button may mean one thing on the road and another in the menus
export const OK = 1, BACK = 2, HAND = 4, GEAR_UP = 8, GEAR_DOWN = 16, CAMERA = 32, LOOK = 64, HORN = 128, ROAD = 256, MENU = 512;
export const PAGE_L = 1024, PAGE_R = 2048, TILT = 4096, UP = 8192, DOWN = 16384, LEFT = 32768, RIGHT = 65536, BLADE = 131072;
export const WAYS = [UP, DOWN, LEFT, RIGHT];

/** the bits of A B X Y LB RB View Menu and the buttons under the right and the left stick */
const PARTS = [OK | HAND, BACK | GEAR_UP, GEAR_DOWN, CAMERA, LOOK | PAGE_L, HORN | PAGE_R, ROAD, MENU, HORN | TILT, BLADE];
/** where a controller keeps them; the axes of the right stick; the triggers; and its cross: four buttons, two axes, or one axis that goes round */
interface Layout { parts: readonly number[]; rx: number; ry: number; lt: number; rt: number; cross: 'buttons' | 'pair' | 'round' }
const STANDARD: Layout = { parts: [0, 1, 2, 3, 4, 5, 8, 9, 11, 10], rx: 2, ry: 3, lt: 6, rt: 7, cross: 'buttons' };
// browsers that only count what they find. The left stick's button comes right before the right one's in every order. The letters first: by cable, and by radio, where the right stick comes before the triggers
const CABLE: Layout = { parts: [0, 1, 2, 3, 4, 5, 6, 7, 10, 9], rx: 3, ry: 4, lt: 2, rt: 5, cross: 'pair' };
const RADIO: Layout = { parts: [0, 1, 3, 4, 6, 7, 10, 11, 14, 13], rx: 2, ry: 3, lt: 5, rt: 4, cross: 'pair' };
// then cross, circle, square and triangle: Firefox on Windows until the summer of 2026, and old browsers on Linux
const ROUND: Layout = { parts: [1, 2, 0, 3, 4, 5, 8, 9, 11, 10], rx: 2, ry: 5, lt: 3, rt: 4, cross: 'round' };
const PAIR: Layout = { parts: [0, 1, 3, 2, 4, 5, 8, 9, 12, 11], rx: 3, ry: 4, lt: 2, rt: 5, cross: 'pair' };

const SHAPES = /054c|dualsense|dualshock|playstation/i, OLDER = /05c4|09cc|0ba0|0268|dualshock/i, TURNED = /057e|joy-?con|nintendo/i;
const WHEEL = /wheel|racing|\bg(25|27|29|920|923)\b|driving force|\bt(80|128|150|248|300|500|818)\b|fanatec|moza|simagic|simucube/i;
/** what is written on its buttons, as far as its name tells */
export const signsOf = (id: string): PadSigns => SHAPES.test(id) ? OLDER.test(id) ? 'older' : 'shapes' : TURNED.test(id) ? 'turned' : WHEEL.test(id) ? 'plain' : 'letters';
/** its name without the numbers that browsers put before or after it */
export const nameOf = (id: string): string => id.replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').replace(/\s*(\(.*|extended gamepad)$/i, '').trim() || 'Controller';

function layoutOf(pad: Gamepad): Layout | null {
  const axes = pad.axes.length, keys = pad.buttons.length;
  if (pad.mapping === 'standard') return STANDARD;
  if (WHEEL.test(pad.id)) return null; // its pedals rest anywhere: read as a controller, the car would drive off by itself
  if (SHAPES.test(pad.id)) return axes >= 10 ? ROUND : axes === 8 ? PAIR : null;
  return axes !== 8 || keys < 8 ? null : keys >= 15 ? RADIO : CABLE;
}

// ---- a controller somebody has shown to the game

/** where a move was found: a button, or an axis on its way from where it rests to where it was pushed. `spot`: a cross that is one axis and jumps from number to number */
export type Source = { button: number } | { axis: number; rest: number; far: number; spot?: boolean };
export type Taught = Partial<Record<PadMove, Source>>;
export interface OwnPad { taught?: Taught; signs?: PadSigns; wheel?: boolean }

const BITS: Record<PadMove, number> = {
  left: 0, right: 0, go: 0, brake: 0, hand: HAND | OK, back: BACK, up: 0, down: 0, gearUp: GEAR_UP, gearDown: GEAR_DOWN,
  horn: HORN | PAGE_R, look: LOOK | PAGE_L, camera: CAMERA, road: ROAD, menu: MENU,
};

export interface PadState {
  buttons: number; x: number; y: number; rx: number; ry: number; lt: number; rt: number;
  rested: boolean; way: number;
  /** axes that have been moved, one bit each: until then a browser may say 0, and that would be a pedal half-way down */
  moved: number;
  /** some button is held down, whatever it means */
  any: boolean;
}
export const padState = (): PadState => ({ buttons: 0, x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0, rested: false, way: 0, moved: 0, any: false });

const isDown = (button: { readonly pressed: boolean; readonly value: number }): boolean => button.pressed || button.value > 0.5;
function held(pad: Gamepad, index: number): boolean {
  const button = pad.buttons[index];
  return !!button && (button.pressed || button.value > 0.25);
}
/** how far an axis has come from its rest, 0..1; the first bit of a pedal's way does nothing */
function pulled(state: PadState, index: number, value: number | undefined, rest = -1, far = 1, slack = 0.03): number {
  if (value) state.moved |= 1 << index;
  if (!(state.moved & 1 << index)) return 0;
  const pull = ((value ?? rest) - rest) / (far - rest);
  return pull > slack ? Math.min(pull, 1) : 0;
}

/** how strongly a move is made on a controller that has been shown to the game, 0..1 */
function much(pad: Gamepad, state: PadState, taught: Taught, move: PadMove): number {
  const from = taught[move]; if (!from) return 0;
  if ('button' in from) { const b = pad.buttons[from.button]; return b ? b.value || Number(b.pressed) : 0; }
  const value = pad.axes[from.axis];
  return from.spot ? Number(value !== undefined && Math.abs(value - from.far) < 0.12) : pulled(state, from.axis, value, from.rest, from.far, move === 'left' || move === 'right' ? 0 : 0.03);
}
function readTaught(pad: Gamepad, state: PadState, taught: Taught): void {
  let bits = 0;
  for (const move of PAD_MOVES) if (BITS[move] && much(pad, state, taught, move) > 0.5) bits |= BITS[move];
  state.buttons = bits; state.rx = state.ry = 0;
  state.x = much(pad, state, taught, 'right') - much(pad, state, taught, 'left'); state.y = much(pad, state, taught, 'down') - much(pad, state, taught, 'up');
  state.lt = much(pad, state, taught, 'brake'); state.rt = much(pad, state, taught, 'go');
}
/** one way of the right stick where a browser has put it into a trigger's place: 0..1, and 0 before it has been touched */
function misplaced(pad: Gamepad, state: PadState, button: number): number {
  const v = pad.buttons[button]?.value ?? 0; if (v) state.moved |= 1 << 16 + button;
  return state.moved & 1 << 16 + button ? v * 2 - 1 : 0;
}

/**
 * Most browsers sort every controller into the standard layout. Firefox on Linux says it does, but knows only the triggers of a cable:
 * by radio they are called accelerator and brake, come as a seventh and an eighth axis, and the right stick lies where the triggers belong.
 */
function readKnown(pad: Gamepad, state: PadState, layout: Layout): void {
  const axes = pad.axes, standard = layout === STANDARD; let bits = 0;
  for (let i = 0; i < PARTS.length; i++) if (held(pad, layout.parts[i]!)) bits |= PARTS[i]!;
  if (layout.cross === 'buttons') { for (let i = 0; i < 4; i++) if (held(pad, 12 + i)) bits |= WAYS[i]!; }
  else if (layout.cross === 'pair') bits |= (axes[6]! < -0.5 ? LEFT : axes[6]! > 0.5 ? RIGHT : 0) | (axes[7]! < -0.5 ? UP : axes[7]! > 0.5 ? DOWN : 0);
  else if (axes[9]! >= -1.01 && axes[9]! <= 1.01 && axes[9]) { // eight ways from -1 (up) round to 1 (up and left); anything beyond is the middle
    const at = Math.round((axes[9]! + 1) * 3.5);
    bits |= (at === 7 || at <= 1 ? UP : at >= 3 && at <= 5 ? DOWN : 0) | (at >= 1 && at <= 3 ? RIGHT : at >= 5 ? LEFT : 0);
  }
  state.buttons = bits; state.x = axes[0] ?? 0; state.y = axes[1] ?? 0;
  if (standard && axes.length >= 8) {
    state.rx = misplaced(pad, state, 6); state.ry = misplaced(pad, state, 7); state.rt = pulled(state, 6, axes[6]); state.lt = pulled(state, 7, axes[7]);
    return;
  }
  state.rx = axes[layout.rx] ?? 0; state.ry = axes[layout.ry] ?? 0;
  if (standard) { const l = pad.buttons[layout.lt], r = pad.buttons[layout.rt]; state.lt = l?.value || Number(!!l?.pressed); state.rt = r?.value || Number(!!r?.pressed); }
  else { state.lt = pulled(state, layout.lt, axes[layout.lt]); state.rt = pulled(state, layout.rt, axes[layout.rt]); }
}

/** false: the game does not know this one, somebody has to show it (Options, Game, Controller) */
export function readPad(pad: Gamepad, state: PadState, own?: OwnPad): boolean {
  state.any = pad.buttons.some(isDown);
  const layout = own?.taught ? null : layoutOf(pad);
  if (own?.taught) readTaught(pad, state, own.taught); else if (layout) readKnown(pad, state, layout); else return false;
  const { x, y } = state, push = Math.hypot(x, y);
  state.rested ||= push < 0.3;
  state.way = state.rested && push >= (state.way ? 0.4 : 0.6)
    ? Math.abs(x) > Math.abs(y) ? (x < 0 ? LEFT : RIGHT) : y < 0 ? UP : DOWN
    : 0;
  return true;
}

/** is this move being made just now? */
export function making(state: PadState, move: PadMove): boolean {
  switch (move) {
    case 'left': return state.x < -0.3 || !!(state.buttons & LEFT); case 'right': return state.x > 0.3 || !!(state.buttons & RIGHT);
    case 'up': return state.y < -0.5 || !!(state.buttons & UP); case 'down': return state.y > 0.5 || !!(state.buttons & DOWN);
    case 'go': return state.rt > 0.1; case 'brake': return state.lt > 0.1;
    default: return !!(state.buttons & BITS[move]);
  }
}

// ---- how it learns

/** these are only for the menus, so they may lie on a button that does something else on the road */
const INDOORS = new Set<PadMove>(['back', 'up', 'down']), BOTH = new Set<PadMove>(['left', 'right', 'hand', 'menu']);
const clash = (a: PadMove, b: PadMove) => BOTH.has(a) || BOTH.has(b) || INDOORS.has(a) === INDOORS.has(b);
const same = (a: Source, b: Source) => 'button' in a ? 'button' in b && a.button === b.button
  : 'axis' in b && a.axis === b.axis && (a.spot || b.spot ? Math.abs(a.far - b.far) < 0.12 : Math.sign(a.far - a.rest) === Math.sign(b.far - b.rest));

/** seconds: nothing moves; something is meant and no mere touch; nobody pushes a stick as slowly as a wheel is turned */
const CALM = 0.15, MEANT = 0.12, SLOW = 0.1;

/** Watches a controller while somebody makes one move after the other: press or push, and let go. */
export class Teacher {
  readonly taught: Taught = {};
  wheel = false;
  /** the button that was just shown does this already */
  taken: PadMove | null = null;
  private at = 0;
  private was: number[] = [];
  private rest: number[] | null = null;
  /** axes that have said nothing but 0 so far */
  private silent: boolean[] = [];
  /** no buttons at all: one browser reports a stick as two of them, half pressed while nobody touches it */
  private half = new Set<number>();
  /** buttons that somebody rests a finger on for seconds: they count again once they have been up */
  private stuck = new Set<number>();
  private values: number[] = [];
  private quiet = -1; private began = -1; private stirred = -1; private slow = false;
  private found: Source | null = null;

  constructor(id: string) { this.wheel = WHEEL.test(id); }

  /** the move that is wanted now; null: it knows everything */
  get asks(): PadMove | null { return PAD_MOVES[this.at] ?? null; }
  /** it has seen something and waits for it to be let go */
  get heard(): boolean { return !!this.found; }

  skip(): void { this.at++; this.again(); this.taken = null; }

  private again(): void { this.rest = null; this.found = null; this.quiet = this.began = this.stirred = -1; }

  look(pad: { readonly axes: readonly number[]; readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[] }, now: number): void {
    const move = this.asks; if (!move) return;
    const axes = [...pad.axes], was = this.was; this.was = axes;
    for (const i of this.stuck) if (!isDown(pad.buttons[i]!)) this.stuck.delete(i);
    const { half, stuck, values } = this, down = pad.buttons.findIndex((b, i) => isDown(b) && !stuck.has(i) && !half.has(i)), quiet = axes.every((v, i) => Math.abs(v - (was[i] ?? v)) < 0.03), still = down < 0 && quiet;
    if (!this.rest) { // before every move: hands off
      pad.buttons.forEach((b, i) => { if (quiet && b.value > 0.2 && b.value < 0.8 && b.value === values[i]) half.add(i); values[i] = b.value; });
      if (this.quiet < 0) { this.quiet = this.began = now; if (!this.silent.length) this.silent = axes.map(v => v === 0); }
      if (!still) this.quiet = now;
      const long = now - this.began > 3; if (long) pad.buttons.forEach((b, i) => { if (isDown(b)) stuck.add(i); });
      if (long || now - this.quiet >= CALM) { this.rest = axes; this.began = -1; }
      return;
    }
    const rest = this.rest, pedal = move === 'go' || move === 'brake';
    if (this.found) { this.hold(pad, axes, still, now, move); return; }
    axes.forEach((v, i) => {
      // the first word of a pedal nobody had touched comes from close to its end; a cross that is one axis rests beyond 1
      if (this.silent[i] && v) { this.silent[i] = false; if (pedal && Math.abs(v) > 0.5) rest[i] = Math.sign(v); }
      if (v > 1.05) rest[i] = v;
    });
    const far = axes.map((v, i) => Math.abs(v - rest[i]!)), most = far.indexOf(Math.max(...far)), pushed = most >= 0 && far[most]! > 0.3;
    if (most >= 0 && far[most]! > 0.06) { if (this.stirred < 0) this.stirred = now; } else this.stirred = -1;
    if (down < 0 && !pushed) { this.began = -1; return; }
    if (this.began < 0) this.began = now;
    if (now - this.began < MEANT) return;
    // a trigger is often an axis and a button: here it is better that one can pull it a little
    this.found = pushed && (pedal || down < 0 || move === 'left' || move === 'right') ? { axis: most, rest: rest[most]!, far: axes[most]!, ...(rest[most]! > 1.05 && { spot: true }) } : { button: down };
    this.slow = this.stirred >= 0 && this.began - this.stirred > SLOW; this.quiet = now;
  }

  private hold(pad: Parameters<Teacher['look']>[0], axes: number[], still: boolean, now: number, move: PadMove): void {
    const it = this.found!; let free: boolean;
    if ('button' in it) { const b = pad.buttons[it.button]; free = !b || !b.pressed && b.value < 0.2; }
    else {
      const v = axes[it.axis] ?? it.rest; if (v > 1.05 && !it.spot) { it.rest = v; it.spot = true; } // only letting go shows that this one is a cross
      const way = it.far - it.rest, gone = v - it.rest, on = gone * way > 0, pedal = move === 'go' || move === 'brake';
      if (!it.spot && on && Math.abs(gone) > Math.abs(way)) it.far = v;
      if (pedal && !on) it.rest = v; // it had said nothing before, and rests further out than it seemed
      free = Math.abs(gone) < 0.35 * Math.abs(way) || pedal && !on;
    }
    if (!free) { this.quiet = now; return; }
    if (now - this.quiet < (still ? 0.12 : 1)) return;
    const other = PAD_MOVES.find(m => this.taught[m] && clash(m, move) && same(this.taught[m]!, it));
    if (other) { this.taken = other; this.again(); return; }
    if (move === 'left' && 'axis' in it && !it.spot) this.wheel ||= this.slow;
    // a stick goes all the way, even if it was not pushed that far just now
    if ('axis' in it && !it.spot && !this.wheel && Math.abs(it.rest) < 0.2 && Math.abs(it.far) > 0.55) it.far = Math.sign(it.far);
    this.taught[move] = it; this.taken = null; this.at++; this.again();
  }
}

// ---- what is remembered

const KEY = 'foc.v1.pads', SIGNS: readonly PadSigns[] = ['letters', 'shapes', 'older', 'turned', 'plain'];
const count = (n: unknown, most: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < most;
function sane(saved: unknown): OwnPad {
  const from = (saved && typeof saved === 'object' ? saved : {}) as OwnPad, out: OwnPad = {};
  if (SIGNS.includes(from.signs!)) out.signs = from.signs;
  if (typeof from.wheel === 'boolean') out.wheel = from.wheel;
  if (from.taught && typeof from.taught === 'object') {
    const taught: Taught = {};
    for (const move of PAD_MOVES) {
      const it = from.taught[move] as { button?: unknown; axis?: unknown; rest?: unknown; far?: unknown; spot?: unknown } | undefined; if (!it || typeof it !== 'object') continue;
      if (count(it.button, 64)) taught[move] = { button: it.button as number };
      else if (count(it.axis, 16) && Number.isFinite(it.rest) && Number.isFinite(it.far) && Math.abs((it.rest as number) - (it.far as number)) > 0.05) taught[move] = { axis: it.axis as number, rest: it.rest as number, far: it.far as number, ...(it.spot === true && { spot: true }) };
    }
    if (Object.keys(taught).length) out.taught = taught;
  }
  return out;
}

/** what the players have said about their controllers, each under the name the browser gives it */
export class PadBook {
  private all: Record<string, OwnPad> = Object.create(null);
  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem'>) {
    try { for (const [id, own] of Object.entries(JSON.parse(store.getItem(KEY) ?? '{}') ?? {})) this.all[id] = sane(own); } catch { /* Then nobody has said anything. */ }
  }
  of(id: string): OwnPad | undefined { return this.all[id]; }
  change(id: string, edit: OwnPad | null): void {
    if (edit) this.all[id] = { ...this.all[id], ...edit }; else delete this.all[id];
    try { this.store.setItem(KEY, JSON.stringify(this.all)); } catch { /* It holds for today. */ }
  }
}
