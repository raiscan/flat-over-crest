/** The career: the page with the five licences, and the page after a test or a road of a rally. */

import { CAR_SPEC, CIRCUITS, type StageSpec } from '../contracts.ts';
import { LEVELS, levelOf, more, testOf, type CareerResults, type Goal, type Level } from '../shared/career.ts';
import type { Grade } from '../shared/prizes.ts';
import { pointed } from './aloud.ts';
import type { NavInput, ResultsData } from './types.ts';
import { ActionBar, Prompts, cycle, pageHead, type Ctx, type Plan, type Screen } from './core.ts';
import { Payout, PurseTag, confetti } from './cups.ts';
import { css } from './css.ts';
import { add, clear, h, s, svg, toggle } from './dom.ts';
import { delta, medalWord, placeWord, speedValue, stageTime } from './format.ts';
import { INK, SIGNAL, icon, medalDisc, trophy } from './glyphs.ts';
import { SetupKey, n1, path, stroke } from './setup.ts';

/** the colour of a licence: red like the learner's plate, then one for each step up */
const TONE: Record<Level['id'], string> = { l: '#d5202a', c: '#1f8a3f', n: '#1f5fc4', i: '#7b35a8', w: '#c98a12' };
const MEDAL = [null, 'bronze', 'silver', 'gold'] as const;

