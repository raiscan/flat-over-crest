/**
 * The HUD: stage clock, splits, pace-note strip, progress, speed, gear and revs, the start lights and the few messages.
 * `frame()` runs every frame, so it only compares numbers and touches the page when something a viewer could see has
 * changed. Every block has a fixed size and `contain`, so a changed number never makes the browser lay out anything else.
 */

import { NOSE_PARTS } from '../shared/nose.ts';
import { RUNNERS } from '../shared/cheese.ts';
import { DodgeHUD, RingHUD } from './arena.ts';
import { PLANKS } from '../shared/ascent.ts';
import { hillTarget } from '../shared/climb.ts';
import { isStrip } from '../shared/strip.ts';
import { inShed } from '../shared/shed.ts';
import { CAR_SPEC, type CarId, type PaceNote, type Settings } from '../contracts.ts';
import type { HudFrame, RaceInfo, SplitEvent } from './types.ts';
import { keyGlyph, padKey, type Ctx } from './core.ts';
import { css } from './css.ts';
import { clear, h, toggle } from './dom.ts';
import { placeWord, delta as fmtDelta, stageTime } from './format.ts';
import { standing } from './privateer/journey.ts';
import { medalDisc, noteSign, noteTone, noteWords, icon, fanBlades } from './glyphs.ts';
import { MILE } from '../shared/privateer/motor.ts';
import { MAP_CSS, Navigation } from './hud/navigation.ts';
import { Signals, SIGNAL_CSS } from './hud/signals.ts';
import { FACE_CSS, Instruments } from './hud/face.ts';
import { chosen, type Choice, powerScale, redOf, revScale, topOf, navigation, type Satnav } from './hud/scales.ts';
import { PEDAL_CSS, Pedals } from './hud/pedals.ts';
import { ClubHud, PRACTICE_CSS } from './hud/practice.ts';
import { Profile } from './route.ts';

