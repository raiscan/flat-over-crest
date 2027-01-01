/** The entry list on the club's notices, the time sheet and the garage bill. */
import { CAR_SPEC, type Paint } from '../../contracts.ts';
import type { OtherLane, Privateer, PrivateerResults } from '../../game/privateer.ts';
import { foeOf } from '../../shared/foes.ts';
import type { PrivateCar } from '../../shared/privateer/cars.ts';
import { RIVALS, type Class, type Row } from '../../shared/privateer/events.ts';
import { entries } from '../../shared/privateer/field.ts';
import { CLOCK } from '../../shared/privateer/arcade.ts';
import { css } from '../css.ts';
import { h, type Child } from '../dom.ts';
import { capital, say } from './kit.ts';

function colours(paint: Paint) {
  const el = h('span', 'pv-colours');
  el.style.background = `linear-gradient(90deg,${paint.primary} 70%,${paint.secondary} 70%)`;
  return el;
}

export const model = (id: PrivateCar, book?: Privateer) => book && !book.offered(id) ? 'PICKUP' : CAR_SPEC[id].name;

const driver = (paint: Paint, name: string, car: string) => h('div', '', colours(paint), h('span', '', name), h('span', 'pv-model', car));
export function programme(book: Privateer, cls: Class, week = book.week) {
  const four = book.regulars(cls, week);
  return h('div', 'pv-programme', ...four.map(f => driver(f.livery, f.name, model(f.car, book))));
}
/** the two lanes of the drag strip, and which of them has the first green light */
export function lanes({ foe, wait }: OtherLane, book: Privateer): Child[] {
  const m = (book.event ?? book).motor!, by = Math.abs(wait).toFixed(1); return [h('div', 'pv-programme', driver(m.paint, 'You', model(m.id)), driver(foe.livery, foe.name, model(foe.car, book))),
    say(by === '0.0' ? 'One is as quick as the other. You leave together.' : wait > 0 ? `Yours is the slower car. You leave ${by} s before them.` : `Theirs is the slower car. They leave ${by} s before you.`)];
}

export function entrant(r: PrivateerResults, q: Row, book: Privateer) {
  if (q.who === CLOCK) return h('span', 'k pv-entry', colours({ primary: '#ffc72c', secondary: '#fff1bf', accent: '#ffc72c' }), h('span', '', q.name), h('span', 'pv-model', ''));
  const mine = q.who < 0, id = mine ? r.motor.id : r.rally!.cars[q.who]!;
  const paint = mine ? r.motor.paint : foeOf(RIVALS[q.who])!.livery;
  return h('span', 'k pv-entry', colours(paint), h('span', '', mine ? 'You' : q.name), h('span', 'pv-model', r.down && !mine ? 'Cheese' : model(id, mine ? undefined : book)), q.mishap ? h('small', '', q.mishap) : null);
}

/** A hedge, for instance, has no car. */
export function responsible(name: string, cars?: readonly PrivateCar[], book?: Privateer) {
  const i = RIVALS.findIndex(n => n === name), id = cars?.[i];
  return id ? name + ' · ' + model(id, book) : capital(name);
}
export const atService = (name: string, book: Privateer, cls: Class) => responsible(name, book.event?.kind === 'cross' ? entries(cls, book.seed, book.event.week, book.event.motor.id) : undefined, book);

export const PROGRAMME_CSS = css`
.pv-colours { display: block; width: 25u; height: 16u; transform: skewX(-15deg); box-shadow: inset 0 0 0 max(1px,1u) #fff6, 0 0 0 max(1px,1u) #0005; }
.pv-programme { display: grid; grid-template-columns: 1fr 1fr; gap: 11u 18u; padding: 12u 4u; border-block: var(--hairline) solid var(--faint); }
.pv-programme > div { display: grid; column-gap: 12u; grid-template-columns: 26u 1fr; align-items: center; font: 600 25u/1.02 'FOC Cond',sans-serif; }
.pv-programme .pv-model { grid-column: 2; color: var(--dim); font-weight: 400; }
.pv-ticket .pv-programme, .pv-cabinet .pv-programme { margin-top: 15u; border-color: #26211355; }
.pv-ticket .pv-programme { grid-template-columns: 1fr; }
.pv-cabinet .pv-model { color: #604f3e; }
.pv-ticket .pv-programme > div { grid-template-columns: 26u auto 1fr; }
.pv-ticket .pv-model { grid-column: 3; color: #443e31; text-align: right; }
.foc-pres .rows .no { width: 22u; }
.foc-pres .pv-entry { display: grid; grid-template-columns: 26u minmax(0,1fr) 198u; column-gap: 14u; align-items: center; min-width: 0; }
.foc-pres .pv-entry .pv-model { letter-spacing: .025em; text-transform: none; }
.foc-pres .foc-trow.me, .foc-pres .me .pv-entry { color: var(--sig); }
.foc-pres .pv-entry:has(small) { font-size: 24u; }
.foc-pres .pv-entry small { grid-column: 2 / 4; margin: 0; font-size: 18u; }
.foc-pres .rows .t, .foc-pres .rows .d { width: 151u; text-align: right; }
.foc.compact .pv-programme { gap: 6u 12u; padding-block: 8u; }
.foc.compact .pv-calendar .pv-programme, .foc.compact .pv-ticket .pv-programme { row-gap: 5u; padding-block: 4u; margin-top: 6u; }
.foc.compact .pv-programme > div { font-size: 21u; gap: 0 8u; }
.foc.compact .foc-pres .pv-entry { grid-template-columns: 25u minmax(0,1fr) 154u; column-gap: 10u; }
.foc.compact .foc-pres .pv-entry:has(small) { font-size: 18u; }
.foc.compact .foc-pres .pv-entry small { font-size: 15u; }
.foc.compact .foc-pres .full .pv-entry:has(small) { font-size: 16u; }
.foc.compact .foc-pres .full .pv-entry small { font-size: 12u; }
.foc.compact .foc-pres .rows .t, .foc.compact .foc-pres .rows .d { width: 112u; }
`;
