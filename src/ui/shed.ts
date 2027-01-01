/** Behind the garage. No prices here, and the only times are the ones chalked up inside the door. */
import { CAR_SPEC, SHED, type Settings, type ShedCar } from '../contracts.ts';
import { RingDoor } from './arena.ts';
import { BULLRING } from '../shared/bullring.ts';
import { monster } from '../shared/monsters.ts';
import { bodyFor } from '../gfx/monsters/rack.ts';
import { JUMP, KNOCKS, SPLASHES, TRICK, inShed, motorbike } from '../shared/shed.ts';
import { mateOf } from '../shared/onesies.ts';
import { footprint } from './soletrader.ts';
import { readerFace } from './onesies.ts';
import { KERNELS } from '../shared/potato.ts';
import { cheatRose, rose, roseLine, stems, underCover } from './roses.ts';
import { css } from './css.ts';
import { Prompts, keyGlyph, padKey, pageHead, type Ctx, type Screen } from './core.ts';
import { carPhoto } from './cups.ts';
import { add, clear, h, s, svg, toggle } from './dom.ts';
import { icon } from './glyphs.ts';
import { QUALIFYING, placeWord, stageTime, whereabouts } from './format.ts';
import type { HudFrame, NavInput, ResultsData, UIHost } from './types.ts';

const jet = { word: 'Hold for jet', event: 'jack', one: 'Blast', plural: 'Blasts' };
const hasJet = (ctx: Ctx, car: ShedCar) => monster(car) && bodyFor(car, ctx.settings().cars[car].body)?.jet;
export function trickFace(ctx: Ctx, car: ShedCar | 'moonster') {
  return trickPic(car === 'moonster' || hasJet(ctx, car) ? 'jet' : car, ctx.settings().coDriver);
}
export function trickWord(ctx: Ctx, car: ShedCar | 'moonster') {
  if (car === 'moonster') return 'Jet';
  return hasJet(ctx, car) ? jet.word : TRICK[car].word;
}

/** Sheets side by side. The cheat takes what they leave of the last row. */
// The rows share the height, however many there are: the cheat and the red sheet come and go.
const ACROSS = 4;