export const HUD_CSS = PRACTICE_CSS + PEDAL_CSS + MAP_CSS + FACE_CSS + SIGNAL_CSS + css`
.foc-hud { position: absolute; inset: 0; pointer-events: none; contain: layout style; transition: opacity .3s ease; opacity: 0; }
.foc-hud.is-in { opacity: 1; }
.foc-hud.is-hidden { opacity: 0 !important; }
.foc-hud .safe { position: absolute; inset: max(40u, env(safe-area-inset-top)) max(52u, env(safe-area-inset-right)) max(40u, env(safe-area-inset-bottom)) max(52u, env(safe-area-inset-left)); }
.foc-plate-d { background: rgba(8,10,11,.8); contain: layout paint style; }

.foc-hud.hill .foc-prog, .foc-hud.hill .foc-clock, .foc-hud:not(.hill) .foc-rise { display: none; }
.foc-rise { position: absolute; top: 0; left: 0; min-width: 240u; border-left: 7u solid var(--sig); padding: 14u 24u 10u; }
.foc-rise b { display: block; font: 600 86u/1 'FOC Cond', sans-serif; }
.foc-rise .foc-label, .foc-climb-goal .foc-label { font-size: 22u; }
.foc-climb-goal { position: absolute; right: 0; top: 0; padding: 14u 22u; min-width: 205u; text-align: right; }
.foc-climb-goal .goal { display: flex; align-items: center; justify-content: end; gap: 12u; margin-top: 5u; font: 600 50u/1 'FOC Cond', sans-serif; }
.foc-climb-goal .goal svg { width: 48u; height: 48u; }
.foc-climb-goal .personal { font-size: 26u; margin-top: 4u; color: var(--sig); }
.foc-climb-goal .personal:empty { display: none; }
.foc-climb-go { position: absolute; bottom: 0; left: 0; display: flex; align-items: center; gap: 14u; padding: 18u 24u; font-size: 32u; }
.foc-climb-go .foc-key { margin-left: 15u; }
.foc-climb-go .foc-key:first-child { margin-left: 0; }
.foc-hud:not(.hill) .foc-climb-goal, .foc-hud:not(.hill) .foc-climb-go, .foc-climb-go.away, .foc.touching .foc-climb-go { display: none; }
.foc-climb-ease { position: absolute; left: 50%; top: 150u; display: none; align-items: center; gap: 18u; padding: 14u 30u; transform: translateX(-50%); background: var(--sig); color: #17181b; font: 600 64u/1 'FOC Cond', sans-serif; }
.foc-hud.hill .foc-climb-ease.is-in { display: flex; }
.foc-climb-ease .foc-key { background: #17181b; color: var(--sig); }
.foc.compact .foc-climb-ease { top: 105u; font-size: 44u; padding: 9u 20u; }
.foc.compact .foc-climb-go { font-size: 24u; padding: 11u 16u; gap: 9u; }
.foc.compact .foc-rise b { font-size: 65u; }
.foc.compact .foc-rise, .foc.compact .foc-climb-goal { padding: 10u 17u; min-width: 165u; }
.foc.compact .foc-climb-goal .goal { font-size: 39u; }
.foc.compact .foc-climb-goal .goal svg { width: 35u; height: 35u; }

/* ---- clock */
.foc-hud.arena :is(.foc-clock, .foc-prog, .foc-lights) { display: none; }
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
.foc-field .card { width: 74u; height: 92u; border-radius: 8u; border: 4u solid #a15cff; color: #c9a2ff; display: grid; place-items: center; font: 700 58u/1 'FOC Cond', sans-serif; transition: transform .45s, background .2s; } .foc-field .card.done { background: #a15cff; color: #fff; transform: rotateY(180deg); } .foc-field .card span { display: block; } .foc-field .card.done span { transform: rotateY(180deg); } .foc-field .card.none { display: none; }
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

.foc-prog .next { position: absolute; top: 120u; left: 20u; right: 20u; display: flex; justify-content: space-between; border-top: 1u solid #ffffff44; padding-top: 8u; font: 600 23u/1 'FOC Cond', sans-serif; font-variant-numeric: tabular-nums; }
.foc-prog .next b { font-weight: 600; color: var(--sig); }
.foc-prog .lap .foc-profile { top: 77%; }
.foc-prog .lap .me, .foc-prog .lap .ghost { top: 88%; margin-top: -7u; }
.foc-prog .other { position: absolute; left: -6u; width: 12u; height: 14%; border-radius: 4u; background: #83dbff; box-shadow: 0 0 0 1u #09131b; }
.foc-hud .foc-prog { height: 165u; }
.foc.touching .foc-prog { height: 122u; }
.foc.touching .foc-prog .strip { top: 43u; height: 35u; }
.foc.touching .foc-prog .next { top: 83u; }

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
/* Keep the ladder and the next crest in sight. The old sign goes up, clear of the clock. */
.foc:not(.touching) .foc-hud.ascent .foc-notes { left: max(480u, calc(50% - 428u)); }
.foc:not(.touching) .foc-hud.ascent .foc-note-cell.gone { transform: translateY(-160u) scale(.6); }
.foc-note-cell.early { opacity: 0; }
.foc-note-cell.s1 .near, .foc-note-cell.s2 .near, .foc-note-cell.s3 .near, .foc-note-cell.s1 .extra, .foc-note-cell.s2 .extra, .foc-note-cell.s3 .extra { display: none; }
.foc-note-cell.s1 .main, .foc-note-cell.s2 .main, .foc-note-cell.s3 .main { font-size: 40u; top: 200u; letter-spacing: .06em; }

/* ---- speed, gear, revs */
.foc-dash { position: absolute; right: 0; bottom: 0; width: 464u; height: 236u; contain: layout paint style; }
.foc-hud.cabin .foc-dash { transform: scale(.81); transform-origin: right bottom; }
.foc-hud.cabin .foc-fan { bottom: 247u; }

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
.foc-lights { position: absolute; left: 50%; top: 286u; transform: translate(-50%, 0); opacity: 0; transition: opacity .5s ease; padding: 16u 24u 14u; text-align: center; } /* right under the pace notes: the road stays free */
.foc-lights.is-in { opacity: 1; }
.foc-lights .lamps { display: flex; gap: 14u; }
.foc-lights .lamp { width: 50u; height: 50u; border-radius: 50%; border: 3u solid rgba(243,240,232,.5); background: rgba(243,240,232,.06); transition: background .12s, border-color .12s, box-shadow .12s; }
.foc-lights .lamp.on { background: #ff3b30; border-color: #ff3b30; box-shadow: 0 0 24u rgba(255,59,48,.55); }
.foc-lights.go .lamp { background: var(--good); border-color: var(--good); box-shadow: 0 0 24u rgba(95,220,124,.55); }
.foc-lights .word { font: 600 32u/1 'FOC Cond', sans-serif; letter-spacing: .3em; text-indent: .3em; text-transform: uppercase; margin-top: 13u; height: 32u; }

/* ---- the dial of the fans, over the speed: how strong, in a number and in four steps */
.foc-fan { position: absolute; right: 0; bottom: 293u; width: 236u; height: 96u; display: none; } .foc-fan.on { display: block; }
.foc-fan .blades { position: absolute; left: 14u; top: 14u; width: 68u; height: 68u; color: var(--good); } .foc-fan .spin { transform-origin: 50% 50%; animation: foc-whirl var(--turn, .5s) linear infinite; }
.foc-fan b { position: absolute; left: 96u; top: 12u; font: 700 52u/1 'FOC Cond', sans-serif; } .foc-fan .foc-key { position: absolute; right: 14u; top: 16u; }
.foc-fan .steps { position: absolute; left: 98u; right: 16u; bottom: 14u; height: 12u; display: flex; gap: 6u; } .foc-fan .steps i { flex: 1; background: rgba(243,240,232,.2); } .foc-fan .steps i.lit { background: var(--good); }
.foc-fan.off .blades { color: var(--dim); } .foc-fan.off .spin { animation: none; } .foc-fan.off b { color: var(--bad); }
@keyframes foc-whirl { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { .foc-fan .spin { animation: none; } }

/* ---- phones: smaller blocks, same places */
.foc.compact .foc-lights { top: 214u; transform: translate(-50%, 0) scale(.7); transform-origin: top; }
.foc.compact .foc-note-cell { transform-origin: 50% 0; }
.foc.compact .foc-notes { transform: scale(.74); }
.foc.compact .foc-clock, .foc.compact .foc-split, .foc.compact .foc-pen { transform-origin: 0 0; }
.foc.compact .foc-prog { width: 300u; }
.foc.compact .foc-prog .next { font-size: 20u; }
.foc.compact:not(.touching) .foc-fan { transform: scale(.78); transform-origin: right bottom; }
.foc.compact .foc-msg { left: calc(50% - 64u); padding: 9u 17u; gap: 12u; font-size: 32u; }
.foc.compact:not(.touching) .foc-hud.raid.is-in ~ .foc-toast { left: 38%; max-width: calc(100% - 590u); text-align: center; }
.foc.compact .foc-msg.reset { font-size: 25u; }
.foc.compact .foc-msg.reset .more { display: none; }
/* ---- touch: thumbs own the bottom corners, so speed and gear move up under the clock */
.foc.touching .foc-hud .foc-dash { left: 0; right: auto; bottom: auto; top: 132u; transform: scale(.755); transform-origin: 0 0; }
.foc.touching .foc-fan { left: 364u; right: auto; bottom: auto; top: 132u; transform: scale(.875); transform-origin: 0 0; }
.foc.touching .foc-split { top: 364u; }
.foc.touching .foc-pen { top: 434u; }
.foc.touching .foc-hint { display: none; }
.foc.touching .foc-msg { top: 46%; }
.foc.touching .foc-msg.reset { top: 58%; }
/* Between the wheel and the co-driver there is room for one line of times, even with both cards showing. */
.foc.compact.touching .foc-hud .foc-dash { top: 126u; transform: scale(.71); }
.foc.compact.touching .foc-hud .foc-signals { top: 297u; transform: scale(.73); }
.foc.compact.touching .foc-split, .foc.compact.touching .foc-pen { top: 337u; height: 44u; padding: 0 12u; width: 280u; }
.foc.compact.touching .foc-pen { left: 288u; width: 223u; }
.foc.compact.touching :is(.foc-split, .foc-pen) .d { font-size: 34u; }
.foc.compact.touching :is(.foc-split, .foc-pen) .foc-label { font-size: 18u; }
.foc.compact.touching .foc-fan { top: 132u; left: 354u; width: 76u; height: 117u; transform: none; }
.foc.compact.touching .foc-fan .blades { left: 8u; top: 5u; width: 60u; height: 60u; }
.foc.compact.touching .foc-fan b { top: 66u; left: 0; width: 100%; font-size: 33u; text-align: center; }
.foc.compact.touching .foc-fan .steps { left: 8u; right: 8u; bottom: 7u; height: 7u; }
.foc.compact.touching .foc-msg.wrong { top: 201u; left: calc(50% - 43u); padding: 5u 14u; }
.foc.compact.touching .foc-msg.reset { top: 278u; left: calc(50% - 90u); }
`;

