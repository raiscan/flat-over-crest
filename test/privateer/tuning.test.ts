import { expect, test } from 'bun:test';
import type { SimEvent } from '../../src/contracts.ts';
import { type PrivateCar, PRIVATE_CARS, lineOf, saddled } from '../../src/shared/privateer/cars.ts';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { CLASSES, ONLY, checks } from '../../src/shared/privateer/events.ts';
import { newFit, worth } from '../../src/shared/privateer/motor.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { EXTRA, EXTRAS, extraPrice, offered, trade, type Kit } from '../../src/shared/privateer/specials.ts';
import { seconds } from '../../src/shared/privateer/split-times.ts';
import { purist } from '../../src/shared/privateer/tech.ts';
import { CHARGERS, Pressure, pull, type Drive } from '../../src/sim/induction.ts';
import { CEILINGS, bargain, bench, createOwned, rating, sound } from '../../src/sim/workshop.ts';
import { fixture } from '../sim/fixture.ts';

function garage(id: PrivateCar = 'pip') {
  const old = { id, parts: { engine: 2, gearbox: 1 }, ills: { clutch: .35 }, known: ['clutch'], old: [['engine', 2, .47]] };
  let value = JSON.stringify({ on: true, begun: true, week: 19, money: 30000, done: ['l1','l2','l3','l4'], won: { l: 2 }, signed: { l: 2 }, motors: [old] });
  const open = () => new Privateer(() => ({ getItem: () => value, setItem(key, v) { expect(key).toBe('foc.v1.privateer'); value = v; } }));
  const beforeShop = () => {
    const old = JSON.parse(value); delete old.event.limited;
    return new Privateer(() => ({ getItem: () => JSON.stringify(old), setItem() {} }));
  };
  const p = open(); return { open, beforeShop, p, m: p.motor!, old };
}

test('a career from before the shop keeps its steps, wages, results, wear and parts in the shed', () => {
  const { old, open, p, m } = garage(); expect(p.has('l1')).toBe(true); expect([p.open, p.week, p.won.l, p.money]).toEqual([2,19,2,30000]);
  expect(m).toMatchObject(old); const before = sound(m);
  expect(p.change(m, 'big')).toBe(true); expect(open().motor?.kit?.charger).toBe('big');
  expect(p.change(m, 'big')).toBe(true); const q = open(); expect(sound(q.motor!)).toEqual(before); q.strip(q.motor!,'engine');
  expect(q.motor?.ills.engine).toBe(.47); expect(q.motor?.ills.clutch).toBe(.35);
});

test('a swap is one deal. No free repairs, no payment for parts still needed, no work in a rally', () => {
  const { p, m } = garage(); const was = worth(m);
  expect(p.change(m,'valve')).toBe(false); expect(p.change(m,'big')).toBe(true); expect(worth(m)).toBeGreaterThan(was);
  p.change(m,'valve'); expect(p.change(m,'roots')).toBe(false); expect(p.change(m,'big')).toBe(false);
  p.change(m,'valve'); const money = p.money; p.change(m,'roots');
  expect(m.kit).toEqual({ charger:'roots' }); expect(p.money).toBe(money-extraPrice(m.id,'roots')+trade(m.id,'big'));
  expect(m.ills.clutch).toBe(.35); p.enter('test','l1'); expect(p.event?.motor).toBe(m); expect(p.change(m,'roots')).toBe(false);
  p.money = 0; expect(p.change(m,'four')).toBe(false);
});

test('put the original engine back only when all the boost plumbing can go with it', () => {
  const { p,m } = garage('errand');
  expect(p.change(m,'controller')).toBe(true);
  const money = p.money;
  expect(p.strip(m,'engine')).toBe(0); expect(p.money).toBe(money);
  expect(p.change(m,'controller')).toBe(true);
  expect(p.strip(m,'engine')).toBeGreaterThan(0); expect(p.change(m,'controller')).toBe(false);
  expect(p.strip(m,'engine')).toBeGreaterThan(0); expect(p.change(m,'controller')).toBe(false);
});

