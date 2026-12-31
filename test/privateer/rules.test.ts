import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { BIKES, TRUCKS, CROSS_CARS, RALLY_CARS, DEALER_ONLY, CAR_SPEC, GARAGE, METAL_PAINT, type StageSpec } from '../../src/contracts.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { LEVELS, ROADS } from '../../src/shared/career.ts';
import { Rng } from '../../src/shared/rng.ts';
import { PRIVATE_CARS, LINES, ROOM, forSale, lineOf, known, odd, saddled } from '../../src/shared/privateer/cars.ts';
import { CLASSES, CONES, EXAM, ONLY, checks, delivered, levelFor, passMark, rival, roundOf, sprintOf, table, wage } from '../../src/shared/privateer/events.ts';
import { FAULT, FAULTS, TROUBLE, canHave, repairPrice, type FaultId } from '../../src/shared/privateer/faults.ts';
import { called, card, gain, ill, mile, newFit, troubles, withPart, withoutPart, worth, type Motor } from '../../src/shared/privateer/motor.ts';
import { ASKED, CHEAP, caller, dealer, haggle, look, printPaper } from '../../src/shared/privateer/paper.ts';
import { COLOURS, DECALS, TRIMS, colourOf } from '../../src/shared/privateer/paint.ts';
import { FULL, GROUP, GROUPS, cures, groupOf, lightness, lookOf, steps } from '../../src/shared/privateer/parts.ts';
import { BEST, REF } from '../../src/shared/privateer/pace.ts';
import { tasks } from '../../src/shared/privateer/service.ts';
import { SYSTEM, SYSTEMS, aidsFor, has, purist, range, standard, type Wired } from '../../src/shared/privateer/tech.ts';
import { START, Privateer, readMotor, type Toll } from '../../src/game/privateer.ts';

const store = (first: Record<string, string> = {}) => { const all = new Map(Object.entries(first)); return { all, getItem: (k: string) => all.get(k) ?? null, setItem: (k: string, v: string) => { all.set(k, v); } }; };
const career = (seed = 0.37, s = store()) => { const p = new Privateer(() => s, () => seed); p.toggle(true); return { p, s }; };
const nothing: Toll = { ills: {}, side: 1, metres: 0, spilt: 0, blame: {} };
const car = (id: Wired['id'], year: number): Wired => ({ id, year, fitted: [], set: {} });

describe('the tables', () => {
  test('every car players can see has a line, and there is always a humble one', () => { for (const id of GARAGE) expect(known(id), id).toBe(true); expect(Object.keys(LINES).sort()).toEqual([...RALLY_CARS, ...CROSS_CARS, ...DEALER_ONLY, ...BIKES, ...TRUCKS, 'midge', 'gale', 'peregrine'].sort()); expect(readMotor({ id: 'potato', year: 2024 })).toBeNull(); expect(forSale().some(id => lineOf(id).humble)).toBe(true); });
  test('every road of the career has a time for every class, quicker from class to class, and every test its examiner', () => {
    for (const r of ROADS) { const t = REF[r.id]!; expect(t).toHaveLength(5); expect(t[4]!).toBeLessThan(t[0]!); } for (const l of LEVELS) for (const t of l.tests) { expect(EXAM[t.id]).toBeDefined(); if (t.goal === 'jump' || t.goal === 'speed') expect(BEST[t.id]).toBeGreaterThan(5); }
  });
  test('parts weigh a hundred hundredths together, and no name is a trademark in capitals', () => { expect(lightness(FULL)).toBe(1); for (const s of SYSTEMS) expect(SYSTEM[s].line.split('. ').length).toBe(2); });
  test('a quick repair is quicker and cheaper, and never whole', () => { for (const f of FAULTS) { const { bodge, minutes, price } = FAULT[f]; if (bodge) { expect(bodge.minutes).toBeLessThan(minutes); expect(bodge.price).toBeLessThan(price); expect(bodge.leaves).toBeGreaterThan(0.3); } } });
});

describe('technology comes with the years', () => {
  test('a banger of 1983 has nothing, a car of 2024 nearly everything', () => { expect(standard('pip', 1983)).toEqual([]); expect(purist(car('pip', 1983))).toBe(true); expect(standard('baram', 2024)).toEqual(expect.arrayContaining(['abs', 'ebd', 'tc', 'esc', 'aeb', 'lane'])); });
  test('what is not there cannot help, and what is there can be switched off', () => {
    const a = car('baram', 2024); expect(aidsFor(a).brakes).toBe(3); for (const s of SYSTEMS) { expect(range(a, s)[0]).toBe(0); a.set[s] = 0; } expect(purist(a)).toBe(true); expect(Object.values(aidsFor(a)).every(x => x === 0)).toBe(true);
    const b = car('vesper', 1994); b.set.esc = 3; expect(has(b, 'esc')).toBe(false); expect(aidsFor(b).slides).toBe(0);
  });
  test('the light one that sings has anti-lock brakes from the first day, the green one never', () => { expect(standard('citizen', 1997)).toContain('abs'); expect(standard('bogey', 1991)).toEqual([]); });
  test('early systems are on or off, later ones have a knob', () => { expect(range(car('bock', 1985), 'abs')).toEqual([0, 2]); expect(range(car('baram', 2022), 'abs')).toEqual([0, 1, 2, 3]); });
});