const DIGIT = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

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
    this.slot = slot; this.dress();
  }
  /** out in the open the next one may be a mile away: nobody wants to see it yet */
  setEarly(early: boolean): void { if (early !== this.early) { this.early = early; this.dress(); } }
  private early = false;
  private dress(): void { this.el.className = 'foc-note-cell ' + (this.slot < 0 ? 'gone' : 's' + this.slot) + (this.early ? ' early' : ''); }
}

export class Hud {
  private club?: ClubHud;
  private clockLabel = h('div', 'foc-label', 'Stage time');
  readonly el: HTMLElement;
  private units: 'mph' | 'kmh' = 'mph';
  private car: CarId = 'vesper';
  private dials?: RaceInfo['dials'];
  private cabin = false;
  private choice: Choice = 'car';
  // clock
  private rise = h('b', ''); private hillWord = h('div', 'foc-label'); private high = -1;
  private gate = h('div', 'foc-plate-d foc-climb-go');
  /** Shown until the rider has once been well past the planks on this hill. The bikes from the shed leave no mark, so that counts for this visit. */
  private ease = h('div', 'foc-climb-ease'); private easing = false; private past = new Set<string>();
  private tryWord = h('div', 'foc-label');
  private goal = h('div', 'goal');
  private personal = h('div', 'personal');
  private target = -1;
  private downTime?: number;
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
  /** on a circuit: place, lap, and a card that is turned over once the joker has been played */ private field = h('div', 'foc-field foc-plate-d'); private placeText = document.createTextNode(''); private lapLabel = document.createTextNode('Lap'); private lapText = document.createTextNode(''); private ofText = document.createTextNode(''); private lapsText = document.createTextNode(''); private cardText = document.createTextNode('J'); private card = h('div', 'card'); private lRace = -1;
  private done = h('div', 'done');
  private me = h('div', 'me');
  private ghost = h('div', 'ghost');
  private signals = new Signals();
  private mount = h('div', '');
  private map?: Navigation;
  private roads?: RaceInfo['roads'];
  private silver = 0;
  private satnav: Satnav = 'car';
  private low = false;
  private next = document.createTextNode('');
  private mountain = false;
  private tripText = document.createTextNode('');
  private splits: number[] = [];
  private lTrip = -1; private lNext = -1; private lAt = -1;
  // The four cars can be side by side at the line. Give each its own row.
  private dots = Array.from({ length: 4 }, (_, i) => {
    const dot = h('div', 'other'); dot.style.top = (i * 19) + '%'; return dot;
  });
  private lDots = [-1, -1, -1, -1];
  private moves: string[] = [];
  private distText = document.createTextNode('');
  private strip = h('div', 'strip');
  // notes
  private notesEl = h('div', 'foc-notes');
  private notes: PaceNote[] = [];
  private cells: (NoteCell | null)[] = [];
  private noteIdx = -1;
  // dash
  private ring = new RingHUD();
  private dodge = new DodgeHUD();
  private dash = h('div', 'foc-dash');
  private face?: Instruments | Pedals;
  // the fans
  readonly trickSeat = h('div', 'foc-trick-seat');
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
  private lSec = -1; private lTenth = -1;
  private lProg = -1; private lDist = -1; private lGhost = -2; private lWrong = false; private lReset = false;
  private lHint = false; private lLight = -1;
  private length = 1;
  private stripW = 360; private stripH = 60;
  private splitTimer = 0; private penTimer = 0;

