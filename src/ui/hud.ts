/**
 * The HUD: stage clock, splits, pace-note strip, progress, speed, gear and revs, the start lights and the few messages.
 * `frame()` runs every frame, so it only compares numbers and touches the page when something a viewer could see has
 * changed. Every block has a fixed size and `contain`, so a changed number never makes the browser lay out anything else.
 */

import { CAR_SPEC, type CarId, type PaceNote } from '../contracts.ts';
import type { HudFrame, RaceInfo, SplitEvent } from './types.ts';
import { keyGlyph, padKey, type Ctx } from './core.ts';
import { css } from './css.ts';
import { clear, h, toggle } from './dom.ts';
import { placeWord, delta as fmtDelta, stageTime } from './format.ts';
import { noteSign, noteTone, noteWords, icon, fanBlades } from './glyphs.ts';
import { Profile } from './route.ts';

export const HUD_CSS = css`
.foc-hud { position: absolute; inset: 0; pointer-events: none; contain: layout style; transition: opacity .3s ease; opacity: 0; }
.foc-hud.is-in { opacity: 1; }
.foc-hud.is-hidden { opacity: 0 !important; }
.foc-hud .safe { position: absolute; inset: max(40u, env(safe-area-inset-top)) max(52u, env(safe-area-inset-right)) max(40u, env(safe-area-inset-bottom)) max(52u, env(safe-area-inset-left)); }
.foc-plate-d { background: rgba(8,10,11,.8); contain: layout paint style; }

/* ---- clock */
.foc-clock { position: absolute; left: 0; top: 0; width: 350u; height: 122u; border-left: 7u solid var(--sig); padding: 15u 0 0 22u; }
.foc-clock .foc-label { font-size: 19u; }
.foc-clock .t { font: 600 80u/1 'FOC Cond', sans-serif; letter-spacing: .01em; margin-top: 4u; white-space: nowrap; display: flex; align-items: baseline; }
.foc-clock .t .tenth { font-size: 54u; color: var(--dim); }
.foc-clock .gap { position: absolute; right: 16u; top: 15u; text-align: right; display: none; }
.foc-clock .gap b { display: block; font: 600 38u/1 'FOC Cond', sans-serif; margin-top: 14u; }
.foc-clock .gap.good b { color: var(--good); } .foc-clock .gap.bad b { color: var(--bad); }
.foc-split { position: absolute; left: 0; top: 130u; width: 350u; height: 62u; border-left: 7u solid var(--ink); padding: 0 20u 0 22u; display: flex; align-items: center; justify-content: space-between;
  opacity: 0; transform: translateY(-10u); transition: opacity .25s ease, transform .3s var(--ease); }
.foc-split.is-in { opacity: 1; transform: none; }
.foc-split .d { font: 600 44u/1 'FOC Cond', sans-serif; }
.foc-split .foc-label, .foc-pen .foc-label { white-space: nowrap; }
.foc-split.good { border-left-color: var(--good); } .foc-split.good .d { color: var(--good); }
.foc-split.bad { border-left-color: var(--bad); } .foc-split.bad .d { color: var(--bad); }
.foc-pen { position: absolute; left: 0; top: 200u; width: 350u; height: 62u; border-left: 7u solid var(--bad); padding: 0 20u 0 22u; display: flex; align-items: center; justify-content: space-between;
  opacity: 0; transform: translateY(-10u); transition: opacity .25s ease, transform .3s var(--ease); }
.foc-pen.is-in { opacity: 1; transform: none; }
.foc-pen .d { font: 600 44u/1 'FOC Cond', sans-serif; color: var(--bad); }

/* ---- progress */
.foc-field { position: absolute; left: 50%; top: 0; transform: translateX(-50%); height: 122u; padding: 15u 26u 0; display: none; gap: 30u; text-align: center; } .foc-field.on { display: flex; } .foc-field .foc-label { display: block; font-size: 19u; } .foc-field b { display: block; font: 600 72u/1 'FOC Cond', sans-serif; margin-top: 7u; white-space: nowrap; } .foc-field b small { font-size: 40u; color: var(--dim); }
.foc-field .card { width: 74u; height: 92u; border-radius: 8u; border: 4u solid #a15cff; color: #c9a2ff; display: grid; place-items: center; font: 700 58u/1 'FOC Cond', sans-serif; transition: transform .45s, background .2s; } .foc-field .card.done { background: #a15cff; color: #fff; transform: rotateY(180deg); } .foc-field .card span { display: block; } .foc-field .card.done span { transform: rotateY(180deg); }
.foc-prog { position: absolute; right: 0; top: 0; width: 400u; height: 122u; padding: 15u 20u 0 20u; }
.foc-prog .row { display: flex; justify-content: space-between; }
.foc-prog .foc-label { font-size: 19u; }
.foc-prog .foc-label b { color: var(--ink); font-weight: 500; }
.foc-prog .strip { position: absolute; left: 20u; right: 20u; top: 46u; height: 60u; }
.foc-prog .foc-profile { position: absolute; inset: 0; }
.foc-prog .done { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: rgba(255,184,0,.2); transform-origin: left; transform: scaleX(0); border-right: 0; }
.foc-prog .me { position: absolute; left: -7u; top: -7u; width: 14u; height: 14u; border-radius: 50%; background: var(--sig); box-shadow: 0 0 0 3u var(--night); will-change: transform; }
.foc-prog .ghost { position: absolute; left: -6u; top: -6u; width: 12u; height: 12u; border-radius: 50%; border: 2.5u solid var(--ink); background: var(--night); will-change: transform; display: none; }
.foc-prog .ghost.rival { left: -8u; top: -8u; width: 16u; height: 16u; border-color: #111; background: #6cc4ff; }

/* ---- pace notes: the road ahead as three signs, the nearest one biggest */
.foc-notes { position: absolute; left: calc(50% - 96u); top: 0; width: 0; height: 0; }
.foc-note-cell { position: absolute; left: -105u; top: 0; width: 210u; height: 262u; transform-origin: 50% 0; will-change: transform, opacity;
  transition: transform .45s var(--ease), opacity .35s ease; }
.foc-note-cell .grow { position: absolute; inset: 0; transform-origin: 50% 0; transition: transform .25s linear; }
.foc-note-cell .plate { position: absolute; inset: 0; background: rgba(8,10,11,.8); }
.foc-note-cell .foc-sign { position: absolute; left: 20u; top: 12u; width: 170u; height: 170u; }
.foc-note-cell .num { position: absolute; top: 116u; font: 700 66u/1 'FOC Cond', sans-serif; }
.foc-note-cell .num.l { left: 18u; } .foc-note-cell .num.r { right: 18u; }
.foc-note-cell .main { position: absolute; left: 0; right: 0; top: 188u; text-align: center; font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
.foc-note-cell .extra { position: absolute; left: 0; right: 0; top: 226u; text-align: center; font: 500 21u/1 'FOC Cond', sans-serif; letter-spacing: .14em; text-transform: uppercase; color: var(--sig); white-space: nowrap; }
.foc-note-cell .near { position: absolute; left: 0; right: 0; bottom: 0; height: 7u; transform-origin: left; }
.foc-note-cell.s0 { transform: translateX(0) scale(1); opacity: 1; }
.foc-note-cell.s1 { transform: translateX(206u) scale(.56); opacity: 1; }
.foc-note-cell.s2 { transform: translateX(332u) scale(.56); opacity: 1; }
.foc-note-cell.s3 { transform: translateX(440u) scale(.5); opacity: 0; }
.foc-note-cell.gone { transform: translateX(-170u) scale(.6); opacity: 0; }
.foc-note-cell.s1 .near, .foc-note-cell.s2 .near, .foc-note-cell.s3 .near, .foc-note-cell.s1 .extra, .foc-note-cell.s2 .extra, .foc-note-cell.s3 .extra { display: none; }
.foc-note-cell.s1 .main, .foc-note-cell.s2 .main, .foc-note-cell.s3 .main { font-size: 40u; top: 200u; letter-spacing: .06em; }

/* ---- speed, gear, revs */
.foc-dash { position: absolute; right: 0; bottom: 0; width: 400u; height: 176u; padding: 0; }
.foc-rev { position: absolute; left: 20u; right: 20u; top: 18u; height: 22u; }
.foc-rev .ticks, .foc-rev .fill, .foc-rev .red { position: absolute; inset: 0;
  -webkit-mask-image: repeating-linear-gradient(90deg, #000 0, #000 5u, transparent 5u, transparent 9u); mask-image: repeating-linear-gradient(90deg, #000 0, #000 5u, transparent 5u, transparent 9u); }
.foc-rev .ticks { background: rgba(243,240,232,.2); }
.foc-rev .red { background: rgba(255,90,74,.55); }
.foc-rev .fill i { position: absolute; inset: 0; background: var(--ink); transform-origin: left; transform: scaleX(0); will-change: transform; }
.foc-rev.hot .fill i { background: var(--bad); }
/* an electric car: to the right what it spends, to the left what it wins back */
.foc-rev.power .red { display: none; }
.foc-rev.power::after { content: ''; position: absolute; left: 32.5%; top: -5u; bottom: -5u; width: 3u; margin-left: -4u; background: var(--ink); }
.foc-rev.power.wins .fill i { background: var(--good); }
.foc-dash .gear { position: absolute; left: 20u; top: 58u; width: 96u; height: 100u; border: 3u solid var(--ink); font: 700 84u/94u 'FOC Cond', sans-serif; text-align: center; }
.foc-dash .gear.shift { background: var(--sig); border-color: var(--sig); color: #111; }
.foc-dash .speed { position: absolute; right: 108u; top: 44u; font: 700 124u/1 'FOC Cond', sans-serif; text-align: right; letter-spacing: -.005em; }
.foc-dash .unit { position: absolute; right: 20u; top: 126u; width: 76u; font: 500 23u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); }

/* ---- messages */
.foc-msg { position: absolute; left: 50%; top: 58%; transform: translate(-50%, 12u); opacity: 0; transition: opacity .25s ease, transform .3s var(--ease);
  display: flex; align-items: center; gap: 20u; padding: 18u 30u 18u 24u; white-space: nowrap;
  font: 600 44u/1 'FOC Cond', sans-serif; letter-spacing: .1em; text-transform: uppercase; }
.foc-msg.is-in { opacity: 1; transform: translate(-50%, 0); }
.foc-msg.wrong { border-left: 7u solid var(--bad); }
.foc-msg.wrong .foc-ico { width: 44u; height: 44u; color: var(--bad); }
.foc-msg.reset { top: 70%; font-size: 30u; border-left: 7u solid var(--sig); }
.foc-msg.reset.is-in { pointer-events: auto; cursor: pointer; } .foc-msg.reset > .foc-ico { width: 34u; height: 34u; color: var(--sig); }
.foc.dev-mouse .foc-hud .foc-key { display: inline-flex; } /* whoever clicked on "Drive" still steers with the keys */
.foc-hint { position: absolute; left: 0; bottom: 0; height: 58u; display: flex; align-items: center; gap: 14u; padding: 0 22u 0 16u; opacity: 0; transition: opacity .4s ease;
  font: 500 23u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase; }
.foc-hint.is-in { opacity: 1; }
.foc-hint > .foc-ico { width: 28u; height: 28u; color: var(--sig); }

/* ---- start lights */
.foc-lights { position: absolute; left: 50%; top: 250u; transform: translate(-50%, 0); opacity: 0; transition: opacity .5s ease; padding: 16u 24u 14u; text-align: center; } /* right under the pace notes: the road stays free */
.foc-lights.is-in { opacity: 1; }
.foc-lights .lamps { display: flex; gap: 14u; }
.foc-lights .lamp { width: 50u; height: 50u; border-radius: 50%; border: 3u solid rgba(243,240,232,.5); background: rgba(243,240,232,.06); transition: background .12s, border-color .12s, box-shadow .12s; }
.foc-lights .lamp.on { background: #ff3b30; border-color: #ff3b30; box-shadow: 0 0 24u rgba(255,59,48,.55); }
.foc-lights.go .lamp { background: var(--good); border-color: var(--good); box-shadow: 0 0 24u rgba(95,220,124,.55); }
.foc-lights .word { font: 600 32u/1 'FOC Cond', sans-serif; letter-spacing: .3em; text-indent: .3em; text-transform: uppercase; margin-top: 13u; height: 32u; }

/* ---- the dial of the fans, over the speed: how strong, in a number and in four steps */
.foc-fan { position: absolute; right: 0; bottom: 188u; width: 236u; height: 96u; display: none; } .foc-fan.on { display: block; }
.foc-fan .blades { position: absolute; left: 14u; top: 14u; width: 68u; height: 68u; color: var(--good); } .foc-fan .spin { transform-origin: 50% 50%; animation: foc-whirl var(--turn, .5s) linear infinite; }
.foc-fan b { position: absolute; left: 96u; top: 12u; font: 700 52u/1 'FOC Cond', sans-serif; } .foc-fan .foc-key { position: absolute; right: 14u; top: 16u; }
.foc-fan .steps { position: absolute; left: 98u; right: 16u; bottom: 14u; height: 12u; display: flex; gap: 6u; } .foc-fan .steps i { flex: 1; background: rgba(243,240,232,.2); } .foc-fan .steps i.lit { background: var(--good); }
.foc-fan.off .blades { color: var(--dim); } .foc-fan.off .spin { animation: none; } .foc-fan.off b { color: var(--bad); }
@keyframes foc-whirl { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { .foc-fan .spin { animation: none; } }

/* ---- phones: smaller blocks, same places */
.foc.compact .foc-note-cell { transform-origin: 50% 0; }
.foc.compact .foc-notes { transform: scale(.74); }
.foc.compact .foc-clock, .foc.compact .foc-split, .foc.compact .foc-pen { transform-origin: 0 0; }
.foc.compact .foc-prog { width: 300u; }
/* ---- touch: thumbs own the bottom corners, so speed and gear move up under the clock */
.foc.touching .foc-dash { left: 0; right: auto; bottom: auto; top: 132u; transform: scale(.875); transform-origin: 0 0; }
.foc.touching .foc-fan { left: 364u; right: auto; bottom: auto; top: 132u; transform: scale(.875); transform-origin: 0 0; }
.foc.touching .foc-split { top: 294u; }
.foc.touching .foc-pen { top: 364u; }
.foc.touching .foc-hint { display: none; }
.foc.touching .foc-msg { top: 46%; }
.foc.touching .foc-msg.reset { top: 58%; }
`;

