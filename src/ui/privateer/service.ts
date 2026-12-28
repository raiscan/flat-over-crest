/** The service park, between two roads: a row of minutes, a list of what is broken, and never enough of the first for all of the second. */
import { TYRES } from '../../contracts.ts';
import { suits } from '../../shared/fit.ts';
import { classOf, table } from '../../shared/privateer/events.ts';
import { FAULT, TROUBLE, WEAR_WORD, type FaultId } from '../../shared/privateer/faults.ts';
import { minutesFor } from '../../shared/privateer/raid.ts';
import { called, feelOf, ill, nameOf } from '../../shared/privateer/motor.ts';
import { LATE, MOST_LATE, RACK, penalty, type Job, type Task } from '../../shared/privateer/service.ts';
import { add, clear, h, type Child } from '../dom.ts';
import { apart, distance } from '../format.ts';
import { Split, capital, many, placeWord, pounds, roadLine, say, title, type Press, type Row } from './kit.ts';
import { atService, programme } from './programme.ts';

const HOLDS = { mend: ['As good as new. Better, it has tape on it.', 'Three nuts left over. That is normal.', 'Done. Do not ask how.', 'It fits. It did not want to, but it fits.'], bodge: ['It will hold. Probably.', 'Do not look at it too hard.', 'Good enough for the next road. Not for my mother.', 'If it rattles, sing.'], tyres: ['Four on, four off, one thumb.'], tea: ['Better.', 'It mended nothing. It never does.', 'Two sugars. The clock did not stop.'] } as const;

export class ServicePage extends Split {
  private strip = h('div', 'pv-clock'); private news = h('p', 'pv-next'); private said = ''; private came = '';
  constructor(...a: ConstructorParameters<typeof Split>) { super(a[0], 'pv-service'); this.el.prepend(this.strip, this.news); this.card.buttons.on = b => this.clock(b?.plan ?? 0); }

