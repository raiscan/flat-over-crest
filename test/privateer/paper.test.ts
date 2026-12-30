import { expect, test } from 'bun:test';
import { Privateer } from '../../src/game/privateer.ts';
import { LINES } from '../../src/shared/privateer/cars.ts';
import { nameOf, worth } from '../../src/shared/privateer/motor.ts';
import { lookFee, printPaper, quote } from '../../src/shared/privateer/paper.ts';

const key = 'foc.v1.privateer';
function reader(raw: string, hasMatador?: () => boolean) {
  const store = new Map([[key, raw]]);
  const open = () => new Privateer(() => ({ getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }), undefined, undefined, hasMatador);
  return { open, data: () => JSON.parse(store.get(key)!) };
}

// The books written by the previews, with four and three ice-cream rounds in the diary.
const turnip = "{\"on\":true,\"begun\":true,\"seed\":7,\"week\":5,\"money\":624,\"motors\":[],\"chosen\":0,\"done\":[],\"fine\":[],\"marks\":{},\"signed\":{},\"best\":{},\"won\":{},\"cabinet\":{},\"club\":null,\"sums\":{\"wages\":124},\"album\":{},\"news\":\"\",\"diary\":[{\"week\":1,\"text\":\"Five hundred pounds, found in a biscuit tin. Told nobody.\",\"sum\":500,\"left\":500},{\"week\":1,\"text\":\"Ice-cream round: 11 of 24 cones arrived.\",\"sum\":26,\"left\":526},{\"week\":2,\"text\":\"Ice-cream round: 17 of 24 cones arrived.\",\"sum\":35,\"left\":561},{\"week\":3,\"text\":\"Ice-cream round: 15 of 24 cones arrived.\",\"sum\":32,\"left\":593},{\"week\":4,\"text\":\"Ice-cream round: 14 of 24 cones arrived.\",\"sum\":31,\"left\":624}],\"reach\":624,\"sale\":[],\"sold\":[],\"ads\":[{\"ask\":1825},{\"ask\":1475},{\"ask\":6100},{\"ask\":7400},{\"ask\":75},{\"ask\":600,\"firm\":true}],\"event\":null}";
const moonster = "{\"writer\":\"atlas\",\"on\":true,\"begun\":true,\"seed\":3,\"week\":4,\"money\":243,\"entries\":3,\"motors\":[],\"chosen\":0,\"done\":[],\"fine\":[],\"marks\":{},\"signed\":{},\"best\":{},\"won\":{},\"cabinet\":{},\"club\":null,\"sums\":{\"wages\":93,\"cars\":-350},\"album\":{},\"news\":\"\",\"diary\":[{\"week\":1,\"text\":\"Five hundred pounds, found in a biscuit tin. Told nobody.\",\"sum\":500,\"left\":500},{\"week\":1,\"text\":\"Ice-cream round: 11 of 24 cones arrived.\",\"sum\":26,\"left\":526},{\"week\":2,\"text\":\"Ice-cream round: 17 of 24 cones arrived.\",\"sum\":35,\"left\":561},{\"week\":3,\"text\":\"Ice-cream round: 15 of 24 cones arrived.\",\"sum\":32,\"left\":593},{\"week\":4,\"text\":\"An hour under a 2001 Lambkin Moonster, with a torch.\",\"sum\":-350,\"left\":243}],\"reach\":593,\"sale\":[],\"sold\":[],\"ads\":[{\"ask\":7400},{\"ask\":175},{\"ask\":5500},{\"ask\":625},{\"ask\":390},{\"ask\":42000,\"seen\":true}],\"event\":null}";

test('the first dealer paper keeps the handshake on the very same Turnip, down to its old rounded clock', () => {
  const { open } = reader(turnip), p = open();
  expect(p.ads[5]).toMatchObject({ motor: { id: 'turnip', miles: 154600 }, ask: 600, firm: true });
  expect(p.money).toBe(624);
  p.save();
  const q = open();
  expect(q.ads).toEqual(p.ads);
  expect(q.buy(5)).toBe(true);
  expect(open().motor).toMatchObject({ id: 'turnip', miles: 154600, paid: 600, outlay: 600 });
  expect(open().money).toBe(24);
});

