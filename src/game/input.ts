import type { Controls } from '../contracts.ts';
import { clamp, damp, saturate } from '../shared/mathx.ts';
import type { GameUI, InputDevice, NavInput } from '../ui/types.ts';

export const neutral: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
const A = 1, B = 2, X = 4, Y = 8, LB = 16, RB = 32, VIEW = 64, MENU = 128;
const UP = 256, DOWN = 512, LEFT = 1024, RIGHT = 2048, RS = 4096;
const directions: NavInput[] = ['up', 'down', 'left', 'right'];
const directionBits = [UP, DOWN, LEFT, RIGHT];
const driveKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyR', 'KeyH', 'KeyP', 'KeyB']);
const menuKeys: Record<string, NavInput> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Tab: 'down', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Backspace: 'back', KeyQ: 'tabL', KeyE: 'tabR', Escape: 'back', KeyP: 'start',
};
function held(pad: Gamepad, index: number): boolean {
  const button = pad.buttons[index];
  return !!button && (button.pressed || button.value > 0.25);
}
const rawTrigger = (a: number) => a > 0.1 ? clamp((a + 1) / 2, 0, 1) : 0;
export function stickCurve(x: number): number {
  const magnitude = saturate((Math.abs(x) - 0.16) / 0.72);
  return magnitude === 0 ? 0 : Math.sign(x) * magnitude ** 1.35;
}

export interface PadState {
  buttons: number; x: number; y: number; rx: number; ry: number; lt: number; rt: number;
  rested: boolean; way: number;
}
export const padState = (): PadState => ({ buttons: 0, x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0, rested: false, way: 0 });

/** Older Linux Firefox exposes Xbox triggers and the D-pad as axes. */
export function readPad(pad: Gamepad, state: PadState): boolean {
  const standard = pad.mapping === 'standard', axes = pad.axes;
  if (!standard && (axes.length < 8 || pad.buttons.length < 8)) return false;
  let bits = 0;
  for (let i = 0; i < 6; i++) if (held(pad, i)) bits |= 1 << i;
  if (held(pad, standard ? 8 : 6)) bits |= VIEW;
  if (held(pad, standard ? 9 : 7)) bits |= MENU;
  if (held(pad, standard ? 11 : 10)) bits |= RS;
  if (standard) {
    for (let i = 0; i < 4; i++) if (held(pad, 12 + i)) bits |= directionBits[i];
  } else {
    if (axes[6] < -0.5) bits |= LEFT;
    if (axes[6] > 0.5) bits |= RIGHT;
    if (axes[7] < -0.5) bits |= UP;
    if (axes[7] > 0.5) bits |= DOWN;
  }
  const x = axes[0] ?? 0, y = axes[1] ?? 0, push = Math.hypot(x, y);
  state.buttons = bits;
  state.x = x; state.y = y;
  state.rx = axes[standard ? 2 : 3] ?? 0;
  state.ry = axes[standard ? 3 : 4] ?? 0;
  state.lt = standard ? pad.buttons[6]?.value || Number(!!pad.buttons[6]?.pressed) : rawTrigger(axes[2]);
  state.rt = standard ? pad.buttons[7]?.value || Number(!!pad.buttons[7]?.pressed) : rawTrigger(axes[5]);
  state.rested ||= push < 0.3;
  state.way = state.rested && push >= (state.way ? 0.4 : 0.6)
    ? Math.abs(x) > Math.abs(y) ? (x < 0 ? LEFT : RIGHT) : y < 0 ? UP : DOWN
    : 0;
  return true;
}

export function smoothSteering(current: number, target: number, speed: number, dt: number): number {
  const returning = target === 0 || Math.sign(target) !== Math.sign(current);
  return current + (target - current) * damp((returning ? 15 : 10) - Math.min(Math.abs(speed), 48) * (returning ? 0.10 : 0.13), dt);
}

interface InputActions {
  camera(): void;
  reset(): void;
  hud(): void;
  photo(): void;
  fullscreen(): void;
  disconnected(): void;
  /** a button of the controller is pressed while the keys go somewhere else */
  wake(): void;
  skipIntro(): boolean;
  photoOrbit(yaw: number, pitch: number, zoom: number, height: number, tilt: number): void;
}

export class GameInput {
  readonly controls = { ...neutral };
  /** the keys held down, and the page each was pressed on */
  private readonly keys = new Map<string, string>();
  private readonly pads = new Map<number, PadState>();
  private active: Gamepad | null = null;
  private device: InputDevice = 'keyboard';
  private steer = 0;
  private shiftUp = false;
  private shiftDown = false;
  private repeatWay = 0;
  private repeatAt = 0;
  private repeatScreen = '';
  private drag = -1;

  constructor(private readonly ui: GameUI, private readonly actions: InputActions) {
    window.addEventListener('keydown', this.keydown);
    window.addEventListener('keyup', this.keyup);
    window.addEventListener('blur', () => this.clear());
    window.addEventListener('pointerdown', this.pointerdown);
    window.addEventListener('pointermove', this.pointermove);
    window.addEventListener('pointerup', this.pointerup);
    window.addEventListener('pointercancel', this.pointerup);
    window.addEventListener('wheel', this.wheel, { passive: false });
  }

