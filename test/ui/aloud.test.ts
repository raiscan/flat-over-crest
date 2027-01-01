import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { spoken, wordId } from '../../src/shared/words.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { Reader } from '../../src/ui/aloud.ts';
import type { Ctx, Screen } from '../../src/ui/core.ts';
import { CareerScreen } from '../../src/ui/career.ts';
import { GarageScreen, RaceMenu, PauseScreen } from '../../src/ui/menus.ts';
import { SetupScreen } from '../../src/ui/setup.ts';
import { ShopScreen } from '../../src/ui/shop.ts';
import type { NavInput } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

test('a recording is found by its text', () => {
  expect(['Pas de l\u2019Orage', "Pas de l'Orage", 'Norrfjäll', 'Snow!', 'You won it! And with it comes \u2026', '  A bit of both. '].map(wordId)).toEqual(['pas-de-lorage', 'pas-de-lorage', 'norrfjall', 'snow', 'you-won-it-and-with-it-comes', 'a-bit-of-both']);
});

test('a text nobody has said in one go is put together from its parts, or not said at all', () => {
  const book = new Set(['hill-help', 'full', 'choose-your-bike', 'its-paint-and-its-tyres', 'dodge-it', 'ease-off-at-yellow', 'snow']), say = (text: string) => spoken(text, id => book.has(id));
  expect(say('Hill help · Full')).toEqual(['hill-help', 'full']); expect(say('Hill help  ·  Full')).toEqual(['hill-help', 'full']);
  expect(say('Choose your bike, its paint and its tyres.')).toEqual(['choose-your-bike', 'its-paint-and-its-tyres']);
  expect(say('Dodge it. Ease off at yellow.')).toEqual(['dodge-it', 'ease-off-at-yellow']); expect(say('Snow!')).toEqual(['snow']);
  expect(say('Dodge it. Ease off at red.')).toEqual([]); expect(say('Nothing like it')).toEqual([]); expect(say('…')).toEqual([]);
  book.add('dodge-it-ease-off-at-yellow'); expect(say('Dodge it. Ease off at yellow.')).toEqual(['dodge-it-ease-off-at-yellow']);
});

/** what is read out on a page: once it has been opened, and after each of these keys */
async function heard(make: (ctx: Ctx) => Screen, ...keys: NavInput[]): Promise<string[]> {
  const s = structuredClone(DEFAULTS), said: string[][] = [], owns = new Set(['car:vesper', 'car:tarn', 'horn:own']); s.car = 'vesper';
  const host = { sound() {}, honk() {}, stages: STAGES, tracks: [], dust: { on: null, best: {}, arrived: {}, roads: [], roadsOpen: false }, rwc: { on: null, won: 0, roads: [] }, rxwc: { on: null, won: 0, roads: [] }, record: () => null, purse: { coins: 3, cups: {}, fresh: [], has: (t: string) => owns.has(t), buy: () => false }, pad: undefined, career: { leave() {}, cars: () => ['pip'], away: null, on: null, next: 'l1', grade: () => 0, open: (id: string) => id[0] === 'l' && id !== 'lr', licensed: () => false }, privateer: { on: false } };
  const ctx = { device: 'keyboard', bound: () => null, signs: 'letters', host, settings: () => s, change: (edit: (x: typeof s) => void) => edit(s), mind: () => STAGES[0], consider() {}, insist() {}, toast() {}, open() {}, back() {}, look() {}, racing: () => false, cars: () => ['vesper', 'tarn'] } as unknown as Ctx;
  const page = make(ctx), reader = new Reader(texts => { if (texts.length) said.push(texts); }), out: string[] = [], rest = async () => { await Bun.sleep(450); out.push(said.splice(0).map(t => t.join(' ')).join(' | ')); };
  page.enter?.(); reader.look(page, true); await rest(); for (const key of keys) { page.nav(key); reader.look(page); await rest(); } return out;
}

test('the menus read out what is new under the finger, and nothing twice', async () => {
  const [menu, setup, shop, garage, pause, career] = await Promise.all([
    heard(ctx => new RaceMenu(ctx), 'down'),
    heard(ctx => new SetupScreen(ctx), 'right', 'down', 'back'),
    heard(ctx => new ShopScreen(ctx), 'right', 'ok', 'down'),
    heard(ctx => new GarageScreen(ctx), 'right', 'down'),
    heard(ctx => new PauseScreen(ctx, { resume() {}, retry() {}, quit() {} }), 'down'),
    heard(ctx => new CareerScreen(ctx), 'right', 'left', 'left', 'down'),
  ]);
  expect(menu).toEqual(['Rally Pick a road and beat the clock.', 'Rival You against another car. Bumping is allowed!']);
  expect(career).toEqual(['L-plates Go! Drive to the end. Keep the power on!', 'Stop! Stop between the flags and the arch.', 'Go! Drive to the end. Keep the power on!', 'Village Cup Pass all four tests first.', 'Club Club Rally Win a cup in the Village Cup first.']);
  expect(setup).toEqual(['Tyres Team The team picks the tyres for you.', 'Gravel Big blocks. They bite into stones and dirt.', 'Springs Normal A bit of both.', '']);
  expect(shop).toEqual(['Engine Normal The engine the car was born with.', 'Strong More push.', 'You need more coins!', 'Horn']);
  expect(garage[0]).toBe('Car Vesper'); expect(garage[1]).toBe('Tarn'); expect(garage[2]).toStartWith('Set up the car');
  expect(pause).toEqual(['Carry on', 'Start again Back to the start line. The clock starts from nought.']);
});

test('whoever runs down the list only hears where they stop, and silence comes at once', async () => {
  const said: string[][] = [], page = { el: {} as unknown as El, nav() {}, says: () => [word] } as unknown as Screen, reader = new Reader(texts => { said.push(texts); }); let word = 'Rally';
  reader.look(page, true); for (word of ['Cups', 'Garage', 'Shop']) reader.look(page); expect(said).toEqual([[], [], [], []]); await Bun.sleep(300); expect(said.splice(0).at(-1)).toEqual(['Shop']);
  reader.look(page); expect(said).toEqual([]); // the same as before: nobody is interrupted
  reader.look(null, true); expect(said.splice(0)).toEqual([[]]); reader.look(null); expect(said).toEqual([]);
});
