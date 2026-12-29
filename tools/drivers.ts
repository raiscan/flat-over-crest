/** Saturday decisions for --careers. Prices, entries, garage work, bills, scores and prizes
 * go through the player's book. Only the driving and the time spent over tea are estimates. */
import type { StageSpec } from '../src/contracts.ts';
import { minutesFor, untilRaid } from '../src/shared/privateer/raid.ts';
import { Privateer, readMotor, type Kind, type Toll } from '../src/game/privateer.ts';
import { suits } from '../src/shared/fit.ts';
import { Rng } from '../src/shared/rng.ts';
import { forSale, lineOf, type PrivateCar } from '../src/shared/privateer/cars.ts';
import { crossTable } from '../src/shared/privateer/calendar.ts';
import { CLASSES, CUPS, NEED, SIGNATURES, region, checks, levelFor, paceFor, passMark, table, type Class, type Region } from '../src/shared/privateer/events.ts';
import { FAULTS, HOT_GRACE, HOT_WEAR, PER_KM, TROUBLE, oilWear, canHave, repairPrice, type FaultId, type Ills } from '../src/shared/privateer/faults.ts';
import { gain, ill, mile, troubles, type Motor } from '../src/shared/privateer/motor.ts';
import { listPrice, lookFee, quote, type Offer } from '../src/shared/privateer/paper.ts';
import { FULL, GROUPS, steps } from '../src/shared/privateer/parts.ts';
import { EXTRA, EXTRAS, extraPrice, offered, type Extra } from '../src/shared/privateer/specials.ts';
import { seconds } from '../src/shared/privateer/split-times.ts';
import { risks } from '../src/sim/adjust.ts';
import { bargain, CEILINGS, rating } from '../src/sim/workshop.ts';
import { HEAT } from '../src/stage/circuit.ts';

export const DRIVERS = [
  { name: 'has a licence', from: 1.42, to: 1.22, knock: .3, tidy: 13, reserve: 2, style: 'careful' },
  { name: 'plays now and then', from: 1.28, to: 1.12, knock: .18, tidy: 16, reserve: 1.5, style: 'weekend' },
  { name: 'plays a lot', from: 1.16, to: 1.055, knock: .12, tidy: 19, reserve: 1.25, style: 'builder' },
  { name: 'one of the best', from: 1.07, to: 1.02, knock: .07, tidy: 22, reserve: 1, style: 'racer' },
] as const;
type Driver = typeof DRIVERS[number];
type Loss = Record<FaultId, number>;
export const MARKS = { first: 'first rally', better: 'better banger', car: 'a club car', club: 'Club', ready: 'rally-ready', national: 'National', modern: 'modern car', international: 'Internat.', world: 'World', full: 'full machine', won: 'World Cup won' };
const stock = forSale().map(id => ({ id, road: mile(id, {}), works: mile(id, FULL) })).filter(c => c.road[0]);
const world = CLASSES.at(-1)!, best = mile(world.ref.id, world.ref.parts);
const ground = (r: StageSpec) => ({ gravel: 0, road: 1, snow: 2 })[suits(r).tyres];
const full = (m: Motor) => GROUPS.every(g => m.parts[g] === steps(g));
const keeper = (m: Motor) => mile(m.id, {})[0] < 74;
const km = (r: StageSpec) => r.length / 1000;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const cap = (c: Class) => CEILINGS[CLASSES.indexOf(c)];
// These are relative to the works reference on the same ground. The cap costs less on snow.
// A stock Vesper lost 2.30, 2.67 and 0.96 s/mile with the Novice plate (--builds).
function pace(m: Motor, lose: Loss) {
  const plain = mile(m.id, m.parts), kit = m.kit && seconds({ ...m, kit: undefined }, m)?.seconds;
  const sound = plain.map((x, i) => (x + (kit?.[i] ?? 0)) / best[i]);
  const damaged = FAULTS.reduce((n, f) => n * (1 + lose[f] * ill(m, f)), 1), power = rating(m);
  return { power, time(r: StageSpec, limit = Infinity) {
    const i = ground(r), cut = Math.max(0, 1 - limit / power);
    return paceFor(world, r) * sound[i] * damaged * (1 + cut * (i === 2 ? .03 : .075));
  } };
}