export const SHED_CSS = css`
.foc-trick-seat { position: absolute; right: 0; bottom: 292u; }
.foc-hud.cabin .foc-trick-seat { bottom: 246u; }
.foc-trick { display: flex; align-items: center; gap: 12u; pointer-events: none; color: var(--ink); filter: drop-shadow(0 1u 5u rgba(0,0,0,.5)); }
.foc-trick b { background: rgba(8,10,11,.8); padding: 9u 15u; border-radius: 8u; font: 600 34u/1 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .065em; }
.foc-trick b:empty, .foc-trick > span:empty { display: none; }
.foc-trick .foc-key { display: inline-flex; background: rgba(8,10,11,.75); }
.foc-trick .face { width: 104u; height: 104u; border-radius: 50%; display: grid; place-items: center; background: rgba(8,10,11,.76); box-shadow: inset 0 0 0 8u rgba(243,240,232,.2); }
.foc-trick .ring, .foc-trick .foc-trick-pic { grid-area: 1 / 1; }
.foc-trick .ring { width: 100%; height: 100%; color: var(--sig); }
.foc-trick .face:not(.ready) .foc-trick-pic { opacity: .53; }
.foc-trick .ready { animation: foc-ready .34s var(--ease); }
.foc-trick .odd .foc-trick-pic { animation: foc-dip-a .26s both; }
.foc-trick .even .foc-trick-pic { animation: foc-dip-b .26s both; }
.foc-touch .hn.trick { border: 0; background: none; }
.foc-touch .hn.trick > .foc-ico { display: none; }
.foc-touch .hn.trick .face { width: 110u; height: 110u; }
.foc-touch .hn.trick.on .face { background: #61460a; }
.foc-touch .foc-trick b { position: absolute; right: 120u; }
/* The hint fits above the brake, clear of the rider and the start number. */
.foc-touch .foc-trick.reader b { right: auto; left: 120u; bottom: 62u; }
.foc.compact .foc-trick-seat { transform-origin: right bottom; transform: scale(.86); }
@keyframes foc-ready { 40% { transform: scale(1.19); } }
@keyframes foc-dip-a { 32% { transform: scale(.58) rotate(-7deg); } }
@keyframes foc-dip-b { 32% { transform: scale(.58) rotate(7deg); } }
@media (prefers-reduced-motion: reduce) { .foc-trick .face, .foc-trick .foc-trick-pic { animation: none !important; } }

.foc-toast .foc-trick-pic { width: 44u; height: 44u; margin-left: 16u; display: inline-block; vertical-align: middle; }
.foc-trick-pic { width: 64u; height: 64u; flex: none; }
.foc-shed-door, .foc-take { display: flex; align-items: center; gap: 14u; background: var(--sig); color: var(--night); border-radius: 9u; padding: 12u 20u; font: 600 34u/1 'FOC Cond', sans-serif; letter-spacing: .045em; text-transform: uppercase; white-space: nowrap; }
.foc-garage .foc-shed-door, .foc-lobby .foc-shed-door { position: absolute; right: 310u; top: 0; }
.foc-garage .side > .foc-trick-pic { margin-top: 18u; animation: foc-wink .4s var(--ease); }
.foc-shed-door { margin: -22u 0 -10u; }
.foc-shed-door:hover, .foc-take:hover { background: var(--ink); }
.foc-shed-door .foc-trick-pic, .foc-take .foc-ico { width: 35u; height: 35u; }
.foc-shed-door .foc-key { color: inherit; box-shadow: inset 0 0 0 var(--hairline) currentColor; }
.foc.dev-touch .foc-shed-door .foc-key { display: none; }
.foc-garage .show.fun .name { font-size: 102u; }
.foc-garage .show.reader { display: grid; grid-template-columns: 116u 1fr; align-items: center; }
.foc-garage .show.reader .badge { grid-area: 1 / 1 / 3 / 2; display: grid; place-items: center; background: rgba(8,10,11,.76); width: 96u; height: 96u; border-radius: 50%; box-shadow: inset 0 0 0 5u var(--sig); }
.foc-garage .show.reader .badge svg { width: 72%; height: 72%; }
.foc-garage .show.reader .who { height: 32u; }
.foc-garage .show.reader .name { font-size: 80u; margin: 0; }
.foc-garage .show.reader .line { grid-column: 1 / -1; justify-self: start; margin: 14u 0 0 -10u; font-size: 28u; padding: 3u 10u; background: rgba(8,10,11,.64); border-radius: 5u; }
.foc.compact .foc-garage .show.reader { grid-template-columns: 84u 1fr; }
.foc.compact .foc-garage .show.reader .badge { width: 70u; height: 70u; }
.foc.compact .foc-garage .show.reader .who { height: 24u; }
.foc.compact .foc-garage .show.reader .maker { font-size: 20u; }
.foc.compact .foc-garage .show.reader .name { font-size: 51u; }
.foc.compact .foc-garage .show.reader .line { margin-top: 8u; font-size: 22u; }
.foc-garage .show.fun .get { font-size: 31u; max-width: 710u; }
.foc-garage .show.fun .get .foc-ico { width: 30u; height: 30u; flex: none; color: var(--sig); }
.foc-shed .doors { display: flex; gap: 44u; align-items: center; }
.foc-ring-door { display: flex; align-items: center; gap: 15u; padding: 8u 20u; background: var(--sig); color: #121414; border-radius: 7u; text-transform: uppercase; letter-spacing: .06em; font: 700 32u/1 'FOC Cond', sans-serif; }
.foc-ring-door[hidden] { display: none; }
/* The key hint can change during the first press. Keep that press on the button. */
.foc-ring-door > * { pointer-events: none; }
.foc-shed .shelf { position: absolute; left: 0; top: 100u; bottom: 108u; width: 792u; display: grid; grid-template-columns: repeat(${ACROSS}, 1fr); grid-auto-rows: minmax(0, 1fr); gap: 13u; }
.foc-shed .tile { position: relative; background: rgba(10,12,13,.84); border: var(--hairline) solid var(--hair); border-radius: 10u; display: flex; flex-direction: column; justify-content: center; align-items: center; transition: transform .2s var(--ease), background .15s; }
.foc-shed .picture { position: absolute; inset: 0 0 38u; background: center / contain no-repeat; display: grid; place-items: center; }
.foc-shed .picture .foc-trick-pic { width: 92u; height: min(92u, 100%); }
.foc-shed .picture[style*="background-image"] .foc-trick-pic { display: none; }
.foc-shed .tile b { position: absolute; bottom: 13u; font: 600 28u/1 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .05em; white-space: nowrap; }
.foc-shed .tile .foc-ico { display: none; position: absolute; top: 12u; right: 12u; width: 26u; height: 26u; }
.foc-shed .locked .picture { filter: grayscale(1) brightness(.44); }
.foc-shed .locked .foc-ico { display: block; }
.foc-shed .tile.all { grid-column: span ${ACROSS - SHED.length % ACROSS}; flex-direction: ${SHED.length % ACROSS ? 'column; gap: 4u' : 'row; gap: 14u'}; text-align: center; background: rgba(65,46,11,.9); color: var(--sig); }
.foc-shed .tile.crimson { background: rgba(84,10,23,.92); }
.foc-shed .tile.crimson .foc-rose { width: 66%; height: 92%; transform: rotate(-9deg); }
.foc-shed .tile.all.more { grid-column: span ${ACROSS - (SHED.length + 1) % ACROSS}; flex-direction: row; gap: 14u; }
.foc-shed .tile.all b { position: static; white-space: normal; ${SHED.length % ACROSS === ACROSS - 1 ? 'font-size: 24u;' : ''} }
.foc-shed .tile.all .foc-trick-pic { width: 44u; height: 44u; }
.foc-shed .tile:hover { background: rgba(55,59,61,.94); }
.foc-shed .tile.is-focus { border-color: transparent; outline: 5u solid var(--sig); transform: scale(1.015); color: var(--sig); }
.foc-shed .tile.is-focus .picture, .foc-take .foc-trick-pic { color: var(--ink); }
.foc-machine { position: absolute; right: 0; top: 92u; text-align: right; }
.foc-machine .foc-label { font-size: 28u; color: var(--sig); }
.foc-machine .model { font: 700 108u/.96 'FOC Cond', sans-serif; text-transform: uppercase; margin-top: 8u; }
.foc-shed .under { position: absolute; right: 0; bottom: 0; display: flex; gap: 16u; align-items: stretch; }
.foc-shed .clue { display: flex; align-items: center; gap: 18u; background: rgba(10,12,13,.86); border-radius: 9u; padding: 12u 25u; font-size: 29u; line-height: 1.2; max-width: 760u; text-wrap: balance; }
.foc-shed .clue:empty { display: none; }
.foc-take { font-size: 42u; padding: 18u 26u; }
.foc-take .foc-trick-pic { width: 50u; height: 50u; background: var(--night); border-radius: 50%; animation: foc-wink .36s var(--ease); }
@keyframes foc-wink { 40% { transform: rotate(-21deg) scale(1.23); } }
.foc-uncover .foc-machine .foc-rose { width: 250u; height: 110u; transform: rotate(-11deg); }
.foc-uncover .foc-machine .foc-stems { margin-left: 0; }
.foc-uncover .foc-machine { text-align: left; top: 30%; left: 0; right: auto; max-width: 640u; }
.foc-uncover .foc-trick-pic { width: 124u; height: 124u; margin-bottom: 28u; }
.foc-uncover .model { font-size: 126u; }
.foc-uncover p { margin-top: 24u; font-size: 32u; text-wrap: balance; }
.foc-card4 .foc-trick-pic { position: absolute; top: 26u; left: 50%; transform: translateX(-50%); width: 112u; height: 112u; }
.foc-ready .foc-card4.fun .foc-got { display: none; }
.foc-ready .foc-card4 .v.long { font-size: 26u; letter-spacing: .015em; }
.foc.compact .foc-shed-door { padding: 7u 12u; margin: -16u 0 -8u; font-size: 26u; }
.foc.compact .foc-shed-door .foc-trick-pic { width: 28u; height: 28u; }
.foc.compact .foc-garage .show.fun .name { font-size: 64u; }
.foc.compact .foc-garage .show.fun .get { font-size: 24u; margin-top: 12u; }
.foc.compact .foc-shed .foc-prompts { gap: 10u; }
.foc.compact .foc-shed .foc-prompt { gap: 7u; letter-spacing: .07em; }
.foc.compact .foc-shed .shelf { top: 64u; bottom: 70u; gap: 9u; width: 548u; }
.foc.compact .foc-shed .tile b { bottom: 5u; font-size: 20u; letter-spacing: .03em; }
.foc.compact .foc-shed .tile.all { gap: 2u; } .foc.compact .foc-shed .tile.all b { font-size: 18u; }
.foc.compact .foc-shed .tile.all .foc-trick-pic { width: 26u; height: 26u; }
.foc.compact .foc-shed .tile .foc-ico { width: 16u; height: 16u; top: 4u; right: 7u; }
.foc.compact .foc-shed .picture { bottom: 28u; }
.foc.compact .foc-shed .tile .foc-trick-pic, .foc.compact .foc-shed .clue .foc-trick-pic { width: 50u; height: 50u; }
.foc.compact .foc-shed .under { gap: 8u; }
.foc.compact .foc-machine { top: 58u; }
.foc.compact .foc-machine .foc-label { font-size: 21u; }
.foc.compact .foc-machine .model { font-size: 70u; }
.foc.compact .foc-shed .clue { font-size: 22u; padding: 8u 14u; max-width: 390u; gap: 10u; }
.foc.compact .foc-take { padding: 10u 14u; gap: 9u; font-size: 29u; }
.foc.compact .foc-take .foc-trick-pic, .foc.compact .foc-take .foc-ico { width: 30u; height: 30u; }
.foc.compact .foc-uncover .foc-machine { top: 21%; max-width: 460u; }
.foc.compact .foc-uncover .foc-trick-pic { width: 80u; height: 80u; margin-bottom: 20u; }
.foc.compact .foc-uncover p { font-size: 24u; margin-top: 16u; }
.foc.compact .foc-card4 .foc-trick-pic { top: 16u; width: 83u; height: 83u; }
.foc.compact .foc-ready .foc-card4 .v.long { font-size: 21u; }

.foc-results.for-fun .foc-actions { gap: 40u; }
.foc-results.for-fun .foc-action { font-size: 44u; }
.foc-run { position: absolute; top: 124u; left: 0; right: 0; }
.foc-run .clock { display: flex; align-items: center; margin-top: 20u; gap: 64u; }
.foc-run .time { font: 600 210u/.94 'FOC Cond', sans-serif; letter-spacing: -.01em; }
.foc-run .order { font: 600 56u/1.08 'FOC Cond', sans-serif; text-transform: uppercase; text-wrap: balance; }
.foc-run .order small { display: block; font-size: 30u; color: var(--dim); letter-spacing: .07em; margin-top: 16u; }
.foc-run .figures { display: flex; align-items: center; margin-top: 72u; gap: 96u; }
.foc-run .figure { display: flex; align-items: center; gap: 24u; }
.foc-run .figure .foc-trick-pic { width: 80u; height: 80u; }
.foc-run .figure b { font: 600 96u/1 'FOC Cond', sans-serif; color: var(--sig); }
.foc-run .figure span { font: 500 40u/1.1 'FOC Cond', sans-serif; text-transform: uppercase; letter-spacing: .045em; }
.foc-run p { margin-top: 38u; font-size: 30u; color: var(--dim); }
.foc.compact .foc-results.for-fun .foc-actions { gap: 30u; }
.foc.compact .foc-results.for-fun .foc-action { font-size: 31u; }
.foc.compact .foc-run { top: 66u; }
.foc.compact .foc-run .clock { gap: 42u; margin-top: 12u; }
.foc.compact .foc-run .time { font-size: 130u; }
.foc.compact .foc-run .order { font-size: 40u; }
.foc.compact .foc-run .order small { font-size: 23u; margin-top: 8u; }
.foc.compact .foc-run .figures { margin-top: 34u; gap: 56u; }
.foc.compact .foc-run .figure { gap: 15u; }
.foc.compact .foc-run .figure .foc-trick-pic { width: 52u; height: 52u; }
.foc.compact .foc-run .figure b { font-size: 62u; }
.foc.compact .foc-run .figure span { font-size: 28u; }
.foc.compact .foc-run p { font-size: 24u; margin-top: 20u; }
`;

