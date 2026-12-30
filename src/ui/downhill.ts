/** The fourth card has two ways. A fast trip down never replaces a height or a flag. */
import { type DownResult, rosette } from '../game/downhill.ts';
import { HILLS } from '../shared/climb.ts';
import { inShed } from '../shared/shed.ts';
import { css } from './css.ts';
import { clear, h } from './dom.ts';
import { placeWord, stageTime } from './format.ts';
import { medalDisc } from './glyphs.ts';

export const FAIR = HILLS.find(h => h.hill === 'cheese')!;
export const BACK = 'Race them down';

export const DOWN_CSS = css`
.foc-hills .both { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12u; }
.foc-hills .way-back { display: flex; align-items: center; justify-content: center; gap: 10u; padding: 6u 12u; min-height: 80u; font: 600 40u/1 'FOC Cond', sans-serif; text-transform: uppercase; color: var(--sig); border-radius: 8u; background: #0c1013f0; }
.foc-hills .way-back:disabled { font: 500 24u/1.2 'FOC Text', sans-serif; color: #e2ded3; text-transform: none; cursor: default; }
.foc-hills .way-back:not(:disabled):not(.is-focus):hover { background: #192127f0; }
.foc-hills .way-back.is-focus { color: #111416; background: var(--sig); }
.foc-hills .way-back svg { width: 38u; height: 38u; }
.foc.compact .foc-hills .both { gap: 8u; }
.foc.compact .foc-hills .way-back { min-height: 61u; gap: 7u; font-size: 30u; }
.foc.compact .foc-hills .way-back:disabled { font-size: 19u; }
.foc.compact .foc-hills .way-back svg { width: 28u; height: 28u; }
`;

const order = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];

export function downhillScore(board: HTMLElement, clock: HTMLElement, result: DownResult) {
  clear(board); clear(clock);
  const { time, place, bike, record, fallen } = result;
  const medal = inShed(bike) || time === null ? null : rosette(place);
  const line = time === null ? 'Still up there!' : place === 1 ? 'You win the cheese!' : fallen ? 'Across on your bottom!' : 'Over the line!';
  const next = inShed(bike) ? 'Just for fun' : time === null ? 'Follow the gully' : place === 1 ? 'First to the chalk' : place <= 4 ? 'Beat them all for gold' : 'Beat four for silver';
  board.append(h('div', 'foc-label', line),
    h('div', 'jumbo', medal ? medalDisc(medal, undefined, 'bike') : null, time === null ? 'No time' : placeWord(place)),
    h('div', 'next', next));
  if (time !== null) clock.append(h('div', 'foc-label', record ? 'New best!' : 'Time'), h('div', 'jumbo', stageTime(time)));
  return time === null ? [] : medal ? [order[place - 1], medal] : [order[place - 1]];
}