export const CAREER_CSS = css`
.foc-career .rows { position: absolute; left: 0; top: 88u; display: flex; flex-direction: column; gap: 11u; }
.foc-level { display: flex; align-items: center; gap: 12u; transition: opacity .2s; }
.foc-level.shut { opacity: .42; }
.foc-plate { position: relative; flex: none; width: 124u; height: 130u; margin-right: 8u; background: #f6f4ee; border-radius: 10u; text-align: center; box-shadow: 0 4u 16u rgba(0,0,0,.4); }
.foc-plate b { position: absolute; left: 0; right: 0; top: 4u; font: 700 106u/1 'FOC Cond', sans-serif; color: var(--tone); }
.foc-plate small { position: absolute; left: 0; right: 0; bottom: 9u; font: 600 19u/1 'FOC Cond', sans-serif; letter-spacing: 0; text-transform: uppercase; color: #33383b; }
.foc-plate .foc-ico { position: absolute; right: -12u; top: -12u; width: 46u; height: 46u; padding: 9u; border-radius: 50%; background: var(--good); color: #0c1410; }
.foc-level.shut .foc-plate .foc-ico { background: #14181a; color: var(--ink); }
.foc-level .foc-tile { width: 182u; height: 130u; }
.foc-level .foc-tile .pic { top: 7u; height: 79u; opacity: .8; }
.foc-level .foc-tile b { font-size: 30u; bottom: 9u; letter-spacing: .02em; color: var(--ink); }
.foc-level .foc-tile .foc-medal { position: absolute; right: -8u; top: -10u; width: 54u; height: 54u; z-index: 1; filter: drop-shadow(0 2u 6u rgba(0,0,0,.6)); }
.foc-level .foc-tile .foc-cup { position: absolute; left: 50%; top: 6u; width: 80u; height: 80u; margin-left: -40u; }
.foc-level .foc-tile.at { transform: scale(1.06); z-index: 2; background: rgba(20,23,25,.94); }
.foc-level .foc-tile.at::after { border: max(3px, 5u) solid var(--sig); }
.foc-level .foc-tile.at .pic { opacity: 1; }
/* what comes next: its word lies on a yellow label that beckons */
.foc-level .foc-tile.next b { left: 5u; right: 5u; bottom: 5u; padding: 5u 0 4u; border-radius: 5u; background: var(--sig); color: #14181a; animation: foc-here .8s ease-in-out infinite alternate; }
@keyframes foc-here { to { transform: scale(1.09); } }
.foc-level .roads { position: absolute; left: 10u; top: 10u; display: flex; flex-direction: column; gap: 6u; }
.foc-level .roads i { width: 15u; height: 15u; border-radius: 50%; border: max(1.5px, 2.5u) solid var(--ink); opacity: .8; } .foc-level .roads i.on { background: var(--sig); border-color: var(--sig); opacity: 1; }
.foc-career .foc-note { position: absolute; left: 0; top: 806u; margin: 0; min-height: 0; max-width: 1240u; font-size: 38u; color: var(--ink); } .foc-career .foc-note small { font-size: 28u; color: var(--dim); margin-left: 22u; }
.foc-career .who { position: absolute; right: 0; top: 92u; text-align: right; } .foc-career .who .name { display: flex; align-items: center; justify-content: flex-end; gap: 10u; font: 700 96u/1 'FOC Cond', sans-serif; text-transform: uppercase; margin-top: 8u; }
.foc-career .who .chev { width: 60u; height: 72u; padding: 14u 8u; color: var(--sig); pointer-events: auto; } .foc-career .who .chev .foc-ico { width: 44u; height: 44u; }
.foc.compact .foc-career .rows { top: 46u; gap: 6u; } .foc.compact .foc-level { gap: 8u; }
.foc.compact .foc-plate { width: 78u; height: 84u; border-radius: 7u; } .foc.compact .foc-plate b { font-size: 68u; } .foc.compact .foc-plate small { font-size: 12u; bottom: 6u; } .foc.compact .foc-plate .foc-ico { width: 30u; height: 30u; padding: 6u; right: -8u; top: -6u; }
.foc.compact .foc-level .foc-tile { width: 130u; height: 84u; } .foc.compact .foc-level .foc-tile .pic { top: 4u; height: 52u; } .foc.compact .foc-level .foc-tile b { font-size: 21u; bottom: 6u; } .foc.compact .foc-level .foc-tile .foc-medal { width: 36u; height: 36u; }
.foc.compact .foc-level .foc-tile .foc-cup { width: 50u; height: 50u; margin-left: -25u; top: 6u; } .foc.compact .foc-level .roads { left: 7u; top: 7u; gap: 4u; } .foc.compact .foc-level .roads i { width: 10u; height: 10u; }
.foc.compact .foc-level .foc-tile.next b { left: 3u; right: 3u; bottom: 3u; padding: 3u 0 2u; }
.foc.compact .foc-career .foc-note { top: 176u; left: auto; right: 0; width: 400u; max-width: none; text-align: right; font-size: 28u; line-height: 1.22; } /* beside the tests: under them it would be in the way of the buttons */ .foc.compact .foc-career .foc-note small { font-size: 20u; margin-left: 14u; }
.foc.compact .foc-career .who { top: 50u; } .foc.compact .foc-career .who .name { font-size: 58u; } .foc.compact .foc-career .who .chev { width: 48u; height: 56u; }

/* ---------- after a test or a road */
.foc-cres .main { position: absolute; left: 0; top: 96u; width: 980u; }
.foc-cres .side { position: absolute; right: 0; top: 104u; width: 700u; }
.foc-cres .value { display: flex; align-items: center; gap: 34u; margin-top: 12u; }
.foc-cres .value .t { font: 600 216u/.9 'FOC Cond', sans-serif; letter-spacing: -.005em; } .foc-cres .value .t small { font-size: 84u; letter-spacing: .02em; margin-left: 18u; }
.foc-cres .value .foc-medal { width: 120u; height: 120u; } .foc-cres .value .foc-cup { width: 190u; height: 190u; animation: foc-pop .8s cubic-bezier(.3,2.2,.5,1) .3s both; }
.foc-cres .medalword { font: 700 64u/1 'FOC Cond', sans-serif; letter-spacing: .06em; text-transform: uppercase; } .foc-cres .medalword small { display: block; font: 500 26u/1 'FOC Cond', sans-serif; letter-spacing: .1em; color: var(--dim); margin-top: 12u; }
.foc-cres .foc-earned { position: static; align-items: flex-start; margin-top: 40u; }
.foc-stamp { display: inline-block; margin: 34u 0 0 6u; padding: 12u 26u 10u; border: 8u solid currentColor; border-radius: 12u; color: var(--good); font: 700 84u/1 'FOC Cond', sans-serif; letter-spacing: .06em; text-transform: uppercase; transform: rotate(-4deg); animation: foc-stamp .4s cubic-bezier(.5,0,.8,.4) .55s both; }
@keyframes foc-stamp { from { opacity: 0; transform: rotate(-12deg) scale(2.6); } to { opacity: 1; transform: rotate(-4deg); } }
.foc-cres .foc-trow .d { width: 150u; text-align: right; font: 600 34u/1 'FOC Cond', sans-serif; } .foc-cres .foc-trow .t { width: 170u; text-align: right; } .foc-cres .foc-trow .no { width: 54u; font: 600 34u/1 'FOC Cond', sans-serif; color: var(--dim); }
.foc-cres .side .open { display: flex; align-items: center; gap: 22u; margin-top: 34u; } .foc.compact .foc-cres .side .open { font-size: 38u; gap: 14u; margin-top: 16u; }
.foc-cres .side .foc-trow { height: 62u; } .foc-cres .foc-trow.me { background: rgba(255,184,0,.16); } .foc-cres .foc-trow.me .k, .foc-cres .foc-trow.me .t, .foc-cres .foc-trow.me .no { color: var(--sig); }
.foc-card { position: relative; height: 430u; border-radius: 26u; background: linear-gradient(120deg, #f6f4ee, #dfe6e2); color: #1b1f21; box-shadow: 0 18u 60u rgba(0,0,0,.55); overflow: hidden; transform: rotate(2deg); animation: foc-pop .7s cubic-bezier(.3,2,.5,1) 1.1s both; }
.foc-card::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 88u; background: var(--tone); }
.foc-card .hd2 { position: absolute; left: 34u; top: 23u; color: #fff; font: 700 48u/1 'FOC Cond', sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.foc-card .foc-plate { position: absolute; right: 34u; top: 122u; margin: 0; width: 190u; height: 218u; box-shadow: none; border: 5u solid var(--tone); } .foc-card .foc-plate b { font-size: 186u; top: 2u; } .foc-card .foc-plate small { font-size: 29u; bottom: 12u; }
.foc-card dl { position: absolute; left: 34u; top: 122u; margin: 0; font: 500 24u/1 'FOC Cond', sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #6b7477; } .foc-card dd { margin: 5u 0 22u; font: 700 52u/1 'FOC Cond', sans-serif; letter-spacing: .02em; color: #1b1f21; }
.foc-card .foc-stamp { position: absolute; right: 60u; bottom: 6u; margin: 0; font-size: 58u; color: var(--tone); border-width: 6u; background: rgba(246,244,238,.8); animation-delay: 1.9s; }
.foc.compact .foc-cres .main { top: 50u; width: 660u; } .foc.compact .foc-cres .side { top: 56u; width: 480u; }
.foc.compact .foc-cres .medalword { font-size: 42u; } .foc.compact .foc-cres .medalword small { font-size: 19u; margin-top: 7u; } .foc.compact .foc-cres .value .t { font-size: 124u; } .foc.compact .foc-cres .value .t small { font-size: 52u; margin-left: 12u; } .foc.compact .foc-cres .value .foc-medal { width: 72u; height: 72u; } .foc.compact .foc-cres .value .foc-cup { width: 112u; height: 112u; } .foc.compact .foc-cres .value { gap: 22u; margin-top: 4u; }
.foc.compact .foc-stamp { font-size: 50u; margin-top: 18u; padding: 8u 16u 6u; border-width: 5u; } .foc.compact .foc-cres .foc-earned { margin-top: 20u; }
.foc.compact .foc-cres .side .foc-trow { height: 40u; font-size: 23u; } .foc.compact .foc-cres .foc-trow .t, .foc.compact .foc-cres .foc-trow .d, .foc.compact .foc-cres .foc-trow .no { font-size: 27u; } .foc.compact .foc-cres .foc-trow .t { width: 120u; } .foc.compact .foc-cres .foc-trow .d { width: 100u; } .foc.compact .foc-cres .foc-trow .no { width: 36u; } .foc.compact .foc-cres .foc-prompts { display: none; }
.foc.compact .foc-card { height: 286u; } .foc.compact .foc-card::before { height: 58u; } .foc.compact .foc-card .hd2 { left: 22u; top: 14u; font-size: 33u; } .foc.compact .foc-card .foc-plate { width: 124u; height: 146u; right: 22u; top: 80u; } .foc.compact .foc-card .foc-plate b { font-size: 120u; } .foc.compact .foc-card .foc-plate small { font-size: 19u; }
.foc.compact .foc-card dl { left: 22u; top: 78u; font-size: 17u; } .foc.compact .foc-card dd { font-size: 34u; margin: 3u 0 13u; } .foc.compact .foc-card .foc-stamp { font-size: 38u; right: 40u; }
`;