/** The clock for qualifying is a different one from the clock for the final. Neither earns anything. */
export function shedResult(d: ResultsData, who?: Settings['coDriver']): HTMLElement {
  const { car, before, counts } = d.shed!, trick = d.shed!.jet ? jet : TRICK[car], name = CAR_SPEC[car].name, { standing, rival } = d;
  const where = standing ? standing.heat ? QUALIFYING : 'Final' : whereabouts(d.spec);
  const order = standing ? placeWord(standing.place) + (standing.heat ? ' on the grid' : ' of ' + standing.table.length) :
    rival ? (rival.won ? `You beat ${rival.name}` : `${rival.name} won`) : '';
  const better = before === null || d.time < before;
  const stat = (n: string | number, title: string, one = title, pic?: SVGSVGElement) => h('div', 'figure', pic, h('b', '', String(n)), h('span', '', n === 1 ? one : title));
  function second() {
    switch (car) {
      case 'fishtank': return stat(counts.knocks ?? 0, 'Things flattened', 'Thing flattened');
      case 'potato': return counts.bravo ? stat(counts.bravo, 'Things jumped over', 'Thing jumped over') : stat(KERNELS * (counts.bounce ?? 0), 'Bits of popcorn lost');
      case 'runnerbean': if (counts.tipped) return stat(counts.tipped, 'Royals tipped over', 'Royal tipped over'); break;
      case 'royal': if (counts.lean) return stat(counts.lean, 'Leans', 'Lean'); break;
    }
    return stat(d.longestJump.toFixed(1) + ' m', 'Longest jump');
  }
  return h('div', 'foc-run rise',
    h('div', 'foc-label sig', where + '  ·  ' + d.spec.name),
    h('div', 'clock', h('div', 'time', stageTime(d.time)), h('div', 'order', order, rival ? h('small', '', `By ${rival.by.toFixed(1)} s`) : d.penalty ? h('small', '', `No joker  +${d.penalty} s`) : null)),
    h('div', 'record' + (better ? '' : ' lost'), better ? `New best for the ${name}` : `Best for the ${name}  ·  ${stageTime(before)}`),
    h('div', 'figures', stat(counts[trick.event] ?? 0, trick.plural, trick.one, trickPic(d.shed!.jet ? 'jet' : car, who)), second()),
    d.rose ? roseLine(d.rose) : h('p', '', 'Just for fun. The record book never hears of this.'));
}

