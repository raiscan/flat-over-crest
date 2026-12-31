/** The service park, between two roads: a row of minutes, a list of what is broken, and never enough of the first for all of the second. */
import type { StageSpec } from '../../contracts.ts';
import type { NavInput } from '../types.ts';
import { suits } from '../../shared/fit.ts';
import { RIVALS, classOf, table } from '../../shared/privateer/events.ts';
import { FAULT, TROUBLE, WEAR_WORD, type FaultId } from '../../shared/privateer/faults.ts';
import { minutesFor } from '../../shared/privateer/raid.ts';
import { called, feelOf, ill, nameOf, type Motor } from '../../shared/privateer/motor.ts';
import { RACES, facing } from '../../shared/privateer/strip.ts';
import { LATE, MOST_LATE, RACK, GEARS, SPRINGS, asIs, setupMinutes, penalty, type Job, type Task } from '../../shared/privateer/service.ts';
import { add, clear, h, type Child } from '../dom.ts';
import { apart, distance } from '../format.ts';
import { Split, capital, many, placeWord, pounds, roadLine, roadName, say, title, type Press, type Row } from './kit.ts';
import { controls, fittings, keepTyres, newSet, systems, tread, wants } from './workshop.ts';
import { itinerary, stageOf } from './journey.ts';
import { atService, lanes, model, programme } from './programme.ts';

const HOLDS = { adjust: ['Set.'], page: ['As written.'], mend: ['As good as new. Better, it has tape on it.', 'Three nuts left over. That is normal.', 'Done. Do not ask how.', 'It fits. It did not want to, but it fits.'], bodge: ['It will hold. Probably.', 'Do not look at it too hard.', 'Good enough for now. Not for my mother.', 'If it rattles, sing.'], tyres: ['Four on, four off, one thumb.'], tea: ['Better.', 'It mended nothing. It never does.', 'Two sugars. The clock did not stop.'] } as const;

export class ServicePage extends Split {
  private setting = false;
  private strip = h('div', 'pv-clock'); private news = h('p', 'pv-next'); private said = ''; private came = '';
  constructor(...a: ConstructorParameters<typeof Split>) { super(a[0], 'pv-service'); this.el.prepend(this.strip, this.news); this.card.buttons.on = b => this.clock(b?.plan ?? 0); }