  constructor(private ctx: Ctx) {
    const clock = h('div', 'foc-clock foc-plate-d', this.clockLabel,
      h('div', 't', h('span', '', this.tMain), h('span', 'tenth', this.tTenth)), this.gap);
    const gapB = h('b', ''); gapB.appendChild(this.gapText);
    this.gap.appendChild(h('span', 'foc-label', this.gapWho)); this.gap.appendChild(gapB);
    this.split.appendChild(h('span', 'foc-label', this.splitK)); this.split.appendChild(h('span', 'd', this.splitD));
    this.pen.appendChild(h('span', 'foc-label', this.penK)); this.pen.appendChild(h('span', 'd', this.penD));
    this.strip.appendChild(this.profile.el); this.strip.appendChild(this.done); this.strip.append(...this.dots, this.ghost); this.strip.appendChild(this.me);
    const dist = h('b', ''); dist.appendChild(this.distText);
    const prog = h('div', 'foc-prog foc-plate-d', h('div', 'row', h('span', 'foc-label', 'To go'), h('span', 'foc-label', dist)), this.strip,
      h('div', 'next', h('span', '', this.tripText), h('b', '', this.next)));
    const strength = h('b', ''); strength.appendChild(this.fanText); this.fan.append(fanBlades(), strength, this.fanKey, h('div', 'steps', ...this.fanSteps));
    const lamps = h('div', 'lamps');
    for (let i = 0; i < 5; i++) { const l = h('div', 'lamp'); this.lamps.push(l); lamps.appendChild(l); }
    const word = h('div', 'word'); word.appendChild(this.lightWord);
    this.lights.appendChild(lamps); this.lights.appendChild(word);
    const big = (label: Text, now: Text, all: Text) => { const b = h('b', ''), small = h('small', ''), above = h('span', 'foc-label'); above.appendChild(label); b.appendChild(now); small.appendChild(all); b.appendChild(small); return h('div', '', above, b); }, face = h('span', ''); face.appendChild(this.cardText); this.card.appendChild(face); this.field.append(big(document.createTextNode('Place'), this.placeText, this.ofText), big(this.lapLabel, this.lapText, this.lapsText), this.card);
    this.el = h('div', 'foc-hud',
      h('div', 'safe', this.ring.el, this.dodge.el, h('div', 'foc-rise foc-plate-d', this.hillWord, this.rise), this.gate, this.ease,
        h('div', 'foc-plate-d foc-climb-goal', this.tryWord, this.goal, this.personal), this.field, clock, this.split, this.pen, this.mount, prog, this.notesEl, this.dash, this.signals.el, this.fan, this.trickSeat, this.hint, this.wrong, this.reset, this.lights));
    this.reset.addEventListener('click', () => this.ctx.host.resetCar());
    this.signals.begin(false); this.drawPrompts();
  }