const DIGIT = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const GEAR = ['R', 'N', '1', '2', '3', '4', '5', '6', '7', '8'];
/** where on the bar an electric car stands when it neither spends nor wins: a third of the way along, between two strokes */
const REST = 0.325;

class NoteCell {
  readonly el: HTMLElement;
  readonly grow: HTMLElement;
  readonly near: HTMLElement;
  slot = -9;
  lastNear = -1;
  lastGrow = -1;
  constructor(readonly note: PaceNote) {
    const tone = noteTone(note);
    const words = noteWords(note);
    this.near = h('div', 'near');
    this.near.style.background = tone;
    this.grow = h('div', 'grow', h('div', 'plate'), noteSign(note));
    if (note.kind === 'corner' && (note.grade ?? 0) > 0) {
      // the number sits low on the side the road turns to: the arrow has gone up and away from there
      const num = h('div', 'num ' + (note.dir === 'L' ? 'l' : 'r'), String(note.grade));
      num.style.color = tone;
      this.grow.appendChild(num);
    }
    this.grow.appendChild(h('div', 'main', words.main));
    if (words.extra) this.grow.appendChild(h('div', 'extra', words.extra));
    this.grow.appendChild(this.near);
    this.el = h('div', 'foc-note-cell s3', this.grow);
  }
  setSlot(slot: number): void {
    if (slot === this.slot) return;
    this.slot = slot;
    this.el.className = 'foc-note-cell ' + (slot < 0 ? 'gone' : 's' + slot);
  }
}

