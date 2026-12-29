/** Dust Run. One line on the clock, eight on the card. Times here belong to this journey, including late starts. */
import { DUST } from '../../contracts.ts';
import { h } from '../dom.ts';
import { distance, placeWord, stageTime } from '../format.ts';
import type { PrivateerView } from '../types.ts';
import type { Shell } from './kit.ts';

export const stageOf = (done: number) => `Stage ${done + 1} of ${DUST.length}`;
/** Until the first split there is no place. After a night in camp the last place is known, with the penalty for leaving late. */
export function standing(club: PrivateerView | undefined, split?: number): string {
  const e = club?.driving && club.book.event;
  if (!e || e.kind !== 'raid') return '';
  const place = split ?? (e.times.length && club.book.placeAt(0, 0));
  return stageOf(e.times.length) + (place ? ' · ' + placeWord(place) : '');
}

export function itinerary({ book, ctx }: Shell, underway = false) {
  const roads = book.roads({ kind: 'raid', id: 'c' }), times = underway ? book.event!.times : [], units = ctx.settings().units;
  return h('ol', 'pv-journey', ...roads.map((r, i) => h('li', i < times.length ? 'past' : i === times.length && underway ? 'here' : '',
    h('span', '', String(i + 1)), h('b', '', r.name), h('small', '', i < times.length ? stageTime(times[i]!) : distance(r.length, units)))));
}