  /** prompts inside the HUD name keys, so they are redrawn when the device changes */
  drawPrompts(): void {
    if (this.face instanceof Pedals) this.face.device();
    clear(this.reset); clear(this.hint);
    const pad = this.ctx.device === 'gamepad', touch = this.ctx.device === 'touch';
    this.fanKey.textContent = pad ? 'L3' : 'L'; this.fanKey.style.display = touch || pad && this.ctx.signs === 'plain' ? 'none' : '';
    const word = (t: string, cls = '') => h('span', cls, t);
    for (const part of touch ? [word('Stuck? Tap'), icon('reset')] : [word('Stuck? Press'), pad ? padKey(this.ctx.signs, 'road') : h('span', 'foc-key', 'R'), word('to go back on the road', 'more')]) this.reset.appendChild(part);
    clear(this.gate); clear(this.ease);
    const pedals = (this.dials?.car ?? this.car) === 'secondwind';
    if (!touch && !pedals) this.ease.append(pad ? padKey(this.ctx.signs, 'go') : keyGlyph(this.ctx, 'up'));
    this.ease.append(word(pedals ? 'Stop pedalling!' : 'Let go!'));
    if (!touch) {
      this.gate.append(keyGlyph(this.ctx, 'left', 'right'), word('Aim'));
      if (pedals) {
        this.gate.append(pad ? padKey(this.ctx.signs, 'brake') : h('span', 'foc-key', 'S'),
          pad ? padKey(this.ctx.signs, 'go') : keyGlyph(this.ctx, 'up'), word('Pedal in turn'),
          pad ? padKey(this.ctx.signs, 'horn') : h('span', 'foc-key', 'B'), word('Blow on the hill'));
      } else this.gate.append(pad ? padKey(this.ctx.signs, 'go') : keyGlyph(this.ctx, 'up'), word('Go!'));
      this.gate.append(pad ? padKey(this.ctx.signs, 'road') : h('span', 'foc-key', 'R'), word('Again'));
    }
    this.hint.appendChild(icon('camera'));
    if (!touch) this.hint.appendChild(pad ? keyGlyph(this.ctx, 'up') : h('span', 'foc-key', 'P'));
    this.hint.appendChild(document.createTextNode('Photo'));
  }

  choose(settings: Settings): void {
    this.setCar(settings.car);
    const low = settings.quality === 'low';
    if (this.satnav !== settings.satnav || this.low !== low) {
      this.satnav = settings.satnav; this.low = low;
      this.navigate();
    }
    this.setUnits(settings.units);
    if (this.choice !== settings.instruments) { this.choice = settings.instruments; this.face = undefined; }
  }
  setCar(car: CarId): void { if (car !== this.car) { this.car = car; this.face = undefined; } }
  setUnits(units: 'mph' | 'kmh'): void {
    if (units !== this.units) { this.units = units; this.face = undefined; this.lTrip = this.lNext = this.lDist = -1; this.map?.changeUnits(); }
  }

  private navigate() {
    const kind = navigation(this.dials?.car ?? this.car, this.satnav, this.dials?.year);
    this.map = undefined; clear(this.mount);
    if (kind !== 'off' && this.roads) {
      this.map = new Navigation(this.roads, this.silver, kind === 'portable', this.low);
      toggle(this.map.el, 'small-lap', !!this.roads.once && this.satnav === 'car');
      this.mount.append(this.map.el);
    }
    toggle(this.el, 'guided', !!this.map);
  }