export class Hud {
  readonly el: HTMLElement;
  private units: 'mph' | 'kmh' = 'mph';
  /** the chosen car's limiter: the end of the rev scale when the host leaves it to us */
  private limit = 7600;
  // clock
  private tMain = document.createTextNode('0:00');
  private tTenth = document.createTextNode('.0');
  private gap = h('div', 'gap');
  private gapText = document.createTextNode('');
  private gapWho = document.createTextNode('Ghost');
  private lGap = 99999;
  private split = h('div', 'foc-split foc-plate-d');
  private splitK = document.createTextNode('');
  private splitD = document.createTextNode('');
  private pen = h('div', 'foc-pen foc-plate-d');
  private penK = document.createTextNode('');
  private penD = document.createTextNode('');
  // progress
  private profile = new Profile();
  /** on a circuit: place, lap, and a card that is turned over once the joker has been played */ private field = h('div', 'foc-field foc-plate-d'); private placeText = document.createTextNode(''); private lapText = document.createTextNode(''); private ofText = document.createTextNode(''); private lapsText = document.createTextNode(''); private cardText = document.createTextNode('J'); private card = h('div', 'card'); private lRace = -1;
  private done = h('div', 'done');
  private me = h('div', 'me');
  private ghost = h('div', 'ghost');
  private distText = document.createTextNode('');
  private strip = h('div', 'strip');
  // notes
  private notesEl = h('div', 'foc-notes');
  private notes: PaceNote[] = [];
  private cells: (NoteCell | null)[] = [];
  private noteIdx = -1;
  // dash
  private rev = h('div', 'foc-rev');
  private revFill = h('i');
  private revRed = h('div', 'red');
  private gear = h('div', 'gear');
  private gearText = document.createTextNode('N');
  private speedText = document.createTextNode('0');
  private unitText = document.createTextNode('MPH');
  // the fans
  private fan = h('div', 'foc-fan foc-plate-d'); private fanText = document.createTextNode(''); private fanSteps = [0, 1, 2, 3].map(() => h('i')); private fanKey = h('span', 'foc-key'); private lFan = -2;
  // messages
  private wrong = h('div', 'foc-msg wrong foc-plate-d', icon('reset'), 'Wrong way');
  private reset = h('div', 'foc-msg reset foc-plate-d');
  private hint = h('div', 'foc-hint foc-plate-d');
  // lights
  private lights = h('div', 'foc-lights foc-plate-d');
  private lamps: HTMLElement[] = [];
  private lightWord = document.createTextNode('');
  // last values shown
  private lSec = -1; private lTenth = -1; private lSpeed = -1; private lGear = -99; private lRev = -1; private lHot = false;
  private lShift = false; private electric = false; private lWins = false; private lPower = -99; private lProg = -1; private lDist = -1; private lGhost = -2; private lWrong = false; private lReset = false;
  private lHint = false; private lLight = -1; private lRed = -1;
  private length = 1;
  private stripW = 360; private stripH = 60;
  private splitTimer = 0; private penTimer = 0;