test('a wet setting and a quick one travel with the car, independently, and cannot buy a controller', () => {
  const { p, open, m } = garage('vesper');
  p.adjust(m,'boost',1); expect(m.knobs).toBeUndefined(); p.change(m,'controller'); p.change(m,'works'); p.change(m,'switch');
  p.adjust(m,'boost',-1); p.adjust(m,'map',-1); p.setup(m,{ gears:-1 }); p.settings(m,'A',true);
  const slow = bench(m).power, inspected = rating(m);
  p.adjust(m,'boost',1); p.adjust(m,'map',1); p.setup(m,{ gears:1 }); p.settings(m,'B',true);
  expect(bench(m).power).toBeGreaterThan(slow); expect(rating(m)).toBe(inspected);
  const q = open(), car = q.motor!; q.settings(car,'A',false); expect(car.fit.gears).toBe(-1); expect(bench(car).power).toBe(slow);
  q.settings(car,'B',false); expect(car.fit.gears).toBe(1); expect(car.knobs).toEqual({ boost:1, map:1 });
  expect(readMotor({ id:'twostep', kit:{ charger:'big', diff:'roots', rims:'rims' }, knobs:{ boost:999 } })?.kit).toEqual({ rims:'rims' });
});

const build = (id: PrivateCar, kit?: Kit) => ({ id, parts:{}, side:1 as const, fit:newFit(), ills:{}, kit });
test('compressors respond to revs, time, lift and heat', () => {
  const drive = (charger: Kit['charger'], add: Kit = {}): Drive => sound(build('pip',{ charger, ...add })).drive;
  const p = new Pressure(), low = (d:Drive) => pull(d,2400,p), high = (d:Drive) => pull(d,6100,p);
  expect(low(drive('roots'))).toBeGreaterThan(low(drive('big'))*1.2);
  expect(high(drive('big'))).toBeGreaterThan(high(drive('small'))*1.18);
  expect(low(drive('centrifugal'))).toBeLessThan(low(drive('screw')));
  const run = (d:Drive) => {
    p.reset(); const step = (gas:number) => p.tick(d,5500,gas,false,1/240,15);
    step(1); const first = p.boost; for (let i=0; i<480; i++) step(1);
    const cold = step(1); for (let i=0; i<4800; i++) step(1);
    const hot = step(1); for (let i=0; i<90; i++) step(0);
    return { first, cold, hot, left:p.boost };
  };
  expect(run(drive('big')).first).toBeLessThan(.02); expect(run(drive('roots')).first).toBeGreaterThan(.8);
  const big = run(drive('big')); expect(big.hot).toBeLessThan(big.cold);
  expect(run(drive('big',{ cooler:'water' })).hot).toBeGreaterThan(big.hot);
  expect(run(drive('big',{ anti:'anti' })).left).toBeGreaterThan(big.left+.3);
  const seq = drive('sequential'); p.reset(); for (let i=0; i<120; i++) p.tick(seq,2500,1,false,1/240,30);
  expect(p.second).toBe(0); expect(p.first).toBeGreaterThan(.9);
  expect(new Set(Object.keys(CHARGERS).map(k => Math.round(high(drive(k as Kit['charger']))*100)) ).size).toBe(10);
});

test('a late turbo keeps the original engine below threshold and earns its keep further up the dial', () => {
  const p = new Pressure();
  for (const id of ['vesper','flatpack','turnip'] as const) {
    const stock = sound(build(id)).drive, big = sound(build(id,{ charger:'big' })).drive, roots = sound(build(id,{ charger:'roots' })).drive;
    expect(pull(big,1200,p)).toBeLessThan(pull(stock,1200,p));
    expect(pull(big,stock.limit*.8,p)).toBeGreaterThan(pull(stock,stock.limit*.8,p));
    expect(pull(roots,1200,p)).toBeGreaterThan(pull(stock,1200,p));
    const valve = sound(build(id,{ valve:'valve' })).drive;
    expect(pull(valve,stock.limit*.8,p)).toBeCloseTo(pull(stock,stock.limit*.8,p),8);
  }
  expect(offered('ladybird','radiator')).toBe(false);
  expect(offered('cricket','compound')).toBe(false);
  expect(offered('moonster','lip')).toBe(false);
  expect(offered('cabbage','anti')).toBe(false);
});

