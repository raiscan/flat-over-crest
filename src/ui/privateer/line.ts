/** The start line, before anything is paid: the road, the car as it stands there, and what it has on its wheels. The normal game's "Ready?" page offers a garage full of cars and levels of help; here there is one car, and it helps with what it has. */
import type { Kind } from '../../game/privateer.ts';
import { suits } from '../../shared/fit.ts';
import { rating, CEILINGS } from '../../sim/workshop.ts';
import { CLASSES, EXAM, NEED, PURIST, levelFor } from '../../shared/privateer/events.ts';
import { FAULT, TROUBLE, WEAR_WORD } from '../../shared/privateer/faults.ts';
import { fitOf, ill, nameOf, troubles } from '../../shared/privateer/motor.ts';
import { SYSTEM, SYSTEMS, purist, setting } from '../../shared/privateer/tech.ts';
import type { StageSpec } from '../../contracts.ts';
import { h, type Child } from '../dom.ts';
import { LOOK_ICON, QUALIFYING, secs, type WeatherIcon } from '../format.ts';
import { stateOf } from './desk.ts';
import { RING, tourOf } from '../../shared/privateer/arcade.ts';
import { Offers, WHY, remedy, scrutineer, wants } from './events.ts';
import { capital, listed, many, pounds, roadLine, roadName, say, title, type Line, type Row } from './kit.ts';
import { model, programme } from './programme.ts';
import { itinerary } from './journey.ts';
import { CAMP } from '../../shared/privateer/raid.ts';
import { BREAK, RACES } from '../../shared/privateer/strip.ts';
import { fittings } from './workshop.ts';

/** a word about the sky, for whoever has not looked up */
const SKY: Record<WeatherIcon, string> = {
  rain: 'It has rained cats here since Tuesday. Mind the cats.', mist: 'There is a road in there. People have seen it.', cloudsun: 'It has stopped raining. Nobody knows what to talk about now.',
  sun: 'Lovely morning for it.', lowsun: 'The sun is very low. Look underneath it.', snow: 'The snowplough was here. It is still here, in the ditch.', night: 'Somebody has turned the light off. Probably the council.',
};
/** and at the drag strip, where the sky does not matter much */
const STRAIGHT = ['Straight on, until somebody waves.', 'The sheep have been moved. Most of them.', 'Hold the brake, hold the gas, and think of something calm.', 'No corners. Several people have asked.'];