  constructor(private ctx: Ctx) {
    const clock = h('div', 'foc-clock foc-plate-d', h('div', 'foc-label', 'Stage time'),
      h('div', 't', h('span', '', this.tMain), h('span', 'tenth', this.tTenth)), this.gap);
    const gapB = h('b', ''); gapB.appendChild(this.gapText);
    this.gap.appendChild(h('span', 'foc-label', this.gapWho)); this.gap.appendChild(gapB);
    this.split.appendChild(h('span', 'foc-label', this.splitK)); this.split.appendChild(h('span', 'd', this.splitD));
    this.pen.appendChild(h('span', 'foc-label', this.penK)); this.pen.appendChild(h('span', 'd', this.penD));
    this.strip.appendChild(this.profile.el); this.strip.appendChild(this.done); this.strip.appendChild(this.ghost); this.strip.appendChild(this.me);
    const dist = h('b', ''); dist.appendChild(this.distText);
    const prog = h('div', 'foc-prog foc-plate-d', h('div', 'row', h('span', 'foc-label', 'To go'), h('span', 'foc-label', dist)), this.strip);
    this.rev.appendChild(h('div', 'ticks')); this.rev.appendChild(this.revRed); this.rev.appendChild(h('div', 'fill', this.revFill));
    this.gear.appendChild(this.gearText);
    const speed = h('div', 'speed'); speed.appendChild(this.speedText);
    const unit = h('div', 'unit'); unit.appendChild(this.unitText);
    const dash = h('div', 'foc-dash foc-plate-d', this.rev, this.gear, speed, unit);
    const strength = h('b', ''); strength.appendChild(this.fanText); this.fan.append(fanBlades(), strength, this.fanKey, h('div', 'steps', ...this.fanSteps));
    const lamps = h('div', 'lamps');
    for (let i = 0; i < 5; i++) { const l = h('div', 'lamp'); this.lamps.push(l); lamps.appendChild(l); }
    const word = h('div', 'word'); word.appendChild(this.lightWord);
    this.lights.appendChild(lamps); this.lights.appendChild(word);
    const big = (label: string, now: Text, all: Text) => { const b = h('b', ''), small = h('small', ''); b.appendChild(now); small.appendChild(all); b.appendChild(small); return h('div', '', h('span', 'foc-label', label), b); }, face = h('span', ''); face.appendChild(this.cardText); this.card.appendChild(face); this.field.append(big('Place', this.placeText, this.ofText), big('Lap', this.lapText, this.lapsText), this.card);
    this.el = h('div', 'foc-hud',
      h('div', 'safe', this.field, clock, this.split, this.pen, prog, this.notesEl, dash, this.fan, this.hint, this.wrong, this.reset, this.lights));
    this.reset.addEventListener('click', () => this.ctx.host.resetCar());
    this.drawPrompts();
  }