function shopping(p: Privateer, d: Driver, budget: number, roads: StageSpec[], goal: string) {
  const mine = p.motor;
  if (!mine) {
    const first = p.ads.filter(a => !a.gone && a.ask <= budget).sort((a, b) => a.ask - b.ask)[0];
    if (first) {
      const i = p.ads.indexOf(first);
      p.inspect(i); p.offer(i, Math.round(first.ask * .88));
      if (p.buy(i)) return 'paper';
    }
    return;
  }
  const later = keeper(mine);
  if (later && (goal === 'cash' || !full(mine) || p.money < 24000 || p.won.w)) return;
  const index = roads.map(ground), time = (a: number[]) => sum(index.map(i => a[i])) / index.length;
  const beat = later ? time(mile(mine.id, FULL)) * .99 : Infinity;
  // On a small budget the first trade need only be a useful step up from today's car.
  // A racer saves for a quicker one. Allow for the tyres and the work on the old car.
  const interim = lineOf(mine.id).humble && d.style !== 'racer' && !goal ? time(mile(mine.id, mine.parts)) * .975 : 0;
  const choices: { score: number; ad?: number; ticket?: Offer }[] = [];
  for (const { id, road, works } of stock) {
    if (id === mine.id || lineOf(id).humble || time(works) >= beat || road[0] >= 74 && time(road) >= interim) continue;
    // A guarantee matters most to the careful driver. The builder wants money left for parts.
    const quick = time(later || d.style === 'racer' ? works : road);
    const rank = (price: number) => quick + price / (d.style === 'builder' ? 1200 : 3200);
    for (const [ad, a] of p.ads.entries()) if (!a.gone && a.motor.id === id && a.ask + lookFee(a.ask) <= budget)
      choices.push({ ad, score: rank(a.ask) + (d.style === 'careful' ? 3 : d.style === 'weekend' ? 1 : 0) });
    if (lineOf(id).price <= budget) for (const used of [true, false]) {
      if (!used && listPrice(id) > budget) continue;
      const ticket = quote(id, used, p.seed, p.week);
      if (ticket && !p.gone(ticket) && ticket.price <= budget)
        choices.push({ ticket, score: rank(ticket.price) - (used ? 0 : 1) });
    }
  }
  for (const { ad, ticket } of choices.sort((a, b) => a.score - b.score)) {
    if (ticket) {
      if (ticket.price <= budget && p.take(ticket, mine)) return ticket.used ? 'used' : 'new';
    } else if (ad !== undefined) {
      const a = p.ads[ad], fee = lookFee(a.ask);
      if (a.ask + fee > budget || !p.inspect(ad)) continue;
      budget -= fee;
      const fixes = sum(troubles(a.motor).map(f => p.price(a.motor, f) * (f === 'sills' || d.style === 'careful' ? 1 : .5)));
      p.offer(ad, Math.round(a.ask * .88));
      if (a.gone || a.ask + fixes > budget) continue;
      p.sell(mine);
      if (!p.buy(ad)) throw new Error('Bad budget');
      return 'paper';
    }
  }
}