  private fit(max = 0, red = 0) {
    const d = this.dials, id = d?.car ?? this.car, spec = CAR_SPEC[id] ?? CAR_SPEC.vesper;
    if (id === 'secondwind') {
      const pedals = new Pedals(this.ctx, this.units === 'mph');
      this.dash.replaceChildren(pedals.el); this.signals.el.dataset.face = 'pedals';
      return this.face = pedals;
    }
    const scale = spec.electric ? powerScale(d?.out ?? 350, d?.back ?? 180) : revScale(d?.high || max || topOf(spec.limit, id), d?.red || red || redOf(spec.limit));
    const face = new Instruments({ feet: id === 'soletrader', face: chosen(id, this.choice), scale, mph: this.units === 'mph', top: d?.top ?? 220, night: !!d?.night, counter: d?.odometer !== undefined ? 'ODO' : id === 'bull' ? 'HOURS' : 'TRIP' });
    this.dash.replaceChildren(face.el); this.signals.el.dataset.face = face.spec.face;
    return this.face = face;
  }

  /** a new run: notes, profile, everything back to nought */
  begin(info: RaceInfo): void {
    this.club?.el.remove(); toggle(this.el, 'club', !!info.practice);
    this.club = info.practice && new ClubHud(info.practice, info.preview);
    if (this.club) this.el.firstElementChild!.appendChild(this.club.el);
    const raid = standing(this.ctx.host.privateer); toggle(this.el, 'raid', !!raid); const strip = isStrip(info.spec); toggle(this.el, 'strip', strip); this.clockLabel.textContent = raid || (strip ? 'Time' : 'Stage time');
    toggle(this.el, 'hill', !!info.spec.hill); this.high = this.target = -1; toggle(this.ease, 'is-in', this.easing = false);
    this.dials = info.dials; this.fit(); if (info.spec.hill) this.drawPrompts(); this.signals.begin(!!info.dials?.blown);
    toggle(this.el, 'arena', !!info.spec.arena); toggle(this.el, 'survive', info.spec.arena === 'survive');
    this.ring.el.hidden = info.spec.arena !== 'points'; this.dodge.el.hidden = info.spec.arena !== 'survive';
    toggle(this.el, 'for-points', !this.ring.el.hidden || !this.dodge.el.hidden);
    this.roads = info.spec.arena ? undefined : info.roads; this.silver = info.preview.medals.silver; this.navigate();
    this.mountain = info.spec.place === 'nose'; toggle(this.el, 'ascent', this.mountain); this.tripText.data = '';
    this.splits = info.preview.splits; this.lTrip = this.lNext = this.lAt = -1;
    toggle(this.strip, 'lap', !!info.roads?.once);
    for (const dot of this.dots) dot.hidden = true;
    this.notes = info.notes;
    this.length = Math.max(1, info.preview.length);
    this.profile.draw(info.preview);
    clear(this.notesEl);
    this.cells = new Array<NoteCell | null>(this.notes.length).fill(null);
    this.noteIdx = -1;
    this.lSec = this.lTenth = this.lProg = this.lDist = this.lLight = -1; this.lRace = -1;
    this.lGhost = -2;
    this.ghost.style.display = this.gap.style.display = info.ghost || info.rival || info.against ? 'block' : 'none';
    this.gapWho.data = info.rival ?? info.against ?? 'Ghost'; toggle(this.ghost, 'rival', !!(info.rival || info.against));
    this.lGap = 99999; this.gapText.data = '';
    toggle(this.split, 'is-in', false); toggle(this.pen, 'is-in', false);
    this.measure();
  }