  /** prompts inside the HUD name keys, so they are redrawn when the device changes */
  drawPrompts(): void {
    clear(this.reset); clear(this.hint);
    const pad = this.ctx.device === 'gamepad', touch = this.ctx.device === 'touch';
    this.fanKey.textContent = pad ? 'L3' : 'L'; this.fanKey.style.display = touch || pad && this.ctx.signs === 'plain' ? 'none' : '';
    const word = (t: string) => h('span', '', t);
    for (const part of touch ? [word('Stuck? Tap'), icon('reset')] : [word('Stuck? Press'), pad ? padKey(this.ctx.signs, 'road') : h('span', 'foc-key', 'R'), word('to go back on the road')]) this.reset.appendChild(part);
    this.hint.appendChild(icon('camera'));
    if (!touch) this.hint.appendChild(pad ? keyGlyph(this.ctx, 'up') : h('span', 'foc-key', 'P'));
    this.hint.appendChild(document.createTextNode('Photo'));
  }

  /** the rev scale ends at this car's limiter */
  setCar(car: CarId): void {
    const spec = CAR_SPEC[car] ?? CAR_SPEC.vesper; this.limit = spec.limit; this.electric = !!spec.electric;
    this.lRev = this.lRed = -1; this.lGear = this.lPower = -99; this.lHot = this.lShift = this.lWins = false;
    toggle(this.rev, 'power', this.electric); toggle(this.rev, 'hot', false); toggle(this.rev, 'wins', false); toggle(this.gear, 'shift', false);
  }

