import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, put } from '../ui/page.ts';
import { GameInput } from '../../src/game/input.ts';
import { PadBook } from '../../src/game/pads.ts';
import type { GameUI } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);
const pad = (id: string, mapping: string, axes: number[], down: number[] = []) => ({ id, index: 0, connected: true, mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: Number(down.includes(i)) })) });

function hands(screen: string) {
  const done: string[] = [], ui = { screen, typing: false, touch: { active: false }, nav: (way: string) => done.push(way), setDevice() {} }, kept = new Map<string, string>();
  const heard: Record<string, (e: unknown) => void> = {}; let held: unknown = null, now = 0; put({ navigator: { getGamepads: () => [held] }, addEventListener: (name: string, f: (e: unknown) => void) => { heard[name] ??= f; } });
  const input = new GameInput(ui as unknown as GameUI, { camera() {}, reset() {}, hud() {}, photo() {}, fullscreen() {}, disconnected: () => done.push('gone'), wake: () => done.push('wake'), stranger: () => done.push('new here'), skipIntro: () => false, photoOrbit() {} }, new PadBook({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); } }));
  return { input, done, kept, ui, hold(p: unknown, frames = 1) { held = p; for (let i = 0; i < frames; i++) input.poll(now += 1 / 60, 1 / 60, true); },
    /** the picture stands still for so long; at most a tenth of a second of it is counted as time */ stall(seconds: number) { input.poll(now += seconds, Math.min(seconds, 0.1), true); },
    key(code: string, repeat = false, late = 0) { heard.keydown!({ code, key: code, repeat, timeStamp: performance.now() - late, preventDefault() {} }); }, let(code: string) { heard.keyup!({ code }); } };
}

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
