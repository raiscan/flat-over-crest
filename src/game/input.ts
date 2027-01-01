import type { Controls } from '../contracts.ts';
import { clamp, damp, saturate } from '../shared/mathx.ts';
import type { GameUI, InputDevice, NavInput, PadHost, PadSigns, PadView } from '../ui/types.ts';
import { BACK, BLADE, CAMERA, GEAR_DOWN, GEAR_UP, HAND, HORN, LEFT, LOOK, MENU, OK, type OwnPad, PAGE_L, PAGE_R, PadBook, type PadState, RIGHT, ROAD, TILT, Teacher, UP, WAYS, making, nameOf, padState, readPad, signsOf } from './pads.ts';

export const neutral: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
const directions: NavInput[] = ['up', 'down', 'left', 'right'], ANY_WAY = WAYS.reduce((a, b) => a | b);
/** the way that its cross or its stick points to */
const wayOf = (state: PadState): number => (state.buttons & ANY_WAY) || state.way;
const driveKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyR', 'KeyH', 'KeyP', 'KeyB', 'KeyL']);
const menuKeys: Record<string, NavInput> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Tab: 'down', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Backspace: 'back', KeyQ: 'tabL', KeyE: 'tabR', Escape: 'back', KeyP: 'start',
};
export function stickCurve(x: number): number {
  const magnitude = saturate((Math.abs(x) - 0.16) / 0.72);
  return magnitude === 0 ? 0 : Math.sign(x) * magnitude ** 1.35;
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
  /** somebody presses a button on a controller that the game cannot read */
  stranger(): void;
  skipIntro(): boolean;
  readonly skipOpening?: () => void;
  photoOrbit(yaw: number, pitch: number, zoom: number, height: number, tilt: number): void;
}

/** a controller that is plugged in */
interface Hand { id: string; held: boolean[]; state: PadState; known: boolean; own?: OwnPad; signs: PadSigns; /** the right stick: seconds in the middle, seconds it may still turn the view, whether it has moved and whether it has ever rested in the middle */ calm: number; trust: number; heard: boolean; centred: boolean }

export class GameInput {
  readonly controls = { ...neutral };
  private truck = false;
  /** the keys held down, and the page each was pressed on */
  private readonly keys = new Map<string, string>();
  private readonly pads = new Map<number, Hand>();
  private active: Gamepad | null = null;
  /** the one that was touched last, even if the game cannot read it: the page about the controller shows this one */
  private latest: Gamepad | null = null;
  /** the browser keeps controllers from this page */
  private barred = false;
  private teacher: Teacher | null = null;
  private readonly met = new Set<string>();
  private device: InputDevice = 'keyboard';
  private steer = 0;
  private shiftUp = false;
  private shiftDown = false;
  /** the aero button was pressed since the last step, however short */ private aero = false;
  private hornTap = false;
  private repeatWay = 0;
  /** so long, in seconds, the direction has yet to be SEEN held before it counts again. The picture stands still while a car is unpacked, and what the thumb did meanwhile nobody knows */
  private repeatIn = 0; private keyAt = 0;
  private repeatScreen = '';
  private drag = -1;

  constructor(private readonly ui: GameUI, private readonly actions: InputActions, private readonly book: PadBook) {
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
    this.ui.setDevice(device, device === 'gamepad' && this.active ? this.pads.get(this.active.index)?.signs : undefined); // always: the pages may have been listening to the mouse meanwhile
    if (device === this.device) return;
    this.device = device;
    this.shiftUp = this.shiftDown = false;
  }

  clear(): void {
    this.keys.clear();
    this.steer = 0;
    this.shiftUp = this.shiftDown = this.aero = this.hornTap = false;
    this.drag = -1;
    this.repeatWay = 0;
  }

  /** The bars point ahead again. Whatever is held down stays held. */
  straighten(): void { this.steer = 0; }