  private drawRevs(f: HudFrame): void {
    const max = f.rpmMax > 0 ? f.rpmMax : this.limit;
    const redline = f.rpmRedline > 0 ? f.rpmRedline : max * 0.9;
    let rv = Math.round(f.rpm / max * 80); if (rv > 80) rv = 80; if (rv < 0) rv = 0;
    if (rv !== this.lRev) { this.lRev = rv; this.revFill.style.transform = 'scaleX(' + rv / 80 + ')'; }
    const hot = f.rpm >= redline;
    if (hot !== this.lHot) { this.lHot = hot; toggle(this.rev, 'hot', hot); }
    if (f.shiftLight !== this.lShift) { this.lShift = f.shiftLight; toggle(this.gear, 'shift', f.shiftLight); }
    const red = Math.round(redline / max * 100);
    if (red !== this.lRed) { this.lRed = red; this.revRed.style.clipPath = 'inset(0 0 0 ' + red + '%)'; }
  }

  /** the bar of an electric car: -1 (all it can win back) .. 1 (all it has) */
  private drawPower(power: number): void {
    const v = Math.round(Math.max(-1, Math.min(1, power)) * (power < 0 ? REST : 1 - REST) * 80), wins = v < 0;
    if (v !== this.lPower) { this.lPower = v; this.revFill.style.transform = 'translateX(' + (REST + Math.min(0, v / 80)) * 100 + '%) scaleX(' + Math.abs(v) / 80 + ')'; }
    if (wins !== this.lWins) { this.lWins = wins; toggle(this.rev, 'wins', wins); }
  }

  setUnits(units: 'mph' | 'kmh'): void {
    this.units = units;
    this.unitText.data = units === 'mph' ? 'MPH' : 'KM/H';
    this.lSpeed = -1; this.lDist = -1;
  }

  /** a new run: notes, profile, everything back to nought */
  begin(info: RaceInfo): void {
    this.notes = info.notes;
    this.length = Math.max(1, info.preview.length);
    this.profile.draw(info.preview);
    clear(this.notesEl);
    this.cells = new Array<NoteCell | null>(this.notes.length).fill(null);
    this.noteIdx = -1;
    this.lSec = this.lTenth = this.lSpeed = this.lRev = this.lProg = this.lDist = this.lLight = this.lRed = -1;
    this.lGear = -99; this.lGhost = -2;
    this.ghost.style.display = this.gap.style.display = info.ghost || info.rival || info.against ? 'block' : 'none';
    this.gapWho.data = info.rival ? 'Player 2' : info.against ?? 'Ghost'; toggle(this.ghost, 'rival', !!(info.rival || info.against));
    this.lGap = 99999; this.gapText.data = '';
    toggle(this.split, 'is-in', false); toggle(this.pen, 'is-in', false);
    this.measure();
  }

  /** the size of the progress strip in pixels, read once per run and on resize, never per frame */
  measure(): void {
    const r = this.strip.getBoundingClientRect();
    if (r.width > 0) { this.stripW = r.width; this.stripH = r.height; }
    this.lProg = -1; this.lGhost = -2;
  }

  private cell(i: number): NoteCell | null {
    if (i < 0 || i >= this.notes.length) return null;
    let c = this.cells[i];
    if (!c) {
      c = new NoteCell(this.notes[i]);
      this.cells[i] = c;
      this.notesEl.appendChild(c.el);
      // let the browser see the starting place before the first move, so that the cell slides in
      void c.el.offsetWidth;
    }
    return c;
  }