test('every fitting sold to each car has a finite torque curve and leaves the works tables alone', () => {
  for (const id of PRIVATE_CARS) {
    const b = { ...build(id), parts: FULL }, before = JSON.stringify(sound(b));
    for (const x of EXTRAS.filter(q => offered(id,q))) {
      const d = sound({ ...b, kit:{ [EXTRA[x].socket]:x } }).drive;
      expect(d.torque.length).toBeGreaterThan(Math.floor(d.limit/1000)+1);
      expect(Number.isFinite(pull(d,d.limit,new Pressure()))).toBe(true);
    }
    expect(JSON.stringify(sound(b))).toBe(before);
  }
  expect(offered('errand','anti')).toBe(false); expect(offered('bull','compound')).toBe(false);
  expect(offered('twostep','big')).toBe(false); expect(bench(build('twostep',{ pack:'pack' })).sprint).toBeLessThan(bench(build('twostep')).sprint);
});

test('a four-stroke bike takes a small turbo, an electric compressor or a belt-driven one, made to measure and dear; a two-stroke takes none', () => {
  const need = ['forged', 'small', 'centrifugal', 'electric', 'air'], fuel = ['pump', 'jets'];
  for (const id of PRIVATE_CARS.filter(saddled)) {
    const { twoStroke, mill, price } = lineOf(id), sold = EXTRAS.filter(x => offered(id,x));
    expect({ id, sold: [...sold].sort().join(' ') }).toEqual({ id, sold: (twoStroke ? [] : mill === 'carbs' ? need : [...need, ...fuel]).sort().join(' ') });
    expect(readMotor({ id, kit:{ charger:'small', map:'kev' } })?.kit).toEqual(twoStroke ? undefined : { charger:'small' }); if (twoStroke) continue;
    const power = (kit?: Kit) => bench(build(id,kit)).power, plain = power(), [turbo,electric,belt] = (['small','electric','centrifugal'] as const).map(charger => power({ charger })/plain);
    expect(turbo, id).toBeWithin(1.25,1.4); expect(electric, id).toBeWithin(1.08,1.16); expect(belt, id).toBeWithin(1.55,1.75);
    expect(bargain(readMotor({ id })!,'air').need, id).toBe('Fit a compressor first.');
    for (const x of ['small','electric','centrifugal'] as const) { const asked = extraPrice(id,x); expect(asked/(EXTRA[x].price*Math.sqrt(lineOf(id).dear)), id).toBeCloseTo(2.5,1); expect(asked, id).toBeGreaterThan(price*.09); }
    // what the card says about the clock was measured on this very bike, and all of them are quicker for it
    const a = readMotor({ id })!; for (const x of sold) { const kit = { ...(EXTRA[x].needs && { charger:'centrifugal' as const }), [EXTRA[x].socket]:x }, said = seconds(a,readMotor({ id, kit })!); expect(said, `${id} ${x}`).not.toBeNull(); expect(said!.measured).toBe(!EXTRA[x].needs); if (EXTRA[x].rack === 'charger') for (const s of said!.seconds) expect(s, `${id} ${x}`).toBeWithin(-2.5,0); }
  }
});

test('a new meeting keeps its class on reload and an old meeting keeps its original rules', () => {
  for (const kind of ['rally','sprint','cross'] as const) {
    const { p,m,open,beforeShop } = garage('vesper');
    p.week = 1; m.parts = { ...FULL };
    const id = kind === 'rally' ? 'lr' : 'l';
    for (let i=0; i<80 && p.bar(kind,id); i++) p.week++;
    expect(p.enter(kind,id)).toBeTruthy(); expect(open().event?.limited).toBe(true);
    const older = beforeShop();
    expect(older.event?.id).toBe(p.event!.id); expect(older.event?.limited).toBeUndefined();
    expect(older.event?.motor.parts).toEqual(m.parts);
  }
});