  /** one box for every minute; the ones past the end cost seconds */
  private clock(plan: number): void {
    const { book } = this.sh, e = book.event; clear(this.strip); if (!e?.service) return; const minutes = minutesFor(e), { spent } = e.service, left = minutes - spent, after = penalty(spent + plan, minutes);
    add(this.strip, [h('div', 'left' + (left < 0 ? ' late' : ''), h('b', '', String(Math.abs(left))), h('small', '', left < 0 ? (left === -1 ? 'minute late' : 'minutes late') : left === 1 ? 'minute left' : 'minutes left')), h('div', 'boxes', ...Array.from({ length: minutes + MOST_LATE }, (_, i) => h('i', `${i < spent ? 'gone' : i < spent + plan ? 'plan' : ''}${i >= minutes ? ' over' : ''}${i === minutes ? ' edge' : ''}`))), h('div', 'cost' + (after ? ' late' : ''), after ? e.kind === 'cross' ? 'Last row of the grid' : `+${after} s on the next road` : e.kind === 'cross' ? 'Late: the last row' : `Late costs ${LATE} s a minute`)]);
  }
  protected lines(): Row[] {
    const { sh, sh: { book, ctx } } = this, e = book.event, units = ctx.settings().units; clear(this.news); if (!e) return [{ id: 'none', k: 'Nobody here', note: 'The park is empty', ok: () => sh.go('desk') }];
    const roads = book.roads(e), n = e.times.length, road = roads[n]!, cls = classOf(e.id), minutes = minutesFor(e), start = (label: string): Press => ({ label, act: () => ctx.host.privateer.drive() }), home: Row = { id: 'home', k: 'Go home', cls: 'mild', note: 'Nobody will say a word', card: () => ({ body: [title('Go home'), say('The entry stays with the club, and there is no prize. It happens to everybody once.')], buttons: [{ label: 'Pack up', sure: 'Really go home?', act: () => { book.retire(); sh.go('desk'); } }] }) };
    if (!e.service) return [{ head: book.nameOf(e) }, { id: 'go', cls: 'big', k: road.name, note: 'The starter is looking at his watch', card: () => ({ body: [title(road.name, roadLine(road, units)), e.kind === 'cross' ? programme(book, cls) : null, say(e.kind === 'round' ? 'The van is loaded. So is Mr Frost\u2019s expression.' : 'Helmet, straps, a deep breath.')], buttons: [start('Drive')] }) }, home];
    const m = e.motor, laps = e.kind === 'cross', rows = laps ? [] : table(cls, e.seed, roads, e.times), me = rows.findIndex(r => r.who < 0), near = [rows[me - 1], rows[me + 1]];
    if (laps) add(this.news, [h('b', '', `${placeWord(e.heat ?? 5)} in qualifying. `), book.late ? 'Not ready in time: that is the last row of the grid. ' : `That is where you stand on the grid of the final. `, h('span', '', `Next: four laps of ${road.name}.`)]);
    else add(this.news, [h('b', '', `${placeWord(me + 1)} of eight. `), [near[0] && `${apart(rows[me]!.time - near[0].time)} behind ${near[0].name}`, near[1] && `${apart(near[1].time - rows[me]!.time)} ahead of ${near[1].name}`].filter(Boolean).join(', ') + '. ', h('span', '', `Next: ${road.name}, ${roadLine(road, units)}.`)]);
    const all = book.tasks, find = (kind: Job['kind'], f?: FaultId) => all.find(t => t.job.kind === kind && (!('fault' in t.job) || t.job.fault === f)), press = (t: Task, label: string): Press => ({ label: t.price > book.money ? `${pounds(t.price - book.money)} short` : book.can(t) ? `${label}, ${t.minutes} min${t.price ? `, ${pounds(t.price)}` : ''}` : `${t.minutes} min are too many now`, plan: t.minutes, off: !book.can(t), ...(book.can(t) && penalty(e.service!.spent + t.minutes, minutes) > book.late ? { sure: laps ? 'Last row of the grid. Still?' : `+${penalty(e.service!.spent + t.minutes, minutes)} s on the road. Still?` } : {}), act: () => { if (!book.service(t.job)) return; const pool = HOLDS[t.job.kind]; this.said = pool[(e.service!.done.length + e.week) % pool.length]!; ctx.host.sound('medal'); sh.show(null); this.redraw(); if (t.job.kind !== 'tea' && this.rows.line?.id === 'tea') this.rows.at('go'); } });
    const want = suits(road).tyres;
    const faults = [...new Set(all.flatMap(t => ('fault' in t.job ? [t.job.fault] : [])))];
    return [{ head: `Job card: ${nameOf(m.id)}`, right: faults.length ? '' : 'Clean' }, ...faults.map((f): Row => { const sev = ill(m, f), bad = sev >= TROUBLE, mend = find('mend', f)!, quick = find('bodge', f), blame = book.blame?.[f]; return { id: f, k: called(m, f), note: blame ? `${atService(blame.by, book, cls)}, ${distance(blame.at, units)} in` : bad ? undefined : 'Only wear', cls: bad ? '' : 'mild', v: h('span', '', h('i', bad ? 'bad' : '', WEAR_WORD(sev)), ` ${mend.minutes} min`),
        card: () => ({ body: [title(called(m, f), capital(WEAR_WORD(sev))), ...(bad ? [say(feelOf(m, f)), say(FAULT[f].why)] : [say('Not a fault yet. It will be.')]), quick ? say(`Or the quick way: ${quick.name.toLowerCase()}. ${quick.line}`, 'dim') : null, this.quote()], buttons: [press(mend, 'Put it right'), ...(quick ? [press(quick, 'Quick')] : [])] }) }; }),
      { head: 'And' },
      ...((m.parts.tyres ?? 0) > 1 ? [{ id: 'wheels', k: 'Tyres', note: want !== m.fit.tyres && e.service.spent + 4 <= minutes ? `Try ${RACK[want].toLowerCase()} next` : `On the car: ${RACK[m.fit.tyres].toLowerCase()}`, v: '4 min', card: () => ({ body: [title('Tyres', RACK[m.fit.tyres]), say(`Next is ${road.name}, ${roadLine(road, units)}.`), this.quote()], buttons: [want, ...TYRES.filter(t => t !== want), 'team' as const].filter(t => t !== m.fit.tyres).map(tyre => { const t = all.find(q => q.job.kind === 'tyres' && q.job.tyre === tyre)!; return press(t, RACK[tyre].replace(' tyres', '')); }) }) } satisfies Row] : []),
      { id: 'tea', k: 'A cup of tea', note: 'Mends nothing. Never has', v: '2 min', card: () => ({ body: [title('A cup of tea'), say('The flask is on the bonnet. The bonnet is warm.'), this.quote()], buttons: [press(find('tea')!, 'Put the kettle on')] }) },
      { id: 'go', cls: 'big', k: `Out to ${road.name}`, note: laps ? 'The final, four laps' : `${e.kind === 'raid' ? 'Stage' : 'Road'} ${n + 1} of ${roads.length}`, v: book.late ? laps ? 'Last row' : `+${book.late} s` : '', card: () => ({ body: [title(`Out to ${road.name}`, roadLine(road, units)), laps ? programme(book, cls) : null, say(e.service!.done.length ? `Done so far: ${e.service!.done.map(d => d.toLowerCase()).join(', ')}.` : 'Nothing has been done so far.'), faults.some(f => ill(m, f) >= TROUBLE) ? say(`${capital(many(faults.filter(f => ill(m, f) >= TROUBLE).length, 'fault'))} still on the card. ${faults.filter(f => ill(m, f) >= TROUBLE).length === 1 ? 'It comes' : 'They come'} along.`, 'sig') : null, this.quote()], buttons: [start(book.late ? `Drive out, ${book.late} s late` : 'Drive out')] }) }, home];
  }
  private quote(): Child { return this.said ? h('p', 'quote', `\u201c${this.said}\u201d`) : null; }
  /** after every road it begins with what is worst: a hand that is quicker than the eye does not drive off with everything broken */
  enter(): void { const e = this.sh.book.event, now = e ? `${this.sh.book.week} ${e.times.length}` : '', other = now !== this.came; this.came = now; this.said = ''; super.enter(); if (other) { this.rows.focus(0, false); if (this.rows.line?.id === 'tea') this.rows.at('go'); /* nothing to do here */ } this.clock(0); }
}
