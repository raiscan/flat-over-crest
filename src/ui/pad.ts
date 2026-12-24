/** The controller: what the browser says about it, what the game makes of that, and the lesson in which somebody shows it one that it does not know. */

import { PAD_MOVES, type NavInput, type PadHost, type PadMove, type PadSigns, type PadView } from './types.ts';
import { Form, Prompts, cycle, padKey, pageHead, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { add, clear, h, setText, toggle } from './dom.ts';
import { icon } from './glyphs.ts';

export const PAD_CSS = css`
.foc-pad .col { width: 780u; }
.foc-pad .side { left: 900u; top: 112u; bottom: 84u; display: flex; flex-direction: column; }
.foc-pad .side .name { font: 600 60u/1 'FOC Cond', sans-serif; letter-spacing: .02em; text-transform: uppercase; margin: 12u 0 14u; max-height: 120u; overflow: hidden; }
.foc-pad .side .say { font-size: 28u; max-width: 800u; text-wrap: pretty; }
.foc-pad .side .live { margin-top: 26u; }
.foc-pad .bar { display: flex; align-items: center; height: 46u; }
.foc-pad .bar span { width: 170u; font: 500 27u/1 'FOC Cond', sans-serif; letter-spacing: .09em; text-transform: uppercase; color: var(--dim); }
.foc-pad .bar .way { position: relative; flex: 1; height: 16u; background: rgba(243,240,232,.16); }
.foc-pad .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: var(--sig); transform-origin: 0 50%; transform: scaleX(0); }
.foc-pad .bar.both i { left: 50%; width: 50%; } .foc-pad .bar.both .way::after { content: ''; position: absolute; left: 50%; top: -7u; bottom: -7u; width: 3u; margin-left: -1.5u; background: var(--ink); }
.foc-pad .chips { display: flex; flex-wrap: wrap; gap: 12u; margin-top: 20u; }
.foc-pad .chip { display: flex; align-items: center; gap: 12u; height: 54u; padding: 0 18u 0 9u; border-radius: 8u; background: rgba(9,11,12,.7); font: 500 25u/1 'FOC Cond', sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.foc .foc-pad .chip .foc-key { display: inline-flex; }
.foc-pad .chip.lit { background: var(--sig); color: #111; } .foc-pad .chip.lit .foc-key { color: #111; border-color: #111; }
.foc-pad .chip.no { opacity: .36; }
.foc-pad .fine { margin-top: auto; padding-top: 16u; font-size: 20u; line-height: 1.32; color: var(--dim); white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
.foc-pad .lesson { position: absolute; left: 0; top: 122u; width: 780u; }
.foc-pad .lesson .word { font: 700 128u/.94 'FOC Cond', sans-serif; letter-spacing: .01em; text-transform: uppercase; margin: 22u 0 26u -4u; min-height: 241u; display: flex; align-items: flex-end; text-wrap: balance; }
.foc-pad .lesson .how { font-size: 36u; line-height: 1.3; max-width: 740u; min-height: 142u; text-wrap: pretty; }
.foc-pad .lesson .ear { display: inline-flex; align-items: center; gap: 18u; height: 76u; padding: 0 28u 0 20u; border-left: 7u solid var(--sig); background: rgba(8,10,11,.72); font: 600 36u/1 'FOC Cond', sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.foc-pad .lesson .ear .foc-ico { width: 38u; height: 38u; color: var(--good); }
.foc-pad .lesson.heard .word { color: var(--good); } .foc-pad .lesson.heard .ear { border-color: var(--good); }
.foc-pad .lesson.taken .ear { border-color: var(--bad); }
.foc-pad.teaching .col, .foc-pad.empty .col, .foc-pad.empty .live, .foc-pad:not(.teaching) .lesson { display: none; }
.foc-pad.empty .side { left: 0; }
.foc.compact .foc-pad .col { width: 560u; } .foc.compact .foc-pad .side { left: 620u; top: 58u; bottom: 58u; } .foc.compact .foc-pad.empty .side { left: 0; }
.foc.compact .foc-pad .side .name { flex: none; font-size: 36u; margin: 4u 0 4u; max-height: 36u; } .foc.compact .foc-pad .side .say { font-size: 22u; } .foc.compact .foc-pad .side .live { margin-top: 10u; }
.foc.compact .foc-pad .bar { height: 28u; } .foc.compact .foc-pad .bar span { width: 120u; font-size: 22u; } .foc.compact .foc-pad .bar .way { height: 12u; }
.foc.compact .foc-pad .chips { gap: 5u; margin-top: 6u; } .foc.compact .foc-pad .chip { height: 38u; font-size: 20u; gap: 7u; padding: 0 10u 0 4u; letter-spacing: .03em; }
.foc.compact .foc-pad .fine { font-size: 17u; padding-top: 6u; line-height: 1.22; }
.foc.compact .foc-pad .lesson { top: 62u; width: 560u; } .foc.compact .foc-pad .lesson .word { font-size: 84u; min-height: 158u; margin: 10u 0 14u -3u; } .foc.compact .foc-pad .lesson .how { font-size: 26u; min-height: 102u; }
.foc.compact .foc-pad .lesson .ear { height: 56u; font-size: 27u; } .foc.compact .foc-pad .lesson .ear .foc-ico { width: 30u; height: 30u; }
`;

const WORD: Record<PadMove, string> = {
  left: 'Steer left', right: 'Steer right', go: 'Go', brake: 'Brake', hand: 'Handbrake', back: 'Back', up: 'Up', down: 'Down', gearUp: 'Gear up', gearDown: 'Gear down',
  horn: 'Horn', look: 'Look back', camera: 'Camera', road: 'Back on the road', menu: 'Pause',
};
const HOW: Record<PadMove, string> = {
  left: 'Push the stick or turn the wheel to the left, as far as you will ever want to.', right: 'Now to the right, as far as you will ever want to.',
  go: 'Press the pedal or the trigger all the way down.', brake: 'Press this one all the way down as well.',
  hand: 'Press a button. In the menus it says yes.', back: 'Press a button. In the menus it goes back one page.', up: 'Push the stick or the cross up. Only the menus need this.', down: 'Now down.',
  gearUp: 'Press a button or a paddle. If the car changes gear by itself, skip this.', gearDown: 'Press a button or a paddle. If the car changes gear by itself, skip this.',
  horn: 'Press a button. In the menus it turns the page.', look: 'Press a button. It shows the road behind you.', camera: 'Press a button. It moves the camera to another place.',
  road: 'Press a button. It helps when the car is stuck.', menu: 'Press a button. It stops the run until you carry on.',
};
const SAY: Record<PadView['state'], [string, string]> = {
  none: ['No controller yet', 'Press any button on it. Nothing happens? Another program may be using it: close that one and press again.'],
  barred: ['No controllers here', 'This browser does not let the page use a controller. Chrome and Edge do.'],
  new: ['', 'The game does not know this one yet. Show it what does what, one thing after the other.'],
  known: ['', 'What lights up is what the game sees.'],
};
const CHIPS = ['hand', 'back', 'gearUp', 'gearDown', 'camera', 'look', 'horn', 'road', 'menu', 'up', 'down'] as const;
const KINDS: PadSigns[] = ['letters', 'shapes', 'turned', 'plain'], KIND: Record<PadSigns, string> = { letters: 'A B X Y', shapes: 'Cross, circle', older: 'Cross, circle', turned: 'B A Y X', plain: 'Little pictures' };

export class PadScreen implements Screen {
  readonly el: HTMLElement;
  private form: Form;
  private prompts: Prompts;
  private view: PadView;
  private frame = 0;
  private key = ''; private told = '';
  /** somebody presses everything: it is shown, and moves nothing on this page, until Back is held for a moment. `since`: when it was not */
  private trying = false; private since = 0;
  private lesson = h('div', 'lesson');
  private count = h('div', 'foc-label sig'); private word = h('div', 'word'); private how = h('p', 'how'); private ear = h('div', 'ear');
  private name = h('div', 'name'); private say = h('p', 'say'); private chips = h('div', 'chips'); private fine = h('div', 'fine');
  private lights: HTMLElement[] = [];
  private steer = h('i'); private go = h('i'); private brake = h('i');

  constructor(private ctx: Ctx, private host: PadHost) {
    this.view = host.view();
    const kind = () => this.view.signs === 'older' ? 'shapes' : this.view.signs, known = () => this.view.state === 'known';
    // what the game makes of a controller is not changed by accident with that controller, and during the lesson none of its buttons can say "stop"
    const byHand = (act: () => void) => () => { if (ctx.device === 'gamepad') ctx.toast('Do this with the keyboard or the mouse'); else act(); };
    this.form = new Form(ctx, [
      { label: 'Try it out', hidden: () => !known(), help: 'Drive a little without driving: the lights on the right show what arrives.', act: () => { this.trying = true; this.since = performance.now(); this.look(); } },
      { label: 'Show it to the game', help: 'For a steering wheel, an old joystick, or if you want other buttons.', act: byHand(() => { host.teach(true); this.look(); }) },
      { label: 'On the buttons', hidden: () => !known(), help: 'Choose what is written on yours. The game then calls them by the same names.', value: () => KIND[this.view.signs], step: d => host.signs(cycle(KINDS, kind(), d)) },
      { label: 'Steer with', hidden: () => !known(), help: 'A stick rests a little loosely in the middle. A wheel does not.', value: () => (this.view.wheel ? 'A wheel' : 'A stick'), step: byHand(() => host.wheel(!this.view.wheel)) },
      { label: 'Forget all that', gap: true, hidden: () => !this.view.own, help: 'The controller is again what it was at the beginning.', act: byHand(() => { host.forget(); this.look(); this.form.focus(0, false); }) },
    ]);
    this.prompts = new Prompts(ctx);
    const bar = (name: string, fill: HTMLElement, cls = '') => h('div', 'bar' + cls, h('span', '', name), h('div', 'way', fill));
    add(this.lesson, [this.count, this.word, this.how, this.ear]);
    this.el = h('div', 'foc-screen foc-page foc-pad', h('div', 'foc-shade full'),
      h('div', 'foc-safe', pageHead('Options / Controller'), h('div', 'col', h('div', 'foc-h2 title rise', 'Controller'), this.form.el, this.form.note), this.lesson,
        h('div', 'side rise', h('div', 'foc-label sig', 'In your hands'), this.name, this.say, h('div', 'live', bar('Steer', this.steer, ' both'), bar('Go', this.go), bar('Brake', this.brake), this.chips), this.fine),
        this.prompts.el));
  }

  /** what never changes between two frames */
  private draw(v: PadView): void {
    toggle(this.el, 'teaching', !!v.asks); toggle(this.el, 'empty', v.state === 'none' || v.state === 'barred');
    const [title, text] = SAY[v.state]; setText(this.name, v.name || title); setText(this.say, v.asks ? 'What you have shown it already lights up here.' : this.trying ? 'Press everything! Had enough? Hold the button for Back until this ends.' : text);
    clear(this.chips);
    this.lights = CHIPS.map(move => h('div', 'chip', move === 'up' || move === 'down' ? h('span', 'foc-key pad drawn', icon(move)) : padKey(v.signs, move), WORD[move]));
    add(this.chips, this.lights);
    this.form.focus(this.form.index, false); // a row may have gone from under it
    this.prompts.set(v.asks ? [{ nav: 'ok', label: 'Skip this' }, { nav: 'back', label: 'Stop' }] : this.trying ? [{ nav: 'back', label: this.ctx.device === 'gamepad' ? 'Hold to end' : 'Enough' }] : v.state === 'none' || v.state === 'barred' ? [{ nav: 'back', label: 'Back' }] : [{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Change' }, { nav: 'back', label: 'Back' }]);
  }

  private look = (): void => {
    const was = this.view, v = this.view = this.host.view(), now = performance.now();
    if (this.trying) { if (!v.making('back')) this.since = now; if (v.state !== 'known') this.trying = false; else if (now - this.since > 900) { this.trying = false; this.ctx.host.sound('back'); } }
    const key = [v.state, v.name, v.signs, v.own, v.wheel, !!v.asks, this.trying, this.ctx.device].join();
    if (key !== this.key) { this.key = key; this.draw(v); }
    this.steer.style.transform = `scaleX(${v.steer.toFixed(3)})`; this.go.style.transform = `scaleX(${v.go.toFixed(3)})`; this.brake.style.transform = `scaleX(${v.brake.toFixed(3)})`;
    CHIPS.forEach((move, i) => { toggle(this.lights[i]!, 'lit', v.asks ? v.knows(move) : v.making(move)); toggle(this.lights[i]!, 'no', !v.asks && !v.knows(move)); });
    setText(this.fine, v.detail.join('\n'));
    if (v.asks) this.teach(v, was);
    else if (was.asks && v.state === 'known' && v.own && PAD_MOVES.some(was.knows)) { this.ctx.host.sound('medal'); this.ctx.toast('Got it! Now try it out'); this.form.focus(0, false); }
  };

  private teach(v: PadView, was: PadView): void {
    const move = v.asks!, at = `${move} ${v.heard} ${v.taken}`; if (this.told === at) return;
    if (v.heard) this.ctx.host.sound('move'); else if (v.taken && !was.taken) this.ctx.host.sound('penalty'); else if (was.asks && was.asks !== move) this.ctx.host.sound('select');
    this.told = at; toggle(this.lesson, 'heard', v.heard); toggle(this.lesson, 'taken', !v.heard && !!v.taken);
    setText(this.count, `${PAD_MOVES.indexOf(move) + 1} of ${PAD_MOVES.length}`); setText(this.word, WORD[move]); setText(this.how, HOW[move]);
    clear(this.ear); add(this.ear, v.heard ? [icon('check'), move === 'left' || move === 'right' ? 'Yes! Now back to the middle' : 'Yes! Now let go'] : [v.taken ? `That is ${WORD[v.taken]} already` : 'Now you']);
  }

  refresh(): void { this.key = ''; }
  enter(): void {
    if (this.frame) return; // only the window has changed: a lesson goes on
    this.key = ''; this.look(); this.form.focus(0, false);
    const again = () => { this.frame = requestAnimationFrame(again); this.look(); }; this.frame = requestAnimationFrame(again);
  }
  leave(): void { cancelAnimationFrame(this.frame); this.frame = 0; this.trying = false; if (this.view.asks) { this.host.teach(false); this.view = this.host.view(); } }
  nav(input: NavInput): void {
    if (this.view.asks) {
      if (input === 'ok') this.host.skip(); else if (input === 'back' || input === 'start') { this.ctx.host.sound('back'); this.host.teach(false); this.view = this.host.view(); }
      this.look(); return;
    }
    if (this.trying) { if (this.ctx.device !== 'gamepad' && (input === 'back' || input === 'ok')) { this.trying = false; this.ctx.host.sound('back'); this.look(); } return; }
    if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); return; }
    if (this.view.state === 'new' || this.view.state === 'known') this.form.nav(input);
  }
}