// ------------------------------------------------------------------------------------------------ the pictures, 206 x 118: one for each lesson

const DARK = '#26292b', ROAD = '#4a4e52', EARTH = '#8a5a34', SNOW = '#dfeefa', GRASS = '#3f6b3a', BLUE = '#58b7ff', RED = '#ff4a3d', GREEN = '#5fdc7c', GREY = '#8e959b';
type Bit = SVGElement;
const g = (at: string, ...kids: Bit[]) => s('g', { transform: at }, ...kids);
const ball = (cx: number, cy: number, r: number, fill: string, ry = r) => s('ellipse', { cx, cy, rx: r, ry, fill });
/** a small square car from the side, nose to the right; 0 0 is on the ground under its middle */
const car = (x: number, y: number, k = 1, turn = 0, tone = SIGNAL) => g(`translate(${x} ${y}) scale(${k}) rotate(${turn})`, path('M-46 -12V-27L-30 -31L-21 -47H15L29 -30L46 -26V-12Z', tone), path('M-17 -43H-4V-31H-23ZM1 -43H13L23 -31H1Z', DARK), path('M40 -25H46V-19H40Z', '#fff6d0'), ...[-27, 28].flatMap(cx => [ball(cx, -10, 11, DARK), ball(cx, -10, 5, '#d9d5ca')]));
const ground = (tone: string, y = 100) => path(`M8 ${y}H198V${y + 14}H8Z`, tone);
const flake = (x: number, y: number, r: number, w = 3) => stroke([0, 60, 120].map(a => { const c = Math.cos(a * Math.PI / 180) * r, q = Math.sin(a * Math.PI / 180) * r; return `M${n1(x - c)} ${n1(y - q)}L${n1(x + c)} ${n1(y + q)}`; }).join(''), SNOW, w);
const cloud = (x: number, y: number, k: number, tone: string) => g(`translate(${x} ${y}) scale(${k})`, path('M-44 18C-62 18 -62 -6 -44 -8C-42 -28 -14 -32 -6 -18C6 -30 34 -24 32 -6C52 -8 54 18 36 18Z', tone));
const bolt = (x: number, y: number, k = 1) => g(`translate(${x} ${y}) scale(${k})`, path('M8 0L-14 28H-1L-9 56L20 22H5L16 0Z', '#ffd21f'));
const winding = (d: string, w = 24) => [stroke(d, ROAD, w), stroke(d, INK, 3, { 'stroke-dasharray': '9 8', 'stroke-linecap': 'butt' })];
const PICS: Record<string, () => Bit[]> = {
  l1: () => [ground(EARTH), path('M24 14H62V92H24Z', DARK), ball(43, 28, 9, '#5b2320'), ball(43, 53, 9, '#5c4a1c'), ball(43, 78, 11, GREEN), car(140, 102, 0.92), stroke('M84 60H70M86 76H64', INK, 5)],
  l2: () => [ground(GRASS), path('M82 8H124L150 34V74L124 100H82L56 74V34Z', INK), path('M85 15H121L143 37V71L121 93H85L63 71V37Z', RED), path('M78 48H128V61H78Z', '#fff'), stroke('M26 102V30M180 102V30', GREY, 5), path('M26 30L50 40L26 50Z', SIGNAL), path('M180 30L156 40L180 50Z', SIGNAL)],
  l3: () => [...winding('M30 104C30 60 82 92 86 56S150 74 166 26', 26), path('M166 4L184 28L148 28Z', SIGNAL)],
  l4: () => [...winding('M20 98H116C156 98 156 44 116 44H88', 24), g('translate(46 34) scale(.86)', path('M-36 30C-36 20 -18 22 -10 22H22C30 22 32 8 38 2C44 4 44 28 30 30Z', '#e9c4a2'), ball(-2, 8, 21, '#c0653a'), stroke('M-2 8C6 8 6 -4 -4 -3C-16 -2 -16 18 0 19C14 20 17 4 10 -4', '#7d3a1d', 4), stroke('M38 4L36 -12M42 6L48 -8', '#e9c4a2', 3.4), ball(36, -13, 3.4, DARK), ball(48, -9, 3.4, DARK))],
  c1: () => [ground(EARTH, 104), stroke('M16 92C60 96 88 84 104 58M34 104C84 104 106 84 118 66', DARK, 7), g('translate(134 42) rotate(38)', path('M-20 -36C-20 -44 20 -44 20 -36V34C20 42 -20 42 -20 34Z', SIGNAL), path('M-15 -18H15L12 -6H-12ZM-14 24H14L12 14H-12Z', DARK), path('M-12 -4H12V12H-12Z', '#ffd874')), ball(30, 76, 11, '#c69c6d'), ball(48, 68, 14, '#d6b48a'), ball(66, 78, 9, '#c69c6d')],
  c2: () => [path('M10 114L78 12L112 60L134 34L196 114Z', '#5f7a86'), path('M78 12L96 38L84 34L74 42L62 36Z', '#fff'), stroke('M40 108H132C146 108 146 92 132 92H74C60 92 60 76 74 76H112C124 76 124 62 112 62H86', ROAD, 11), stroke('M40 108H132C146 108 146 92 132 92H74C60 92 60 76 74 76H112C124 76 124 62 112 62H86', INK, 1.8, { 'stroke-dasharray': '7 6' })],
  c3: () => [ground(GRASS), car(66, 102, 0.9), path('M140 102L146 66L166 54L186 70L192 102Z', GREY), path('M146 66L166 54L172 78L152 84Z', '#c9cdd1'), g('translate(128 40)', path('M0 -30L7 -10L28 -16L14 0L28 16L7 11L0 30L-7 11L-28 16L-14 0L-28 -16L-7 -10Z', '#ffd21f'), stroke('M-26 26L26 -26', RED, 9))],
  c4: () => [path('M8 112H198V104H120L92 82L40 104H8Z', EARTH), car(134, 66, 0.86, -12), stroke('M70 72C82 46 98 38 104 36', INK, 4, { 'stroke-dasharray': '7 8' }), stroke('M150 84V96M130 82V94', INK, 4)],
  n1: () => [flake(103, 50, 42, 8), flake(40, 34, 14, 4), flake(168, 40, 15, 4), flake(38, 82, 9), flake(172, 84, 10), path('M8 106C50 92 86 100 116 98S174 92 198 104V116H8Z', SNOW)],
  n2: () => [path('M8 6H198V112H8Z', '#141c36'), path('M58 14A24 24 0 1 0 74 52A30 30 0 0 1 58 14Z', '#ffe9a8'), ...[[104, 22], [142, 16], [172, 36], [122, 44]].map(([x, y]) => ball(x!, y!, 2.4, '#fff')), path('M120 80L198 58V104Z', '#fff2b8', { 'fill-opacity': 0.75 }), path('M8 100H198V112H8Z', ROAD), car(80, 102, 0.88)],
  n3: () => [cloud(104, 34, 1.15, '#9aa6b0'), stroke('M66 60L58 78M92 60L84 78M118 60L110 78M144 60L136 78M80 82L74 96M106 82L100 96M132 82L126 96', BLUE, 5.5), path('M8 102H198V114H8Z', ROAD), ball(74, 107, 26, '#7fb6d8', 4), ball(148, 108, 20, '#7fb6d8', 3.4)],
  n4: () => [ground(GRASS), car(110, 102, 0.95), stroke('M14 46H126M150 46H192M10 64H70M96 64H196M20 82H142M162 82H190', '#d9dfe2', 11, { 'stroke-opacity': 0.92 }), stroke('M34 28H92M118 28H176', '#aeb7bc', 9, { 'stroke-opacity': 0.8 })],
  i1: () => [path('M27 104A76 76 0 0 1 179 104Z', DARK), stroke('M36 100A67 67 0 0 1 133 40', INK, 7, { 'stroke-linecap': 'butt' }), stroke('M136 42A67 67 0 0 1 170 100', RED, 9, { 'stroke-linecap': 'butt' }), stroke('M103 98L158 62', SIGNAL, 7), ball(103, 98, 10, INK), stroke('M103 32V44M55 52L63 60M151 52L143 60', INK, 4)],
  i2: () => [path('M8 114C40 96 70 98 96 108S160 100 198 110V116H8Z', GRASS), g('translate(104 62) rotate(-8)', path('M-14 -28C-34 -62 -76 -62 -92 -44C-72 -44 -66 -36 -74 -30C-58 -32 -54 -24 -60 -18C-44 -22 -30 -18 -20 -12Z', '#fff'), path('M4 -34C10 -60 34 -72 56 -62C44 -56 44 -48 52 -44C38 -44 34 -38 38 -30C28 -32 20 -28 12 -20Z', '#dfe6ea')), car(104, 66, 0.98, -8), cloud(170, 92, 0.36, '#c9d3d9'), cloud(34, 84, 0.42, '#c9d3d9')],
  i3: () => [stroke('M42 118V72C42 44 62 34 96 34H200', '#c3d8e6', 52, { 'stroke-linecap': 'butt' }), stroke('M36 116C38 98 24 92 28 74C32 52 58 46 92 40M52 116C54 100 42 90 46 78C52 62 72 64 100 58', DARK, 5), g('translate(116 46) rotate(52) scale(.72)', path('M-20 -36C-20 -44 20 -44 20 -36V34C20 42 -20 42 -20 34Z', SIGNAL), path('M-15 -18H15L12 -6H-12ZM-14 24H14L12 14H-12Z', DARK), path('M-12 -4H12V12H-12Z', '#ffd874')), ball(78, 62, 9, '#fff'), ball(64, 74, 12, '#eef6fb'), ball(90, 76, 7, '#fff'), stroke('M150 96A34 34 0 0 0 180 70M180 70L168 72M180 70L182 83', SIGNAL, 6)],
  i4: () => [path('M8 114L70 40L104 82L136 52L198 114Z', '#5a6b74'), path('M70 40L84 57L72 62L58 54Z', '#fff'), cloud(118, 26, 1.1, '#77838d'), bolt(120, 40, 0.9), stroke('M58 24L50 40M38 34L30 50M176 40L168 56', BLUE, 5)],
  w1: () => [path('M8 104H198V116H8Z', '#b0552c'), cloud(50, 80, 1.0, '#d9a878'), cloud(28, 58, 0.62, '#c98f5c'), cloud(82, 92, 0.5, '#e3bd94'), car(140, 104, 0.9), stroke('M178 100V52M178 80H192V62M178 72H166V58', '#4d8a4a', 9)],
  w2: () => [path('M8 104H198V116H8Z', '#9fd6f5'), stroke('M30 110H58M88 111H120M150 110H180', '#fff', 3), ball(103, 62, 32, DARK, 42), ball(103, 70, 22, '#f6f4ee', 32), ball(94, 38, 5.4, '#fff'), ball(112, 38, 5.4, '#fff'), ball(95, 39, 2.6, DARK), ball(111, 39, 2.6, DARK), path('M96 47H110L103 57Z', '#ff9420'), path('M72 54C56 60 50 76 54 86C64 82 72 76 76 70ZM134 54C150 60 156 76 152 86C142 82 134 76 130 70Z', DARK), ball(90, 104, 13, '#ff9420', 5), ball(116, 104, 13, '#ff9420', 5)],
  w3: () => [path('M8 6H198V112H8Z', '#10182e'), path('M20 70C40 20 60 60 84 30S130 50 188 14V40C140 70 120 54 92 58S44 60 20 88Z', '#49d88a', { 'fill-opacity': 0.72 }), path('M40 60C70 36 90 50 120 34S170 34 190 26V44C150 54 110 50 40 74Z', '#9af0b8', { 'fill-opacity': 0.6 }), path('M8 112V88L18 66L28 88L36 72L46 94L54 80L62 100H146L156 78L164 94L176 66L188 92L198 82V112Z', '#0a0f1c'), ball(96, 98, 7, '#fff6d0'), ball(116, 98, 7, '#fff6d0')],
  w4: () => [cloud(74, 30, 1.2, '#5f6a73'), cloud(142, 34, 1.0, '#4a545c'), bolt(74, 46, 1.05), bolt(140, 46, 0.86), path('M8 114L40 92L80 106L126 88L198 114Z', '#39464e')],
};
const lesson = (id: string) => svg('0 0 206 118', 'pic', ...PICS[id]!());

