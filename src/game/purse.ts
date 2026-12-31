/** Coins, cups, and what the player has won or bought. Kept in the browser beside the times; the cups follow from the medals. */
import { CARS, CAR_SPEC, FIRST, HOUSE_CARS, OPEN, isTruck, metalOf, type CarId, type PlaceId, type Settings, type StageSpec } from '../contracts.ts';
import { CROSS_PRIZE, FIRST_CROSS } from '../shared/rwc.ts';
import { BEATEN, BEST, CUPS, CUP_PAY, FIRST_TRUCK, GIFT, PAY, CROSS, PRICE, PRIZE, SECRET, START, WON, christmas, gradeOf, type CupId, type Grade, type Reward, type Thing } from '../shared/prizes.ts';
import { inGarage, inShed, stickers } from '../shared/shed.ts';
import type { Shed } from './shed.ts';
import type { Medal } from '../ui/types.ts';

const KEY = 'foc.v1.purse';
/** the page where new things are tried first keeps its saves under another name than foc-dot-v1 (whoever uploads it changes the name). There, and only there, coins are to be had for the asking */
const TRYING = !/^foc\.v\d/.test(KEY);
const ZONES = ['primary', 'secondary', 'accent'] as const;
const whole = (x: unknown, most = 1e6): number => (typeof x === 'number' && x > 0 ? Math.min(most, Math.floor(x)) : 0);

export class Purse {
  coins = START;
  readonly cups = Object.fromEntries(CUPS.map(id => [id, 0])) as Record<CupId, Grade>;
  /** prize cars nobody has unwrapped yet, oldest first */
  fresh: CarId[] = [];
  private things = new Set<string>();
  /** the last Christmas whose present has been unwrapped */ private given = 0;
  /** what lay in the store when we last looked: as long as it still does, we know better */
  private known: string | null = null;

  /** `golden`: has this car earned the golden sticker (src/game/carmedals.ts)? It is not for sale */
  constructor(private readonly stages: readonly StageSpec[], private readonly medal: (stage: string) => Medal | null | undefined, private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage, private readonly golden: (car: CarId) => boolean = () => false,
    /** the cars that somebody has earned by now with platinum (`secrets`) and on the circuits (`circuitPrizes`) */ private readonly earned: () => CarId[] = () => [], private readonly shed?: Shed,
    /** has this car, or another one of its class, been all the way through Dust Run (src/game/dust.ts)? Then it may wear the shield */ private readonly arrived: (car: CarId) => boolean = () => false) {
    if (!this.open()) for (const s of stages) { const g = gradeOf(medal(s.id)); if (g) this.coins += PAY[g]; } // medals from before there were coins
    this.settle(); this.roses();
  }

  /** what lies in the store. Looked at again before every change, for the game may be open twice; false: nothing there */
  private open(): boolean {
    let kept: { coins?: unknown; cups?: Record<string, unknown>; things?: unknown; fresh?: unknown; given?: unknown } | null = null;
    try { const text = this.storage().getItem(KEY); if (text === this.known) return text !== null; this.known = text; kept = JSON.parse(text ?? 'null'); } catch { /* A new purse, then. */ }
    if (!kept || typeof kept !== 'object') return false;
    this.coins = whole(kept.coins); this.given = whole(kept.given); this.dots = whole((kept as { dots?: unknown }).dots, 99);
    for (const id of CUPS) this.cups[id] = whole(kept.cups?.[id], 3) as Grade;
    this.things = new Set(Array.isArray(kept.things) ? kept.things.filter(t => PRICE.has(t) || WON.has(t) && t.startsWith('car:')) : []);
    this.fresh = Array.isArray(kept.fresh) ? HOUSE_CARS.filter(id => (kept.fresh as unknown[]).includes(id) && this.has(`car:${id}`)) : [];
    return true;
  }

  /** The prize has one key, even though it lives in two places. Its sheet is in the shed, never in the queue of curtains. */
  roses(): void {
    if (!this.shed || this.shed.trying) return;
    this.shed.look(); this.open();
    if (this.shed.won && !this.things.has('car:moonster')) { this.things.add('car:moonster'); this.save(); }
    if (this.things.has('car:moonster') && !this.shed.has('stilts')) this.shed.open('stilts');
  }

  /** a car that is only being tried (`lend` in index.ts) */ loan: CarId | null = null;
  has(thing: Thing): boolean {
    if (thing === `car:${this.loan}`) return true;
    if (thing.startsWith('car:')) { const id = thing.slice(4) as CarId; if (inShed(id)) return this.shed?.has(id) ?? id === 'runnerbean'; if (inGarage(id) && this.shed?.had(id)) return true; /* it was found in the shed when it still stood there */ }
    return this.things.has(thing) || !PRICE.has(thing) && !WON.has(thing);
  }

  /** A truck that this player can buy now: its class is open, for the first of them is there. */
  offers(car: CarId): boolean { return isTruck(car) && PRICE.has(`car:${car}`) && this.things.has(`car:${FIRST_TRUCK}`) && !this.has(`car:${car}`); }

  buy(thing: Thing): boolean {
    const price = PRICE.get(thing); if (price === undefined) return this.has(thing); this.open();
    if (this.has(thing) || WON.has(thing) && !this.offers(thing.slice(4) as CarId) || price > this.coins) return this.has(thing);
    this.coins -= price; this.things.add(thing); this.save();
    return true;
  }

  /** somebody is over the line, and the medal is in the records already */
  finish(medal: Medal | null, best: boolean, won = false, car = 0): Reward {
    const run = PAY[gradeOf(medal)], extra = best ? BEST : 0, beaten = won ? BEATEN : 0; this.open();
    this.coins += run + extra + beaten + car;
    return { run, best: extra, ...(won && { beaten }), ...(car && { car }), cups: this.settle() };
  }

