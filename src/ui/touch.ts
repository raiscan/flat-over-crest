/**
 * Driving by touch, for tablets and phones: the left thumb slides to steer, the right thumb has two pedals, with the
 * handbrake beside them and three small buttons (camera, reset, pause) up the right edge.
 * Steering is measured from where the thumb first lands, so there is no need to look down to find a wheel.
 */

import type { TouchControls } from './types.ts';
import type { Ctx } from './core.ts';
import { css } from './css.ts';
import { h, toggle } from './dom.ts';
import { rightUp, shoe } from './hud/pedals.ts';
import { icon } from './glyphs.ts';

export const TOUCH_CSS = css`
.foc-touch { position: absolute; inset: 0; pointer-events: none; display: none; }
.foc.touching .foc-touch { display: block; }
.foc-touch > * { pointer-events: auto; touch-action: none; position: absolute; }
.foc-touch .steer { left: 0; bottom: 0; width: 46%; height: 62%; }
.foc-touch .track { position: absolute; left: max(60u, env(safe-area-inset-left)); bottom: max(70u, env(safe-area-inset-bottom)); width: 470u; height: 120u; border-radius: 60u;
  border: 3u solid rgba(243,240,232,.5); background: rgba(8,10,11,.34); pointer-events: none; }
.foc-touch .track::before { content: ''; position: absolute; left: 50%; top: 22u; bottom: 22u; width: 3u; margin-left: -1.5u; background: rgba(243,240,232,.5); }
.foc-touch .knob { position: absolute; left: 50%; top: 50%; width: 104u; height: 104u; margin: -52u 0 0 -52u; border-radius: 50%; background: var(--ink); will-change: transform;
  display: grid; place-items: center; color: #111; transition: background .1s; }
.foc-touch .knob .foc-ico { width: 30u; height: 30u; }
.foc-touch .knob .foc-ico:first-child { margin-right: 34u; position: absolute; left: 10u; }
.foc-touch .knob .foc-ico:last-child { position: absolute; right: 10u; }
.foc-touch .steer.on .knob { background: var(--sig); }
.foc-touch .pedal { bottom: max(54u, env(safe-area-inset-bottom)); border: 3u solid rgba(243,240,232,.5); background: rgba(8,10,11,.34); border-radius: 22u;
  display: flex; align-items: flex-end; justify-content: center; padding-bottom: 22u; font: 600 30u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-indent: .16em; text-transform: uppercase; }
.foc-touch .pedal.on { background: var(--ink); color: #111; border-color: var(--ink); }
.foc-touch .go { right: max(60u, env(safe-area-inset-right)); width: 190u; height: 270u; }
.foc-touch .go.on { background: var(--sig); border-color: var(--sig); }
.foc-touch .stop { right: calc(max(60u, env(safe-area-inset-right)) + 216u); width: 190u; height: 210u; }
.foc-touch .round { width: 110u; height: 110u; border-radius: 50%; border: 3u solid rgba(243,240,232,.5); background: rgba(8,10,11,.34); display: grid; place-items: center; }
.foc-touch .round .foc-ico { width: 46u; height: 46u; }
.foc-touch .round.on { background: var(--ink); color: #111; border-color: var(--ink); }
.foc-touch .hb { right: calc(max(60u, env(safe-area-inset-right)) + 440u); bottom: max(54u, env(safe-area-inset-bottom)); width: 132u; height: 132u; font: 600 22u/1.1 'FOC Cond', sans-serif; letter-spacing: .12em; text-transform: uppercase; text-align: center; }
.foc-touch .hn { right: calc(max(60u, env(safe-area-inset-right)) + 451u); bottom: calc(max(54u, env(safe-area-inset-bottom)) + 156u); }
.foc-touch .mini { width: 92u; height: 92u; top: calc(max(40u, env(safe-area-inset-top)) + 136u); right: max(52u, env(safe-area-inset-right)); }
.foc-touch .mini .foc-ico { width: 38u; height: 38u; }
.foc-touch .m1 { right: calc(max(52u, env(safe-area-inset-right)) + 104u); }
.foc-touch .m0 { right: calc(max(52u, env(safe-area-inset-right)) + 208u); }
/* In Dodge a warning must fit between the edge of the glass and either thumb. */
.foc-touch.dodging { inset: 0 86u 76u; }
.foc-touch.dodging .track { scale: .8; transform-origin: bottom left; }
.foc-touch.dodging .go { width: 150u; height: 198u; }
.foc-touch.dodging .stop { right: calc(max(60u, env(safe-area-inset-right)) + 168u); width: 136u; height: 162u; }
.foc-touch.dodging .hb, .foc-touch.dodging .hn { right: calc(max(60u, env(safe-area-inset-right)) + 322u); width: 110u; height: 110u; }
.foc-touch.dodging .hn { bottom: calc(max(54u, env(safe-area-inset-bottom)) + 128u); }
`;