  private keydown = (e: KeyboardEvent): void => {
    const skip = this.actions.skipOpening;
    if (skip) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) skip(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || this.ui.typing) return;
    const key = e.code, driving = this.ui.screen === 'drive';
    if (key === 'KeyF') { e.preventDefault(); if (!e.repeat) this.actions.fullscreen(); return; }
    let nav = driving ? key === 'Escape' ? 'start' : undefined : menuKeys[key];
    if (key === 'KeyY' && !e.repeat && (this.ui.screen === 'stages' || this.ui.screen === 'tracks' || this.ui.screen === 'lobby')) nav = 'way';
    if (key === 'Tab' && e.shiftKey && nav) nav = 'up';
    const title = this.ui.screen === 'title';
    if (title && nav) nav = 'ok'; // "press any button" means any
    if (!nav && !driveKeys.has(key) && !(driving && this.truck && (key === 'KeyJ' || key === 'KeyK'))) {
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
    // keys that were counted while the picture stood still come all at once afterwards: they are not meant any more. And no key runs faster than the stick
    const at = performance.now(); if (e.repeat && (at - e.timeStamp > 100 || at - this.keyAt < 105)) return; this.keyAt = at;
    this.use('keyboard');
    this.keys.set(key, this.ui.screen);
    if ((this.ui.screen === 'hillScore' || this.ui.screen === 'slip') && key === 'KeyR') { this.actions.reset(); return; }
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
      case 'KeyB': this.hornTap = true; break;
      case 'KeyL': this.aero = true; break;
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
    const skip = this.actions.skipOpening;
    if (this.ui.touch.active && this.device !== 'touch') this.use('touch');
    let list: readonly (Gamepad | null)[] = [];
    // a page inside another page may be forbidden to ask, and some browsers know no controllers on a page that comes without https
    this.barred = typeof navigator.getGamepads !== 'function';
    try { if (!this.barred) list = navigator.getGamepads(); } catch { this.barred = true; }
    const activeIndex = this.active?.index, latestIndex = this.latest?.index;
    this.active = this.latest = null;
    for (const [index, { id }] of this.pads) {
      const pad = list[index]; if (pad && pad.connected !== false && pad.id === id) continue;
      this.pads.delete(index); if (index === latestIndex) this.teacher = null;
    }
    if (activeIndex !== undefined && !this.pads.has(activeIndex)) {
      this.repeatWay = 0;
      this.shiftUp = this.shiftDown = false;
      if (this.device === 'gamepad') this.actions.disconnected();
    }
    for (let i = 0; i < list.length; i++) {
      const pad = list[i];
      if (!pad || pad.connected === false) continue;
      let hand = this.pads.get(pad.index); const fresh = !hand;
      if (!hand) { hand = { id: pad.id, held: [], state: padState(), known: false, signs: 'letters', calm: 0, trust: 0, heard: false, centred: false }; this.pads.set(pad.index, hand); this.recall(hand); }
      const { state } = hand, oldBits = state.buttons, oldX = state.x, oldRX = state.rx, oldWay = state.way, oldLT = state.lt, oldRT = state.rt, wasDown = state.any;
      if (!this.latest || pad.index === latestIndex) this.latest = pad;
      if (this.teacher && pad.index === latestIndex) { // whatever it does now is a lesson
        this.latest = pad; if (canInteract) this.learn(hand, pad, now); continue;
      }
      hand.known = readPad(pad, state, hand.own); this.rely(hand, dt);
      if (state.any && !wasDown && !this.teacher) this.latest = pad;
      // A held button may have started the opening. Count a fresh press even on an unmapped pad.
      let hit = false;
      for (let j = 0; j < pad.buttons.length; j++) {
        const b = pad.buttons[j], down = b.pressed || b.value > .5;
        if (down && !hand.held[j]) hit = true;
        hand.held[j] = down;
      }
      if (skip) {
        if (hit) skip();
        if (pad.index === activeIndex || hit) { this.active = pad; this.repeatWay = wayOf(state); this.repeatScreen = ''; }
        continue;
      }
      if (!hand.known) {
        if (!state.any || wasDown) continue;
        if (!this.met.has(pad.id)) { this.met.add(pad.id); this.actions.stranger(); }
        if (fresh) continue; // some things report a button that is always down: only one that has been up counts
        if (!canInteract) this.actions.wake();
        else if (this.ui.screen === 'title') this.ui.nav('ok');
        continue;
      }
      if (pad.index === activeIndex) this.active = pad;
      const pressed = state.buttons & ~oldBits;
      const engaged = pressed || (state.way && state.way !== oldWay)
        || (Math.abs(state.x) > 0.2 && Math.abs(state.x - oldX) > 0.04)
        || (hand.trust > 0 && Math.abs(state.rx) > 0.2 && Math.abs(state.rx - oldRX) > 0.04)
        || (state.lt > 0.06 && Math.abs(state.lt - oldLT) > 0.04)
        || (state.rt > 0.06 && Math.abs(state.rt - oldRT) > 0.04);
      if (!canInteract && pressed) this.actions.wake();
      if (canInteract && engaged) { this.active = pad; if (!this.teacher) this.latest = pad; this.use('gamepad'); }
      if (!canInteract || this.device !== 'gamepad' || this.active?.index !== pad.index) continue;
      this.padActions(state, pressed, dt, !!engaged);
    }
  }

