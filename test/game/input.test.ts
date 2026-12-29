import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, put } from '../ui/page.ts';
import { GameInput } from '../../src/game/input.ts';
import { PadBook } from '../../src/game/pads.ts';
import type { GameUI } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);
const pad = (id: string, mapping: string, axes: number[], down: number[] = []) => ({ id, index: 0, connected: true, mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: Number(down.includes(i)) })) });

function hands(screen: string) {
  const done: string[] = [], orbit: number[][] = [], ui = { screen, typing: false, touch: { active: false }, nav: (way: string) => done.push(way), setDevice() {} }, kept = new Map<string, string>();
  const heard: Record<string, (e: unknown) => void> = {}; let held: unknown = null, now = 0; put({ navigator: { getGamepads: () => [held] }, addEventListener: (name: string, f: (e: unknown) => void) => { heard[name] ??= f; } });
  let skipping: (() => void) | undefined;
  const input = new GameInput(ui as unknown as GameUI, { get skipOpening() { return skipping; }, camera() {}, reset() { done.push('gate'); }, hud() {}, photo() {}, fullscreen() {}, disconnected: () => done.push('gone'), wake: () => done.push('wake'), stranger: () => done.push('new here'), skipIntro: () => false, photoOrbit: (...by) => orbit.push(by) }, new PadBook({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); } }));
  return { input, done, orbit, kept, ui, opening(skip?: () => void) { skipping = skip; }, hold(p: unknown, frames = 1) { held = p; for (let i = 0; i < frames; i++) input.poll(now += 1 / 60, 1 / 60, true); },
    /** the picture stands still for so long; at most a tenth of a second of it is counted as time */ stall(seconds: number) { input.poll(now += seconds, Math.min(seconds, 0.1), true); },
    key(code: string, repeat = false, late = 0) { heard.keydown!({ code, key: code, repeat, timeStamp: performance.now() - late, preventDefault() {}, stopImmediatePropagation() {} }); }, let(code: string) { heard.keyup!({ code }); } };
}

test('the hill takes one press to start again, even while the bike is still coming down', () => {
  const { key, let: up, hold, done } = hands('hillScore');
  const at = (...buttons: number[]) => pad('Xbox', 'standard', [0, 0, 0, 0], buttons);
  key('KeyR'); up('KeyR');
  hold(at(), 2); hold(at(8), 60); hold(at()); hold(at(0), 20);
  expect(done).toEqual(['gate', 'gate', 'ok']);
});

test('a cross that is held down for a moment is one step, also where the step changes the controller itself', () => {
  const { input, done, hold } = hands('pad'), at = (...down: number[]) => pad('Xbox', 'standard', [0, 0, 0, 0], down); hold(at(), 2);
  for (const make of [() => input.host.signs('shapes'), () => input.host.wheel(true)]) {
    hold(at(15)); expect(done.splice(0)).toEqual(['right']); make(); hold(at(15), 8); expect(done).toEqual([]); hold(at(), 2);
  }
  // the stick likewise
  hold(pad('Xbox', 'standard', [1, 0, 0, 0])); expect(done.splice(0)).toEqual(['right']); input.host.signs('letters'); hold(pad('Xbox', 'standard', [1, 0, 0, 0]), 8); expect(done).toEqual([]);
});

test('the picture stands still while a car is unpacked: a short press stays one step, however long that takes', () => {
  const { done, hold, stall } = hands('garage'), right = pad('Xbox', 'standard', [0, 0, 0, 0], [15]), stick = pad('Xbox', 'standard', [1, 0, 0, 0]), none = pad('Xbox', 'standard', [0, 0, 0, 0]);
  for (const held of [right, stick]) {
    hold(none, 2); hold(held, 2); expect(done.splice(0)).toEqual(['right']); stall(0.8); stall(0.5); hold(held, 3); expect(done).toEqual([]); // the browser still says "held", because it has not come to telling the news
    hold(none, 3); hold(held); expect(done.splice(0)).toEqual(['right']); hold(held, 59); expect(done.length).toBeGreaterThanOrEqual(5); expect(done.length).toBeLessThanOrEqual(7); done.length = 0; // held for good it runs
  }
});