export class TouchPad {
  readonly el: HTMLElement;
  readonly state: TouchControls = { active: false, steer: 0, throttle: 0, brake: 0, handbrake: 0, horn: false };
  readonly horn: HTMLElement;
  private knob: HTMLElement;
  private go = h('div', 'pedal go', 'Go');
  private stop = h('div', 'pedal stop', 'Brake');
  private hb = h('div', 'round hb', 'Hand brake');
  private cycling = false;
  private cam = h('div', 'round mini m0', icon('camera'));
  private rearView = false;
  camera(behind: boolean) {
    this.rearView = behind; toggle(this.el, 'dodging', behind);
    this.cam.setAttribute('aria-label', behind ? 'Hold to look back' : 'Change camera');
  }
  pedals(on: boolean) {
    if (on === this.cycling) return;
    this.cycling = on;
    if (on) { this.go.replaceChildren(shoe(true)); this.stop.replaceChildren(shoe(false)); }
    else { this.go.textContent = 'Go'; this.stop.textContent = 'Brake'; }
    this.hb.textContent = on ? 'Brake' : 'Hand brake';
    toggle(this.stop, 'foot', on); toggle(this.go, 'foot', on); this.crank(0);
  }
  /** On the drag strip the round button changes gear, and lights up when it is time. */
  gears(on: boolean): void { this.hb.textContent = on ? 'Gear' : this.cycling ? 'Brake' : 'Hand brake'; this.lever(false); }
  readonly lever = (now: boolean): void => toggle(this.hb, 'now', now);
  crank(half: number) {
    toggle(this.stop, 'next', this.cycling && !rightUp(half)); toggle(this.go, 'next', this.cycling && rightUp(half));
  }
  private steerEl: HTMLElement;
  private steerId = -1;
  private steerX0 = 0;
  constructor(private ctx: Ctx, on: { pause: () => void }) {
    this.knob = h('div', 'knob', icon('left'), icon('right'));
    this.steerEl = h('div', 'steer', h('div', 'track', this.knob));
    const { go, stop, hb } = this, horn = this.horn = h('div', 'round hn', icon('horn'));
    const cam = this.cam, reset = h('div', 'round mini m1', icon('reset')), pause = h('div', 'round mini', icon('pause'));
    this.el = h('div', 'foc-touch', this.steerEl, go, stop, hb, horn, cam, reset, pause);

    const hold = (el: HTMLElement, set: (v: number) => void) => {
      const down = (e: PointerEvent) => { e.preventDefault(); el.setPointerCapture(e.pointerId); set(1); toggle(el, 'on', true); this.state.active = true; };
      const up = () => { set(0); toggle(el, 'on', false); };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    };
    hold(go, v => { this.state.throttle = v; });
    hold(stop, v => { this.state.brake = v; });
    hold(hb, v => { this.state.handbrake = v; });
    hold(horn, v => { if (v) this.state.hornTap = true; this.state.horn = v > 0; });
    const tap = (el: HTMLElement, act: () => void) => el.addEventListener('pointerdown', e => {
      e.preventDefault(); toggle(el, 'on', true); setTimeout(() => toggle(el, 'on', false), 160); act();
    });
    hold(cam, down => {
      if (this.rearView) this.state.lookBack = !!down;
      else if (down) ctx.host.nextCamera();
    });
    tap(reset, () => ctx.host.resetCar());
    tap(pause, on.pause);

    const st = this.steerEl;
    st.addEventListener('pointerdown', e => {
      if (this.steerId !== -1) return;
      e.preventDefault(); st.setPointerCapture(e.pointerId);
      this.steerId = e.pointerId; this.steerX0 = e.clientX; this.state.active = true;
      toggle(st, 'on', true);
    });
    st.addEventListener('pointermove', e => {
      if (e.pointerId !== this.steerId) return;
      // full lock at about 150 design pixels of thumb travel
      const u = parseFloat(getComputedStyleU(ctx.root)) || 1;
      let v = (e.clientX - this.steerX0) / (150 * u);
      if (v > 1) { v = 1; this.steerX0 = e.clientX - 150 * u; } else if (v < -1) { v = -1; this.steerX0 = e.clientX + 150 * u; }
      this.state.steer = v;
      this.knob.style.transform = 'translateX(' + (v * 175 * u).toFixed(1) + 'px)';
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.steerId) return;
      this.steerId = -1; this.state.steer = 0; this.knob.style.transform = ''; toggle(st, 'on', false);
    };
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  }
  release(): void {
    this.state.steer = 0; this.state.throttle = 0; this.state.brake = 0; this.state.handbrake = 0; this.state.horn = this.state.hornTap = this.state.rearTap = this.state.lookBack = false; this.steerId = -1;
    this.knob.style.transform = '';
  }
}

function getComputedStyleU(root: HTMLElement): string { return root.style.getPropertyValue('--u'); }
