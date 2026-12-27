/** The cabinet: every cup there is, those that have been won and those that have not. */
import { CLASSES, levelFor } from '../../shared/privateer/events.ts';
import { css } from '../css.ts';
import { Split, placeWord, say, title, type Row } from './kit.ts';

export class CabinetPage extends Split {
  protected lines(): Row[] {
    const { book } = this.sh; return [{ head: 'The cabinet', right: 'Work in progress' }, ...CLASSES.map((c): Row => { const best = book.best[c.id], { rally } = levelFor(c); return { id: c.id, k: rally.name, note: `${c.name} class`, v: best ? placeWord(best) : '', cls: best ? '' : 'mild', card: () => ({ body: [title(rally.name, `${c.name} class`), say(c.line)] }) }; })];
  }
}
export const CABINET_CSS = css`
`;