  /** the size of the progress strip in pixels, read once per run and on resize, never per frame */
  measure(): void {
    this.map?.measure();
    const r = this.strip.getBoundingClientRect();
    if (r.width > 0) { this.stripW = r.width; this.stripH = r.height; }
    this.lProg = -1; this.lGhost = -2; this.lDots.fill(-1);
    for (let i = 0; i <= 400; i++) {
      const x = i / 400, y = this.roads?.once ? 0 : this.stripH * (.94 - this.profile.heightAt(x) * .88);
      this.moves[i] = `translate(${(x * this.stripW).toFixed(1)}px,${y.toFixed(1)}px)`;
    }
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
    if (f.ring) { this.ring.frame(f.ring); return; }
    if (f.dodge) { this.dodge.frame(f.dodge, this.ctx.device === 'touch'); return; }
    this.club?.frame(f, this.units);
    if (f.climb?.down) {
      const { started, id, down } = f.climb, code = -10 - down.place - Number(started) * 16;
      if (code !== this.high) {
        this.high = code; this.rise.textContent = placeWord(down.place) + ' / ' + (RUNNERS.length + 1);
        this.hillWord.textContent = 'Race them down'; toggle(this.gate, 'away', started);
      }
      const best = this.ctx.host.hillBook?.down.fastest;
      if (this.target !== -2 || this.downTime !== best?.time) {
        this.target = -2; this.downTime = best?.time; this.tryWord.textContent = 'To the chalk';
        this.personal.textContent = inShed(id) ? 'Just for fun' : best ? 'Best ' + stageTime(best.time) : '';
        clear(this.goal); this.goal.append(icon('clock'), h('span', '', stageTime(f.time).slice(0, -1)));
      }
      if (Math.floor(f.time * 10) !== 10 * this.lSec + this.lTenth) this.goal.lastChild!.textContent = stageTime(f.time).slice(0, -1);
    } else if (f.climb) {
      const { height, hill, started, id } = f.climb, feet = this.units === 'mph', unit = feet ? .3048 : 1, suffix = feet ? ' ft' : ' m';
      const now = Math.floor(height / unit), code = now * 4 + Number(feet) + (started ? 2 : 0);
      const best = this.ctx.host.hillBook?.best(hill), fun = inShed(id), timed = !fun && best?.time != null;
      const which = fun || timed ? 0 : height < hill.bronze ? 1 : height < hill.silver ? 2 : 3;
      const target = (f.climbTry ?? 1) * 16 + which * 4 + Number(feet) + (timed ? 2 : 0);
      if (this.target !== target) {
        this.target = target;
        this.tryWord.textContent = 'Try ' + (f.climbTry ?? 1) + ' of 3';
        this.personal.textContent = fun ? 'Just for fun' : best ? 'Best ' + (best.time === null ? Math.floor(best.height / unit) + suffix : stageTime(best.time)) : '';
        clear(this.goal);
        if (timed) this.goal.append(icon('clock'), h('span', '', stageTime(f.time).slice(0, -1)));
        else {
          const next = which === 1 ? hill.bronze : which === 2 ? hill.silver : hill.rise;
          this.goal.append(fun ? icon('flag') : medalDisc(which === 1 ? 'bronze' : which === 2 ? 'silver' : 'gold', undefined, 'bike'), h('span', '', hillTarget(next, feet)));
        }
      }
      const past = PLANKS[hill.hill] + 14; if ((f.climb.markS ?? 0) > past) this.past.add(hill.id);
      const ease = !!f.climb.ease && !this.past.has(hill.id) && !(best && (best.time !== null || best.s > past));
      if (ease !== this.easing) { this.easing = ease; toggle(this.ease, 'is-in', ease); }
      if (timed && Math.floor(f.time * 10) !== 10 * this.lSec + this.lTenth) this.goal.lastChild!.textContent = stageTime(f.time).slice(0, -1);
      if (code !== this.high) {
        this.high = code; this.rise.textContent = now + suffix;
        this.hillWord.textContent = hill.name;
        toggle(this.gate, 'away', started);
      }
    }
    // ---- clock: whole seconds and tenths are separate text nodes; hundredths only matter at a split
    const t = f.time > 0 ? f.time : 0;
    const sec = Math.floor(t), tenth = Math.floor((t - sec) * 10);
    if (sec !== this.lSec) { this.lSec = sec; this.tMain.data = stageTime(sec).slice(0, -3); }
    if (tenth !== this.lTenth) { this.lTenth = tenth; this.tTenth.data = '.' + DIGIT[tenth]; }

    // ---- gap to the ghost, in tenths: minus and green when ahead
    const { race } = f, one = race?.laps === 1, now = race ? race.laps * 1e5 + race.place * 1000 + race.lap * 10 + Number(race.joker) : 0;
    if (now !== this.lRace) { this.lRace = now; toggle(this.field, 'on', !!race); if (race) { this.placeText.data = placeWord(race.place); this.ofText.data = ` of ${race.of}`; this.lapLabel.data = one ? 'Qualifying' : 'Lap'; this.lapText.data = one ? 'One lap' : String(race.lap); this.lapsText.data = one ? '' : ` of ${race.laps}`; this.cardText.data = race.joker ? '\u2713' : 'J'; toggle(this.card, 'done', !!race.joker); toggle(this.card, 'none', race.joker === null); } }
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
    const face = this.face ?? this.fit(f.rpmMax, f.rpmRedline);
    if (face instanceof Pedals) face.show(f);
    else {
      const hours = ((this.dials?.running ?? 0) + t) / 3600;
      const reading = face.spec.counter === 'HOURS' ? hours : ((this.dials?.odometer ?? 0) + (f.trip ?? Math.max(0, f.s))) / (this.units === 'mph' ? MILE : 1000);
      face.show(f.speed, f.gear, f.kw ?? (f.power === undefined ? f.rpm : f.power * (f.power < 0 ? -face.spec.scale.low : face.spec.scale.high)), f.shiftLight, t, reading, hours, f.pose?.shed?.[1], f.pose?.shed?.[2]);
    }
    if (this.cabin !== !!f.cockpit) { this.cabin = !!f.cockpit; toggle(this.el, 'cabin', this.cabin); }
    this.signals.show(f);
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
      this.me.style.transform = this.moves[pq];
    }
    const left = this.length - f.s;
    const dq = Math.round((left < 0 ? 0 : left) / (this.units === 'mph' ? 160.9344 : 100));
    if (dq !== this.lDist) { this.lDist = dq; this.distText.data = (dq / 10).toFixed(1) + (this.units === 'mph' ? ' miles' : ' km'); }
    if (f.ghostS === f.ghostS) {
      let gf = f.ghostS / this.length; if (gf < 0) gf = 0; if (gf > 1) gf = 1;
      const gq = Math.round(gf * 400);
      if (gq !== this.lGhost) {
        this.lGhost = gq;
        this.ghost.style.transform = this.moves[gq];
      }
    }