// Only one of each fitting. Look again after a purchase, including at this week's half prices.
// The shop's mile figures are unrestricted. Do not bank on the full gain behind a restrictor.
function workshop(p: Privateer, d: Driver, cls: Class, m: Motor, roads: StageSpec[], lose: Loss) {
  const reserve = Math.round(cls.entry * d.reserve + 60), keep = keeper(m);
  for (const f of troubles(m).filter(f => m.known.includes(f)).sort((x, y) => p.price(m, x) - p.price(m, y))) {
    if (p.price(m, f) < p.money - reserve && (lose[f] > .01 || f === 'sills' || f === 'exhaust' || p.price(m, f) < p.money * .15)) p.repair(m, f);
  }
  // The stock Pip lands at about eleven metres on the Club road. Go shopping before paying
  // again, even when the car was only meant to last a few weeks.
  if (levelFor(cls).tests.some(t => t.goal === 'jump' && !p.has(t.id) && p.marks[t.road.id]?.id === m.id)
    && rating(m) <= 70 && p.priceOf(m, 'engine') + cls.test <= p.money) p.fit(m, 'engine');
  for (const check of checks(cls, m)) {
    const g = NEED[check.id].part;
    if (!check.ok && g && p.priceOf(m, g) <= p.money - cls.entry) p.fit(m, g);
  }
  const track = roads.map(ground), score = (a: readonly number[]) => sum(track.map(i => a[i])) / track.length;
  let extras = 0;
  for (let j = 0; j < 4; j++) {
    const budget = Math.min(p.money - reserve, keep ? Infinity : 550 + (p.sums.parts ?? 0));
    if (budget < 5 || full(m)) break;
    const restricted = Math.min(1, cap(cls) / rating(m)) ** 2;
    let best = 0, buy: (() => boolean) | undefined;
    for (const g of GROUPS) {
      const price = p.priceOf(m, g);
      if (!price || price > budget) continue;
      const delta = gain(m.id, m.parts, g);
      const value = Math.max(keep ? .025 : 0, delta ? score(delta) * (g === 'engine' ? restricted : 1) : 0) / price;
      if (value > best) { best = value; buy = () => p.fit(m, g); }
    }
    const count = Object.keys(m.kit ?? {}).length;
    if (count < (keep ? { careful: 2, weekend: 3, builder: 6, racer: 4 }[d.style] : 1)) {
      for (const x of options(m.id)) {
        const { socket, rack } = EXTRA[x], price = extraPrice(m.id, x);
        if (price > budget || m.kit?.[socket] || x === 'open') continue;
        const then = { ...m, kit: { ...m.kit, [socket]: x } }, wear = risks(then);
        if (wear.engine > (d.style === 'careful' ? 1.5 : d.style === 'weekend' ? 3 : 8)) continue;
        const delta = seconds(m, then);
        if (!delta) continue;
        const power = ['charger', 'engine', 'fuel', 'pipe', 'air', 'control', 'charge'].includes(rack);
        const value = -score(delta.seconds) * (power ? restricted : 1) / (price + 75 * (wear.engine - 1));
        if (value > best && !bargain(m, x).need) { best = value; buy = () => { if (!p.change(m, x)) return false; extras++; return true; }; }
      }
    }
    if (!buy?.()) break;
  }
  return extras;
}
const shelves = new Map<PrivateCar, Extra[]>();
function options(id: PrivateCar) {
  if (!shelves.has(id)) shelves.set(id, EXTRAS.filter(x => offered(id, x)));
  return shelves.get(id)!;
}

type Entry = { kind: Kind; id: string; region?: Region };
const van: Entry = { kind: 'round', id: 'l' };
const clubs = CUPS.filter(region);
function choose(p: Privateer, cls: Class, d: Driver, paceOf: ReturnType<typeof pace>, practice: number, goal: string): Entry {
  const m = p.motor!, level = levelFor(cls), predict = (r: StageSpec, ceiling?: number) => paceOf.time(r, ceiling) * practice * 1.015;
  // A driver who can pay for a few tries will have a go at a close mark. Waiting for
  // a near-certain pass even with a works car can leave the examiner idle for ever.
  const spare = p.money - cls.entry * 2;
  const tryFor = full(m) && spare > cls.test * 10 ? 1.06 : goal === 'cup' || spare > cls.test * 5 ? 1.02 : .99;
  const test = level.tests.find(t => {
    if (p.has(t.id)) return false;
    if (t.goal === 'jump') return p.marks[t.road.id]?.id !== m.id || paceOf.power > 70;
    return t.goal !== 'time' && t.goal !== 'stop' || predict(t.road) < passMark(cls, t) * tryFor;
  });
  if (test && p.money > cls.test * 1.5 + 25) return { kind: 'test', id: test.id };
  // Estimate a purse over four possible fields. Never look at the actual opposition beforehand.
  // A request can put the middle rally back on a crowded weekend.
  const missed = CLASSES.slice(1, p.open - 1).findLast(c => !p.due(c) && p.licensed(c) && !p.weekend().rallies.includes(c));
  if (missed) p.askFor(missed);
  const day = p.weekend(), seed = p.week * 97, wear = risks(m);
  const price = (f: FaultId, severity: number) => canHave(m.id, f) ? repairPrice(m.id, f, severity) : 0;
  const cost = d.knock * (price('body', .2) * .7 + price('radiator', .35) * .45 + price('steering', .35) * .4 + price('lamp', 1) * .4)
    + price('tyres', .5) * PER_KM.tyres*1.3/TROUBLE + price('dampers', .5) * PER_KM.dampers/TROUBLE + price('engine', .5) * PER_KM.engine/TROUBLE * (wear.engine - 1);
  function fair(kind: 'rally' | 'sprint' | 'cross', c: Class, roads: StageSpec[], region?: Region) {
    const id = kind === 'rally' ? c.id + 'r' : c.id, cross = kind === 'cross', times = roads.map(r => predict(r, cap(c))), prizes = p.prizes(kind, id);
    let pay = -p.fee(kind, id) - cost * sum(roads.map(km)) * (cross ? (HEAT + 4) * 1.5 : 1);
    for (let i = 0; i < 4; i++) {
      const rows = cross ? crossTable(c, seed + i, p.week, roads[0], 4, times[0] * 4) : table(c, seed + i, roads, times);
      const place = rows.findIndex(r => r.who < 0);
      pay += (prizes[place] + (kind === 'rally' && place < 3 && (p.best[c.id] ?? 8) > 3 ? c.patron.sum : 0)) / 4;
    }
    const minutes = cross ? (times[0] * (HEAT + 4) + 50) / 60 + 4.5 : (sum(times) + roads.length * 25) / 60 + 2.5 + (roads.length - 1) * 2;
    const cup = region && !p.cabinet[region]?.won;
    return { kind, id, pay, region, rate: pay / minutes * (cup && !goal ? 1.25 : 1) };
  }
  const all = day.rallies.filter(c => !p.bar('rally', c.id + 'r')).map(c => fair('rally', c, levelFor(c).rally.roads));
  const top = all.find(a => a.id === level.rally.id);
  if (top && (cls === world ? !p.won.w && goal !== 'cash' : p.signatures(cls) < SIGNATURES) &&
      (goal === 'cup' || p.money > cls.entry * 3 || (top.pay > -cls.entry * .7 || cls.id === 'l') && p.money > cls.entry * 2)) return top;
  if (!p.bar('sprint', 'l')) {
    const { cls: c, road } = day.sprint;
    all.push(fair('sprint', c, [road]));
    // Follow one club through the season, then try another. Money chasers compare all invitations.
    const home = clubs[(p.seed + Math.floor((p.week - 1) / 12)) % clubs.length];
    for (const region of goal === 'cash' ? clubs : [home]) all.push(fair('sprint', c, [p.course(region)], region));
  }
  if (day.cross && !p.bar('cross', 'l')) all.push(fair('cross', day.cross.cls, [day.cross.road]));
  const go = all.sort((a, b) => b.rate - a.rate)[0];
  return go && go.pay > 5 ? go : van;
}

