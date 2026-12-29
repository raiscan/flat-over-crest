import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { BIKES, type CarId, type StageSpec } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { FRAME } from '../../src/shared/bikes.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { Round, type Try } from '../../src/game/climb.ts';
import { altitude, HillScore, HillsScreen } from '../../src/ui/climb.ts';
import type { Ctx } from '../../src/ui/core.ts';
import type { StartOptions } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

function rider(car: CarId, owns: CarId[]) {
  const starts: StartOptions[] = [], where: string[] = [], settings = { ...DEFAULTS, car };
  const host = { sound() {}, purse: { has: (key: string) => owns.includes(key.slice(4) as CarId) }, startStage: (hill: StageSpec, options: StartOptions) => { starts.push(options); where.push(hill.id); } };
  const page = new HillsScreen({ host, device: 'keyboard', signs: 'letters', settings: () => settings, open: (screen: string) => where.push(screen) } as unknown as Ctx);
  page.enter();
  return { page, starts, where, settings, el: page.el as unknown as El };
}

test('a car driver can ride at once and keeps the car', () => {
  const { page, where, starts, el, settings } = rider('vesper', ['vesper']);
  expect(el.textContent).toContain('On loan'); expect(el.textContent).toContain('Conker');
  page.nav('ok'); page.nav('back');
  expect(starts).toEqual([{ bike: 'conker', ghost: true }]); expect(where).toEqual([HILLS[0].id, 'race']);
  expect(settings.car).toBe('vesper');
});

test('choose any available solo bike, and only those, with the two shoulder buttons', () => {
  const { page, starts, where, settings } = rider('mousetrap', [...Object.keys(FRAME) as CarId[], 'vesper', 'sidekick', 'piggyback']);
  for (const _ of Object.keys(FRAME)) { page.nav('start'); page.nav('tabR'); }
  expect(starts[0].bike).toBe('mousetrap');
  expect(starts.map(o => String(o.bike)).sort()).toEqual(Object.keys(FRAME).sort());
  expect(BIKES.every(b => starts.some(x => x.bike === b))).toBe(true);
  page.nav('tabL'); page.nav('left'); page.nav('ok');
  expect(where.at(-1)).toBe(HILLS.at(-1)!.id); expect(settings.car).toBe('mousetrap');
  const one = rider('vesper', ['billycan']);
  one.page.nav('tabR'); one.el.querySelector('.ride')!.click();
  expect(one.starts[0].bike).toBe('billycan');
});

test('again comes first on the third try too, with the highest mark picked out', () => {
  const actions: string[] = [], add = (s: string) => () => actions.push(s);
  const score = new HillScore({ host: { sound() {}, retry: add('again'), quit: add('hills'), watchReplay: add('watch') }, settings: () => DEFAULTS } as unknown as Ctx);
  const round = new Round(), hill = HILLS[0], ride: Try = { bike: 'conker', height: 27, x: 6, s: 46, time: null, end: 'stuck' };
  round.tries.push({ ...ride, height: 30 }, { ...ride, height: 42 }, ride); round.best = round.tries[1];
  score.show({ round, ride, hill, record: false });
  const el = score.el as unknown as El;
  expect(el.textContent).toContain('Best of three');
  expect(el.querySelector('.high')!.textContent).toBe(altitude(42, DEFAULTS.units));
  score.nav('ok'); score.nav('right'); score.nav('ok'); score.nav('back');
  expect(actions).toEqual(['again', 'watch', 'hills']);
  round.next();
  ride.end = 'top'; ride.time = 13.45; ride.height = hill.rise;
  round.tries.push(ride); round.best = ride;
  score.show({ round, ride, hill, record: true });
  expect(el.textContent).toContain('0:13.45'); expect(el.textContent).toContain('New best!');
  expect(el.textContent).toContain('Time beaten!');
  score.show({ round, ride: { ...ride, time: 31 }, hill, record: true });
  expect(el.textContent).toContain('Beat 0:22.00');
  score.show({ round, ride: { ...ride, bike: 'carousel', time: 13.45 }, hill, record: false });
  expect(el.textContent).toContain('Beat 0:10.00');
  score.nav('ok'); expect(actions.at(-1)).toBe('again');
  score.show({ round, ride: { ...ride, bike: 'puddle' }, hill, record: false });
  expect(el.textContent).toContain('Just for fun');
});