test('the same with the keys: what piled up meanwhile is not carried out afterwards', async () => {
  const { done, key } = hands('garage'); key('ArrowRight'); for (let i = 0; i < 12; i++) key('ArrowRight', true, 700 - i * 30); expect(done.splice(0)).toEqual(['right']);
  await Bun.sleep(120); for (let i = 0; i < 4; i++) key('ArrowRight', true, 2); expect(done.splice(0)).toEqual(['right']); // the computer repeats keys thirty times a second, the menus nine times
  key('ArrowRight'); key('ArrowRight'); expect(done).toEqual(['right', 'right']); // two presses are two steps, however quick
});

test('something with a button that is always down does not open the title page, a real press does; its owner hears about it at once', () => {
  const { done, hold } = hands('title'), at = (...down: number[]) => pad('Gear lever', '', [0, 0], down);
  hold(at(3), 200); expect(done).toEqual(['new here']); hold(at()); hold(at(5)); expect(done).toEqual(['new here', 'ok']);
});

test('a steering wheel nobody has shown to the game does not drive off by itself', () => {
  const { input, hold } = hands('drive'); hold(pad('T300RS Racing wheel', '', [0, 0, 1, 0, 0, 1, 0, 0]), 30);
  expect(input.host.view().state).toBe('new'); expect(input.host.view().go).toBe(0); expect(input.controls.throttle).toBe(0);
});

test('a quick tap of the horn between steps does exactly one trick in the shed', () => {
  const { input, key, let: up, hold, ui } = hands('drive'), step = (fun = true) => !!input.step(0, 1 / 120, fun).aero, at = (...down: number[]) => pad('Xbox', 'standard', [0, 0, 0, 0], down);
  hold(at(), 2); hold(at(5)); hold(at()); expect([step(), step()]).toEqual([true, false]);
  for (const code of ['KeyB', 'KeyL']) { key(code); up(code); expect([step(), step()]).toEqual([true, false]); }
  key('KeyB'); up('KeyB'); expect([step(false), step()]).toEqual([false, false]);
  Object.assign(ui.touch, { hornTap: true }); expect([step(), step()]).toEqual([true, false]);
  key('KeyB'); input.clear(); expect(step()).toBe(false);
});

test('the aero button: L or the left stick, for as long as it is held and only on the road; a press between two steps is not lost', () => {
  const { input, hold, key, let: go, ui } = hands('drive'), held = () => !!input.step(10, 1 / 120).aero, at = (...down: number[]) => pad('Xbox', 'standard', [0, 0, 0, 0], down);
  hold(at(), 2); expect(held()).toBe(false); hold(at(10), 20); expect([held(), held()]).toEqual([true, true]); hold(at(), 2); expect(held()).toBe(false); hold(at(10)); hold(at()); expect([held(), held()]).toEqual([true, false]);
  key('KeyL'); expect([held(), held()]).toEqual([true, true]); go('KeyL'); expect(held()).toBe(false); key('KeyL'); go('KeyL'); expect([held(), held()]).toEqual([true, false]);
  for (const page of ['garage', 'pause', 'photo', 'replay']) { ui.screen = page; hold(at(10), 3); hold(at(), 2); key('KeyL'); } ui.screen = 'drive'; expect(held()).toBe(false);
});

test('the pedal in the garage: the right trigger little by little, or R, and only an R that was pressed there', () => {
  const { input, done, hold, ui } = hands('garage'), at = (rt: number) => { const p = pad('Xbox', 'standard', [0, 0, 0, 0]); p.buttons[7] = { pressed: rt > 0.5, value: rt }; return p; };
  hold(at(0), 3); expect(input.foot).toBe(0); hold(at(0.4), 2); expect(input.foot).toBeCloseTo(0.4, 1); hold(at(1), 30); expect(input.foot).toBe(1); expect(done).toEqual([]); hold(at(0)); expect(input.foot).toBe(0);
  const key = (name: string, code: string) => (input as unknown as Record<string, (e: unknown) => void>)[name]!({ code, repeat: false, target: null, preventDefault() {} });
  key('keydown', 'KeyR'); expect(input.foot).toBe(1); key('keyup', 'KeyR'); expect(input.foot).toBe(0);
  ui.screen = 'drive'; key('keydown', 'KeyR'); ui.screen = 'garage'; expect(input.foot).toBe(0);
});

