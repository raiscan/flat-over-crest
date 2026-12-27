/** The world on the workbench: everything there is to go to, and what is on there this weekend. */
import { LANDS, landOf } from '../../shared/privateer/world.ts';
import { MAKERS } from '../../shared/privateer/makers.ts';
import { PLACE_NAME } from '../format.ts';
import { css } from '../css.ts';
import type { PlaceId } from '../../contracts.ts';
import { Split, listed, say, title, type Row } from './kit.ts';

export class MapPage extends Split {
  protected lines(): Row[] {
    const { sh, sh: { book } } = this, here = (land: string) => MAKERS.filter(m => m.home === land).map(m => m.name), name = (land: string) => (land === 'village' ? 'The village' : land === 'mainland' ? 'The mainland' : PLACE_NAME[land as PlaceId]), now = book.weekend(0);
    return [{ head: 'The world', right: 'Work in progress' }, ...LANDS.map((land): Row => ({ id: land, k: name(land), note: here(land).length ? `Home of ${listed(here(land))}` : '', v: now.cross && landOf(now.cross.road.place) === land ? 'Rallycross' : landOf(now.sprint.road.place) === land ? 'Sprint' : '',
      card: () => ({ body: [title(name(land)), say('A land on the workbench.')], buttons: here(land).length ? [{ label: 'To the dealers', act: () => sh.go('dealer', here(land)[0]) }] : [] }) }))];
  }
}
export const MAP_CSS = css`
`;