test('the restrictor caps either kind of drive, leaves the reference cars alone and cannot be dodged with a cheap map', () => {
  for (const [i, cls] of CLASSES.entries()) expect(rating({ ...cls.ref, fit:newFit() })).toBeLessThanOrEqual(CEILINGS[i]);
  for (const id of ['vesper','twostep'] as const) {
    const m = build(id); expect(bench({ ...m, ceiling:70 }).sprint).toBeGreaterThan(bench(m).sprint);
  }
  const { p,m } = garage('vesper'); m.parts = {}; expect(ONLY[1].ok(m)).toBe(true); p.change(m,'launch'); expect(purist(m)).toBe(false); expect(ONLY[1].ok(m)).toBe(false);
  p.change(m,'open'); expect(checks(CLASSES[2],m).find(c => c.id === 'exhaust')).toMatchObject({ ok:false, unsure:false });
});

test('estimates of whole builds stay within a second a mile of independent bot drives on the three surfaces', () => {
  // tools/tuning.ts drives these combinations after all the single parts used to predict them.
  const samples: [PrivateCar,Kit,number[]][] = [
    ['pip',{ charger:'big', controller:'controller', cooler:'large', anti:'anti', forged:'forged', map:'works', pump:'pump', jets:'jets' },[-5,-4.38,-1.54]],
    ['vesper',{ charger:'screw', cooler:'water', bore:'bore', cams:'cams', intake:'intake', tail:'box' },[-1.72,-1.99,-1.46]],
    ['citizen',{ rims:'rims', camber:'camber', pads:'pads', bars:'bars', lip:'lip', diff:'active' },[-.42,-1.32,-1.17]],
  ];
  for (const [id,kit,times] of samples) {
    const car = readMotor({id})!, after = { ...car,kit }, result = seconds(car,after)!;
    expect(result.measured).toBe(false);
    for (const [i,t] of times.entries()) expect(Math.abs(result.seconds[i]-t)).toBeLessThan(1);
    const backwards = seconds(after,car)!;
    for (const [i,t] of result.seconds.entries()) expect(backwards.seconds[i]).toBeCloseTo(-t,8);
  }
  const car = readMotor({ id:'pip' })!;
  expect(seconds(car,{ ...car,kit:{ charger:'big' } })?.measured).toBe(true);
});

test('a hard map on stock pistons has a cost on the road, and the right parts help', () => {
  const run = (kit:Kit) => {
    const { stage, ground } = fixture(), car = createOwned(stage,ground,build('pip',kit)), events:SimEvent[] = [];
    car.place(0); for (let n=0; n<600; n++) { events.length=0; car.step(1/60,{ steer:0, throttle:1, brake:0, handbrake:0, shiftUp:false, shiftDown:false },events); }
    return car.strain;
  };
  const hot: Kit = { charger:'big',map:'kev' }, hard = run(hot), safe = run({ ...hot, forged:'forged', oil:'oil', jets:'jets', pump:'pump', radiator:'radiator', clutch:'clutch' });
  expect(hard.heat).toBeGreaterThan(safe.heat); expect(hard.ills.engine!).toBeGreaterThan(safe.ills.engine!*1.5); expect(hard.ills.clutch!).toBeGreaterThan(safe.ills.clutch!);
});