describe('the paper', () => {
  test('is the same all week, has four to six cars, one of which everybody can pay, and hints at a fault without naming all', () => {
    for (let seed = 1; seed < 12; seed++) for (let week = 1; week < 8; week++) {
      const ads = printPaper(seed, week, START); expect(printPaper(seed, week, START)).toEqual(ads); expect(ads.length).toBeGreaterThanOrEqual(4); expect(ads.length).toBeLessThanOrEqual(6); expect(Math.min(...ads.map(a => a.ask))).toBeLessThanOrEqual(CHEAP);
      for (const a of ads) { expect(a.motor.known).toEqual([]); expect(a.floor).toBeLessThanOrEqual(a.ask); expect(a.lines.join('')).not.toContain('{'); for (const f of troubles(a.motor)) expect(a.lines.join(' ')).not.toContain(FAULT[f].name); }
    }
  });
  test('one offer, one answer; the ramp names everything', () => {
    const ad = () => printPaper(5, 1, START)[1]!; let a = ad(); expect(haggle(a, a.floor)).toBe('taken'); expect(a.ask).toBe(a.floor); a = ad(); const was = a.ask; expect(haggle(a, Math.ceil(a.floor * 0.82))).toBe('halfway'); expect(a.ask).toBeLessThanOrEqual(was); expect(a.ask).toBeGreaterThanOrEqual(a.floor); a = ad(); expect(haggle(a, 5)).toBe('insulted'); expect(a.gone).toBe('insulted');
    a = ad(); look(a); expect([...a.motor.known].sort()).toEqual([...troubles(a.motor)].sort());
  });
  test('nobody gets anything out of taking a car from the paper straight to the dealer, however well he haggles', () => { for (let seed = 1; seed < 60; seed++) for (const week of [1, 2, 6, 11]) for (const reach of [START, 5000, 90000]) for (const a of printPaper(seed, week, reach)) { expect(dealer(a.motor)).toBeLessThanOrEqual(a.floor); look(a); expect(dealer(a.motor)).toBeLessThanOrEqual(a.floor); expect(a.floor).toBeLessThanOrEqual(a.ask); } });
  test('who sells what was only just bought is asked why, and offered less; after some weeks nobody asks', () => {
    const m = printPaper(3, 1, 5000)[2]!.motor, mean = (since: number | undefined, week: number) => { let s = 0, n = 0; for (let seed = 1; seed < 300; seed++) { const c = caller({ ...m, since }, seed, week); if (c) { s += c.sum; n++; } } return s / n / worth(m); };
    expect(mean(20, 20)).toBeLessThan(0.78); expect(mean(20, 20 + ASKED / 2)).toBeWithin(0.8, 0.88); expect(mean(20, 20 + ASKED)).toBeWithin(0.9, 0.96); expect(mean(undefined, 20)).toBeWithin(0.9, 0.96);
  });
});

describe('the others', () => {
  test('drive the same rally however often one looks, another one next time, and the quick ones are in front', () => {
    const c = CLASSES[2]!, roads = LEVELS[2]!.rally.roads, times = roads.map(() => 200); expect(table(c, 7, roads, times)).toEqual(table(c, 7, roads, times)); expect(table(c, 8, roads, times)).not.toEqual(table(c, 7, roads, times));
    const mean = (who: number) => { let s = 0; for (let seed = 0; seed < 80; seed++) s += rival(c, who, seed * 7919, roads[0]!).time; return s; }; expect(mean(0)).toBeLessThan(mean(3)); expect(mean(3)).toBeLessThan(mean(6));
  });
  test('a pass mark can be reached, and is not given away', () => { for (const [i, c] of CLASSES.entries()) for (const t of LEVELS[i]!.tests) if (t.goal === 'time') { const pace = REF[t.road.id]![i]!; expect(passMark(c, t)).toBeGreaterThan(pace * 1.1); expect(passMark(c, t)).toBeLessThan(pace * 1.6 + 1.5); } });
});