export class LinePage extends Offers {
  /** what somebody wants to enter */ on: { kind: Kind; id: string } = { kind: 'sprint', id: 'l' };
  /** On a second attempt even a long card opens at the button. */
  again(): void { this.card.go(true); }
  protected lines(): Row[] {
    const { sh, sh: { book, ctx }, on: { kind, id } } = this, m = book.motor, units = ctx.settings().units, roads = book.roads({ kind, id }), road = roads[0]!, fee = book.fee(kind, id), why = book.bar(kind, id), name = book.nameOf({ kind, id }), cls = book.classFor(kind, id), laps = kind === 'cross', drag = kind === 'strip', where = drag ? 'the strip' : road.name;
    const test = kind === 'test' && levelFor(cls).tests.find(t => t.id === id);
    const limit = kind === 'rally' || kind === 'raid' || kind === 'sprint' || laps ? CEILINGS[CLASSES.indexOf(cls)] : Infinity, capped = m && rating(m) > limit;
    const rows: Row[] = [{ head: name, right: test ? cls.name + ' licence' : laps ? QUALIFYING : drag ? RACES[0] : roads.length > 1 ? `${kind === 'raid' ? 'Stage' : 'Road'} 1 of ${roads.length}` : '' },
      { id: 'go', cls: 'big', k: `Out to ${where}`, note: why && why !== 'money' ? WHY[why] : roadLine(road, units), v: pounds(fee),
        card: () => ({ body: [title(roadName(road, units), roadLine(road, units)), test ? h('p', 'want', wants(cls, test, units)) : laps ? programme(book, cls) : null, ...this.stakes(kind, id), test ? h('p', 'fine', wants(cls, test, units, true) + ' for distinction') : null, say(test && test.id === 'i3' && !why ? (units === 'mph' ? '30–37 mph. ' : '50–60 km/h. ') + EXAM[test.id]![1] : m && !why ? this.word(m) : why === 'money' ? 'The club takes cash. The club takes only cash.' : 'Not like this.', 'quote'), capped ? say(`The club fits a restrictor free. ${cls.name} allows ${limit} kW per tonne.`, 'sig') : null, ...(why === 'scrutineer' ? scrutineer(cls, m) : []), m && !why ? say(`That leaves ${pounds(book.money - fee)} in the tin, for whatever falls off.`) : null, laps ? say(`One lap for your place on the grid. Then the final, four laps. In between there are ${cls.minutes} minutes for what is bent. Whoever is not ready in time starts from the last row.`, 'dim') : kind === 'raid' ? say(`Seven nights, ${CAMP} minutes each for repairs. Nobody is ever out. Just late.`, 'dim') : drag ? say(`Whoever wins goes on to the semi-final, and then to the final. Before each there are ${many(BREAK, 'minute')} in the service park, and they wait for nobody.`, 'dim') : roads.length > 1 ? say(`Then ${listed(roads.slice(1).map(r => r.name))}, with ${cls.minutes} minutes in the service park before each.`, 'dim') : null, kind === 'raid' ? itinerary(sh) : null],
          buttons: why === 'season' ? this.other(tourOf(kind, id)!, () => this.redraw()) : [why === 'scrutineer' ? remedy(sh, cls) : why ? { label: why === 'money' ? `${pounds(fee - book.money)} short` : WHY[why], off: true, act: () => {} } : { label: `Pay ${pounds(fee)}, and go`, step: kind === 'raid', act: () => this.pay() }] }) },
    ];
    if (!test) rows.push({ id: 'purse', k: 'What there is to win', note: 'And what the others drive', v: h('span', '', h('i', '', `first ${pounds(book.prizes(kind, id)[0]!)}`)), card: () => ({ body: [title('What there is to win', `${cls.name} class`), kind === 'duel' || kind === 'gold' ? null : this.prizes(book.prizes(kind, id)), ...this.stakes(kind, id), kind === 'rally' && (book.best[cls.id] ?? 9) > 3 ? say(`${cls.patron.who} adds ${pounds(cls.patron.sum)} the first time you are among the first three.`, 'dim') : null, laps ? programme(book, cls) : null, drag ? this.stopwatch(road) : this.beside(cls,capped ? limit : undefined), this.extra()] }) });
    if (m) {
      const known = troubles(m).filter(f => m.known.includes(f)), helps = SYSTEMS.filter(s => setting(m, s)).map(s => SYSTEM[s].short).concat(m.kit?.launch ? ['Launch control'] : [], m.kit?.flat ? ['Flat shift'] : []), turn = (d: -1 | 1) => { const n = book.motors.length; book.choose((book.chosen + d + n) % n); sh.show(null); this.redraw(); };
      rows.push({ head: 'As it stands here' },
        { id: 'car', k: `${m.year} ${nameOf(m.id)}`, note: `${stateOf(m)}. To the garage?`, /* what stands between the arrows is what they change */ v: book.motors.length > 1 ? `${book.chosen + 1} of ${book.motors.length}` : known.length ? h('span', 'sig', WEAR_WORD(Math.max(...known.map(f => ill(m, f))))) : '', ...(book.motors.length > 1 ? { turn } : {}),
          card: () => ({ body: [title(`${m.year} ${nameOf(m.id)}`, stateOf(m)), known.length ? h('ul', 'pv-checks one', ...known.slice(0, 5).map(f => h('li', '', `${FAULT[f].name}: ${WEAR_WORD(ill(m, f))}`))) : say('It ticks over, and looks at the road.')], buttons: [{ label: 'To the garage', act: () => sh.go('garage') }] }) },
        ...fittings(sh, m, () => this.redraw(), road).map((l): Line => ({ ...l, card: () => ({ ...l.card!(), buttons: [{ label: 'To set-up', act: () => sh.go('setup', l.id) }] }) })),
        { id: 'helps', k: 'What helps you', note: helps.length ? helps.join(', ') : test ? 'Nothing' : `Nothing. That pays ${Math.round(PURIST * 100)}% more`, v: helps.length ? '' : 'Unaided', card: () => ({ body: [title(helps.length ? capital(many(helps.length, 'helper')) : 'Nobody but you'), say(test ? 'The examiner leaves the switches to you.' : purist(m) ? 'Whatever could help is switched off, or was never there. The old hands add a tenth to the prize for that.' : 'What this car has and what is switched on. Everything can be switched off, and then the prize is a tenth higher.')], buttons: [{ label: 'To set-up', act: () => sh.go('setup', 'abs') }] }) });
    }
    return [...rows, { id: 'home', k: 'Not today', cls: 'mild', note: 'Nothing is paid yet', ok: () => test ? sh.go('events', id) : sh.go('calendar', kind === 'rally' || id === RING ? id : kind) }];
  }
  /** what the club reckons with: both of them, down this strip, with everything right */
  private stopwatch(road: StageSpec): Child {
    const { book, ctx } = this.sh, { lane } = book; if (!lane) return null; const { foe, mine, plan } = lane, s = (t: number) => h('b', '', secs(t) + ' s');
    return h('div', 'pv-beside', h('span', '', 'By the club\u2019s stopwatch'), h('small', '', 'Your car'), h('small', '', model(foe.car, book)), h('span', '', `${roadName(road, ctx.settings().units)}, at their best`), s(mine[1]), s(plan.best));
  }
  /** what one ought to hear before it is too late */
  private word(m: NonNullable<LinePage['sh']['book']['motor']>): string {
    const { kind, id } = this.on, road = this.sh.book.roads({ kind, id })[0]!, want = suits(road, m.id, true).tyres, bad = troubles(m).filter(f => m.known.includes(f) && ill(m, f) >= 0.55), tyres = m.parts.tyres ?? 0;
    if (tyres > 1 && m.fit.tyres !== 'team' && m.fit.tyres !== want) return 'Those tyres are for another road.'; if (bad.length) return `The ${FAULT[bad[0]!].name.toLowerCase()} will not get better on the way.`;
    if (ill(m, 'tyres') >= TROUBLE) return 'There is not much left on those tyres.'; if (kind === 'raid') return 'The windows shut properly, do they?'; if (kind === 'strip') { const { gears } = this.sh.book.gearing(road, m); return m.parts.gearbox && fitOf(m).gears !== gears ? `The club has timed it with ${['the short gears', 'the gears in between', 'the long gears'][gears + 1]}. It was quicker.` : STRAIGHT[(this.sh.book.week >> 1) % 4]!; } if (!tyres && want === 'snow') return 'Road tyres, on that? You are braver than you look.'; return ['Straps tight. Windows up.', SKY[LOOK_ICON[road.look]], 'The one before you has not come back yet. He will.', SKY[LOOK_ICON[road.look]]][this.sh.book.week % 4]!;
  }
  /** pays, and off it goes; or hears what the scrutineer has found */
  private pay(): void {
    const { book, ctx } = this.sh, got = book.enter(this.on.kind, this.on.id); if (!got) { this.redraw(); return; } if ('found' in got) { ctx.host.sound('penalty'); ctx.toast(NEED[got.found[0] === 'sills' ? 'sills' : 'exhaust'].no); this.redraw(); return; } this.sh.changed(); ctx.host.privateer.drive();
  }
}