/** a sorted controller: what its right stick says */
const right = (x: number, y = 0, down: number[] = []) => pad('Xbox', 'standard', [0.004, 0, x, y], down);
/** in the hands of somebody who drives with it, and has not touched that stick yet */
function driver() { const all = hands('drive'); all.hold(right(0.004), 60); all.hold(right(0.004, 0, [0])); all.hold(right(0.004)); return all; }

test('the right stick looks aside: nothing while it only drifts, as far as it is pushed, and back when it is let go', () => {
  const { input, hold } = driver(), at = (x: number, y = 0, frames = 1) => { hold(right(x, y), frames); return input.lookAside; };
  expect(at(0.004)).toBe(0); expect(at(0.15, 0, 600)).toBe(0); expect(at(-0.15, 0, 600)).toBe(0);
  expect(at(0.5)).toBeGreaterThan(0.2); expect(at(0.5)).toBeLessThan(0.6); expect(at(0.7)).toBeGreaterThan(at(0.5)); expect(at(1)).toBe(1); expect(at(-1)).toBe(-1); expect(at(-0.5)).toBe(-at(0.5));
  expect(at(0.004)).toBe(0); expect(at(0.004, 1, 30)).toBe(0); expect(at(0.004, -1, 30)).toBe(0); // up and down: nothing
  expect(at(1, 0, 60 * 20)).toBe(1); expect(at(0)).toBe(0); // held for as long as anybody likes
  hold(right(1, 0, [4])); expect(input.lookBack).toBe(true); expect(input.lookAside).toBe(1); hold(right(0.004, 0, [4])); expect(input.lookBack).toBe(true); expect(input.lookAside).toBe(0);
  expect(input.step(10, 1 / 120)).toMatchObject({ steer: 0, throttle: 0, brake: 0, handbrake: 0 });
});

test('keys, a lost controller and one that was shown to the game look straight ahead', () => {
  const { input, done, hold, key, let: go } = driver(); hold(right(1)); expect(input.lookAside).toBe(1);
  key('KeyW'); expect(input.lookAside).toBe(0); go('KeyW'); hold(right(1), 30); expect(input.lookAside).toBe(0);
  hold(right(1, 0, [0])); expect(input.lookAside).toBe(1); hold(null); expect(done).toContain('gone'); expect(input.lookAside).toBe(0);
  const own = hands('drive'); own.kept.set('foc.v1.pads', '{"Xbox":{"taught":{"hand":{"button":0}}}}');
  const book = new PadBook({ getItem: k => own.kept.get(k) ?? null, setItem() {} }); (own.input as unknown as { book: PadBook }).book = book;
  own.hold(right(0.004), 60); own.hold(right(0.004, 0, [0])); own.hold(right(1), 5); expect(own.input.lookAside).toBe(0);
  const wheel = hands('drive'); wheel.hold(pad('T300RS Racing wheel', '', [0, 0, 1, 1, 0, 1, 0, 0]), 60); wheel.hold(pad('T300RS Racing wheel', '', [0, 0, 1, 1, 0, 1, 0, 0], [0]), 5); expect(wheel.input.lookAside).toBe(0);
});

const using = (input: GameInput) => (input as unknown as { device: string }).device;
test('the right stick alone takes over from the keys, as the left one does; a pedal in its place does not', () => {
  const { input, hold, key, let: go } = hands('drive'); hold(right(0.004), 60); key('KeyC'); go('KeyC'); hold(right(0.004), 60); expect(using(input)).toBe('keyboard');
  hold(right(0.12), 60); expect(using(input)).toBe('keyboard'); hold(right(1)); expect(using(input)).toBe('gamepad'); expect(input.lookAside).toBe(1); hold(right(0.004)); expect(input.lookAside).toBe(0);
  for (const end of [-1, 1]) { const other = hands('drive'); other.hold(right(end), 60); other.key('KeyC'); other.let('KeyC'); for (let i = 0; i <= 20; i++) other.hold(right(end * (1 - i / 10))); expect(using(other.input)).toBe('keyboard'); }
});