test('the owner keeps the Matador inspection in the four-model paper, including the last two digits', () => {
  const { open } = reader(moonster, () => true), p = open();
  expect(nameOf(p.ads[5].motor.id)).toBe('Lambkin Matador');
  expect(p.ads[5]).toMatchObject({ motor: { id: 'moonster', year: 2001, miles: 111017 }, seen: true });
  expect(p.inspect(5)).toBeNull();
  expect(p.money).toBe(243);
  p.save();
  expect(open().ads).toEqual(p.ads);
});

// Written by 706e7391, which had the fair prices but no dealers yet, after an offer of £230 for the car in the third column.
const fair = "{\"on\":true,\"begun\":true,\"seed\":2,\"week\":1,\"money\":500,\"motors\":[],\"chosen\":0,\"done\":[],\"fine\":[],\"marks\":{},\"signed\":{},\"best\":{},\"won\":{},\"sums\":{},\"album\":{},\"news\":\"\",\"diary\":[],\"reach\":500,\"sale\":[],\"ads\":[{\"ask\":575},{\"ask\":14500},{\"ask\":230,\"firm\":true},{\"ask\":2450},{\"ask\":12800},{\"ask\":425}],\"event\":null}";
// The version before that, 5bc1f2b1. Three of the four prices are the same in both papers, and the Dado has been looked at.
const older = "{\"on\":true,\"begun\":true,\"seed\":281,\"week\":2,\"money\":9895,\"motors\":[],\"chosen\":0,\"done\":[],\"fine\":[],\"marks\":{},\"signed\":{},\"best\":{},\"won\":{},\"sums\":{\"cars\":-105},\"album\":{},\"news\":\"\",\"diary\":[{\"week\":2,\"text\":\"An hour under a 1987 Brenta Dado, with a torch.\",\"sum\":-105,\"left\":9895}],\"reach\":10000,\"sale\":[],\"ads\":[{\"ask\":330},{\"ask\":2625,\"seen\":true,\"firm\":true},{\"ask\":7100},{\"ask\":220}],\"event\":null}";
test('an agreed price below what the later paper would take belongs to the older one', () => {
  const p = reader(older).open();
  expect(p.ads.map(a => a.motor.id)).toEqual(['pip', 'dado', 'tarn', 'pip']); expect(p.ads[1]).toMatchObject({ ask: 2625, firm: true, seen: true });
});
// The same version again. Every price fits both papers, but the diary says which car was looked at.
const looked = "{\"on\":true,\"begun\":true,\"seed\":155,\"week\":12,\"money\":14650,\"motors\":[],\"chosen\":0,\"done\":[],\"fine\":[],\"marks\":{},\"signed\":{},\"best\":{},\"won\":{},\"sums\":{\"cars\":-350},\"album\":{},\"news\":\"\",\"diary\":[{\"week\":12,\"text\":\"An hour under a 2024 Maypole Twostep, with a torch.\",\"sum\":-350,\"left\":14650}],\"reach\":500,\"sale\":[],\"ads\":[{\"ask\":390},{\"ask\":2850},{\"ask\":155},{\"ask\":12900,\"seen\":true,\"firm\":true}],\"event\":null}";
test('when both papers fit, an inspected car is the one in the diary', () => {
  const p = reader(looked).open();
  expect(p.ads.map(a => a.motor.id)).toEqual(['pip', 'vesper', 'pip', 'twostep']); expect(p.ads[3]).toMatchObject({ ask: 12900, firm: true, seen: true });
});
test('a price agreed between the fair prices and the first dealer stays with its Pip', () => {
  const { open } = reader(fair), p = open();
  expect(p.ads.map(a => [a.motor.id, a.ask])).toEqual([['errand', 575], ['bock', 14500], ['pip', 230], ['bogey', 2450], ['twostep', 12800], ['pip', 425]]);
  expect(p.ads.map(a => !!a.firm)).toEqual([false, false, true, false, false, false]);
  p.save(); expect(open().ads).toEqual(p.ads);
  expect(open().buy(2)).toBe(true); expect(open().motor).toMatchObject({ id: 'pip', paid: 230 });
});