  private use(device: InputDevice): void {
    if (device === this.device) return;
    this.device = device;
    this.shiftUp = this.shiftDown = false;
    this.ui.setDevice(device);
  }

  clear(): void {
    this.keys.clear();
    this.steer = 0;
    this.shiftUp = this.shiftDown = false;
    this.drag = -1;
    this.repeatWay = 0;
  }

  private keydown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || this.ui.typing) return;
    const key = e.code, driving = this.ui.screen === 'drive';
    if (key === 'KeyF') { e.preventDefault(); if (!e.repeat) this.actions.fullscreen(); return; }
    let nav = driving ? key === 'Escape' ? 'start' : undefined : menuKeys[key];
    if (key === 'Tab' && e.shiftKey && nav) nav = 'up';
    const title = this.ui.screen === 'title';
    if (title && nav) nav = 'ok'; // "press any button" means any
    if (!nav && !driveKeys.has(key)) {
      // Tab, and in Firefox a quotation mark or a slash, would take the keys away from the page
      if (menuKeys[key] || e.key.length === 1) e.preventDefault();
      // Enter starts the count-down like any other key
      if (driving) { if (menuKeys[key] && !e.repeat) this.actions.skipIntro(); }
      else if (title && !e.repeat && e.key.length === 1) this.ui.nav('ok', 'keyboard');
      return;
    }
    e.preventDefault();
    // a pedal still held when the results appear is no wish to move through them
    if (e.repeat && (driving || this.keys.get(key) !== this.ui.screen || nav === 'ok' || nav === 'back' || nav === 'start')) return;
    this.use('keyboard');
    this.keys.set(key, this.ui.screen);
    if (driving && this.actions.skipIntro()) return;
    if (!driving || nav === 'start') {
      if (nav) this.ui.nav(nav, 'keyboard');
      return;
    }
    switch (key) {
      case 'KeyQ': case 'KeyZ': this.shiftDown = true; break;
      case 'KeyE': case 'KeyX': this.shiftUp = true; break;
      case 'KeyP': this.actions.photo(); break;
      case 'KeyC': this.actions.camera(); break;
      case 'KeyR': this.actions.reset(); break;
      case 'KeyH': this.actions.hud(); break;
    }
  };
  private keyup = (e: KeyboardEvent): void => { this.keys.delete(e.code); };
  private pointerdown = (e: PointerEvent): void => {
    if (this.ui.screen !== 'photo' || (e.target as Element | null)?.closest('button, input, .col, .foc-prompts')) return;
    this.drag = e.pointerId;
  };
  private pointermove = (e: PointerEvent): void => {
    if (this.ui.screen !== 'photo' || this.drag !== e.pointerId) return;
    if (e.shiftKey) this.actions.photoOrbit(0, 0, 0, e.movementY * -0.025, e.movementX * 0.003);
    else this.actions.photoOrbit(-e.movementX * 0.006, -e.movementY * 0.006, 0, 0, 0);
  };
  private pointerup = (e: PointerEvent): void => { if (this.drag === e.pointerId) this.drag = -1; };
  private wheel = (e: WheelEvent): void => {
    if (this.ui.screen !== 'photo' || (e.target as Element | null)?.closest('.col')) return;
    e.preventDefault();
    this.actions.photoOrbit(0, 0, clamp(e.deltaY, -100, 100) * 0.003, 0, 0);
  };

  poll(now: number, dt: number, canInteract: boolean): void {
    if (this.ui.touch.active && this.device !== 'touch') this.use('touch');
    let list: readonly (Gamepad | null)[];
    try { list = navigator.getGamepads?.() ?? []; } catch { list = []; }
    const activeIndex = this.active?.index;
    this.active = null;
    for (const index of this.pads.keys()) {
      if (!list[index] || list[index]?.connected === false) this.pads.delete(index);
    }
    if (activeIndex !== undefined && !this.pads.has(activeIndex)) {
      this.repeatWay = 0;
      this.shiftUp = this.shiftDown = false;
      if (this.device === 'gamepad') this.actions.disconnected();
    }
    for (let i = 0; i < list.length; i++) {
      const pad = list[i];
      if (!pad || pad.connected === false) continue;
      let state = this.pads.get(pad.index);
      if (!state) { state = padState(); this.pads.set(pad.index, state); }
      const oldBits = state.buttons, oldX = state.x, oldWay = state.way, oldLT = state.lt, oldRT = state.rt;
      if (!readPad(pad, state)) continue;
      if (pad.index === activeIndex) this.active = pad;
      const pressed = state.buttons & ~oldBits;
      const engaged = pressed || (state.way && state.way !== oldWay)
        || (Math.abs(state.x) > 0.2 && Math.abs(state.x - oldX) > 0.04)
        || (state.lt > 0.06 && Math.abs(state.lt - oldLT) > 0.04)
        || (state.rt > 0.06 && Math.abs(state.rt - oldRT) > 0.04);
      if (!canInteract && pressed) this.actions.wake();
      if (canInteract && engaged) { this.active = pad; this.use('gamepad'); }
      if (!canInteract || this.device !== 'gamepad' || this.active?.index !== pad.index) continue;
      this.padActions(state, pressed, now, dt, !!engaged);
    }
  }

  private padActions(state: PadState, pressed: number, now: number, dt: number, engaged: boolean): void {
    const screen = this.ui.screen, way = (state.buttons & (UP | DOWN | LEFT | RIGHT)) || state.way;
    if (screen === 'drive') {
      this.repeatWay = way; this.repeatScreen = screen;
      if (engaged && this.actions.skipIntro()) return;
      if (pressed & MENU) { this.ui.nav('start', 'gamepad'); return; }
      if (pressed & (A | B | LB | RB)) {
        // These also have menu meanings; the driving screen ignores them.
        if (pressed & A) this.ui.nav('ok', 'gamepad');
        if (pressed & B) this.ui.nav('back', 'gamepad');
        if (pressed & LB) this.ui.nav('tabL', 'gamepad');
        if (pressed & RB) this.ui.nav('tabR', 'gamepad');
      }
      if (pressed & X) this.shiftDown = true;
      if (pressed & B) this.shiftUp = true;
      if (pressed & Y) this.actions.camera();
      if (pressed & VIEW) this.actions.reset();
      if (pressed & UP) this.actions.photo();
      return;
    }
    let nav: NavInput | undefined;
    if (screen === 'title') { if (pressed || engaged && Math.max(state.lt, state.rt) > 0.5) this.ui.nav('ok', 'gamepad'); return; }
    if (pressed & A) nav = 'ok';
    else if (pressed & B) nav = 'back';
    else if (pressed & MENU) nav = 'start';
    else if (pressed & LB) nav = 'tabL';
    else if (pressed & RB) nav = 'tabR';
    else if (way && (way !== this.repeatWay || this.repeatScreen === screen && now >= this.repeatAt)) {
      for (let i = 0; i < 4; i++) if (way & directionBits[i]) { nav = directions[i]; break; }
      this.repeatAt = now + (way === this.repeatWay ? 0.11 : 0.36);
      this.repeatScreen = screen;
    }
    this.repeatWay = way;
    if (nav) this.ui.nav(nav, 'gamepad');
    if (screen === 'photo') {
      const x = stickCurve(state.rx), y = stickCurve(state.ry), zoom = state.lt - state.rt;
      if (state.buttons & RS) this.actions.photoOrbit(0, 0, zoom * dt, -y * dt * 4, x * dt);
      else this.actions.photoOrbit(-x * dt * 1.8, -y * dt, zoom * dt, 0, 0);
    }
  }

  get lookBack(): boolean {
    if (this.device === 'keyboard') return this.keys.has('KeyV');
    return this.device === 'gamepad' && !!(this.active && (this.pads.get(this.active.index)!.buttons & LB));
  }

  get horn(): boolean {
    if (this.device === 'touch') return this.ui.touch.active && this.ui.touch.horn;
    if (this.device === 'keyboard') return this.keys.has('KeyB');
    return !!(this.active && (this.pads.get(this.active.index)!.buttons & (RB | RS)));
  }

  step(speed: number, dt: number): Controls {
    const out = this.controls, keys = this.keys;
    if (this.device === 'touch') {
      const touch = this.ui.touch;
      out.steer = touch.active ? touch.steer : 0; out.throttle = touch.active ? touch.throttle : 0;
      out.brake = touch.active ? touch.brake : 0; out.handbrake = touch.active ? touch.handbrake : 0;
    } else if (this.device === 'gamepad') {
      const s = this.active && this.pads.get(this.active.index);
      out.steer = s ? clamp(((s.buttons & RIGHT) ? 1 : 0) - ((s.buttons & LEFT) ? 1 : 0) + stickCurve(s.x), -1, 1) : 0;
      out.throttle = s?.rt ?? 0; out.brake = s?.lt ?? 0; out.handbrake = Number(!!(s && (s.buttons & A)));
    } else {
      const target = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
      this.steer = smoothSteering(this.steer, target, speed, dt);
      out.steer = this.steer;
      out.throttle = Number(keys.has('ArrowUp') || keys.has('KeyW'));
      out.brake = Number(keys.has('ArrowDown') || keys.has('KeyS')); out.handbrake = Number(keys.has('Space'));
    }
    out.shiftUp = this.shiftUp; out.shiftDown = this.shiftDown;
    this.shiftUp = this.shiftDown = false;
    return out;
  }

  rumble(strong: number, weak: number, duration: number): void {
    if (this.device !== 'gamepad') return;
    const pad = this.active as (Gamepad & { hapticActuators?: readonly GamepadHapticActuator[] }) | null;
    const actuator = (pad?.vibrationActuator ?? pad?.hapticActuators?.[0]) as
      (GamepadHapticActuator & { pulse?: (strength: number, duration: number) => Promise<boolean> }) | undefined;
    try {
      if (actuator?.playEffect) void actuator.playEffect('dual-rumble', { duration, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
      else if (actuator?.pulse) void actuator.pulse(Math.max(strong, weak), duration).catch(() => {});
    } catch { /* Haptics are optional. */ }
  }
}