  /** coins for whoever tries things out and wants to drive every car today */
  readonly lend = TRYING ? (): void => this.earn(100) : undefined;
  /** and the cars that no coins can buy; each comes with its curtain, as if it had been won */
  readonly spoil = TRYING ? (): void => { for (const car of [...CARS, CROSS_PRIZE]) if (WON.has(`car:${car}`) && !CAR_SPEC[car].soon && !this.has(`car:${car}`)) this.give(car); } : undefined;
  /** finals won in the car that gets a spot for each (`dots` in CAR_SPEC) */ dots = 0;
  dot(): void { this.open(); this.dots++; this.save(); }
  /** coins from the career */
  earn(coins: number): void { this.open(); this.coins += coins; this.save(); }
  /** a car that comes with the career: it waits behind the curtain like the others */
  give(car: CarId): void { const thing: Thing = `car:${car}`; this.open(); if (PRICE.has(thing) || WON.has(thing)) this.things.add(thing); if (!this.fresh.includes(car)) this.fresh.push(car); this.save(); }

  /** hands out what the medals are worth by now: also a car that was still being built when its cup was won */
  private settle(): Reward['cups'] {
    const places = Object.fromEntries(OPEN.map(p => [p, Math.min(...this.stages.filter(s => s.place === p).map(s => gradeOf(this.medal(s.id))))])) as Record<PlaceId, Grade>, won: Reward['cups'] = [];
    for (const id of CUPS) {
      const grade = Math.max(this.cups[id], id === 'all' ? Math.min(...FIRST.map(p => this.cups[p])) : places[id]) as Grade, car = PRIZE[id];
      if (!grade) continue;
      const better = grade > this.cups[id], thing = car && `car:${car}` as const, mine = !!thing && this.has(thing), comes = car && !mine && !CAR_SPEC[car].soon ? car : null;
      // whoever has bought the car before gets the money back
      const coins = CUP_PAY[grade] - CUP_PAY[this.cups[id]] + (mine && !this.cups[id] ? PRICE.get(thing!)! : 0);
      this.cups[id] = grade; this.coins += coins;
      if (comes) { this.things.add(thing!); this.fresh.push(comes); }
      if (better || comes) won.push({ id, grade, coins, car: comes });
    }
    for (const car of this.earned()) if (!this.things.has(`car:${car}`) && !CAR_SPEC[car].soon) { this.things.add(`car:${car}`); this.fresh.push(car); won.push({ id: CAR_SPEC[car].cross ? CROSS : SECRET, grade: 3, coins: 0, car }); }
    this.save();
    return won;
  }

  unwrapped(car: CarId): void { this.open(); this.fresh = this.fresh.filter(id => id !== car); this.save(); }

  /** coins in a box under the tree; 0: no Christmas, or it has been opened */
  gift(today = new Date()): number { return christmas(today) > this.given ? GIFT : 0; }
  unwrapGift(today = new Date()): number { this.open(); const n = this.gift(today); if (n) { this.coins += n; this.given = christmas(today); this.save(); } return n; }

  /** A saved choice from a trial is not a key. Leave unknown bodies for their own version. */
  rack(s: Settings): Settings {
    const car = s.cars.stilts;
    return car?.body !== 'matador' || this.has('car:moonster') ? s : { ...s, cars: { ...s.cars, stilts: { ...car, body: 'pickup' } } };
  }

  /** settings without anything that is not the player's: a car from the shop window, an engine, a horn, stickers */
  allowed(s: Settings): Settings {
    const out = structuredClone(this.rack(s));
    if (!this.has(`car:${out.car}`)) out.car = 'vesper'; if (!this.has(`car:${out.taken.rally}`)) out.taken.rally = 'vesper'; if (!this.has(`car:${out.taken.cross}`)) out.taken.cross = FIRST_CROSS;
    if (!this.has(`horn:${out.horn}`)) out.horn = 'own';
    for (const id of HOUSE_CARS) {
      const own = out.cars[id], { fit, paint, plain } = own;
      if (own.wrap === 'gold' ? !this.golden(id) : own.wrap === 'dust' ? !this.arrived(id) : !this.has(`wrap:${own.wrap}`)) own.wrap = 'none';
      if (id !== 'moonster' && !stickers(id)) own.wrap = 'none'; // the old Moonster's stickers stay in the drawer
      if (CAR_SPEC[id].shed) { fit.tyres = 'team'; fit.springs = fit.gears = fit.engine = 0; } // nobody makes parts for them
      while (fit.engine && !this.has(`engine:${id}:${fit.engine}`)) fit.engine--;
      for (const zone of ZONES) { const metal = metalOf(paint[zone]); if (metal >= 0 && !this.has(`paint:${metal as 0 | 1 | 2}`)) paint[zone] = zone === 'primary' ? plain : CAR_SPEC[id].works[zone]; }
    }
    return out;
  }

  /** the settings as the game begins. `banger`: the career has begun, and its old car is the player's. Until December 2026 cars were lent to two players, and one of those may still stand in what was saved */
  mine(saved: Settings, banger: boolean): Settings { const own = this.allowed(saved); if (own.car === 'pip' && !banger) own.car = 'vesper'; return own; }

  reset(): void {
    this.dots = 0; this.coins = START; this.fresh = []; this.things.clear(); this.given = 0;
    for (const id of CUPS) this.cups[id] = 0;
    this.save();
  }

  private save(): void {
    try { const text = JSON.stringify({ coins: this.coins, cups: this.cups, things: [...this.things], fresh: this.fresh, given: this.given, ...(this.dots && { dots: this.dots }) }); this.storage().setItem(KEY, text); this.known = text; } catch { /* Then it lasts until the page is closed. */ }
  }
}