/** What a motorbike did besides being quick: a few lines under the splits. Nothing is said about what didn't happen. */
export function bikeRows({ car, counts }: NonNullable<ResultsData['bike']>): HTMLElement[] {
  const trick = inShed(car) ? TRICK[car] : null, rows: [number | undefined, string, string][] = [[trick ? counts[trick.event] : 0, trick?.plural ?? '', trick?.one ?? ''],
    [counts.bravo, 'Stunts landed', 'Stunt landed'], [car === 'margherita' ? counts.pizza : 0, 'Pizzas tossed', 'Pizza tossed'], [counts.page, 'Lost notes', 'Lost note'], [counts.fall, 'Falls', 'Fall']];
  return rows.flatMap(([n, many, one]) => n ? [h('div', 'foc-trow', h('span', 'k', n === 1 ? one : many), h('span', 't', String(n)))] : []);
}

// ------------------------------------------------------------------------------------------------ little drawings

export function trickPic(id: ShedCar | 'jet' | 'door' | 'wink', who?: Settings['coDriver']): SVGSVGElement {
  if (id === 'piggyback') return readerFace(mateOf(who));
  const white = 'currentColor', dark = '#151718', yellow = '#ffbb1b', red = '#fa5545';
  const pen = (d: string, fill = 'none', stroke = white, width = 3.5) => s('path', { d, fill, stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const dot = (cx: number, cy: number, r: number, fill = white, stroke = 'none') => s('circle', { cx, cy, r, fill, stroke, 'stroke-width': 3 });
  const pic = svg('0 0 64 64', 'foc-trick-pic');
  switch (id) {
    case 'door':
      pic.append(pen('M5 26 32 6l27 20 M11 23v34h42V23 M18 56V29h28v27 M18 30l28 26M32 29v27M18 56l28-26')); break;
    case 'wink':
      pic.append(dot(32, 32, 27, yellow), dot(23, 27, 3.8, dark), pen('M37 29q5-6 10-2M20 39q11 14 25-2', 'none', dark, 4)); break;
    case 'runnerbean':
      pic.append(pen('M32 34 51 7', 'none', red, 7), pen('M25 30C22 39 10 40 6 46q1 4 10 3l-4 5q5 4 17-4l-1 6q13-4 11-20Z', yellow, yellow, 3),
        pen('M21 46l7-7m4 3-2 4', 'none', dark, 2.5), pen('M25 28l15 10', 'none', white, 6), pen('M11 32l6-2M47 50l5 3')); break;
    case 'royal':
      pic.append(pen('M6 49h8m35 0h9M18 55h28', 'none', yellow, 3),
        s('g', { transform: 'rotate(-25 32 35)' }, pen('M16 40V21q0-5 6-5h20q6 0 6 5v19l-3 5H19Z', '#84ceff', '#84ceff'),
          pen('M21 22h22v9H21Z', dark, dark, 2), pen('M16 31 8 28m40 3 8-3'), dot(22, 38, 3), dot(42, 38, 3), pen('M29 45h6v7h-6Z', dark, white, 2.5))); break;
    case 'potato':
      pic.append(pen('M12 59V45l4-4 4 4v14m8 0V45l4-4 4 4v14m8 0V45l4-4 4 4v14M8 50h48', 'none', white, 2.7),
        s('g', { transform: 'rotate(-10 32 20)' }, pen('M18 31v5m28-5v5'), pen('M14 22v-9q0-5 6-5h24q6 0 6 5v9', '#e26649', '#e26649'),
          pen('M9 20q5-5 10 1v3h26v-3q4-6 10-1v9q0 3-4 3H13q-4 0-4-3Z', '#e26649', white, 2.8), pen('M32 10v7', 'none', dark, 2))); break;
    case 'fishtank':
      pic.append(pen('M17 32Q36 8 52 32Q36 56 17 32L6 41V23Z', yellow, yellow, 3), pen('M34 23Q28 32 34 41', 'none', dark, 2.6),
        dot(42, 30, 3, dark), dot(55, 19, 3), dot(46, 12, 2), dot(54, 7, 1.4)); break;
    case 'puddle':
      pic.append(dot(17, 43, 10, 'none', white), dot(48, 19, 10, 'none', white), pen('M17 43 32 37 26 26l11-9 11 2M32 37l7-20-6-8M27 27l-12-4', 'none', yellow, 4),
        pen('M45 38h12m-16 8h8')); break;
    case 'margherita':
      pic.append(pen('M32 34V12A22 22 0 1 0 54 34Z', yellow, yellow, 2), pen('M39 26V5q18 3 21 21Z', yellow, yellow, 2),
        pen('M26 17C7 26 16 56 39 49M44 11q8 3 10 10', 'none', white, 3), dot(24, 29, 4, red), dot(33, 42, 4, red), dot(44, 21, 3, red)); break;
    case 'longweekend':
      pic.append(pen('M15 9q4 28 14 31t20-10', 'none', white, 9), pen('M15 9q4 28 14 31t20-10', 'none', red, 3), pen('M12 8 47 56M50 27 9 48M27 30 14 57', 'none', '#d59b5a', 4), pen('M50 12a6 6 0 1 0 .1 0M50 1v4m0 14v4m-11-11h4m14 0h4m-18-8 3 3m8 8 3 3m0-14-3 3m-8 8-3 3', 'none', yellow, 2.6)); break;
    case 'fullenglish':
      pic.append(pen('M6 44q0 11 14 11h20q14 0 14-11Z', dark, dark, 3), pen('M52 45l11-4', 'none', dark, 5), pen('M9 42q-3-9 5-11 4-8 12-3 9-2 9 6 6 5-1 9Z', white, white, 2), dot(21, 35, 6, yellow), pen('M36 41q8-8 17-5', 'none', '#b4572a', 9), pen('M41 34l3 5m3-7 3 5', 'none', '#6b2a10', 2), pen('M16 21q-4-5 0-9t0-8m14 15q-4-5 0-9t0-7m14 17q-4-5 0-9t0-8', 'none', white, 2.8)); break;
    case 'boilwash':
      pic.append(pen('M10 6h44q4 0 4 4v44q0 4-4 4H10q-4 0-4-4V10q0-4 4-4Z', white, white, 2), pen('M12 14h14', 'none', dark, 4), dot(47, 14, 4.500, '#3f7fb0'), dot(32, 37, 17, '#bcd3de', dark), pen('M32 24q3 9 12 19-9 3-12 3t-12-3q9-10 12-19Z', '#3f7fb0', '#3f7fb0', 3), dot(32, 38, 3, yellow), pen('M19 50q-7 5-4 11', 'none', red, 6)); break;
    case 'kettle':
      pic.append(pen('M17 56q-6-22 7-31h16q13 9 7 31Z', '#c4662c', '#c4662c', 3), pen('M46 44q9-2 9-16l5-4', 'none', '#c4662c', 6), pen('M18 27Q32 2 46 27', 'none', white, 4), pen('M21 25h22', 'none', yellow, 4), dot(32, 20, 3.500, yellow), pen('M20 40h24', 'none', yellow, 3), pen('M57 17q-4-4 0-8m-9 6q-4-4 0-8', 'none', white, 2.8)); break;
    case 'jet':
      pic.append(pen('M29 23 40 17H55Q61 32 55 47H40L29 41Z', white, white, 2), pen('M25 23V41M46 24V40M52 24V40', 'none', dark, 3),
        pen('M20 24 9 25 14 30 3 34 14 35 8 42 20 40Z', red, red, 2), pen('M21 28 11 33 21 37Z', yellow, yellow, 2), pen('M26 23V41')); break;
    case 'stilts':
      pic.append(pen('M8 56h48M32 36V6L21 18m11-12 11 12', 'none', white, 4), dot(16, 32, 10, dark, yellow), dot(48, 32, 10, dark, yellow), pen('M16 46v4m32-4v4', 'none', yellow, 3)); break;
    case 'pogo':
      pic.append(pen('M5 58h54M18 44 39 12l13 7-19 29Z', yellow, dark, 2), dot(23, 46, 13, dark, white), dot(47, 15, 12, dark, white), dot(23, 46, 4), dot(47, 15, 4)); break;
    case 'sixpence':
      pic.append(pen('M18 32Q4 27 8 10l7 8 7-8v17m24 5q14-5 10-22l-7 8-7-8v17M8 43l18-6m30 6-18-6M14 54l14-12m22 12L36 42', 'none', yellow, 4), dot(32, 34, 14, red), dot(26, 26, 4), dot(38, 26, 4)); break;
    case 'dafter':
      pic.append(pen('M10 47h42q-3-20-24-20H16', 'none', white, 5), pen('M8 48h45l-3-9H15Z', '#84ceff', '#84ceff', 2), pen('M20 18q-5-4 0-8m13 6q-5-4 0-9m13 11q5-4 0-8', 'none', white, 3), pen('M14 56h32', 'none', yellow, 3)); break;
    case 'marketday':
      pic.append(...[-24, 0, 24].map(a => s('g', { transform: `rotate(${a} 32 60)` }, pen('M32 57V34', 'none', white, 7), pen('M32 34V25', 'none', '#b9d77a', 7), pen('M32 27 24 6M32 27V4M32 27l8-21', 'none', '#5fae4e', 4)))); break;
    case 'greatgrandad':
      pic.append(pen('M9 34q3-21 24-21 19 0 22 19l-4 3Z', '#b9a16a', '#b9a16a', 2), pen('M12 33q14-7 34 0 9 1 14 8-23-6-48-8Z', '#8a744a', '#8a744a', 2), pen('M32 13v19M20 17l4 15M45 17l-3 15', 'none', dark, 2), dot(32, 12, 3), pen('M14 52q9 7 18 0 9 7 18 0', 'none', white, 5)); break;
    case 'centopiedi':
      pic.append(...[0, 1, 2, 3].map(i => dot(12 + i * 13, 38 - [0, 9, 9, 0][i]!, 8.5, i % 2 ? '#5fae4e' : '#b9d77a')), pen('M9 48v8m13-17v8m13-8v8m13 1v8', 'none', white, 3), pen('M52 30q1-12 8-15M48 30q-2-13 4-18', 'none', white, 2.5), dot(54, 36, 2, dark)); break;
    case 'secondwind':
      pic.append(dot(27, 34, 20, '#ff7599', dark), pen('M44 41l14 6 2-12-14-1', '#ff7599', dark, 3), pen('M15 32q3-10 12-10m18 0 7-8m-1 14 9-1m-26-15 2-8', 'none', white, 4)); break;
    case 'soletrader':
      for (const k of [-1, 1]) {
        const c = k < 0 ? yellow : white;
        pic.append(footprint(k, 32 + k * 13, k < 0 ? 16 : 3, 1, c));
      }
      break;
    case 'buspass':
      pic.append(pen('M24 28Q-1 -1 11 5Q25 9 32 26Q39 5 53 5Q65 7 40 28C69 57 28 67 14 50Q9 39 24 28Z', white, white, 3), dot(24, 38, 4, dark), dot(40, 38, 4, dark), dot(32, 46, 4, red), pen('M8 28H1 M8 35H4 M52 28H60 M52 35H62', 'none', yellow)); break;
    case 'collie':
      pic.append(pen('M7 7L27 16H37L57 7L53 42L32 58L11 42Z', dark, white, 3), pen('M32 13L37 32L47 43L32 56L17 43L27 32Z', white, white, 2), dot(21, 29, 4, yellow), dot(43, 29, 4, yellow), dot(32, 42, 6, dark), pen('M26 54Q32 65 38 54', red, red, 3)); break;
    case 'soupkitchen':
      pic.append(pen('M10 30h36v14q0 11-11 11H21q-11 0-11-11Z', red, red, 2), pen('M7 29h42', 'none', white, 4), pen('M46 34h13', 'none', white, 5), pen('M20 22q-5-5 0-10m9 10q-5-5 0-10m9 10q-5-5 0-10', 'none', white, 3)); break;
    case 'sidekick':
      pic.append(pen('M22 12h20l-5 18 15 6q5 2 5 8H38L20 39Z', white, white, 2), pen('M22 18h16m-6 8h7m-8 5h7m-8 5h5', 'none', dark, 3),
        pen('M17 45l19 5h20M6 27h9M8 34h6', 'none', yellow, 4)); break;
  }
  return pic;
}


/** One sign. On a phone it lives on the button itself, within reach of the right thumb. */
export class TrickSign {
  private ring = s('circle', { cx: 50, cy: 50, r: 46, fill: 'none', stroke: 'currentColor', 'stroke-width': 7, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': 100, transform: 'rotate(-90 50 50)' });
  private face = h('div', 'face', svg('0 0 100 100', 'ring', this.ring));
  private word = h('b'); private key = h('span');
  private el = h('div', 'foc-trick', this.word, this.key, this.face);
  private ready = -1;
  private pressed = 0;
  private reader?: Settings['coDriver'];
  constructor(private ctx: Ctx, id: ShedCar | 'moonster', private seat: HTMLElement, private horn: HTMLElement, body?: string) {
    if (id === 'piggyback') this.reader = mateOf(ctx.settings().coDriver);
    if (id === 'piggyback' || id === 'soletrader') this.el.classList.add('reader');
    const borrowed = monster(id) && body !== undefined && body !== ctx.settings().cars[id].body;
    const blast = borrowed && bodyFor(id, body)?.jet;
    this.face.appendChild(borrowed ? trickPic(blast ? 'jet' : id) : trickFace(ctx, id));
    if (borrowed || id === 'moonster' || !ctx.host.shed?.tried(id)) this.word.textContent = borrowed ? blast ? jet.word : TRICK[id].word : trickWord(ctx, id);
    this.device();
  }
  device(): void {
    const touch = this.ctx.device === 'touch';
    clear(this.key); toggle(this.horn, 'trick', touch);
    if (!touch) this.key.appendChild(this.ctx.device === 'gamepad' ? padKey(this.ctx.signs, 'horn') : h('span', 'foc-key', 'B'));
    (touch ? this.horn : this.seat).appendChild(this.el);
  }
  frame(f: HudFrame): void {
    if (this.reader) {
      const who = f.mate ?? mateOf(this.ctx.settings().coDriver);
      if (who !== this.reader) { this.reader = who; this.face.lastElementChild!.replaceWith(readerFace(who)); }
    }
    const ready = Math.floor(100 * (f.pose?.shed?.[0] ?? 1));
    if (this.ready !== ready) {
      this.ready = ready;
      this.ring.setAttribute('stroke-dashoffset', String(100 - ready));
      toggle(this.face, 'ready', ready >= 100);
    }
    if (f.presses && this.pressed !== f.presses) {
      this.pressed = f.presses; this.word.textContent = '';
      toggle(this.face, 'odd', !!(this.pressed & 1)); toggle(this.face, 'even', !(this.pressed & 1));
    }
  }
  remove(): void { this.el.remove(); toggle(this.horn, 'trick', false); }
}

export const PASSWORD: Record<ShedCar, string> = { runnerbean: 'mop', royal: 'tilt', potato: 'boing', fishtank: 'blub', puddle: 'zoom', margherita: 'yum', longweekend: 'doze', fullenglish: 'beans', boilwash: 'socks', kettle: 'choo', sidekick: 'boot', piggyback: 'oink', dafter: 'hiss', marketday: 'leek', greatgrandad: 'ahem', centopiedi: 'wave', soupkitchen: 'soup', secondwind: 'parp',
  soletrader: 'toes', collie: 'woof', buspass: 'hare', stilts: 'loft', pogo: 'whee', sixpence: 'snip' };
export function deed(id: ShedCar, shed: NonNullable<UIHost['shed']>): string {
  switch (id) {
    case 'runnerbean': return 'Yours already.';
    case 'royal': return 'Tip the blue van over with the Runner Bean.';
    case 'potato': return 'Stop on the road. Do nothing for ten seconds.';
    case 'fishtank': return `Knock down ${KNOCKS} things. Fences count.  ·  ${shed.knocks}/${KNOCKS}`;
    case 'puddle': return `Splash through water five times.  ·  ${shed.splashes}/${SPLASHES}`;
    case 'margherita': return 'Finish a road in under thirty minutes.';
    case 'longweekend': return 'Finish a road too late for any medal. There is no hurry.';
    case 'fullenglish': return 'Finish a road on a spring morning in Hanamori, before breakfast.';
    case 'boilwash': return 'Spin right round, once, and drive on.';
    case 'kettle': return 'Finish a road in the rain. Something has to fill it up.';
    case 'piggyback': return 'In an ordinary car, toot ten times in one run.';
    case 'sidekick': return `Jump ${JUMP} metres. Try Järvilinna.`;
    case 'dafter': return 'Drive faster than 180 km/h (112 mph).';
    case 'marketday': return 'Drive across the grass for ten seconds.';
    case 'greatgrandad': return 'Finish a road without going over 50 km/h (31 mph). He never does.';
    case 'centopiedi': return 'Drive fifty metres backwards.';
    case 'secondwind': return 'Roll for ten seconds without touching go.';
    case 'buspass': return 'Make two bus stops. Get up to speed between them.';
    case 'collie': return 'Go five metres backwards on the grass.';
    case 'soupkitchen': return 'Finish a road at night. Supper is on the stove.';
    case 'soletrader': return 'Press Go and Brake together after the lights.';
    case 'stilts': return 'Knock over a bale of hay.';
    case 'pogo': return 'Land three jumps in one run.';
    case 'sixpence': return 'Get into sixth gear.';
  }
}

export function shedDoor(ctx: Ctx): HTMLElement {
  const el = h('button', 'foc-shed-door', trickPic('door'), 'The shed'); el.type = 'button';
  el.addEventListener('click', () => ctx.press('tabL')); return el;
}
export function showDoor(ctx: Ctx, el: HTMLElement, on = true): void {
  el.style.display = on && ctx.host.shed && !ctx.host.career.away && ctx.cars().includes('runnerbean') ? '' : 'none';
  el.querySelector('.foc-key')?.remove(); el.appendChild(keyGlyph(ctx, 'tabL'));
}

/** A glimpse under a sheet changes neither the driver's car nor the entry sent to the other player. */
export class ShedScreen implements Screen {
  readonly el: HTMLElement;
  private i = 0; private column = 0; private tiles: HTMLElement[];
  private prompts: Prompts;
  private plate = h('div', 'foc-machine foc-shadow');
  private line = h('div', 'clue');
  private button = h('button', 'foc-take');
  private ring = h('button', 'foc-ring-door');
  private gate?: RingDoor;
  choosing = false;
  private worth = h('div', 'foc-label sig');
  private tag = h('b');
  private red = h('button', 'tile crimson', h('div', 'picture', rose()), this.tag);
  private all = h('button', 'tile all', trickPic('wink'), h('b', '', 'Cheat: all of them'));
  constructor(private ctx: Ctx) {
    this.prompts = new Prompts(ctx);
    this.tiles = SHED.map((id, i) => {
      const photo = h('div', 'picture', trickPic(id)), tile = h('button', 'tile', photo, icon('lock'), h('b', '', CAR_SPEC[id].name));
      tile.type = 'button'; tile.dataset.car = id; carPhoto(id, photo);
      tile.addEventListener('click', () => { if (this.i === i && this.mine(id)) this.take(); else this.focus(i); }); return tile;
    });
    this.ring.type = this.red.type = this.all.type = this.button.type = 'button';
    this.ring.addEventListener('click', () => ctx.press('tabL'));
    this.red.addEventListener('click', () => this.focus(SHED.length));
    this.all.addEventListener('click', () => this.cheat('all')); this.button.addEventListener('click', () => this.take());
    this.el = h('div', 'foc-screen foc-shed', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('Garage / The shed', h('div', 'doors', this.ring, this.worth)),
        h('div', 'shelf rise', ...this.tiles, this.red, this.all), this.plate, h('div', 'under', this.line, this.button), this.prompts.el));
  }
  private mine(id: ShedCar): boolean { return this.ctx.host.purse.has(`car:${id}`); }
  enter(): void {
    this.ring.hidden = this.ctx.racing() || !!this.ctx.bound();
    if (this.choosing && !this.ring.hidden) { this.gate!.open(); return; }
    this.choosing = false; toggle(this.el, 'choosing-ring', false);
    this.focus(Math.max(0, SHED.findIndex(id => id === this.ctx.settings().car)), false);
  }
  private visit() {
    if (!this.gate) {
      this.gate = new RingDoor(this.ctx, () => {
        this.choosing = false; toggle(this.el, 'choosing-ring', false);
        this.focus(this.i, false); this.refresh();
      });
      this.el.appendChild(this.gate.el);
    }
    this.choosing = true; toggle(this.el, 'choosing-ring', true);
    this.gate.open(SHED[this.i]);
  }
  update(): void { this.focus(this.i, false); }
  leave(): void { this.ctx.host.machine?.(null); }
  refresh(): void { if (this.choosing) { this.gate!.refresh(); return; } this.ring.replaceChildren(keyGlyph(this.ctx, 'tabL'), h('span', '', BULLRING.name)); this.prompts.set([{ nav: 'left', label: 'Move' }, { nav: 'ok', label: 'Choose' }, { nav: 'tabR', label: 'Horn' }, { nav: 'back', label: 'Back' }]); }
  private focus(i: number, sound = true, wink = false): void {
    const { ctx } = this;
    const full = SHED.every(id => this.mine(id)), red = underCover(ctx.host), last = SHED.length + Number(red);
    this.red.style.display = red ? '' : 'none'; this.tag.textContent = red ? 'Under cover' : '';
    this.all.style.display = full ? 'none' : ''; toggle(this.all, 'more', red); const n = last + Number(!full);
    if (sound && i !== this.i) ctx.host.sound('move');
    this.i = (i + n) % n;
    this.column = this.i < last ? this.i % ACROSS : Math.max(this.column, last % ACROSS);
    this.tiles.forEach((el, k) => { toggle(el, 'is-focus', k === this.i); toggle(el, 'locked', !this.mine(SHED[k]!)); });
    const id = SHED[this.i], all = this.i === last, mine = id && this.mine(id);
    toggle(this.red, 'is-focus', !id && !all);
    toggle(this.all, 'is-focus', all); this.worth.textContent = all ? '' : motorbike(id) ? 'Wins medals too' : 'Just for fun';
    clear(this.plate); clear(this.button); clear(this.line);
    if (all) {
      this.plate.append(h('div', 'foc-label', 'Every last one'), h('div', 'model', 'All of them'));
      add(this.line, [trickPic('wink'), 'Off with the sheets.']); this.button.textContent = 'Cheat: all of them'; return;
    }
    if (!id) {
      ctx.host.machine?.('stilts', true);
      this.plate.append(h('div', 'foc-label', 'Under cover'), stems(ctx.host));
      add(this.button, [trickPic('wink'), 'Cheat', icon('right')]); return;
    }
    ctx.host.machine?.(id);
    this.plate.append(h('div', 'foc-label', CAR_SPEC[id].maker), h('div', 'model', CAR_SPEC[id].name));
    this.line.append(trickPic(id), h('span', '', mine ? CAR_SPEC[id].line : deed(id, ctx.host.shed!)));
    if (!mine || wink) this.button.appendChild(trickPic('wink'));
    add(this.button, [mine ? 'Take it' : 'Cheat', icon('right')]);
  }
  cheat(what: ShedCar | 'all'): void {
    const id = what === 'all' ? SHED.find(c => !this.mine(c)) ?? 'runnerbean' : what;
    const got = !this.mine(id) && this.ctx.host.shed!.open(what);
    if (what === 'all' && cheatRose(this.ctx)) return;
    this.focus(SHED.indexOf(id), false, got);
    this.ctx.host.sound(got ? 'prize' : 'select');
    if (got) this.ctx.host.reveal?.(id);
  }
  private take(): void {
    const id = SHED[this.i];
    if (!id && this.i === SHED.length && cheatRose(this.ctx)) return;
    if (!id || !this.mine(id)) { this.cheat(id ?? 'all'); return; }
    this.ctx.host.sound('select'); this.ctx.change(x => { x.car = id; }); this.ctx.back();
  }
  says(): string[] { if (this.choosing) return this.gate!.says(); const id = SHED[this.i]; return [id ? 'Car' : 'Garage', id && this.mine(id) ? 'Drive it!' : 'Open it!']; }
  nav(input: NavInput): void {
    if (this.choosing) { this.gate!.nav(input); return; }
    if (input === 'left' || input === 'right') this.focus(this.i + (input === 'left' ? -1 : 1));
    else if (input === 'up' || input === 'down') {
      // The cheat fills what the machines leave of the last row. Leave it by the column we came down, and step over a gap.
      const n = this.tiles.length + Number(underCover(this.ctx.host)), last = Math.floor(n / ACROSS), step = input === 'up' ? last : 1, cheat = this.all.style.display !== 'none';
      let row = Math.floor(this.i / ACROSS), next = n;
      do { row = (row + step) % (last + 1); next = row * ACROSS + this.column; } while (next >= n && !cheat);
      this.focus(Math.min(next, n));
    } else if (input === 'tabL' && !this.ring.hidden) {
      this.ctx.host.sound('select'); this.visit();
    } else if (input === 'tabR') this.ctx.host.honk?.('own');
    else if (input === 'ok' || input === 'start') this.take();
    else if (input === 'back') { this.ctx.host.sound('back'); this.ctx.back(); }
  }
}

/** The finish behind the curtain has already been counted. Returning from a replay never lifts a sheet twice. */
export class Uncover implements Screen {
  readonly el: HTMLElement;
  private at = 0; private timer = 0;
  private plate = h('div', 'foc-machine foc-shadow');
  private prompts: Prompts;
  constructor(private ctx: Ctx, private ids: (ShedCar | 'matador')[], private back: 'results' | 'shed' | 'lobby' = 'results') {
    this.prompts = new Prompts(ctx);
    this.el = h('div', 'foc-screen foc-uncover', h('div', 'foc-shade left'),
      h('div', 'foc-safe', pageHead('The shed'), this.plate, this.prompts.el));
  }
  enter(): void {
    const id = this.ids[this.at]!, { host } = this.ctx;
    clear(this.plate);
    if (id === 'matador') {
      this.plate.append(stems(host, 3));
      host.machine?.('stilts', true); host.reveal?.('stilts');
      let tries = 0, named = false;
      const watch = () => {
        if (document.hidden) { this.timer = window.setTimeout(watch, 120); return; }
        if (!named && ((host.revealTime?.() ?? 4) >= 1.8 || tries === 46)) {
          named = true;
          this.plate.replaceChildren(rose(), h('div', 'foc-label sig', 'Yours now'), h('div', 'model rise', bodyFor('stilts', id)!.name), h('p', '', 'Hold the horn for the jet.'));
          host.sound('prize');
        }
        if (++tries < 66 && (tries < 24 || host.revealing?.())) this.timer = window.setTimeout(watch, 120);
        else this.next();
      };
      this.timer = window.setTimeout(watch, 120); return;
    } else {
      this.plate.append(trickPic(id), h('div', 'foc-label sig', 'Yours now'), h('div', 'model rise', CAR_SPEC[id].name), h('p', '', CAR_SPEC[id].line));
      host.machine?.(id); host.reveal?.(id);
    }
    host.sound('prize');
    let tries = 0;
    const step = () => { this.timer = window.setTimeout(() => { if (host.revealing?.() && ++tries < 25) step(); else this.next(); }, 120); };
    this.timer = window.setTimeout(step, 2300);
  }
  refresh(): void { this.prompts.set([{ nav: 'ok', label: 'Next' }, { nav: 'back', label: 'Skip' }]); }
  leave(): void { clearTimeout(this.timer); this.ctx.host.machine?.(null); }
  private next(skip = false): void {
    clearTimeout(this.timer);
    if (this.ids[this.at] === 'matador') this.ctx.host.shed?.uncover();
    if (!skip && ++this.at < this.ids.length) this.enter(); else this.ctx.open(this.back);
  }
  nav(input: NavInput): void { if (input === 'back' || input === 'start') this.next(true); else if (input === 'ok') this.next(); }
  says(): string[] { return ['Your new car!']; }
}