  // ---- what the game knows about a controller, and how it learns more

  /** a button that somebody has given another job is no longer called by the job it had */
  private recall(hand: Hand): void { const own = hand.own = this.book.of(hand.id); hand.signs = own?.signs ?? (own?.taught ? 'plain' : signsOf(hand.id)); }

  private learn(hand: Hand, pad: Gamepad, now: number): void {
    const { teacher } = this; if (!teacher) return;
    teacher.look(pad, now); if (teacher.asks) return;
    const { taught, wheel } = teacher; this.teacher = null;
    if (!Object.keys(taught).length) return;
    this.active = pad; this.note({ taught, wheel, signs: undefined }); this.use('gamepad');
  }

  /** something new about the controller of that page. Whatever is held down just now was meant for that page, and must not count as pressed again */
  private note(edit: OwnPad | null): void {
    const pad = this.latest, hand = pad && this.pads.get(pad.index); if (!pad || !hand) return;
    this.book.change(hand.id, edit);
    for (const other of this.pads.values()) if (other.id === hand.id) this.recall(other);
    hand.known = readPad(pad, hand.state, hand.own); this.repeatWay = wayOf(hand.state);
    if (this.device === 'gamepad' && this.active?.index === pad.index) this.use('gamepad');
  }

  /** for the page about the controller */
  readonly host: PadHost = {
    view: (): PadView => {
      const pad = this.latest, hand = pad ? this.pads.get(pad.index) : undefined, { teacher } = this, own = hand?.own, state = hand?.state;
      const lit = pad ? pad.buttons.flatMap((b, i) => b.pressed || b.value > 0.1 ? [b.value > 0 && b.value < 1 ? `${i} (${b.value.toFixed(2)})` : String(i)] : []) : [];
      return {
        state: pad ? hand?.known ? 'known' : 'new' : this.barred ? 'barred' : 'none',
        name: pad ? nameOf(pad.id) : '',
        detail: pad ? [pad.id, `${pad.mapping || 'not sorted'} \u00b7 ${pad.axes.length} axes \u00b7 ${pad.buttons.length} buttons`, pad.axes.map(v => v.toFixed(2)).join('  '), lit.length ? `Down: ${lit.join('  ')}` : 'Nothing is down'] : [],
        signs: hand?.signs ?? 'letters', own: !!own, wheel: !!own?.wheel,
        steer: state ? this.steering(hand!) : 0, go: state?.rt ?? 0, brake: state?.lt ?? 0,
        making: move => !!state && !teacher && !!hand?.known && making(state, move), knows: move => teacher ? !!teacher.taught[move] : !own?.taught || !!own.taught[move],
        asks: teacher?.asks ?? null, heard: !!teacher?.heard, taken: teacher?.taken ?? null,
      };
    },
    teach: on => {
      const pad = this.latest, hand = pad && this.pads.get(pad.index); if (!pad || !hand) return;
      this.teacher = on ? new Teacher(pad.id) : null;
      if (!on) { hand.known = readPad(pad, hand.state, hand.own); this.repeatWay = wayOf(hand.state); }
    },
    skip: () => { this.teacher?.skip(); },
    forget: () => this.note(null),
    signs: signs => this.note({ signs }),
    wheel: wheel => this.note({ wheel }),
  };