test('the Curvy already drives the rear wheels on slip and can exchange that coupling for a centre differential', () => {
  const { p, m, open } = garage('curvy');
  const stock = sound(m);
  expect(stock.drive.rearShare).toBe(0);
  expect(stock.drive.centreLock).toBeGreaterThan(0);
  expect(p.change(m, 'shaft')).toBe(true);
  expect(sound(m).drive.inertia).toBeLessThan(stock.drive.inertia);
  expect(p.change(m, 'front')).toBe(false);
  expect(p.change(m, 'four')).toBe(true);
  expect(sound(m).drive.rearShare).toBeGreaterThan(0);
  expect(p.change(m, 'four')).toBe(true);
  expect(p.change(m, 'shaft')).toBe(true);
  expect(p.change(m, 'front')).toBe(true);
  const front = sound(open().motor!);
  expect(front.drive.centreLock).toBe(0);
  expect(front.chassis.mass).toBeLessThan(stock.chassis.mass);
  expect(p.change(m, 'shaft')).toBe(false);
});

test('factory blowers can cool their charge without acquiring a wastegate or turbo lag', () => {
  for (const id of ['sbuffo', 'moonster'] as const) {
    const { p, m, open } = garage(id);
    m.parts = {};
    const plain = sound(m).drive;
    expect(p.change(m, 'gate')).toBe(false);
    for (const x of ['air', 'large', 'water', 'mist'] as const) {
      expect(p.change(m, x)).toBe(true);
      const cooled = sound(open().motor!).drive;
      expect(cooled.torque[3]).toBeGreaterThan(plain.torque[3]);
      expect(cooled.turboShare).toBe(0);
      expect(p.change(m, x)).toBe(true);
    }
    expect(p.change(m, 'big')).toBe(true);
    expect(p.change(m, 'water')).toBe(true);
    expect(p.change(m, 'big')).toBe(true);
    expect(open().motor!.kit).toEqual({ cooler: 'water' });
  }
});

test('a prop shaft is only needed when power crosses to the other end of the car', () => {
  for (const id of ['ladybird', 'givre', 'sbuffo', 'bousculade', 'lama', 'hedgefund'] as const) {
    const { m, p } = garage(id);
    expect(p.change(m, 'shaft')).toBe(false);
    expect(p.change(m, 'four')).toBe(true);
    expect(p.change(m, 'shaft')).toBe(true);
    expect(p.change(m, 'four')).toBe(false);
    expect(p.change(m, 'front')).toBe(true);
    expect(p.change(m, 'shaft')).toBe(true);
    expect(p.change(m, 'front')).toBe(true);
  }
  const { p, m } = garage('chaperone');
  expect(p.change(m, 'shaft')).toBe(true);
  expect(p.change(m, 'front')).toBe(false);
});

test('a diesel needs a real turbine before a wastegate, including when selling the engine step', () => {
  for (const id of ['dripper', 'errand', 'cabbage'] as const) {
    const { m, p } = garage(id);
    m.parts = {};
    expect(p.change(m, 'gate')).toBe(false);
    expect(p.fit(m, 'engine')).toBe(true);
    expect(p.change(m, 'gate')).toBe(false);
    expect(p.change(m, 'air')).toBe(false);
    expect(p.fit(m, 'engine')).toBe(true);
    expect(p.change(m, 'gate')).toBe(true);
    expect(p.strip(m, 'engine')).toBe(0);
    expect(p.change(m, 'gate')).toBe(true);
    expect(p.strip(m, 'engine')).toBeGreaterThan(0);
    expect(p.change(m, 'small')).toBe(true);
    expect(p.change(m, 'gate')).toBe(true);
    expect(p.change(m, 'small')).toBe(false);
  }
  const { p, m } = garage('passe');
  m.parts = {};
  expect(p.change(m, 'gate')).toBe(true);
});

test('the old shop let a van buy three boost parts with just injectors. The owner can sell them with an empty tin', () => {
  const { p, m, open } = garage('dripper');
  m.parts = { engine: 1 };
  m.kit = { gate: 'gate', controller: 'controller', cooler: 'large' };
  p.money = 0; p.save();
  const q = open();
  expect(q.motor!.kit).toEqual(m.kit);
  for (const x of ['gate', 'large', 'controller'] as const) expect(q.change(q.motor!, x)).toBe(true);
  expect(open().money).toBe(trade('dripper','gate') + trade('dripper','large') + trade('dripper','controller'));
  expect(open().motor!.kit).toBeUndefined();
});