function damage(m: Motor, length: number, d: Driver, rng: Rng): Toll {
  const ills = { ...m.ills }, wear = risks(m);
  const add = (f: keyof Ills, x: number) => { if (canHave(m.id, f)) ills[f] = Math.min(1, ill({ ills }, f) + x); };
  const km = length * 1.02, hot = Math.max(0, ill(m,'radiator')-.55)/.45 * Math.max(0, km*55-20-HOT_GRACE);
  add('tyres', PER_KM.tyres * 1.3 * km * (m.kit?.camber ? 1.2 : 1));
  add('dampers', PER_KM.dampers * km); add('discs', PER_KM.discs * km * (m.kit?.pads ? 1.4 : 1));
  add('engine', PER_KM.engine * km * wear.engine * oilWear(ill(m,'sump')) + hot * HOT_WEAR * .7);
  add('clutch', PER_KM.clutch * km * wear.clutch); add('synchros', PER_KM.synchros * km * (m.kit?.flat ? 1.8 : 1));
  if (rng.chance(1 - Math.exp(-d.knock * length))) {
    const hard = rng.range(.1, 1) ** 1.6;
    add('body', .1 + .4 * hard); add('dampers', .04 * hard * (m.parts.suspension === 3 ? .4 : 1));
    if (rng.chance(.45)) add('radiator', .15 + .5 * hard);
    if (rng.chance(.4)) add('lamp', 1);
    if (rng.chance(.4)) add('steering', .1 + .6 * hard);
    if (rng.chance(.25)) add('exhaust', .1 + .5 * hard);
  }
  if (rng.chance(.12 * length) && !m.parts.guard) add('sump', rng.range(.1, .4));
  return { ills, side: 1, metres: length * 1000, spilt: 0, blame: {} };
}