/** the square plate of a licence, as on a learner's car */
export const plate = (level: Level, ...kids: (Node | null)[]) => { const el = h('div', 'foc-plate', h('b', '', level.id.toUpperCase()), h('small', '', level.name), ...kids); el.style.setProperty('--tone', TONE[level.id]); return el; };
const reached = (goal: Goal, value: number, units: 'mph' | 'kmh'): [string, string] => goal === 'bumps' || goal === 'flicks' ? [String(value), goal.slice(0, value === 1 ? -1 : undefined)] : goal === 'jump' ? [String(Math.floor(value)), 'metres'] : goal === 'speed' ? [String(speedValue(value, units)), units === 'mph' ? 'mph' : 'km/h'] : [stageTime(value), ''];
/** what the next medal asks for, in a few words */
function wish(goal: Goal, grade: Grade, silver: number, gold: number, units: 'mph' | 'kmh'): string {
  if (grade === 3) return ''; const next = grade === 2 ? gold : silver, [n, unit] = reached(goal, goal === 'jump' ? Math.ceil(next) : next, units);
  return `${grade === 2 ? 'Gold' : 'Silver'}: ${goal === 'bumps' ? (next ? `${n} ${unit}` : 'no bumps') : more(goal) ? `${n} ${unit}` : n}`;
}