  private setNote(idx: number): void {
    const old = this.noteIdx < 0 ? idx : this.noteIdx;
    this.noteIdx = idx;
    // every cell near the old and the new place gets its slot again; this also covers a car put back down the road
    const from = Math.max(0, Math.min(old, idx) - 2), to = Math.min(this.notes.length - 1, Math.max(old, idx) + 4);
    for (let i = from; i <= to; i++) {
      const slot = i - idx;
      if (slot >= 0 && slot <= 3) { const c = this.cell(i); if (c) c.setSlot(slot); continue; }
      const c = this.cells[i];
      if (!c) continue;
      if (slot === -1) c.setSlot(-1);                    // the one just passed slides away
      else { c.el.remove(); this.cells[i] = null; }      // the rest leave the page
    }
  }

  frame(f: HudFrame): void {
    // ---- clock: whole seconds and tenths are separate text nodes; hundredths only matter at a split
    const t = f.time > 0 ? f.time : 0;
    const sec = Math.floor(t), tenth = Math.floor((t - sec) * 10);
    if (sec !== this.lSec) { this.lSec = sec; this.tMain.data = stageTime(sec).slice(0, -3); }
    if (tenth !== this.lTenth) { this.lTenth = tenth; this.tTenth.data = '.' + DIGIT[tenth]; }

    // ---- gap to the ghost, in tenths: minus and green when ahead
    const { race } = f, now = race ? race.place * 1000 + race.lap * 10 + Number(race.joker) : 0;
    if (now !== this.lRace) { this.lRace = now; toggle(this.field, 'on', !!race); if (race) { this.placeText.data = placeWord(race.place); this.ofText.data = ` of ${race.of}`; this.lapText.data = String(race.lap); this.lapsText.data = ` of ${race.laps}`; this.cardText.data = race.joker ? '\u2713' : 'J'; toggle(this.card, 'done', race.joker); } }
    if (f.ghostGap === f.ghostGap) {
      let gq = Math.round(f.ghostGap * 10); if (gq > 999) gq = 999; if (gq < -999) gq = -999;
      if (gq !== this.lGap) {
        this.lGap = gq;
        const a = gq < 0 ? -gq : gq;
        this.gapText.data = (gq < 0 ? '\u2212' : '+') + Math.floor(a / 10) + '.' + DIGIT[a % 10];
        toggle(this.gap, 'good', gq < 0); toggle(this.gap, 'bad', gq >= 0);
      }
    }

    // ---- speed, gear, revs
    const sp = Math.round((f.speed < 0 ? -f.speed : f.speed) * (this.units === 'mph' ? 2.236936 : 3.6));
    if (sp !== this.lSpeed) { this.lSpeed = sp; this.speedText.data = String(sp); }
    if (f.gear !== this.lGear) { this.lGear = f.gear; this.gearText.data = this.electric ? f.gear < 0 ? 'R' : 'D' : GEAR[f.gear + 1] ?? '-'; }
    if (this.electric) this.drawPower(f.power ?? 0); else this.drawRevs(f);
    const fan = f.fan === undefined ? -1 : Math.round(f.fan * 10);
    if (fan !== this.lFan) { // -1 none, 0 off, 7 to 10
      this.lFan = fan; toggle(this.fan, 'on', fan >= 0); toggle(this.fan, 'off', fan === 0); this.fanText.data = fan > 0 ? String(fan * 10) : 'Off'; this.fanSteps.forEach((e, i) => toggle(e, 'lit', fan >= 7 + i)); this.fan.style.setProperty('--turn', `${(4 / Math.max(fan, 1)).toFixed(2)}s`);
    }

    // ---- progress
    let fr = f.s / this.length; if (fr < 0) fr = 0; if (fr > 1) fr = 1;
    const pq = Math.round(fr * 400);
    if (pq !== this.lProg) {
      this.lProg = pq;
      const x = pq / 400;
      this.done.style.transform = 'scaleX(' + x + ')';
      const y = this.stripH * (1 - 0.06 - this.profile.heightAt(x) * 0.88);
      this.me.style.transform = 'translate(' + (x * this.stripW).toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    }
    const left = this.length - f.s;
    const dq = Math.round((left < 0 ? 0 : left) / (this.units === 'mph' ? 160.9344 : 100));
    if (dq !== this.lDist) { this.lDist = dq; this.distText.data = (dq / 10).toFixed(1) + (this.units === 'mph' ? ' miles' : ' km'); }
    if (f.ghostS === f.ghostS) {
      let gf = f.ghostS / this.length; if (gf < 0) gf = 0; if (gf > 1) gf = 1;
      const gq = Math.round(gf * 400);
      if (gq !== this.lGhost) {
        this.lGhost = gq;
        const x = gq / 400, y = this.stripH * (1 - 0.06 - this.profile.heightAt(x) * 0.88);
        this.ghost.style.transform = 'translate(' + (x * this.stripW).toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      }
    }

    // ---- pace notes: the current one is the first whose middle is still ahead
    const notes = this.notes;
    let idx = this.noteIdx < 0 ? 0 : this.noteIdx;
    while (idx < notes.length && f.s > (notes[idx].s + notes[idx].apex) * 0.5) idx++;
    while (idx > 0 && f.s < (notes[idx - 1].s + notes[idx - 1].apex) * 0.5 - 30) idx--; // after a reset the car can be further back
    if (idx !== this.noteIdx) this.setNote(idx);
    const cur = idx < notes.length ? this.cells[idx] : null;
    if (cur) {
      let dist = cur.note.s - f.s; if (dist < 0) dist = 0;
      // the bar empties over the last 200 m; the sign grows from 80% to full size over the same distance
      let nq = Math.round(dist / 200 * 50); if (nq > 50) nq = 50;
      if (nq !== cur.lastNear) { cur.lastNear = nq; cur.near.style.transform = 'scaleX(' + nq / 50 + ')'; }
      let gq = Math.round(dist / 200 * 10); if (gq > 10) gq = 10;
      if (gq !== cur.lastGrow) { cur.lastGrow = gq; cur.grow.style.transform = 'scale(' + (1.04 - gq * 0.022).toFixed(3) + ')'; }
    }

    // ---- messages
    if (f.wrongWay !== this.lWrong) { this.lWrong = f.wrongWay; toggle(this.wrong, 'is-in', f.wrongWay); }
    if (f.resetPrompt !== this.lReset) { this.lReset = f.resetPrompt; toggle(this.reset, 'is-in', f.resetPrompt); }
    if (f.photoHint !== this.lHint) { this.lHint = f.photoHint; toggle(this.hint, 'is-in', f.photoHint); }

    // ---- start lights: one more lamp each second, all green on "go"
    const cd = f.countdown;
    const light = cd > 5 ? 0 : cd > 0 ? 6 - Math.ceil(cd) : cd > -1.6 ? 6 : 7;
    if (light !== this.lLight) {
      const before = this.lLight;
      this.lLight = light;
      toggle(this.lights, 'is-in', light < 7);
      toggle(this.lights, 'go', light === 6);
      for (let i = 0; i < 5; i++) toggle(this.lamps[i], 'on', light >= i + 1 && light < 6);
      this.lightWord.data = light === 6 ? 'Go' : light === 0 ? 'Get ready' : light < 6 ? DIGIT[6 - light] : '';
      if (before >= 0 && light >= 1 && light <= 5) this.ctx.host.sound('count');
      else if (before >= 0 && before < 6 && light === 6) this.ctx.host.sound('go');
    }
  }

  showSplit(e: SplitEvent): void {
    const has = e.delta === e.delta && e.against !== 'none';
    this.splitK.data = (e.finish ? 'Finish' : 'Split ' + (e.index + 1)) + (has ? (e.against === 'best' ? ' \u00b7 best' : ' \u00b7 ' + e.against) : '');
    this.splitD.data = e.place ? placeWord(e.place) : has ? fmtDelta(e.delta) : stageTime(e.time);
    toggle(this.split, 'good', has && e.delta < 0);
    toggle(this.split, 'bad', has && e.delta >= 0);
    toggle(this.split, 'is-in', true);
    clearTimeout(this.splitTimer);
    this.splitTimer = window.setTimeout(() => toggle(this.split, 'is-in', false), 5000);
    this.ctx.host.sound('split');
  }

  showPenalty(seconds: number, reason: string): void {
    this.penK.data = reason;
    this.penD.data = seconds ? '+' + (Number.isInteger(seconds) ? seconds : seconds.toFixed(1)) + ' s' : '';
    toggle(this.pen, 'is-in', true);
    clearTimeout(this.penTimer);
    this.penTimer = window.setTimeout(() => toggle(this.pen, 'is-in', false), 4000);
    this.ctx.host.sound('penalty');
  }
}