test('an inspection, a settlement, an insult and a sale stay put when the next price list and draw change', () => {
  const { open, data } = reader(JSON.stringify({ begun: true, on: true, writer: 'atlas', seed: 7, week: 5, edition: 2, money: 80000, reach: 624 }));
  const p = open();
  expect(p.inspect(0)).not.toBeNull();
  p.offer(1, p.ads[1].floor);
  p.offer(2, 1);
  const motor = structuredClone(p.ads[5].motor);
  expect(p.buy(5)).toBe(true);
  expect(p.fit(p.motor!, 'engine')).toBe(true);
  const ads = structuredClone(p.ads), old = data(), was = LINES.errand.price;
  expect(ads[5]).toMatchObject({ motor, gone: 'sold' });
  try {
    LINES.errand.price = 52000;
    const changed = reader(JSON.stringify({ ...old, seed: 22, reach: 15000 }));
    const q = changed.open();
    for (const i of [0, 1, 2, 5]) expect(q.ads[i]).toEqual(ads[i]);
    expect(q.motor?.parts.engine).toBe(1);
    expect(q.buy(5)).toBe(false);
    expect(q.ads[2].gone).toBe('insulted');
    q.save();
    expect(changed.open().ads).toEqual(q.ads);
  } finally { LINES.errand.price = was; }
});

test('the wide preview remembers every model, even when the same paper used the older prices', () => {
  for (const edition of [1, 2]) {
    const ads = printPaper(7, 5, 624, edition === 1 ? 'trade' : 'current').map(({ motor: { id }, ask }) => ({ id, ask }));
    const { open } = reader(JSON.stringify({ writer: 'atlas', begun: true, seed: 7, week: 5, reach: 624, edition, money: 945, ads: [...ads.slice(0, -1), { ...ads.at(-1), seen: true }] }));
    const p = open();
    expect(p.ads.map(a => a.motor.id)).toEqual(ads.map(a => a.id));
    expect(p.ads.at(-1)?.seen).toBe(true);
    expect(p.money).toBe(945);
    p.save();
    expect(open().ads).toEqual(p.ads);
  }
});

test('a torn paper that has lost its dealer list pays back a disputed inspection only once', () => {
  const data = JSON.parse(moonster);
  delete data.writer; delete data.sold; delete data.entries;
  data.ads = [{}, {}, {}, {}, {}, { seen: true, ask: 42000 }];
  const { open } = reader(JSON.stringify(data)), p = open();
  expect(p.money).toBe(243 + lookFee(42000));
  expect(p.diary.at(-1)?.sum).toBe(350);
  p.save();
  expect(open().diary).toEqual(p.diary);
  expect(open().money).toBe(p.money);
});

test('an unsigned extra column keeps the better car at the price agreed, however low the bid', () => {
  const data = JSON.parse(turnip);
  delete data.sold;
  data.ads[5].ask = 45;
  const { open } = reader(JSON.stringify(data)), p = open();
  for (const edition of ['first', 'four'] as const) expect(worth(p.ads[5].motor)).toBeGreaterThanOrEqual(worth(printPaper(7, 5, 624, edition)[5].motor));
  expect(p.ads[5].ask).toBe(45);
  expect(p.diary.at(-1)?.text).toContain('agreed');
  p.save();
  expect(open().diary).toEqual(p.diary);
});

test('an open car never pays for an odd door, and the other columns do not move', () => {
  for (const [seed, week, model, value] of [[48, 28, 'hedgefund', 4450], [27, 37, 'brolly', 625], [159, 26, 'cricket', 3750]] as const) {
    const { motor } = printPaper(seed, week, 25000, 'current', model)[4];
    expect(motor.id).toBe(model);
    expect(motor.door).toBeUndefined();
    expect(worth(motor)).toBe(value);
  }
  const paper = printPaper(27, 37, 25000);
  expect(paper.slice(0, 4).map(a => [a.motor.id, a.ask])).toEqual([['oni', 6900], ['trophee', 40000], ['pip', 160], ['vesper', 4700]]);
  expect(paper[2].motor.door).toBe(true);
});

test('the paper does not promise five gears or ask a single speed for third', () => {
  for (const [seed, week, id] of [[1,13,'pip'], [4,38,'pietrisco'], [106,27,'moonster'], [31,10,'halfstep']] as const) {
    const a = printPaper(seed, week, 25000, 'current', id).find(a => a.motor.id === id)!;
    expect(a.lines.join(' '), id).not.toMatch(/five gears|third gear/i);
  }
});