/** 1st, 2nd … as it is read out */
const ORDER = ['First!', 'Second!', 'Third!', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];

/** what the co-driver says while a road of the career is being loaded; null: it is none */
export function lessonOf(spec: StageSpec, heat = false): string | null {
  if (CIRCUITS.includes(spec.place as never)) return heat ? 'One lap. Your place at the end is your place on the grid. The joker is closed!' : 'Once in the final you go the long way round. That is the joker!';
  for (const l of LEVELS) {
    const t = l.tests.find(q => q.road.id === spec.id), r = l.rally.roads.indexOf(l.rally.roads.find(q => q.id === spec.id)!); if (t) return t.line;
    if (r >= 0) return `${l.rally.name}, road ${r + 1} of ${l.rally.roads.length}. ` + (r ? 'All the times are added up.' : 'Seven others want to win it too.');
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ the five licences

/** the page before a road of a rally; null for the half-minute tests, which start at once */
function before(ctx: Ctx, id: string): Plan | null {
  if (testOf(id)) return null; const { career } = ctx.host, { rally } = levelOf(id), i = career.on?.id === id ? career.on.runs.length : 0;
  return { spec: rally.roads[i]!, over: `${rally.name}  \u00b7  Road ${i + 1} of ${rally.roads.length}`, go: () => career.start(id), from: 'career' };
}

export class CareerScreen implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private purse: PurseTag;
  private rows: { level: Level; el: HTMLElement; badge: HTMLElement; tiles: { id: string; el: HTMLElement }[] }[];
  private note = h('p', 'foc-note rise');
  private who = h('div', 'who rise');
  private r = 0; private c = 0; private inGarage = false;
  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx); this.purse = new PurseTag(ctx); this.note.style.setProperty('--i', '8'); this.who.style.setProperty('--i', '6');
    this.rows = LEVELS.map((level, r) => {
      const badge = plate(level), tile = (id: string, word: string, c: number, pic: Node | null) => {
        const el = h('button', 'foc-tile', pic, h('b', '', word)); el.type = 'button';
        el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.focus(r, c, false); });
        el.addEventListener('click', () => { if (ctx.device === 'touch' && (this.r !== r || this.c !== c)) this.focus(r, c); else { this.focus(r, c, false); this.go(); } });
        return { id, el };
      };
      const tiles = [...level.tests.map((t, c) => tile(t.id, t.word, c, lesson(t.id))), tile(level.rally.id, level.rally.name, 4, null)];
      const el = h('div', 'foc-level rise', badge, ...tiles.map(t => t.el)); el.style.setProperty('--i', String(r + 1));
      return { level, el, badge, tiles };
    });
    this.el = h('div', 'foc-screen foc-page foc-career', h('div', 'foc-shade left'), h('div', 'foc-safe', pageHead('Race / Career', this.purse.el), h('div', 'rows', ...this.rows.map(q => q.el)), this.who, this.note, this.prompts.el));
  }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Drive' }, ...(this.ctx.host.career.cars().length > 1 ? [{ nav: 'tabR' as const, label: 'Other car' }] : []), { nav: 'tabL', label: 'Garage' }, { nav: 'back', label: 'Back' }]); }
  enter(): void {
    const { career } = this.ctx.host, { next, on } = career; this.purse.update();
    for (const { level, el, badge, tiles } of this.rows) {
      const open = career.open(level.tests[0]!.id), passed = career.licensed(level); toggle(el, 'shut', !open); badge.querySelector('.foc-ico')?.remove(); if (passed || !open) badge.appendChild(icon(passed ? 'check' : 'lock'));
      for (const { id, el: t } of tiles) {
        const grade = career.grade(id), rally = id === level.rally.id; toggle(t, 'next', id === next); t.querySelectorAll('.foc-medal, .foc-cup, .roads').forEach(q => q.remove());
        if (rally) { t.prepend(trophy(grade)); if (on?.id === id) t.appendChild(h('div', 'roads', ...level.rally.roads.map((_, i) => h('i', i < on.runs.length ? 'on' : '')))); } else if (grade) t.appendChild(medalDisc(MEDAL[grade]));
      }
    }
    this.car(); this.refresh(); if (this.inGarage) { this.inGarage = false; this.focus(this.r,this.c,false); return; } const r = LEVELS.indexOf(levelOf(next)); this.focus(r, this.rows[r]!.tiles.findIndex(t => t.id === next), false);
  }
  private car(): void {
    const spec = CAR_SPEC[this.ctx.settings().car], several = this.ctx.host.career.cars().length > 1, chev = (way: 'left' | 'right') => { const b = h('button', 'chev', icon(way)); b.type = 'button'; b.addEventListener('click', () => this.swap(way === 'left' ? -1 : 1)); return b; };
    clear(this.who); add(this.who, [h('div', 'foc-label foc-shadow', 'Your car'), h('div', 'name foc-shadow', several && chev('left'), spec.name, several && chev('right'))]);
  }
  private swap(way: -1 | 1): void {
    const cars = this.ctx.host.career.cars(), now = this.ctx.settings().car, next = cycle(cars, now, way); if (next === now) return;
    this.ctx.host.sound('move'); this.ctx.change(x => { x.car = next; }); this.car();
  }
  private focus(r: number, c: number, sound = true): void {
    r = (r + LEVELS.length) % LEVELS.length; c = (c + 5) % 5; if (sound && (r !== this.r || c !== this.c)) this.ctx.host.sound('move'); this.r = r; this.c = c;
    this.rows.forEach((q, i) => q.tiles.forEach((t, k) => toggle(t.el, 'at', i === r && k === c)));
    const [line, small] = this.words(); clear(this.note); add(this.note, [line, small ? h('small', '', small) : null]);
  }
  private words(): [string, string] {
    const { career } = this.ctx.host, { level, tiles } = this.rows[this.r]!, { id } = tiles[this.c]!, test = testOf(id), grade = career.grade(id), n = level.rally.roads.length;
    if (!career.open(level.tests[0]!.id)) return [`Win a cup in the ${LEVELS[this.r - 1]!.rally.name} first.`, ''];
    if (test) return [test.line, ''];
    if (!career.open(id)) { const left = level.tests.filter(t => !career.grade(t.id)).length; return [left === 1 ? 'One more test, then you may drive here.' : `Pass ${left === 4 ? 'all four tests' : `${left} more tests`} first.`, '']; }
    if (career.on?.id === id) return [`Next is road ${career.on.runs.length + 1} of ${n}: ${level.rally.roads[career.on.runs.length]!.name}.`, ''];
    return [grade === 3 ? 'You won it! Nobody was faster.' : `${['', 'One', 'Two', 'Three', 'Four', 'Five'][n]} roads, seven others. Come in the first three!`, ''];
  }
  says(): string[] { const { level } = this.rows[this.r]!; return [level.name, level.tests[this.c]?.word ?? level.rally.name, this.words()[0]]; }
  private go(): void {
    const { host } = this.ctx, { id } = this.rows[this.r]!.tiles[this.c]!; if (!host.career.open(id)) { host.sound('penalty'); return; }
    host.sound('select'); const road = before(this.ctx, id); if (road) this.ctx.ready(road); else host.career.start(id);
  }
  nav(input: NavInput): void {
    if (input === 'up') this.focus(this.r - 1, this.c); else if (input === 'down') this.focus(this.r + 1, this.c);
    else if (input === 'left') this.focus(this.r, this.c - 1); else if (input === 'right') this.focus(this.r, this.c + 1);
    else if (input === 'ok') this.go(); else if (input === 'tabR') this.swap(1);
    else if (input === 'tabL') {
      const { id } = this.rows[this.r]!.tiles[this.c]!, spec = testOf(id)?.road ?? before(this.ctx,id)?.spec;
      if (spec) this.ctx.consider(spec);
      this.inGarage = true; this.ctx.host.sound('select'); this.ctx.open('garage', true);
    }
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.open('race'); }
  }
}