test('the very first push counts, however quick, on a controller that says exactly 0 until it is touched', () => {
  for (const way of [-1, 1]) {
    const { input, hold } = hands('drive'), at = (x: number, frames = 1) => { hold(pad('Xbox', 'standard', [0, 0, x, 0]), frames); return input.lookAside; };
    hold(pad('Xbox', 'standard', [0, 0, 0, 0]), 120); hold(pad('Xbox', 'standard', [0, 0, 0, 0], [0])); expect(at(0)).toBe(0);
    expect(at(way)).toBe(way); expect(at(way, 60 * 3)).toBe(way); expect(at(-way)).toBe(-way); expect(at(0)).toBe(0); at(0, 60 * 6); expect(at(way, 60 * 20)).toBe(way);
  }
});

test('a pedal where the right stick should be never leaves the view turned', () => {
  for (const end of [-1, 1]) {
    const { input, hold } = hands('drive'), at = (x: number, frames = 1) => { hold(right(x), frames); return input.lookAside; };
    hold(right(end), 60); hold(right(end, 0, [0])); expect(at(end, 60)).toBe(0); // rests at its end from the beginning
    for (let i = 0; i <= 20; i++) expect(at(end * (1 - i / 10))).toBe(0); expect(at(end, 60)).toBe(0); // pressed all the way and let go
    const late = hands('drive'); late.hold(right(0), 600); late.hold(right(0, 0, [0])); late.hold(right(0)); // says nothing until it is touched, then where it is
    late.hold(right(end * 0.93)); late.hold(right(end), 60 * 4); expect(late.input.lookAside).toBe(0); late.hold(right(end), 60 * 60); expect(late.input.lookAside).toBe(0); // for all the game knows that was a thumb: four seconds
    at(0, 60); at(end, 60 * 6); expect(input.lookAside).toBe(0); // held half-way for a second, by chance: the view comes back by itself
  }
});

test('the photograph is still turned by the right stick as before, up and down as well', () => {
  const { ui, orbit, hold } = driver(); ui.screen = 'photo'; hold(right(1, 0)); hold(right(0.004, 1)); hold(right(1, 0, [11]));
  expect(orbit.map(by => by.map(v => +(v * 60).toFixed(6) + 0))).toEqual([[-1.8, 0, 0, 0, 0], [0, -1, 0, 0, 0], [0, 0, 0, 0, 1]]);
});

test('Escape skips without backing out of the map and a held key cannot skip twice', () => {
  const { done, key, opening } = hands('privateer');
  opening(() => { done.push('skip'); opening(); });
  key('Enter', true); key('Escape'); key('Escape', true);
  expect(done.splice(0)).toEqual(['skip']);
  key('Escape'); expect(done).toEqual(['back']);
});

test('a held button starts the opening once and the arrow that skips it never moves the map', () => {
  const { done, hold, opening } = hands('privateer'), at = (...down: number[]) => pad('Xbox', 'standard', [0,0,0,0], down);
  const skip = () => done.push('skip');
  hold(at()); hold(at(0)); opening(skip); hold(at(0), 15);
  expect(done.splice(0)).toEqual(['ok']);
  hold(at(0,13)); opening(); hold(at(13), 90);
  expect(done.splice(0)).toEqual(['skip']);
  hold(at()); hold(at(13));
  expect(done).toEqual(['down']);
});