  /** one box for every minute; the ones past the end cost seconds */
  private clock(plan: number): void {
    const { book } = this.sh, e = book.event; clear(this.strip); if (!e?.service) return; const minutes = minutesFor(e), { spent } = e.service, left = minutes - spent, after = penalty(spent + plan, minutes), drag = e.kind === 'strip';
    add(this.strip, [h('div', 'left' + (left < 0 ? ' late' : ''), h('b', '', String(Math.abs(left))), h('small', '', left < 0 ? (left === -1 ? 'minute late' : 'minutes late') : left === 1 ? 'minute left' : 'minutes left')), h('div', 'boxes', ...Array.from({ length: minutes + (drag ? 0 : MOST_LATE) }, (_, i) => h('i', `${i < Math.min(spent,spent+plan) ? 'gone' : i < spent ? 'back' : i < spent + plan ? 'plan' : ''}${i >= minutes ? ' over' : ''}${i === minutes ? ' edge' : ''}`))), h('div', 'cost' + (after ? ' late' : ''), after ? e.kind === 'cross' ? 'Last row of the grid' : `+${after} s on the next ${e.kind === 'raid' ? 'stage' : 'road'}` : e.kind === 'cross' ? 'Late: the last row' : drag ? 'They wait for nobody' : `Late costs ${LATE} s a minute`)]);
  }
  protected lines(): Row[] {
    const { sh, sh: { book, ctx } } = this, e = book.event, units = ctx.settings().units; clear(this.news); this.el.classList.toggle('raid', e?.kind === 'raid'); if (!e) return [{ id: 'none', k: 'Nobody here', note: 'The park is empty', ok: () => sh.go('desk') }];
    const raid = e.kind === 'raid', drag = e.kind === 'strip' ? book.lane : null, roads = book.roads(e), n = e.times.length, road = roads[n]!, name = roadName(road, units), out = drag ? 'Out to the strip' : `Out to ${road.name}`, versus = drag ? lanes(drag, book) : [], cls = classOf(e.id), minutes = minutesFor(e), start = (label: string): Press => ({ label, step: raid, act: () => ctx.host.privateer.drive() }), home: Row = { id: 'home', k: 'Go home', cls: 'mild', note: 'Nobody will say a word', card: () => ({ body: [title('Go home'), say(raid ? 'No prize. The club keeps the entry. You keep the dents.' : 'The entry stays with the club, and there is no prize. It happens to everybody once.')], buttons: [{ label: 'Pack up', sure: 'Really go home?', act: () => { book.retire(); sh.go('desk', 'next'); } }] }) };
    if (!e.service) return [{ head: book.nameOf(e), right: raid ? stageOf(n) : drag ? RACES[n] : '' }, { id: 'go', cls: 'big', k: drag ? out : name, note: 'The starter is looking at his watch', card: () => ({ body: [title(name, roadLine(road, units)), ...versus, raid ? itinerary(sh, true) : e.kind === 'cross' ? programme(book, cls) : null, say(e.kind === 'round' ? 'The van is loaded. So is Mr Frost\u2019s expression.' : 'Helmet, straps, a deep breath.')], buttons: [start('Drive')] }) }, home];
    const m = e.motor, laps = e.kind === 'cross', rows = laps || drag ? [] : table(cls, e.seed, roads, e.times), me = rows.findIndex(r => r.who < 0), near = [rows[me - 1], rows[me + 1]];
    if (laps) add(this.news, [h('b', '', `${placeWord(e.heat ?? 5)} in qualifying. `), book.late ? 'Not ready in time: that is the last row of the grid. ' : `That is where you stand on the grid of the final. `, h('span', '', `Next: four laps of ${road.name}.`)]);
    else if (drag) add(this.news, [h('b', '', `Through to the ${RACES[n]!.toLowerCase()}. `), `${RIVALS[facing(book.seed, e.week, n - 1)]} is seeing to the chairs. `, h('span', '', `Next in the other lane: ${drag.foe.name} \u00b7 ${model(drag.foe.car, book)}.`)]);
    else add(this.news, [h('b', '', `${placeWord(me + 1)} of eight. `), [near[0] && `${apart(rows[me]!.time - near[0].time)} behind ${near[0].name}`, near[1] && `${apart(near[1].time - rows[me]!.time)} ahead of ${near[1].name}`].filter(Boolean).join(', ') + '. ', h('span', '', `${raid ? stageOf(n) : 'Next'}: ${road.name}, ${roadLine(road, units)}.`)]);
    const all = book.tasks, find = (kind: Job['kind'], f?: FaultId) => all.find(t => t.job.kind === kind && (!('fault' in t.job) || t.job.fault === f)), press = (t: Task, label: string): Press => ({ label: t.price > book.money ? `${pounds(t.price - book.money)} short` : book.can(t) ? `${label}, ${t.minutes < 0 ? -t.minutes+' min back' : t.minutes ? t.minutes+' min' : 'no extra time'}${t.price ? `, ${pounds(t.price)}` : ''}` : `${label}, too late`, plan: t.minutes, step: raid || (t.job.kind === 'mend' && t.job.fault === 'tyres'), off: !book.can(t), ...(book.can(t) && penalty(e.service!.spent + t.minutes, minutes) > book.late ? { sure: laps ? 'Last row of the grid. Still?' : `+${penalty(e.service!.spent + t.minutes, minutes)} s on the ${raid ? 'stage' : 'road'}. Still?` } : {}), act: () => { if (!book.service(t.job)) { this.redraw(); return; } const pool = HOLDS[t.job.kind]; this.said = pool[(e.service!.done.length + e.week) % pool.length]!; ctx.host.sound('medal'); sh.show(null); this.redraw(); if (!this.setting && t.job.kind !== 'tea' && !this.rows.line?.id.startsWith('fault-')) this.rows.at('setup'); } });
    if (this.setting) return this.settings(m,road,all,press);
    const used = e.service.arrival ? setupMinutes(e.service.arrival,asIs(m)) : 0, done = [...e.service.done, ...(used ? ['Set-up, '+used+' min'] : [])];
    const want = suits(road, m.id, true).tyres;
    const faults = [...new Set(all.flatMap(t => ('fault' in t.job ? [t.job.fault] : [])))];
    return [{ head: raid ? 'The camp' : `Job card: ${nameOf(m.id)}`, right: raid ? stageOf(n) : faults.length ? '' : 'Clean' }, ...faults.map((f): Row => { const sev = ill(m, f), bad = sev >= TROUBLE, mend = find('mend', f)!, quick = find('bodge', f), blame = book.blame?.[f]; return { id: 'fault-'+f, k: called(m, f), note: f === 'tyres' && !bad ? tread(m) : blame ? `${atService(blame.by, book, cls)}, ${distance(blame.at, units)} in` : bad ? undefined : 'Only wear', cls: bad ? '' : 'mild', v: h('span', '', h('i', bad ? 'bad' : '', WEAR_WORD(sev)), ` ${mend.minutes} min`),
        card: () => ({ body: [title(called(m, f), capital(WEAR_WORD(sev))), ...(f === 'tyres' ? [say(newSet(sh,m,mend.minutes),'sig'), say(keepTyres(m))] : bad ? [say(feelOf(m, f)), say(FAULT[f].why)] : [say('Not a fault yet. It will be.')]), quick ? say(`Or the quick way: ${quick.name.toLowerCase()}. ${quick.line}`, 'dim') : null, this.quote()], buttons: [press(mend, 'Put it right'), ...(quick ? [press(quick, 'Quick')] : [])] }) }; }),
      { head: 'And' },
      { id: 'setup', k: 'Set-up', note: `For ${drag ? 'the strip' : name}`, v: used ? used+' min' : 'Open', card: () => ({ body: [title('Set-up',name), say(`The ${drag ? 'strip' : 'road'} wants ${RACK[want].toLowerCase()}. ${tread(m)}.`), say('Only changes from the way it came in take time. Put it back and the minutes come back too.', 'dim')], buttons: [{ label: 'Set up the car', act: () => this.open(true) }] }) },
      { id: 'tea', k: 'A cup of tea', note: 'Mends nothing. Never has', v: '2 min', card: () => ({ body: [title('A cup of tea'), say('The flask is on the bonnet. The bonnet is warm.'), this.quote()], buttons: [press(find('tea')!, 'Put the kettle on')] }) },
      { id: 'go', cls: 'big', k: out, note: laps ? 'The final, four laps' : drag ? RACES[n] : `${e.kind === 'raid' ? 'Stage' : 'Road'} ${n + 1} of ${roads.length}`, v: book.late ? laps ? 'Last row' : `+${book.late} s` : '', card: () => ({ body: [title(out, roadLine(road, units)), ...versus, raid ? itinerary(sh, true) : laps ? programme(book, cls) : null, say(done.length ? `Done so far: ${done.map(d => d.toLowerCase()).join(', ')}.` : 'Nothing has been done so far.'), faults.some(f => ill(m, f) >= TROUBLE) ? say(`${capital(many(faults.filter(f => ill(m, f) >= TROUBLE).length, 'fault'))} still on the card. ${faults.filter(f => ill(m, f) >= TROUBLE).length === 1 ? 'It comes' : 'They come'} along.`, 'sig') : null, this.quote()], buttons: [start(laps ? 'Drive out' : book.late ? `Drive out, ${book.late} s late` : 'Drive out')] }) }, home];
  }
  private open(on: boolean): void {
    this.setting = on; this.said = ''; this.card.calm(); this.redraw(); this.rows.at(on ? 'tyres' : 'setup');
  }
  nav(input: NavInput): boolean {
    if (this.setting && input === 'back' && !this.deep) { this.open(false); return true; }
    return super.nav(input);
  }
  prompts() {
    const p = super.prompts();
    if (this.setting && !this.deep) p.push({ nav: 'back', label: 'Job card' });
    return p;
  }
  private settings(m: Motor, road: StageSpec, all: Task[], press: (t: Task, label: string) => Press): Row[] {
    const { sh } = this, want = wants(sh, road, m), changed = () => this.redraw();
    const rows = [...fittings(sh,m,changed,road), ...controls(sh,m,changed,true)];
    const priced = rows.map((l): Row => {
      if (!('id' in l)) return l;
      const choices = all.filter(({ job }) => job.kind === 'tyres' ? l.id === 'tyres' : job.kind === 'adjust' ? job.key === l.id : job.kind === 'page' && l.id === 'note'+job.page);
      const best = l.id === 'tyres' ? RACK[want.tyres].replace(' tyres','') : l.id === 'springs' ? SPRINGS[want.springs+1] : l.id === 'gears' ? GEARS[want.gears+1] : '';
      choices.sort((a,b) => Number(b.name === best)-Number(a.name === best));
      return { ...l, card: () => ({ body: [...l.card!().body, best && choices.length ? say(`For this road: ${best.toLowerCase()}.`, 'sig') : null],
        buttons: choices.map(t => press(t,t.name)) }) };
    });
    const aids = systems(sh,m,changed,true);
    return [{ head: 'Set-up', right: nameOf(m.id) }, ...priced, ...(aids.length ? [{ head: 'What helps you', right: 'No time' }, ...aids] : []),
      { id:'back', k:'Back to the job card', ok:() => this.open(false) }];
  }
  private quote(): Child { return this.said ? h('p', 'quote', `\u201c${this.said}\u201d`) : null; }
  /** after every road it begins with what is worst: a hand that is quicker than the eye does not drive off with everything broken */
  enter(): void { const e = this.sh.book.event, now = e ? `${this.sh.book.week} ${e.times.length}` : '', other = now !== this.came; this.came = now; this.said = ''; this.setting = false; super.enter(); if (other) { this.rows.focus(0, false); if (this.rows.line?.id === 'setup') this.rows.at('go'); } }
}