// Writing the entire diary to a dummy store for each transaction would dominate a long run.
class DryRun extends Privateer { override save() {} }
const median = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1];
const show = (x: number, digits = 0) => Number.isFinite(x) ? x.toFixed(digits) : '-';
export function careers(d: Driver, count: number, lose: Loss, goal: string, trace: number, follow: boolean) {
  const marks: Record<string, [number, number][]> = {}, balances: number[] = [], cars = new Map<string, number>();
  const totals = { world: 0, paper: 0, used: 0, new: 0, extras: 0, limited: 0, local: 0, cross: 0, round: 0, test: 0, wins: 0 };
  for (let n = 0; n < count; n++) {
    const rng = new Rng(n * 31 + 7, 5), p = new DryRun(() => ({ getItem: () => null, setItem() {} }), () => rng.next());
    const hit: Record<string, [number, number]> = {};
    let hours = 0, races = 0, distance = 0;
    const mark = (key: keyof typeof MARKS) => { hit[key] ??= [hours, races]; };
    const practice = () => d.to + (d.from - d.to) * Math.exp(-distance / 60);
    p.begin();
    while (hours < (goal === 'cash' ? 10 : 40) && p.week <= 500) {
      const cls = CLASSES[p.open - 1], level = levelFor(cls);
      if (p.open > 1) mark('club');
      if (p.open > 2) mark('national');
      if (p.open > 3) mark('international');
      if (p.open > 4) mark('world');
      hours += 2.5 / 60;
      const roads = [p.sprint.road, ...level.rally.roads], mine = p.motor;
      const budget = p.wealth - (mine ? Math.round(cls.entry * d.reserve + 80) : 110);
      if (p.ads.some(a => !lineOf(a.motor.id).humble && !a.gone && a.ask * .94 <= budget)) mark('better');
      const purchase = shopping(p, d, budget, roads, goal), m = p.motor;
      if (purchase && m) {
        totals[purchase]++;
        if (mine && !hit.car) cars.set(m.id, (cars.get(m.id) ?? 0) + 1);
      }
      if (m) {
        totals.extras += workshop(p, d, cls, m, roads, lose);
        if (!lineOf(m.id).humble) {
          mark('car');
          if (checks(CLASSES[2], m).every(c => c.ok || c.unsure)) mark('ready');
          if (full(m)) mark('full');
        }
      }
      if (p.wealth > lineOf('baram').price * 1.05 + cls.entry) mark('modern');
      if (goal !== 'cash' && hit.won && (goal === 'cup' || hit.full)) break;
      const speed = m && pace(m, lose), entry = speed ? choose(p, cls, d, speed, practice(), goal) : van;
      const { kind, id, region } = entry;
      if (region) p.invite(region);
      const first = p.roads(entry)[0];
      if (m && kind !== 'round' && (m.parts.tyres ?? 0) >= 2) p.setup(m, { tyres: suits(first).tyres });
      const got = p.enter(kind, id);
      if (!got) throw new Error([kind, id, p.week, p.money, p.bar(kind, id)].join(' '));
      if ('found' in got) continue;
      if (kind === 'rally' || kind === 'sprint' || kind === 'cross') {
        races++;
        if (kind === 'rally') mark('first');
        if (speed!.power > cap(p.classFor(kind, id))) totals.limited++;
      }
      if (kind === 'round' || kind === 'test' || kind === 'cross') totals[kind]++;
      if (region) totals.local++;
      if (follow && !n && p.week <= trace) console.log(p.week, hours.toFixed(2), '£' + p.money, purchase ?? '', m?.id ?? '-', JSON.stringify(m?.parts), JSON.stringify(m?.kit ?? {}), kind, id, region ?? '');
      while (p.event) {
        const e = p.event, spec = p.drive()!, car = e.motor, c = p.classFor(kind, id);
        if (kind === 'round') {
          const time = paceFor(CLASSES[0], spec) * 1.4;
          hours += (time + 25) / 3600;
          p.finish({ time, bumps: 0, speed: 0, jump: 0, flicks: 0 }, { ills: {}, side: 1, metres: spec.length, spilt: (24 - d.tidy) / .55 * rng.range(.5, 1.5), blame: {} });
          break;
        }
        const now = e.times.length ? pace(car, lose) : speed!;
        const laps = kind === 'cross' ? e.times.length ? 4 : HEAT : 1;
        const time = (now.time(spec, e.limited ? cap(c) : Infinity) * practice() * (1 + .03 * rng.gauss()) + (rng.chance(.05) ? rng.range(5, 20) : 0)) * laps;
        const result = { time, bumps: rng.chance(Math.exp(-d.knock * 2)) ? 1 : 4, jump: 0, speed: 0, flicks: rng.chance(.75) ? 3 : 1 };
        if (kind === 'test') {
          const test = level.tests.find(t => t.id === id)!, scale = passMark(c, test) * Math.sqrt(paceFor(c, spec) / now.time(spec));
          result.jump = scale * rng.range(.85, 1.4);
          // Only this brow. On the Club run-up the bot in a Pip on gravel tyres managed
          // 10.69 m at 57 kW/t and 13.37 m with the first engine job. The other ramp is steeper.
          if (id === 'c4') result.jump = Math.min(result.jump, now.power * .185);
          result.speed = scale * rng.range(.92, 1.15);
        }
        hours += (time + 25) / 3600; distance += km(spec) * laps;
        const r = p.finish(result, damage(car, km(spec) * laps, d, rng))!;
        if (r.rally && !r.rally.over) {
          hours += 2 / 60;
          const tyre = suits(p.road!).tyres;
          if (car.fit.tyres !== tyre) p.service({ kind: 'tyres', tyre });
          for (const { job, minutes, price } of p.tasks) if (job.kind === 'mend' && ill(car, job.fault) >= TROUBLE &&
            !['body', 'lamp', 'exhaust'].includes(job.fault) && e.service!.spent + minutes <= c.minutes && price < p.money * .5) p.service(job);
        }
        if (r.rally?.over && kind === 'rally' && c === world && r.rally.place === 1) {
          if (!hit.won) totals.wins++;
          mark('won');
        }
      }
    }
    for (const k of Object.keys(MARKS)) (marks[k] ??= []).push(hit[k] ?? [Infinity, Infinity]);
    if (hit.world) totals.world++;
    else if (trace && !goal) {
      const c = CLASSES[p.open - 1], left = levelFor(c).tests.filter(t => !p.has(t.id)).map(t => t.id);
      console.log('World still closed after', p.week - 1, 'weeks, seed', p.seed, '£' + p.money, p.motor?.id, p.motor && rating(p.motor), c.id, left.join(' ') || p.bar('rally', c.id + 'r'));
    }
    balances.push(p.money);
  }
  const cells = Object.values(marks).map(a => (show(median(a.map(x => x[0])), 1) + ' / ' + show(median(a.map(x => x[1])))).padStart(14));
  console.log(d.name.padEnd(20), cells.join(''), '   £' + median(balances));
  console.log('  totals', Object.entries(totals).map(([k, v]) => k + '=' + v).join(' '), '  first club car', [...cars].map(([k, v]) => k + '=' + v).join(' '));
}