test('two vans can come to market together without telling the same joke or moving the rest of the paper', () => {
  for (const [seed, week, reach] of [[46,2,500], [32,20,25000], [75,20,25000]]) {
    const ads = printPaper(seed, week, reach), lines = ads.flatMap(a => a.lines);
    expect(new Set(lines).size).toBe(lines.length);
    for (const a of ads) if (LINES[a.motor.id].diesel) expect(a.lines[0]).toMatch(/diesel/i);
  }
  const ads = printPaper(46, 2, 500);
  expect(ads.map(a => [a.motor.id, a.ask])).toEqual([['bull',365], ['dripper',2300], ['dripper',2850], ['pip',385], ['errand',1025], ['pip',75]]);
  expect(ads[5]).toMatchObject({ owner: 'Mr Ogilvy', motor: { miles: 169288 } });
});

for (const paper of ['saved', 'torn', 'older']) test(`the ${paper} paper only offers the Matador to somebody who has it already`, () => {
  const printed = printPaper(4, 17, 34000);
  printed[0].ask = 3100; printed[0].firm = true; printed[1].seen = true; printed[2].gone = 'sold';
  const ads = paper === 'older' ? printed.map(({ motor, ask, seen, firm, gone }) => ({ id: motor.id, ask, seen, firm, gone }))
    : printed.map((a, i) => paper === 'torn' && i === 3 ? null : a);
  const book = { on: true, begun: true, seed: 4, week: 17, reach: 34000, money: 34000, motors: [{ id: 'pip' }], edition: paper === 'older' ? 2 : 3, ads };
  const raw = JSON.stringify(book), won = reader(raw, () => true).open();
  expect(won.ads[5]).toMatchObject({ motor: { id: 'moonster' }, ask: 17400 });
  const owned = reader(JSON.stringify({ ...book, motors: [...book.motors, { id: 'moonster' }] })).open();
  expect(owned.ads).toEqual(won.ads);
  const { open } = reader(raw), p = open();
  expect(p.ads[0]).toMatchObject({ ask: 3100, firm: true }); expect(p.ads[1].seen).toBeTrue(); expect(p.ads[2].gone).toBe('sold');
  expect(p.ads.slice(0, 5)).toEqual(won.ads.slice(0, 5));
  expect(p.ads[5]).toEqual(printPaper(4, 17, 34000, 'current', 'cabbage')[5]);
  expect(p.buy(5)).toBeTrue(); expect(open().motor?.id).toBe('cabbage'); expect(open().ads).toEqual(p.ads);
});

test('a spare column in an older paper can outlive the one in the current edition', () => {
  const ads = printPaper(2, 50, 500, 'trade').map(({ motor, ask }) => ({ id: motor.id, ask }));
  expect(ads[5].id).toBe('moonster');
  const p = reader(JSON.stringify({ begun: true, seed: 2, week: 50, reach: 500, edition: 1, ads })).open();
  expect(p.ads.map(a => a.motor.id)).toEqual([...ads.slice(0, 5).map(a => a.id), 'cabbage']);
});

test('the surprise stays out of new papers and dealer tickets until it is won', () => {
  let won = false;
  const raw = JSON.stringify({ on: true, begun: true, seed: 4, week: 16, money: 25000 });
  const readerWithPurse = reader(raw, () => won), p = readerWithPurse.open();
  (p as unknown as { turn(): void }).turn();
  const full = printPaper(4, 17, 25000);
  expect(full.at(-1)!.motor.id).toBe('moonster');
  expect(p.ads.slice(0, -1)).toEqual(full.slice(0, -1));
  expect(p.ads.at(-1)!.motor.id).toBe('cabbage');
  const ticket = quote('moonster', false, p.seed, p.week)!;
  p.save(); expect(p.borrow(ticket)).toBeFalse(); expect(p.take(ticket)).toBeFalsy();
  won = true;
  const same = readerWithPurse.open(); expect(same.ads).toEqual(p.ads);
  const other = reader(raw, () => won).open();
  (other as unknown as { turn(): void }).turn(); expect(other.ads).toEqual(full);
  expect(same.take(ticket)).toBeTruthy();
  won = false;
  const kept = readerWithPurse.open();
  expect(kept.motor?.id).toBe('moonster'); expect(kept.money).toBe(25000 - ticket.price);
  expect(kept.motor).toEqual(same.motor);
});