// ------------------------------------------------------------------------------------------------ after a test, or a road of a rally

export class CareerResultsScreen implements Screen {
  private setup: SetupKey;
  readonly el: HTMLElement;
  private safe = h('div', 'foc-safe');
  private prompts: Prompts; private bar: ActionBar; private purse: PurseTag; private earned: Payout;
  private bits: HTMLElement | null = null;
  private data: CareerResults | null = null; private paid = false; private since = 0;
  constructor(private ctx: Ctx, private on: { next: (road: Plan) => void; replay: () => void; retry: () => void; quit: () => void }) {
    this.setup = new SetupKey(ctx); this.prompts = new Prompts(ctx); this.bar = new ActionBar(ctx); this.purse = new PurseTag(ctx); this.earned = new Payout(ctx, this.purse); this.bar.el.style.setProperty('--i', '9');
    this.el = h('div', 'foc-screen foc-cres', h('div', 'foc-shade full'), this.safe);
  }
  show(d: ResultsData, c: CareerResults): void {
    this.data = c; this.paid = false; this.bits?.remove(); this.bits = null; clear(this.safe); this.earned.clear();
    const { career } = this.ctx.host, { level, test, rally } = c, units = this.ctx.settings().units, main = h('div', 'main'), side = h('div', 'side rise'), rise = (el: HTMLElement, i: number) => { el.classList.add('rise'); el.style.setProperty('--i', String(i)); return el; };
    if (test) {
      const [n, unit] = reached(test.goal, test.value, units), word = h('div', 'medalword', medalWord(MEDAL[test.grade]), h('small', '', wish(test.goal, test.grade, test.silver, test.gold, units)));
      add(main, [rise(h('div', 'foc-label sig', `${level.name}  \u00b7  ${test.word}`), 0), rise(h('div', 'value', h('div', 't', n, unit ? h('small', '', unit) : null), medalDisc(MEDAL[test.grade]), word), 2), h('div', 'foc-stamp', 'Passed!'), this.earned.el]);
      if (c.licence) side.appendChild(this.card(level));
    } else if (rally) {
      const { roads, name } = level.rally, first = rally.rows[0]!.time, cup: Grade = rally.over && rally.place < 4 ? (4 - rally.place) as Grade : 0;
      add(main, [rise(h('div', 'foc-label sig', `${name}  \u00b7  Road ${rally.road + 1} of ${roads.length}  \u00b7  ${roads[rally.road]!.name}`), 0), rise(h('div', 'value', h('div', 't', placeWord(rally.place), h('small', '', `of ${rally.rows.length}`)), cup ? trophy(cup) : null), 2),
        rally.over ? h('div', 'foc-stamp', rally.place === 1 ? 'You won!' : cup ? 'Well done!' : 'Try again!') : rise(h('div', 'foc-h2', stageTime(d.time)), 4), this.earned.el]);
      rally.rows.forEach((q, i) => side.appendChild(h('div', 'foc-trow' + (q.who < 0 ? ' me' : ''), h('span', 'no', String(i + 1)), h('span', 'k', q.name), h('span', i ? 'd' : 't', i ? delta(q.time - first) : stageTime(q.time)))));
    }
    const go = (id: string) => () => { const road = before(this.ctx, id); if (road) this.on.next(road); else career.start(id); }, next = c.next, then = testOf(next), on = career.on, label = then ? then.word : on?.id === next ? `Road ${on.runs.length + 1}: ${levelOf(next).rally.roads[on.runs.length]!.name}` : levelOf(next).rally.name;
    this.bar.set([this.ctx.host.purse.fresh.length ? { label: 'Your prize!', act: this.on.quit } : { label, act: go(next) }, ...(test ? [{ label: 'Again', act: this.on.retry }] : []), { label: 'Watch the replay', act: this.on.replay }, { label: 'Career', act: this.on.quit }]);
    this.safe.append(pageHead(`Career / ${level.name}`, h('div','foc-fit-tools', this.setup.el, this.purse.el)), main, side, this.bar.el, this.prompts.el);
    if (c.opened) side.appendChild(rise(h('div', 'foc-h2 open', plate(c.opened), `Next: ${c.opened.name}!`), 7));
    if (c.licence || c.reward.cups.length) this.el.appendChild(this.bits = confetti(70));
    this.refresh();
  }
  /** the licence itself */
  private card(level: Level): HTMLElement {
    const { car, number } = this.ctx.settings(), el = h('div', 'foc-card', h('div', 'hd2', 'Rally licence'), h('dl', '', 'Car', h('dd', '', CAR_SPEC[car].name), 'Number', h('dd', '', String(number)), 'Level', h('dd', '', level.name)), plate(level), h('div', 'foc-stamp', 'Passed')); el.style.setProperty('--tone', TONE[level.id]); return el;
  }
  refresh(): void { this.setup.refresh(); this.prompts.set([{ nav: 'ok', label: 'Choose' }, { nav: 'left', label: 'Move' }]); }
  enter(): void {
    this.since = performance.now(); const c = this.data; if (!c || this.paid) return; this.paid = true;
    this.ctx.host.sound(c.licence || c.reward.cups.length ? 'record' : c.test || c.rally!.place < 4 ? 'medal' : 'finish'); this.earned.pay(c.reward);
  }
  says(): string[] {
    const { test, rally, licence } = this.data!, how = test ? [medalWord(MEDAL[test.grade]), 'Passed!', ...licence ? ['Your new licence!'] : []] : [ORDER[rally!.place - 1]!, ...rally!.over ? [rally!.place === 1 ? 'You won!' : rally!.place < 4 ? 'Well done!' : 'Try again!'] : []];
    return [...how, ...pointed(this.el)];
  }
  leave(): void { this.earned.clear(); }
  nav(input: NavInput): void {
    if (performance.now() - this.since < 1100 || this.bar.nav(input)) return; // at first the fingers are still driving
    if (input === 'tabL' && this.data) {
      const id = this.data.test && this.bar.selected === this.on.retry ? this.data.id : this.data.next;
      this.setup.open(testOf(id)?.road ?? before(this.ctx,id)!.spec); return;
    }
    if (input === 'back' || input === 'start') { this.ctx.host.sound('back'); this.on.quit(); }
  }
}
