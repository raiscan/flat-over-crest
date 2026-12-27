/** Behind the garage. No prices here, and the only times are the ones chalked up inside the door. */
import { CAR_SPEC } from '../contracts.ts';
import { TRICK } from '../shared/shed.ts';
import { css } from './css.ts';
import { h } from './dom.ts';
import { placeWord, stageTime, whereabouts } from './format.ts';
import type { ResultsData } from './types.ts';

export const SHED_CSS = css`
.foc-results.for-fun .foc-actions { gap: 40u; }
.foc-results.for-fun .foc-action { font-size: 44u; }
.foc-run { position: absolute; top: 124u; left: 0; right: 0; }
.foc-run .clock { display: flex; align-items: center; margin-top: 20u; gap: 64u; }
.foc-run .time { font: 600 210u/.94 'FOC Cond', sans-serif; letter-spacing: -.01em; }
.foc-run .order { font: 600 56u/1.08 'FOC Cond', sans-serif; text-transform: uppercase; text-wrap: balance; }
.foc-run .order small { display: block; font-size: 30u; color: var(--dim); letter-spacing: .07em; margin-top: 16u; }
.foc-run .figures { display: flex; align-items: center; margin-top: 72u; gap: 96u; }
.foc-run .figure { display: flex; align-items: center; gap: 24u; }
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
.foc.compact .foc-run .figure b { font-size: 62u; }
.foc.compact .foc-run .figure span { font-size: 28u; }
.foc.compact .foc-run p { font-size: 24u; margin-top: 20u; }
`;

/** The clock for the heat is a different one from the clock for the final. Neither earns anything. */
export function shedResult(d: ResultsData): HTMLElement {
  const { car, before, counts } = d.shed!, trick = TRICK[car], name = CAR_SPEC[car].name, { standing, rival } = d;
  const where = standing ? standing.heat ? 'Heat' : 'Final' : whereabouts(d.spec);
  const order = standing ? placeWord(standing.place) + (standing.heat ? ' on the grid' : ' of ' + standing.table.length) :
    rival ? (rival.won ? `You beat ${rival.name}` : `${rival.name} won`) : '';
  const better = before === null || d.time < before;
  const stat = (n: string | number, title: string) => h('div', 'figure', h('b', '', String(n)), h('span', '', title));
  return h('div', 'foc-run rise',
    h('div', 'foc-label sig', where + '  ·  ' + d.spec.name),
    h('div', 'clock', h('div', 'time', stageTime(d.time)), h('div', 'order', order, rival ? h('small', '', `By ${rival.by.toFixed(1)} s`) : d.penalty ? h('small', '', `No joker  +${d.penalty} s`) : null)),
    h('div', 'record' + (better ? '' : ' lost'), better ? `New best for the ${name}` : `Best for the ${name}  ·  ${stageTime(before)}`),
    h('div', 'figures', stat(counts[trick.event] ?? 0, trick.plural),
      car === 'fishtank' ? stat(counts.knocks ?? 0, 'Things flattened') : car === 'runnerbean' && counts.tipped ? stat(counts.tipped, 'Royals tipped over') : stat(d.longestJump.toFixed(1) + ' m', 'Longest jump')),
    h('p', '', 'Just for fun. The record book never hears of this.'));
}