// --raid uses the same book, but drives for real.
/** One pass down the job card. If neither way fits, take the delay only for a fault one can feel. */
export function camp(p: Privateer) {
  const list = p.tasks, e = p.event!, park = e.service!, jobs: string[] = [];
  let need = 0;
  for (const t of list) {
    if (t.job.kind !== 'mend' || t.job.fault === 'tyres' && ill(e.motor,'tyres') < TROUBLE) continue;
    need += t.minutes;
    const { fault } = t.job, quick = list.find(q => q.job.kind === 'bodge' && q.job.fault === fault);
    const left = minutesFor(e) - park.spent, doIt = t.minutes <= left ? t : quick ?? t;
    if (doIt.minutes > left && ill(e.motor, fault) < TROUBLE) continue;
    if (p.service(doIt.job)) jobs.push(`${doIt.job.kind} ${fault} ${doIt.minutes}m`);
  }
  return `${need}m wanted, ${park.spent}m spent (${jobs.join(', ') || '-'})`;
}

export function raidEntry(cls: Class, rally = false) {
  const i = CLASSES.indexOf(cls), level = levelFor(cls), kind = rally ? 'rally' : 'raid', id = rally ? level.rally.id : cls.id;
  const parts = Object.fromEntries(cls.needs.flatMap(n => NEED[n].part ? [[NEED[n].part, 1]] : []));
  const car = forSale().sort((a, b) => listPrice(a) - listPrice(b))[0], m = readMotor({ id: car, parts })!;
  const data = { writer: 'atlas', begun: true, seed: 42, week: 1, money: 30000, motors: [m], done: level.tests.map(t => t.id), signed: Object.fromEntries(CLASSES.slice(0, i).map(c => [c.id, SIGNATURES])) };
  const kept = new Map([['foc.v1.privateer', JSON.stringify(data)]]);
  const p = new Privateer(() => ({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); } }));
  p.week += rally ? p.until(cls) : untilRaid(p.seed, p.week);
  if (!p.enter(kind, id) || !p.event) throw Error('Refused at ' + cls.name);
  return p;
}
