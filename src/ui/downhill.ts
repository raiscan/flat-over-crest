/** A fast trip down never replaces a height or a flag. */
import { type DownResult, rosette } from '../game/downhill.ts';
import { HILLS } from '../shared/climb.ts';
import { inShed } from '../shared/shed.ts';
import { clear, h } from './dom.ts';
import { placeWord, stageTime } from './format.ts';
import { medalDisc } from './glyphs.ts';

export const FAIR = HILLS.find(h => h.hill === 'cheese')!;
export const BACK = 'Race them down';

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