test('L switches the rear wheels, J and K point them, only B does the trick', () => {
  const { input, key, let: up, ui } = hands('drive'), step = () => input.step(0, 1 / 120, true);
  input.newRun(true);
  expect(step().rear).toBeUndefined();
  key('KeyL'); expect(step()).toMatchObject({ aero: false, rear: 0 });
  key('KeyL', true); expect(step().rear).toBe(0); up('KeyL');
  key('KeyJ'); expect(step().rear).toBe(-1); up('KeyJ');
  key('KeyK'); expect(step().rear).toBe(1); up('KeyK');
  key('KeyB'); up('KeyB'); expect(step()).toMatchObject({ aero: true, rear: 0 }); expect(step().aero).toBeFalse();
  key('KeyL'); up('KeyL'); expect(step().rear).toBeUndefined();
  key('KeyB'); up('KeyB'); expect(step().rear).toBeUndefined();
  Object.assign(ui.touch, { rearTap: true }); expect(step().rear).toBe(0); expect(step().rear).toBe(0);
  input.clear(); expect(step().rear).toBe(0); input.newRun(); expect(step().rear).toBeUndefined();
  key('KeyL'); expect(input.step(0, 1 / 120, true).aero).toBeTrue(); up('KeyL');
});

test('the other thumb looks round until one click, then steers without moving the camera', () => {
  const { input, hold } = driver(), step = () => input.step(0, 1 / 120, true);
  input.newRun(true);
  hold(right(.66)); const by = input.lookAside; expect(by).toBeGreaterThan(.36);
  hold(right(.66, 0, [10])); expect(step()).toMatchObject({ aero: false, rear: by }); expect(input.lookAside).toBe(0);
  hold(right(1, 0, [10]), 12); expect(step().rear).toBe(1); expect(input.lookAside).toBe(0);
  hold(right(-1)); expect(step().rear).toBe(-1);
  hold(right(-.15)); expect(step().rear).toBe(0);
  hold(right(.01, 0, [5])); expect(step()).toMatchObject({ aero: true, rear: 0 });
  hold(right(.01)); step();
  hold(right(1, 0, [10])); expect(step().rear).toBeUndefined(); expect(input.lookAside).toBe(1);
});

for (const end of [-1, 1]) test(`a pedal resting at ${end} leaves the rear wheels on automatic until the stick has rested in the middle`, () => {
  const { input, hold } = hands('drive'), step = () => input.step(0, 1 / 60, true);
  input.newRun(true);
  hold(right(end), 60); hold(right(end, 0, [10])); expect(step().rear).toBe(0);
  hold(right(0), 12); hold(right(end), 60); expect(step().rear).toBe(0);
  hold(right(0), 16); hold(right(end)); expect(step().rear).toBe(end);
  hold(null); input.newRun(true); hold(right(end)); hold(right(end, 0, [10])); expect(step().rear).toBe(0);
});

test('the camera gives up after four seconds but a truck holds rear lock for five', () => {
  const { input, hold } = hands('drive'), step = () => input.step(0, 1 / 60, true);
  input.newRun(true);
  hold(right(0), 60); hold(right(0, 0, [0])); hold(right(0));
  hold(right(1, 0, [10])); expect(step().rear).toBe(1);
  hold(right(1), 5 * 60); expect(step().rear).toBe(1);
  hold(right(1, 0, [10])); expect(step().rear).toBeUndefined(); expect(input.lookAside).toBe(0);
});

test('either horn button stays down while the right stick steers the back of a jet truck', () => {
  const { input, hold } = driver(), step = () => input.step(0, 1 / 120, true);
  input.newRun(true);
  hold(right(0, 0, [10])); expect(step().rear).toBe(0);
  for (const button of [5, 11]) {
    const pressed = right(-1, 0, [button]);
    hold(pressed); expect(step()).toMatchObject({ aero: true, rear: -1 });
    hold(pressed, 22); expect(step()).toMatchObject({ aero: true, rear: -1 });
    hold(right(0)); expect(step()).toMatchObject({ aero: false, rear: 0 });
    hold(pressed); hold(right(0));
    expect(step().aero).toBeTrue(); expect(step().aero).toBeFalse();
  }
});

test('hold the touch camera to look behind and let it go to face the truck again', () => {
  const { input, hold, ui } = hands('drive');
  Object.assign(ui.touch, { active: true, lookBack: true }); hold(null);
  expect(input.lookBack).toBeTrue();
  Object.assign(ui.touch, { lookBack: false });
  expect(input.lookBack).toBeFalse();
});