    const mph = this.units === 'mph';
    if (this.mountain && f.pose) {
      const up = Math.max(0, Math.floor(f.pose.pos[1]));
      if (up !== this.lTrip) { this.lTrip = up; this.tripText.data = 'Height ' + up + ' m'; }
    } else if (face instanceof Instruments && face.spec.counter === 'ODO') {
      const trip = Math.floor((f.trip ?? Math.max(0, f.s)) / (mph ? MILE : 1000) * 100);
      if (trip !== this.lTrip) { this.lTrip = trip; this.tripText.data = 'Trip ' + (trip / 100).toFixed(2) + (mph ? ' mi' : ' km'); }
    }
    let at = 0;
    while (at < this.splits.length && f.s >= this.splits[at]) at++;
    const to = Math.max(0, Math.ceil(((this.splits[at] ?? this.length) - f.s) / (mph ? 9.144 : 10)));
    if (at !== this.lAt || to !== this.lNext) {
      this.lAt = at; this.lNext = to;
      this.next.data = (at === this.splits.length ? 'Finish' : this.mountain ? NOSE_PARTS[at + 1]![1] : f.race ? 'Line' : 'Split ' + (at + 1)) + ' · ' + to * 10 + (mph ? ' yd' : ' m');
    }
    if (f.race && f.others) for (let i = 0; i < f.others.length; i++) {
      const q = Math.max(0, Math.min(400, Math.round(400 * f.others[i].car.s / this.length)));
      if (this.lDots[i] !== q) { const dot = this.dots[i]; if (dot.hidden) dot.hidden = false; dot.style.transform = this.moves[q]; this.lDots[i] = q; }
    }

    // ---- pace notes: the current one is the first whose middle is still ahead
    const notes = this.notes;
    let idx = this.noteIdx < 0 ? 0 : this.noteIdx;
    while (idx < notes.length && f.s > (notes[idx].s + notes[idx].apex) * 0.5) idx++;
    while (idx > 0 && f.s < (notes[idx - 1].s + notes[idx - 1].apex) * 0.5 - 30) idx--; // after a reset the car can be further back
    if (idx !== this.noteIdx) this.setNote(idx);
    for (let i = idx; i < idx + 4 && i < notes.length; i++) { const { from } = notes[i]; if (from !== undefined) this.cells[i]?.setEarly(f.s < from); }
    this.map?.show(f, notes, idx, mph);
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
    if (e.place) this.clockLabel.textContent = standing(this.ctx.host.privateer, e.place) || 'Stage time';
    const has = e.delta === e.delta && e.against !== 'none';
    this.splitK.data = (e.finish ? 'Finish' : this.mountain ? NOSE_PARTS[e.index + 1]![1] : 'Split ' + (e.index + 1)) + (has ? (e.against === 'best' ? ' \u00b7 best' : ' \u00b7 ' + e.against) : '');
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