  /** a stick has a middle that does nothing; a wheel goes straight only when it is held straight */
  private steering({ state, own }: Hand): number {
    return clamp(Number(!!(state.buttons & RIGHT)) - Number(!!(state.buttons & LEFT)) + (own?.wheel ? state.x : stickCurve(state.x)), -1, 1);
  }

  private padActions(state: PadState, pressed: number, dt: number, engaged: boolean): void {
    const screen = this.ui.screen, way = wayOf(state);
    if (screen === 'drive') {
      this.repeatWay = way; this.repeatScreen = screen;
      if (engaged && this.actions.skipIntro()) return;
      if (pressed & MENU) { this.ui.nav('start', 'gamepad'); return; }
      if (pressed & GEAR_DOWN) this.shiftDown = true;
      if (pressed & GEAR_UP) this.shiftUp = true;
      if (pressed & CAMERA) this.actions.camera();
      if (pressed & ROAD) this.actions.reset();
      if (pressed & HORN) this.hornTap = true;
      if (pressed & BLADE) this.aero = true;
      if (pressed & UP) this.actions.photo();
      return;
    }
    if ((screen === 'hillScore' || screen === 'slip') && (pressed & ROAD)) { this.actions.reset(); return; }
    let nav: NavInput | undefined;
    if (screen === 'title') { if (pressed || engaged && Math.max(state.lt, state.rt) > 0.5) this.ui.nav('ok', 'gamepad'); return; }
    if (pressed & OK) nav = 'ok';
    else if (pressed & BACK) nav = 'back';
    else if (pressed & MENU) nav = 'start';
    else if (pressed & PAGE_L) nav = 'tabL';
    else if (pressed & PAGE_R) nav = 'tabR';
    else if (pressed & CAMERA && (screen === 'stages' || screen === 'tracks' || screen === 'lobby')) nav = 'way';
    else if (way && (way !== this.repeatWay || this.repeatScreen === screen && (this.repeatIn -= Math.min(dt, 0.05)) <= 0)) {
      for (let i = 0; i < 4; i++) if (way & WAYS[i]!) { nav = directions[i]; break; }
      this.repeatIn = way === this.repeatWay ? 0.11 : 0.36;
      this.repeatScreen = screen;
    }
    this.repeatWay = way;
    if (nav) this.ui.nav(nav, 'gamepad');
    if (screen === 'photo') {
      const x = stickCurve(state.rx), y = stickCurve(state.ry), zoom = state.lt - state.rt;
      if (state.buttons & TILT) this.actions.photoOrbit(0, 0, zoom * dt, -y * dt * 4, x * dt);
      else this.actions.photoOrbit(-x * dt * 1.8, -y * dt, zoom * dt, 0, 0);
    }
  }

  get lookBack(): boolean {
    if (this.device === 'touch') return this.ui.touch.active && !!this.ui.touch.lookBack;
    if (this.device === 'keyboard') return this.keys.has('KeyV');
    return this.device === 'gamepad' && !!(this.hand && this.hand.state.buttons & LOOK);
  }