/** waits for the weekend of that rally: the calendar has one only now and then */
const rally = (p: Privateer, id = 'lr') => { while (p.bar('rally', id) === 'date') p.week++; return p.enter('rally', id); };
describe('the save', () => {
  test('the last page of the diary stays the same across a reload, even after retirements', () => {
    const { p, s } = career(); p.tin(5000); p.buy(p.ads.findIndex(a => a.ask <= CHEAP));
    for (let i = 0; i < 115; i++) { p.enter('test', 'l1'); p.retire(); }
    expect(p.diary).toHaveLength(220); expect(new Privateer(() => s).diary).toEqual(p.diary);
  });
  test('keep the last book before Atlas, exactly once and only on the first write', () => {
    // Written by 5bc1f2b1 after buying the cheapest car in the first paper.
    const old = '{"on":true,"begun":true,"seed":20000001,"week":1,"money":295,"motors":[{"id":"pip","year":1979,"miles":117300,"paint":{"primary":"#5b6b4a","secondary":"#5b6b4a","accent":"#5b6b4a"},"paid":205,"ills":{"dampers":0.8,"clutch":0.38,"sills":0.6,"steering":0.51,"tyres":0.1,"discs":0.11,"engine":0.18},"known":[],"side":1,"parts":{},"fitted":[],"set":{},"fit":{"tyres":"team","springs":0,"gears":0,"engine":0},"since":1}],"chosen":0,"done":[],"fine":[],"marks":{},"signed":{},"best":{},"won":{},"sums":{"cars":-205},"album":{"pip":0},"news":"","diary":[{"week":1,"text":"Five hundred pounds, found in a biscuit tin. Told nobody.","sum":500,"left":500},{"week":1,"text":"Bought a green Wade Pip, 1979, from a farmer.","sum":-205,"left":295}],"reach":500,"sale":[null],"ads":[{"ask":4700},{"ask":4900},{"ask":104500},{"ask":600},{"ask":205,"gone":"sold"}],"event":null}';
    const key = 'foc.v1.privateer', copy = key + '.before-atlas', s = store({ [key]: old });
    const p = new Privateer(() => s);
    expect([p.money, p.motor!.miles]).toEqual([295, 117300]); expect(s.all.size).toBe(1);
    p.toggle(false); expect(s.getItem(copy)).toBe(old); expect(JSON.parse(s.getItem(key)!).writer).toBe('dust');
    const q = new Privateer(() => s); q.toggle(true); expect(q.motor).toEqual(p.motor);
    s.setItem(key, old.replace('295', '185')); new Privateer(() => s).save();
    expect(s.getItem(copy)).toBe(old);
    const fresh = career().s; new Privateer(() => fresh).save(); expect(fresh.getItem(copy)).toBeNull();
  });
  test('no room for the copy of the old book: the career itself is still written', () => {
    const old = '{"on":true,"begun":true,"seed":7,"week":1,"money":295,"motors":[]}', s = store({ 'foc.v1.privateer': old });
    const small = { getItem: s.getItem, setItem: (k: string, v: string) => { if (k.endsWith('.before-atlas')) throw new Error('full'); s.setItem(k, v); } };
    const p = new Privateer(() => small); p.tin(100);
    expect(new Privateer(() => small).money).toBe(395); expect(s.getItem('foc.v1.privateer.before-atlas')).toBeNull();
  });
  test('writes under one key of its own and comes back as it was', () => {
    const { p, s } = career(); p.inspect(0); p.offer(1, p.ads[1]!.floor); const i = p.ads.findIndex(a => a.ask <= CHEAP); expect(p.buy(i)).toBe(true); p.advertise(p.motor!); p.enter('test', 'l1'); p.finish({ time: 20, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, ills: { ...p.motor!.ills, radiator: 0.6 } });
    expect([...s.all.keys()]).toEqual(['foc.v1.privateer']); const q = new Privateer(() => s); for (const k of ['money', 'week', 'motors', 'ads', 'shelf', 'diary', 'chosen', 'best', 'on'] as const) expect(q[k]).toEqual(p[k] as never); expect(q.has('l1')).toBe(true); expect(q.callerFor(q.motor!)).toEqual(p.callerFor(p.motor!));
  });
  test('a rally is still there after the page was closed, with its minutes', () => {
    const { p, s } = career(); p.buy(p.ads.findIndex(a => a.ask <= CHEAP)); for (const t of LEVELS[0]!.tests) { p.enter('test', t.id); p.finish({ time: 5, bumps: 0, jump: 99, speed: 99, flicks: 9 }, nothing); } p.money = 500; expect(rally(p)).toEqual(LEVELS[0]!.rally.roads[0]!); p.drive(); p.finish({ time: 70, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, ills: { discs: 0.9 } });
    const t = p.tasks.find(q => q.job.kind === 'mend' && q.job.fault === 'discs')!; expect(p.service(t.job)).toBe(true); const q = new Privateer(() => s); expect(q.event!.times).toEqual(p.event!.times); expect(q.event!.service).toEqual(p.event!.service); expect(q.road!.id).toBe(LEVELS[0]!.rally.roads[1]!.id); expect(q.event!.motor).toBe(q.motor!);
  });
  test('a browser that has no room left to save: the game goes on in memory, and nothing older comes back', () => {
    const { p, s } = career(), full = { getItem: s.getItem, setItem: () => { throw new Error('full'); } }, q = new Privateer(() => full); q.buy(q.ads.findIndex(a => a.ask <= CHEAP)); expect(q.look()).toBe(false); expect(q.motors).toHaveLength(1); expect(p.look()).toBe(false); expect(p.motors).toHaveLength(0);
  });
  test('open in two windows: what was bought in one is there in the other, and is not written over', () => {
    const { p, s } = career(), q = new Privateer(() => s), i = p.ads.findIndex(a => a.ask <= CHEAP); expect(p.look()).toBe(false); expect(q.look()).toBe(false); q.buy(i); expect(p.motors).toHaveLength(0); expect(p.look()).toBe(true); expect(p.motors).toEqual(q.motors); expect(p.money).toBe(q.money); expect(p.look()).toBe(false); expect(p.diary).toEqual(q.diary);
    p.advertise(p.motor!); expect(q.look()).toBe(true); expect(q.callerFor(q.motor!)).toBeNull(); q.toggle(false); expect(p.look()).toBe(true); expect(p.on).toBe(false); expect(p.motors).toHaveLength(1); q.begin(); p.look(); expect([p.money, p.motors.length, p.week, p.diary.length]).toEqual([START, 0, 1, 1]);
  });
  test('rubbish in the store is no reason to stop', () => {
    for (const x of ['', '{', 'null', '7', '[]', '{"begun":true}', '{"begun":true,"motors":[null,{"id":"zeppelin"},{"id":"pip","year":3,"parts":{"engine":99},"ills":{"engine":7},"paint":{"primary":"url(x)"}}],"money":-4,"diary":[4,{}],"event":{"kind":"rally","id":"w","motor":9},"ads":[1,2,3]}']) {
      const p = new Privateer(() => store({ 'foc.v1.privateer': x })); p.toggle(true); expect(p.money).toBeGreaterThanOrEqual(0); expect(p.ads.length).toBeGreaterThanOrEqual(4); expect(p.event).toBeNull(); for (const m of p.motors) { expect(m.parts).toEqual({}); expect(m.ills).toEqual({}); expect(m.paint.primary).toMatch(/^#/); }
    }
    expect(readMotor({ id: 'vesper', year: 1995, fit: { tyres: 'cheese' } })!.fit).toEqual(newFit());
  });
});

describe('what can be seen of it', () => {
  const nodes = (id: string) => { const raw = readFileSync(`assets/car/${id}/car.glb`); return parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer); };
  test('a bare car has its head lamps, its wheels and its doors, and a full one everything', () => {
    for (const id of PRIVATE_CARS) { if (!existsSync(`assets/car/${id}/car.glb`)) continue; const all = nodes(id), { bare } = lookOf(id, {}), gone = all.filter(n => bare.some(b => n.name.startsWith(b))); expect([id, gone.filter(n => /^(wheel|door|crew|interior|body|glass)/.test(n.name) || n.parts.some(p => /lamp_(head|tail|brake)/.test(p.material))).map(n => n.name)]).toEqual([id, []]); const { pod } = lineOf(id); if (pod) expect([id, all.some(n => n.name === pod)]).toEqual([id, true]); expect(lookOf(id, FULL)).toEqual(id === 'daft' ? { as: 'dafter', plain: false, bare: ['lift'] } : { plain: false, bare: [] }); }
  });
  test('the paint shop: stripes come with the paint job, then colours are free, and all of it is there again tomorrow', () => {
    const { p, s } = career(); p.money = 1e6; const i = p.ads.findIndex(a => !lineOf(a.motor.id).trim); expect(p.buy(i)).toBe(true); const m = p.motor!, was = m.paint; expect(was.secondary).toBe(was.primary); p.respray(m, { accent: '#ffffff' }, 'zebra'); expect(m.paint).toEqual(was); expect(m.wrap).toBeUndefined();
    p.fit(m, 'body'); expect(m.wrap).toBeUndefined(); p.fit(m, 'body'); expect(m.wrap).toBe('stripes'); expect(TRIMS.some(t => t[0] === m.paint.secondary && t[1] === m.paint.accent)).toBe(true); p.respray(m, { primary: '#2f5d8c' }, 'tartan'); expect(new Privateer(() => s).motor).toEqual(m); p.strip(m, 'body'); p.fit(m, 'body'); expect(m.wrap).toBe('tartan');
    for (const [primary] of COLOURS) for (const [secondary, accent] of TRIMS) { const paint = { primary, secondary, accent }; expect(readMotor({ ...m, paint })!.paint).toEqual(paint); }
    for (const [wrap] of DECALS) expect(readMotor({ ...m, wrap })!.wrap).toBe(wrap); expect(readMotor({ ...m, wrap: 'poo' })!.wrap).toBeUndefined();
    const old = (id: string) => readMotor({ id, year: 1980, paint: { primary: '#a3342b', secondary: '#a3342b', accent: '#a3342b' } })!; expect(colourOf(old('pip').paint)).toBe('red'); expect(colourOf(old('trophee').paint)).toBe('golden'); expect(colourOf(old('dripper').paint)).toBe('pink and red');
    const cone = old('dripper'); p.motors.push(cone); p.fit(cone, 'body'); p.fit(cone, 'body'); expect([colourOf(cone.paint), cone.wrap]).toEqual(['pink and red', undefined]);
  });
  test('every car in the paper is the same car when it comes back from the store, down to its worst fault', () => {
    for (let seed = 1; seed < 60; seed++) for (const week of [1, 2, 5, 9, 14]) for (const { motor } of printPaper(seed, week, 4e5)) { for (const f of FAULTS) expect(motor.ills[f] ?? 0).toBeLessThanOrEqual(1); expect(readMotor(JSON.parse(JSON.stringify(motor)))!.ills).toEqual(motor.ills); }
    expect(readMotor({ id: 'pip', year: 1983, ills: { clutch: 1.09, discs: -3, sump: 'wet' } })!.ills).toEqual({ clutch: 1 });
  });
  test('every last step of the bodywork is called what it is: a wing only where there is one', () => { for (const id of PRIVATE_CARS) if (existsSync(`assets/car/${id}/car.glb`)) expect([id, groupOf(id, 'body').steps[2]!.name === 'Wing']).toEqual([id, nodes(id).some(n => n.name === 'wing') && !lineOf(id).last]); });
  test('an electric car has motors, a battery and one gear: other words, the same money', () => {
    const PETROL = /\b(engine|exhaust|clutch|cams?|injectors?|oil|petrol|fuel|radiator|sump|gearbox|cylinders?|pistons?|plugs|revs?|idles?|synchros)\b/i; for (const id of PRIVATE_CARS) for (const g of GROUPS) { const own = groupOf(id, g), all = GROUP[g]; if (id !== 'daft') expect(own.steps.map(s => [s.price, s.share, s.light])).toEqual(all.steps.map(s => [s.price, s.share, s.light])); if (!CAR_SPEC[id].electric) { if (lineOf(id).diesel) expect(own.steps.map(s => s.name + s.line).join(' ')).not.toMatch(/petrol|plugs|cams|chip|spark/i); else if (id !== 'baram' && !saddled(id)) expect(own.name).toBe(all.name); continue; } for (const s of own.steps) expect([own.name, s.name, s.line].join(' ')).not.toMatch(PETROL); }
    for (const id of PRIVATE_CARS) if (CAR_SPEC[id].electric) for (const f of FAULTS) if (canHave(id, f)) { const { name, feel, why, bodge, hints } = FAULT[f]; expect([name, feel, why, bodge?.how, ...hints].join(' ')).not.toMatch(PETROL); }
  });
  test('gold is called gold, whatever the paper would like it to be', () => { for (let seed = 1; seed < 80; seed++) for (const { motor: { id, paint } } of printPaper(seed, 3, 60000)) { const gold = id === 'trophee' || id === 'dorata'; expect([id, paint.primary === METAL_PAINT[0]]).toEqual([id, gold]); expect(colourOf(paint) === 'golden').toBe(gold); } });
});

describe('the rules', () => {
  const rich = () => { const { p, s } = career(); p.money = 1e6; const m = readMotor({ id: 'vesper', wrap: 'none' })!; p.motors = [m]; p.chosen = 0; return { p, s, m }; };
  test('money never goes below nothing, and nobody buys what costs more than there is', () => { const { p } = career(); p.money = 0; expect(p.ads.every((_, i) => p.shut(i) === 'money' && !p.buy(i))).toBe(true); expect(p.bar('test', 'l1')).toBe('car'); expect(p.inspect(0)).toBeNull(); expect(p.bar('round', 'l')).toBeNull(); });
  test('second-hand parts cost half this week', () => { const { p, m } = rich(), g = p.shelf[0]!; const half = p.priceOf(m, g); p.shelf = []; expect(p.priceOf(m, g)).toBeGreaterThan(half * 1.8); });
  test('what is broken is on the bill with its culprit, and can be felt; rusty sills wait for the scrutineer', () => {
    const { p, m } = rich(); m.ills = { sills: 0.6 }; m.known = []; m.parts.guard = 1; p.enter('test', 'l1'); const r = p.finish({ time: 20, bumps: 1, jump: 0, speed: 0, flicks: 0 }, { ...nothing, ills: { sills: 0.6, radiator: 0.7 }, blame: { radiator: { by: 'a rock', at: 200, much: 0.7 } }, metres: 5000 })!;
    expect(r.bill).toEqual([{ fault: 'radiator', was: 0, is: 0.7, blame: { by: 'a rock', at: 200, much: 0.7 }, price: repairPrice(m.id, 'radiator', 0.7) }]);
  });
  test('a week is over when something has been driven to its end. Whoever goes home early has lost the entry, and finds the same paper', () => {
    const { p, m } = rich(); for (const t of LEVELS[0]!.tests) { p.enter('test', t.id); p.finish({ time: 5, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing); } expect(p.week).toBe(5); while (p.bar('rally', 'lr') === 'date') p.week++; const { week } = p, asks = p.ads.map(a => a.ask);
    for (const [kind, id] of [['round', 'l'], ['round', 'l'], ['test', 'l1'], ['sprint', 'l'], ['rally', 'lr']] as const) { const had = p.money, fee = p.fee(kind, id); expect(p.enter(kind, id)).toHaveProperty('id'); p.drive(); p.retire({ ...nothing, ills: { ...m.ills, lamp: 1 } }); expect(p.event).toBeNull(); expect([p.week, p.money]).toEqual([week, had - fee]); expect(p.ads.map(a => a.ask)).toEqual(asks); if (kind === 'round') expect(m.ills.lamp).toBeUndefined(); }
    expect(m.ills.lamp).toBe(1); expect(p.diary.filter(e => e.text.includes('turned back'))).toHaveLength(1); rally(p); p.drive(); p.finish({ time: 90, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing); p.retire(); expect([p.event, p.week]).toEqual([null, week]); p.enter('round', 'l'); p.finish({ time: 90, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing); expect(p.week).toBe(week + 1);
  });
  test('whoever has rung wants the car that was in the paper, and not what is left of it', () => {
    const { p, m } = rich(), ring = () => { p.advertise(m); for (let i = 0; i < 40 && !p.callerFor(m); i++) { p.enter('round', 'l'); p.finish({ time: 90, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing); } expect(p.callerFor(m)).toBeTruthy(); };
    p.fit(m, 'engine'); ring(); p.fit(m, 'brakes'); p.setup(m, { springs: 1 }); expect(p.callerFor(m)).toBeTruthy(); p.strip(m, 'engine'); expect(p.callerFor(m)).toBeNull(); expect(p.accept(m)).toBe(0); expect(p.motors).toContain(m);
    ring(); p.enter('test', 'l1'); p.drive(); p.retire({ ...nothing, ills: { ...m.ills, body: 1 } }); expect(p.callerFor(m)).toBeNull(); ring(); const had = p.money, { sum } = p.callerFor(m)!; expect(p.accept(m)).toBe(sum); expect(p.money).toBe(had + sum); expect(p.motors).toHaveLength(0);
  });
  test('a new part takes with it what it replaces, and the card can say so before anybody pays', () => {
    const all = Object.fromEntries(FAULTS.map(f => [f, 0.6])) as Motor['ills']; for (const g of GROUPS) for (let n = 1; n <= steps(g); n++) {
      const { p, m } = rich(); m.ills = { ...all }; m.known = [...FAULTS]; if (n > 1) m.parts[g] = n - 1; else delete m.parts[g]; const then = withPart(m, g); expect(m.parts[g] ?? 0).toBe(n - 1); expect(m.ills).toEqual(all); expect(p.fit(m, g)).toBe(true);
      expect([m.parts, m.ills, m.known]).toEqual([then.parts, then.ills, then.known]); expect(FAULTS.filter(f => !m.ills[f]).sort()).toEqual([...cures(g, n)].sort()); expect(m.known.some(f => !m.ills[f])).toBe(false);
    }
    expect(cures('engine', 1)).toEqual(['exhaust']); /* a chip mends no piston rings */ const { p, m } = rich(); m.door = true; p.fit(m, 'body'); expect(m.door).toBe(true); p.fit(m, 'body'); expect(m.door).toBeUndefined();
  });
  test('what a part has replaced goes back on when it comes off, as worn as it was, and lies in the shed until then', () => {
    const worn = Object.fromEntries(FAULTS.map((f, i) => [f, 0.1 + i * 0.05])) as Motor['ills'];
    for (const g of GROUPS) { // all the way up, and all the way down again
      const { p, m, s } = rich(); m.ills = Object.fromEntries(Object.entries(worn).filter(([f]) => canHave(m.id, f as FaultId))); m.known = troubles(m); m.door = true; delete m.parts[g]; const was = structuredClone(m), had = p.money; for (let n = 1; n <= steps(g); n++) p.fit(m, g); expect(new Privateer(() => s).motor).toEqual(m);
      for (let n = steps(g); n >= 1; n--) { const then = withoutPart(m, g); expect(p.strip(m, g)).toBeGreaterThan(0); expect(m).toEqual(then); } expect({ ...m, known: [...m.known].sort() }).toEqual({ ...was, known: [...was.known].sort() }); expect(p.money).toBeLessThan(had);
    }
    // what the part has got on the road itself stays as well, and the worse of the two counts
    const { p, m } = rich(); m.ills = { tyres: 0.8 }; m.known = []; p.fit(m, 'tyres'); expect(m.ills).toEqual({}); m.ills.tyres = 0.3; p.fit(m, 'tyres'); expect(m.old).toEqual([['tyres', 1, 0.8], ['tyres', 2, 0.3]]); p.strip(m, 'tyres'); expect(m.ills.tyres).toBe(0.3); p.strip(m, 'tyres'); expect(m.ills.tyres).toBe(0.8); expect(m.known).toEqual(['tyres']); expect(m.old).toBeUndefined();
    // and nothing else is believed that somebody may have written into the store
    const read = (old: unknown) => readMotor({ ...m, parts: { tyres: 1 }, old })!.old; expect(read([['tyres', 1, 0.8]])).toEqual([['tyres', 1, 0.8]]); for (const bad of ['tyres', [['tyres', 2, 0.8]], [['tyres', 1, 7]], [['engine', 1, 0.5]], [['door', 2, 1]], [['door']], [null, 3, {}], [['tyres', 'x', 0.4]]]) expect(read(bad)).toBeUndefined();
  });
  test('what is only worn is called by its own name, and a fault by the name of the fault', () => {
    const { p, m } = rich(); m.ills = { clutch: 0.2, discs: 0.6 }; m.known = ['discs']; expect(card(m).map(f => called(m, f))).toEqual(['Warped discs', 'Clutch']); for (const f of FAULTS) expect(FAULT[f].thing).not.toBe(FAULT[f].name); expect(tasks(m).map(t => t.name).slice(0, 1)).toEqual(['Warped discs']); expect(tasks(m).some(t => t.name === 'Clutch')).toBe(true);
    p.repair(m, 'clutch'); expect(p.diary.at(-1)!.text).toEndWith('clutch made new.'); p.repair(m, 'discs'); expect(p.diary.at(-1)!.text).toEndWith('warped discs put right.'); expect(ill(m, 'discs')).toBe(0);
  });
  test('an orange car and an International licence', () => {
    const { p } = rich(); p.sell(p.motor!); const ad = p.ads.find(a => !a.gone)!; ad.motor.paint = { primary: COLOURS.find(c => c[1] === 'orange')![0], secondary: '#000000', accent: '#000000' }; p.buy(p.ads.indexOf(ad)); expect(p.diary.at(-1)!.text).toStartWith('Bought an orange ');
    (p as any).signed = { l: 2, c: 2, n: 2 }; for (const t of LEVELS[3]!.tests) { p.enter('test', t.id); p.finish({ time: 5, bumps: 0, jump: 999, speed: 999, flicks: 9 }, nothing); } expect(p.licensed(CLASSES[3]!)).toBe(true); const said = [...p.diary.map(e => e.text), p.news].join(' '); expect(said).toContain('an International licence'); expect(said).not.toMatch(/\ba [aeiou]/i);
  });
  test('two finished rallies open the next class, whatever the place', () => {
    const { p } = rich(); for (const t of LEVELS[0]!.tests) { p.enter('test', t.id); p.finish({ time: 5, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing); } expect(p.licensed(CLASSES[0]!)).toBe(true); expect(p.open).toBe(1); const slow = { time: 900, bumps: 0, jump: 0, speed: 0, flicks: 0 }; let last = null;
    for (let n = 0; n < 2; n++) { rally(p); for (let r = 0; r < 3; r++) { p.drive(); last = p.finish(slow, nothing); } } expect(last!.opened).toBe(CLASSES[1]!); expect(p.open).toBe(2); expect(last!.rally!.place).toBe(8); expect(last!.earned).toBeGreaterThan(0);
  });
  test('what is said about a road in the service park is what the bill said, although the car rolls on behind the finish', () => {
    const { p } = rich(), run = { time: 60, bumps: 0, jump: 0, speed: 0, flicks: 0 }, live: Toll = { ...nothing, ills: { lamp: 1 }, blame: { lamp: { by: 'a tree', at: 400, much: 1 } } }; for (const { id } of LEVELS[0]!.tests) { p.enter('test', id); p.finish({ ...run, time: 5 }, nothing); }
    rally(p); p.drive(); const { bill } = p.finish(run, live)!; live.blame.lamp = { by: 'a tree', at: 1200, much: 1 }; expect(p.event).not.toBeNull(); expect(bill[0]!.blame!.at).toBe(400); expect(p.blame!.lamp!.at).toBe(400);
  });
  test('who wins, comes last or hits a tree twice running does not read the same about it', () => {
    for (const [time, ills] of [[20, {}], [400, {}], [60, { body: 1 }]] as const) {
      const { p, m } = rich(), run = { time, bumps: 0, jump: 0, speed: 0, flicks: 0 }, told: string[] = []; for (const { id } of LEVELS[0]!.tests) { p.enter('test', id); p.finish({ ...run, time: 5 }, nothing); }
      for (let n = 0; n < 3; n++) { m.ills = {}; rally(p); for (let r = 0; r < 3; r++) { p.drive(); p.finish(run, r === 2 ? { ...nothing, ills } : nothing); } told.push(p.news); } expect(told.every(Boolean)).toBe(true); expect(new Set(told).size).toBe(3);
    }
  });
  test('late out of the service park costs seconds, very late is not allowed', () => { const { p, m } = rich(); for (const t of LEVELS[0]!.tests) { p.enter('test', t.id); p.finish({ time: 5, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing); } rally(p); p.drive(); p.finish({ time: 60, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, ills: Object.fromEntries(FAULTS.map(f => [f, 1])) }); for (const t of tasks(m)) p.service(t.job); expect(p.late).toBeGreaterThan(0); expect(p.late).toBeLessThanOrEqual(150); });
  test('a gentle round arrives, a wild one feeds the hedges', () => { const r = LEVELS[0]!.rally.roads[0]! as StageSpec; expect(delivered(0, 0, 50, r).arrived).toBe(CONES); expect(delivered(20, 3, 50, r).arrived).toBeLessThan(10); expect(delivered(999, 9, 999, r).arrived).toBe(0); expect(wage(0)).toBeGreaterThan(0); });
});

/** Somebody who never drives, knows what every car is worth, and turns every week with the shortest thing there is */
test('one cannot live on the paper alone: whoever only buys and sells has a hobby, and no works machine', () => {
  const ends: number[] = []; for (let n = 0; n < 40; n++) {
    const rng = new Rng(n * 131 + 5, 9), p = new Privateer(() => ({ getItem: () => null, setItem: () => {} }), () => rng.next()), paid = new Map<Motor, number>(); p.begin();
    for (let w = 0; w < 80; w++) {
      for (const m of [...p.motors]) { const c = p.callerFor(m); if (c && c.sum > paid.get(m)! && (c.sum > worth(m) * 0.85 || p.week - m.since! > 8)) p.accept(m); }
      for (const [i, a] of p.ads.entries()) if (!a.gone && p.motors.length < ROOM && worth(a.motor) * 0.9 > a.ask * 0.85 * 1.15) { p.offer(i, Math.round(a.ask * 0.85)); if (!a.gone && worth(a.motor) * 0.9 > a.ask * 1.15 && p.buy(i)) { paid.set(p.motor!, a.ask); p.advertise(p.motor!); } }
      (p as unknown as { turn(): void }).turn();
    } ends.push(p.wealth);
  } ends.sort((a, b) => a - b); expect(ends[20]!).toBeWithin(START, 8000); expect(ends[36]!).toBeLessThan(25000);
});

/** Drivers who break everything, are always last, buy with their eyes shut and sell in a panic */
describe('for those who come back', () => {
  test('distinction asks for more than passing, and four of them put a name on the board, once', () => {
    for (const c of CLASSES) for (const t of levelFor(c).tests) { const a = passMark(c, t), b = passMark(c, t, true); if (t.goal === 'jump' || t.goal === 'speed' || t.goal === 'flicks') expect(b).toBeGreaterThanOrEqual(a); else expect(b).toBeLessThanOrEqual(a); }
    const { p } = career(); p.motors.push(readMotor({ id: 'pip', year: 1983 })!); p.money = 900; const c = CLASSES[0]!, run = (id: string, time: number) => { p.enter('test', id); p.drive(); return p.finish({ time, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing)!; };
    for (const t of c && levelFor(c).tests) { const r = run(t.id, passMark(c, t) - 0.01); expect(r.test!.passed).toBe(true); expect(r.test!.fine).toBe(false); } expect(p.licensed(c)).toBe(true); expect(p.honoured(c)).toBe(false);
    let paid = 0; for (let i = 0; i < 2; i++) for (const t of levelFor(c).tests) paid += run(t.id, passMark(c, t, true) - 0.01).test!.honours; expect(paid).toBe(c.honours); expect(p.honoured(c)).toBe(true);
    const own = levelFor(c).tests[0]!.road; expect(p.marks[own.id]!.time).toBeCloseTo(passMark(c, levelFor(c).tests[0]!, true) - 0.01, 1); expect(run('l1', 300).before).toBe(p.marks[own.id]!.time); expect(p.marks[own.id]!.time).toBeLessThan(299);
  });
  test('some sprints are for some cars only, and always for one that can be had', () => {
    const seen = new Set<string>(); for (let seed = 1; seed < 30; seed++) for (let week = 1; week < 30; week++) { const s = sprintOf(seed, week, 1 + (week % 5)); if (week < 4) expect(s.only).toBeUndefined(); if (s.only) { seen.add(s.only.name); expect(s.only.ok(readMotor({ id: 'pip', year: 1983 })!)).toBe(true); } }
    expect(seen.size).toBe(ONLY.length);
  });
  test('the same roads as in the other career, under the names on the map', () => {
    const names = CLASSES.flatMap(c => { const l = levelFor(c); return [...l.tests.map(t => t.road), ...l.rally.roads]; }); expect(names.map(r => r.id)).toEqual(ROADS.map(r => r.id)); expect(new Set(names.map(r => r.name)).size).toBe(names.length);
    for (const [i, r] of names.entries()) { expect(r.name).not.toContain('!'); expect({ ...r, name: '' }).toEqual({ ...ROADS[i]!, name: '' }); } for (let w = 1; w < 9; w++) expect(roundOf(w).name).not.toContain('!');
  });
});

test('the mantelpiece: every pound has a purpose, every car a photograph, and all of it is there again tomorrow', () => {
  const { p, s } = career(0.21), asks = p.ads.map(a => a.ask); p.buy(asks.indexOf(Math.min(...asks))); const m = p.motor!; p.money += 5000; for (const t of levelFor(CLASSES[0]!).tests) { p.enter('test', t.id); p.drive(); p.finish({ time: passMark(CLASSES[0]!, t) - 0.01, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, metres: 1609.344 }); } expect(p.news).toContain('Novice licence');
  p.repairAll(m); p.fit(m, 'body'); p.enter('round', 'l'); p.drive(); p.finish({ time: 60, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, metres: 900 }); rally(p); for (let i = 0; i < 3; i++) { p.drive(); p.finish({ time: 20, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, ills: { ...m.ills }, metres: 1609.344 }); }
  expect(p.news).toContain('Village Cup won by a'); expect(p.won.l).toBe(1); expect(p.best.l).toBe(1); expect(p.album[m.id]).toBeCloseTo(7, 5); expect(Object.keys(p.album)).toHaveLength(2); p.sell(m);
  expect(p.money).toBe(START + 5000 + Object.values(p.sums).reduce((a, b) => a + b, 0)); for (const k of ['prizes', 'wages'] as const) expect(p.sums[k]!).toBeGreaterThan(0); for (const k of ['fees', 'parts'] as const) expect(p.sums[k]!).toBeLessThan(0);
  const q = new Privateer(() => s, () => 0.5); expect([q.sums, q.album, q.won, q.news]).toEqual([p.sums, p.album, p.won, p.news]); q.begin(); expect([q.sums, q.album, q.won, q.news]).toEqual([{}, {}, {}, '']);
});
test('the patron of a class gives once, for the first time among the first three', () => {
  const { p } = career(0.3), given: number[] = []; p.motors = [readMotor({ id: 'pip', year: 1984 })!]; p.chosen = 0; p.money = 1000; for (const t of levelFor(CLASSES[0]!).tests) { p.enter('test', t.id); p.drive(); p.finish({ time: 5, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, metres: 900 }); }
  for (const time of [400, 20, 20]) { p.money = 1000; expect(rally(p)).toBeTruthy(); for (let i = 0; i < 3; i++) { p.drive(); const r = p.finish({ time, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ...nothing, metres: 1609 })!; if (i < 2) expect(r.rally!.patron).toBe(0); else { given.push(r.rally!.patron); expect(p.money).toBe(1000 - r.paid + r.earned); } } }
  expect(given).toEqual([0, CLASSES[0]!.patron.sum, 0]);
});
test('what a part is worth on the clock: a table for every car, and nothing that is out of this world', () => {
  for (const id of forSale()) { const road = mile(id, {}), works = mile(id, FULL); for (const [i, t] of road.entries()) { expect(t).toBeGreaterThan(55); expect(t).toBeLessThan(odd(id) ? 140 : 130); expect(works[i]!).toBeLessThan(t * (CAR_SPEC[id].fan ? 0.99 : 0.97)); /* those leave the works nearly finished */ expect(works[i]!).toBeGreaterThan(t * 0.6); } expect(gain(id, {}, 'tyres')![0]!).toBeGreaterThan(1); expect(gain(id, {}, 'tyres')![1]!).toBeLessThan(0); expect(gain(id, {}, 'cage')).toBeNull(); expect(gain(id, FULL, 'engine')).toBeNull(); }
});

test('the page for trying things out can hand over a second biscuit tin, and it stands on the statement', () => { const { p, s } = career(), had = p.money; p.tin(); expect(p.money).toBe(had + 5000); expect(p.diary.at(-1)!.sum).toBe(5000); expect(new Privateer(() => s).money).toBe(had + 5000); });
test('five hundred careers of bad drivers, and none of them ends in front of a wall', () => {
  let rounds = 0, weeks = 0;
  for (let n = 0; n < 500; n++) {
    const rng = new Rng(n, 3), p = new Privateer(() => ({ getItem: () => null, setItem: () => {} }), () => rng.next()); p.begin();
    const wreck = (m: Motor): Toll => ({ ills: Object.fromEntries(FAULTS.map(f => [f, Math.min(1, (m.ills[f] ?? 0) + (rng.chance(0.4) ? rng.range(0, 0.9) : 0))])), side: 1, metres: 2000, spilt: 99, blame: {} }), bad = { time: 999, bumps: 9, jump: 0, speed: 1, flicks: 0 };
    for (let i = 0; i < 24; i++) {
      const buy = p.ads.map((_, k) => k).filter(k => !p.shut(k)); if (buy.length && rng.chance(p.motor ? 0.2 : 1)) p.buy(rng.pick(buy)); if (p.motor && rng.chance(0.15)) p.sell(p.motor);
      if (p.motor && rng.chance(0.3)) p.repairAll(p.motor); if (p.motor && rng.chance(0.3)) p.fit(p.motor, rng.pick(GROUPS));
      for (const t of LEVELS[0]!.tests) if (rng.chance(0.2)) (p as unknown as { done: Set<string> }).done.add(t.id); // even they are lucky now and then
      const kind = (['rally', 'test', 'sprint'] as const).find(k => !p.bar(k, k === 'test' ? 'l2' : 'lr') && rng.chance(0.7)) ?? 'round', got = p.enter(kind, kind === 'test' ? 'l2' : 'lr'); if (got && 'found' in got) continue; if (kind === 'round') rounds++;
      for (let r = 0; p.event && r < 9; r++) { p.drive(); if (rng.chance(0.08)) p.retire(wreck(p.event.motor)); else p.finish(bad, wreck(p.event.motor)); } expect(p.event).toBeNull(); expect(p.money).toBeGreaterThanOrEqual(0);
    }
    // whatever is left: sixteen rounds with a van full of puddles pay the cheapest banger and a test
    if (p.motors.length >= ROOM) p.sell(p.motors[0]!); let more = 0; while (!p.motor && p.ads.every((_, k) => p.shut(k))) { p.enter('round', 'l'); p.finish(bad, { ...nothing, spilt: 999 }); expect(++more).toBeLessThan(25); } weeks += p.week;
  }
  expect(rounds).toBeGreaterThan(100); expect(weeks).toBeGreaterThan(5000);
});

test('worth: repairs, parts and miles all count, and a car is never worth less than its metal', () => {
  const m = printPaper(3, 1, 500)[0]!.motor, base = worth({ ...m, ills: {} }); for (const f of FAULTS) expect(worth({ ...m, ills: { [f]: 0.9 } })).toBeLessThan(base + 1); expect(worth({ ...m, ills: {}, parts: { engine: 1 } })).toBeGreaterThan(base); expect(worth({ ...m, ills: Object.fromEntries(FAULTS.map(f => [f, 1])) })).toBeGreaterThan(20); expect(PRIVATE_CARS.length).toBeGreaterThan(5); expect(GROUPS.every(g => GROUP[g].steps.length > 0)).toBe(true); expect(TROUBLE).toBe(0.25);
});
