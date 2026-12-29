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
/** what the table of two lends: all that a car looks like. Strong engines have to be earned */
const LENT = /^(car|wrap|paint):/, ZONES = ['primary', 'secondary', 'accent'] as const;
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

  /** `golden`: has this car earned the golden sticker (src/game/carmedals.ts)? It is not for sale, and not lent */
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
    this.fresh = Array.isArray(kept.fresh) ? HOUSE_CARS.filter(id => (kept.fresh as unknown[]).includes(id) && this.owns(`car:${id}`)) : [];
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
  owns(thing: Thing): boolean {
    if (thing === `car:${this.loan}`) return true;
    if (thing.startsWith('car:')) { const id = thing.slice(4) as CarId; if (inShed(id)) return this.shed?.has(id) ?? id === 'runnerbean'; if (inGarage(id) && this.shed?.had(id)) return true; /* it was found in the shed when it still stood there */ }
    return this.things.has(thing) || !PRICE.has(thing) && !WON.has(thing);
  }
  /** the player may use it, as an owner or because it is lent just now */
  has(thing: Thing): boolean { return this.owns(thing) || this.lent && LENT.test(thing) && !WON.has(thing); }

  /** A truck that this player can buy now: its class is open, for the first of them is there. Not at the table of two, where a truck is neither lent nor sold */
  offers(car: CarId): boolean { return isTruck(car) && PRICE.has(`car:${car}`) && !this.lent && this.things.has(`car:${FIRST_TRUCK}`) && !this.owns(`car:${car}`); }

  buy(thing: Thing): boolean {
    const price = PRICE.get(thing); if (price === undefined) return this.owns(thing); this.open();
    if (this.owns(thing) || WON.has(thing) && !this.offers(thing.slice(4) as CarId) || price > this.coins) return this.owns(thing);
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
  readonly spoil = TRYING ? (): void => { for (const car of [...CARS, CROSS_PRIZE]) if (WON.has(`car:${car}`) && !CAR_SPEC[car].soon && !this.owns(`car:${car}`)) this.give(car); } : undefined;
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
      const better = grade > this.cups[id], thing = car && `car:${car}` as const, mine = !!thing && this.owns(thing), comes = car && !mine && !CAR_SPEC[car].soon ? car : null;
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
    return car?.body !== 'matador' || this.owns('car:moonster') ? s : { ...s, cars: { ...s.cars, stilts: { ...car, body: 'pickup' } } };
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

  /**
   * Two players: at their table every car is lent, with all stickers and metals. The page they meet on has an address of its own, and what somebody has won at
   * another one the browser keeps to itself. What is only lent stays at the table when they leave, and lies there for the next time.
   */
  private lent = false;
  /** the player's settings as they came to the table */ private came: Settings | null = null;
  /** what they left with, and what stayed there */ private left: { own: Settings; lent: Settings } | null = null;
  borrow(now: Settings): Settings {
    if (this.lent) return now; this.lent = true; this.came = now;
    const x = structuredClone(now), { left } = this; if (!left) return x;
    // not over something that was chosen since
    if (x.car === left.own.car) x.car = left.lent.car;
    for (const id of HOUSE_CARS) {
      const car = x.cars[id], own = left.own.cars[id], lent = left.lent.cars[id];
      if (car.wrap === own.wrap) car.wrap = lent.wrap;
      for (const zone of ZONES) if (car.paint[zone] === own.paint[zone]) car.paint[zone] = lent.paint[zone];
    }
    return x;
  }
  /** also at the very beginning, for a page that was closed at the table. `banger`: the career has begun, and its old car is the player's */
  handBack(now: Settings, banger: boolean): Settings {
    if (this.left && !this.lent) return now; this.lent = false; const own = this.allowed(now), { came } = this; if (own.car === 'pip' && !banger) own.car = 'vesper';
    if (came) { if (own.car !== now.car) own.car = came.car; for (const id of HOUSE_CARS) if (own.cars[id].wrap !== now.cars[id].wrap) own.cars[id].wrap = came.cars[id].wrap; }
    this.came = null; this.left = { own, lent: now };
    return structuredClone(own);
  }

  reset(): void {
    this.dots = 0; this.coins = START; this.fresh = []; this.things.clear(); this.given = 0;
    for (const id of CUPS) this.cups[id] = 0;
    this.save();
  }

  private save(): void {
    try { const text = JSON.stringify({ coins: this.coins, cups: this.cups, things: [...this.things], fresh: this.fresh, given: this.given, ...(this.dots && { dots: this.dots }) }); this.storage().setItem(KEY, text); this.known = text; } catch { /* Then it lasts until the page is closed. */ }
  }
}