  /** how far the view is turned aside: -1 left, 1 right */
  get lookAside(): number { return this.controls.rear === undefined ? this.rightStick('look') : 0; }
  private rightStick(forWhat: 'look' | 'steer'): number {
    const { hand } = this; return this.device === 'gamepad' && hand?.known && (forWhat === 'steer' ? hand.centred : hand.trust > 0) ? stickCurve(hand.state.rx) : 0;
  }
  /**
   * Some controllers have a pedal where the right stick should be, and that one does not come back to the middle. So whatever is there may turn the view only four times
   * as long as it has rested in the middle, half a minute at most; and what speaks for the first time from near its end may be a pedal or a quick thumb: four seconds.
   * The rear wheels wait for that first rest too, then take the stick for as long as it is held.
   */
  private rely(hand: Hand, dt: number): void {
    const { rx } = hand.state;
    if (stickCurve(rx)) { hand.calm = 0; hand.trust = Math.max(0, Math.min(hand.trust, hand.heard || Math.abs(rx) < 0.5 ? 30 : 4) - dt); }
    else if ((hand.calm += dt) > 0.25) { hand.centred = true; hand.trust = Math.min(30, hand.trust + dt * 4); }
    hand.heard ||= rx !== 0;
  }

  private get hand(): Hand | undefined { return this.active ? this.pads.get(this.active.index) : undefined; }

  /** garage: how far the pedal is down, 0..1. The key counts only if it was pressed there */
  get foot(): number {
    return this.device === 'gamepad' ? this.hand?.state.rt ?? 0 : Number(this.keys.get('KeyR') === 'garage');
  }

  /** Down edge, including a tap shorter than a step. Reading it does not consume the trick. */
  get tooted(): boolean { return this.hornTap || !!this.ui.touch.hornTap; }
  get horn(): boolean {
    if (this.device === 'touch') return this.ui.touch.active && this.ui.touch.horn;
    if (this.device === 'keyboard') return this.keys.has('KeyB');
    return !!(this.hand && this.hand.state.buttons & HORN);
  }

  /** Throw the switch back at a new start. Pausing, coming back to the page or putting the truck back on the road leaves it alone. */
  newRun(truck = false): void { this.truck = truck; this.controls.rear = undefined; this.aero = false; this.ui.touch.rearTap = false; }

  /** `fun`: it is something from the shed, and leaning on the horn does its trick as well: the one button everybody finds, on all devices */
  step(speed: number, dt: number, fun = false): Controls {
    const out = this.controls, keys = this.keys;
    if (this.device === 'touch') {
      const touch = this.ui.touch;
      out.steer = touch.active ? touch.steer : 0; out.throttle = touch.active ? touch.throttle : 0;
      out.brake = touch.active ? touch.brake : 0; out.handbrake = touch.active ? touch.handbrake : 0;
    } else if (this.device === 'gamepad') {
      const { hand } = this, s = hand?.state;
      out.steer = hand ? this.steering(hand) : 0;
      out.throttle = s?.rt ?? 0; out.brake = s?.lt ?? 0; out.handbrake = Number(!!(s && s.buttons & HAND));
    } else {
      const target = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
      this.steer = smoothSteering(this.steer, target, speed, dt);
      out.steer = this.steer;
      out.throttle = Number(keys.has('ArrowUp') || keys.has('KeyW'));
      out.brake = Number(keys.has('ArrowDown') || keys.has('KeyS')); out.handbrake = Number(keys.has('Space'));
    }
    out.shiftUp = this.shiftUp; out.shiftDown = this.shiftDown;
    if (this.truck) {
      // On these trucks the press of the left stick switches the steering. Only the horn counts as the trick.
      const on = (out.rear !== undefined) !== (this.aero || !!this.ui.touch.rearTap);
      out.rear = !on ? undefined : this.device === 'keyboard' ? Number(keys.get('KeyK') === 'drive') - Number(keys.get('KeyJ') === 'drive') : this.rightStick('steer');
      out.aero = this.horn || this.tooted;
      this.ui.touch.rearTap = false;
    } else {
      if (out.rear !== undefined) out.rear = undefined;
      out.aero = this.aero || fun && (this.horn || this.tooted) || (this.device === 'gamepad' ? !!(this.hand && this.hand.state.buttons & BLADE) : this.device === 'keyboard' && keys.get('KeyL') === 'drive');
    }
    this.shiftUp = this.shiftDown = this.aero = this.hornTap = false;
    if (this.ui.touch.hornTap) this.ui.touch.hornTap = false;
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
