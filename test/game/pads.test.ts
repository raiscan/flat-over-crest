import { expect, test } from 'bun:test';
import { BACK, BLADE, DOWN, GEAR_DOWN, HAND, HORN, LEFT, LOOK, making, MENU, nameOf, OK, type OwnPad, PadBook, type PadState, padState, readPad, RIGHT, ROAD, signsOf, Teacher, TILT, UP } from '../../src/game/pads.ts';
import { PAD_MOVES, type PadMove } from '../../src/ui/types.ts';

const pad = (axes: number[], down: number[] = [], over: { id?: string; standard?: boolean; keys?: number } = {}) => ({
  id: over.id ?? 'pad', mapping: over.standard ? 'standard' : '', axes, buttons: Array.from({ length: over.keys ?? (over.standard ? 17 : 11) }, (_, i) => ({ pressed: down.includes(i), value: Number(down.includes(i)) })),
}) as unknown as Gamepad;

test('reads raw Linux Xbox axes, buttons and menu stick hysteresis', () => {
  const state = padState();
  expect(readPad(pad([0, 0]), state)).toBe(false);
  expect(readPad(pad([0, 0, -1, 0, 0, -1, 0, 0]), state)).toBe(true);
  expect(state).toMatchObject({ buttons: 0, lt: 0, rt: 0, rested: true, way: 0 });
  readPad(pad([0.65, 0, -1, 0, 0, 0.65, -1, 0], [7]), state);
  expect(state.rt).toBeCloseTo(0.825); expect(state.lt).toBe(0); expect(state.buttons).toBe(MENU | LEFT);
  const way = state.way; expect(way).toBe(RIGHT);
  readPad(pad([0.47, 0, -1, 0, 0, -1, 0, 0]), state); expect(state.way).toBe(way);
  readPad(pad([0.38, 0, -1, 0, 0, -1, 0, 0]), state); expect(state.way).toBe(0);
});

test('reads standard Xbox triggers as analog pedals', () => {
  const state = padState(), input = pad([0, 0, 0.31, 0.25], [], { standard: true });
  Object.assign(input.buttons[6], { value: 0.39 }); Object.assign(input.buttons[7], { value: 0.76 });
  readPad(input, state); expect(state).toMatchObject({ lt: 0.39, rt: 0.76, rx: 0.31, ry: 0.25 });
});

test('Firefox on Linux by radio: the triggers are two more axes, and the right stick is no pedal', () => {
  const state = padState(), of = (axes: number[], x = 0.5, y = 0.5) => { const p = pad(axes, [], { standard: true, id: '045e-0b13-Xbox Wireless Controller' }); Object.assign(p.buttons[6], { value: x, pressed: x > 0.1 }); Object.assign(p.buttons[7], { value: y, pressed: y > 0.1 }); readPad(p, state); return state; };
  // before anything has moved, everything says 0
  expect(of([0, 0, 0, 0, 0, 0, 0, 0], 0, 0)).toMatchObject({ lt: 0, rt: 0, rx: 0, ry: 0, buttons: 0 });
  expect(of([0, 0, 0, 0, 0, 0, 1, 0], 0, 0)).toMatchObject({ lt: 0, rt: 1, rx: 0, ry: 0 });
  expect(of([0, 0, 0, 0, 0, 0, -1, 0.5], 0, 0)).toMatchObject({ lt: 0.75, rt: 0 });
  expect(of([0, 0, 0, 0, 0, 0, -1, -1], 1, 0.5)).toMatchObject({ lt: 0, rt: 0, rx: 1, ry: 0, buttons: 0 });
  expect(of([0, 0, 0, 0, 0, 0, -1, -1])).toMatchObject({ lt: 0, rt: 0, rx: 0, ry: 0 });
});

test('a PlayStation controller, sorted or not, does the same with the same buttons', () => {
  const id = 'DualSense Wireless Controller', sorted = padState(), round = padState(), pair = padState();
  readPad(pad([0, 0, 0, 0], [0, 12], { standard: true, id }), sorted);
  readPad(pad([0, 0, 0, -1, -1, 0, 0, 0, 0, -1], [1], { id, keys: 14 }), round);
  readPad(pad([0, 0, -1, 0, 0, -1, 0, -1], [0], { id, keys: 13 }), pair);
  for (const s of [sorted, round, pair]) expect(s.buttons).toBe(OK | HAND | UP);
  // square is a gear down and circle leads back, wherever the browser keeps them; the middle of a cross that goes round lies beyond 1
  readPad(pad([0, 0, 0, -1, 1, 0, 0, 0, 0, 1.28], [0], { id, keys: 14 }), round); expect(round.buttons).toBe(GEAR_DOWN); expect(round).toMatchObject({ rt: 1, lt: 0 });
  readPad(pad([0, 0, 1, 0, 0, -1, 0, 0], [3], { id, keys: 13 }), pair); expect(pair.buttons).toBe(GEAR_DOWN); expect(pair).toMatchObject({ lt: 1, rt: 0 });
  const ways = [UP, UP | RIGHT, RIGHT, RIGHT | DOWN, DOWN, DOWN | LEFT, LEFT, LEFT | UP];
  ways.forEach((way, i) => { readPad(pad([0, 0, 0, -1, -1, 0, 0, 0, 0, i / 3.5 - 1], [], { id, keys: 14 }), round); expect(round.buttons).toBe(way); });
  // before the first touch some browsers say 0 everywhere: that is neither a pedal half-way down nor a direction
  const fresh = padState(); readPad(pad(Array(10).fill(0), [], { id, keys: 14 }), fresh); expect(fresh).toMatchObject({ buttons: 0, lt: 0, rt: 0 });
});

test('the button under the left stick, wherever a browser keeps it, and the one under the right stick still hoots', () => {
  const rest = { pair: [0, 0, -1, 0, 0, -1, 0, 0], round: [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.28] }, id = 'DualSense Wireless Controller', of = (left: number, right: number, axes: number[], over: Parameters<typeof pad>[2]) => [left, right].map(b => { const state = padState(); readPad(pad(axes, [b], over), state); return state.buttons; });
  for (const seen of [of(10, 11, [0, 0, 0, 0], { standard: true }), of(9, 10, rest.pair, {}), of(13, 14, rest.pair, { keys: 15 }), of(10, 11, rest.round, { id, keys: 14 }), of(11, 12, rest.pair, { id, keys: 13 })]) expect(seen).toEqual([BLADE, HORN | TILT]);
});

test('what stands on the buttons, and a name without its numbers', () => {
  const known: [string, string, string][] = [
    ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'shapes', 'DualSense Wireless Controller'], ['054c-0ce6-DualSense Wireless Controller', 'shapes', 'DualSense Wireless Controller'], ['054c-0df2-Wireless Controller', 'shapes', 'Wireless Controller'],
    ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'older', 'Wireless Controller'], ['045e-0b13-Xbox Wireless Controller', 'letters', 'Xbox Wireless Controller'], ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'letters', 'Xbox 360 Controller'], ['xinput', 'letters', 'xinput'],
    ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'turned', 'Pro Controller'], ['G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)', 'plain', 'G29 Driving Force Racing Wheel'], ['', 'letters', 'Controller'],
  ];
  for (const [id, signs, name] of known) { expect(signsOf(id)).toBe(signs as never); expect(nameOf(id)).toBe(name); }
});

/** somebody who does as the lesson says: hands off, push or press for a third of a second, let go */
function teach(rest: number[], keys: number, moves: Partial<Record<PadMove, { axis?: number; to?: number; button?: number; slow?: number }>>, setup?: (axes: number[], buttons: { pressed: boolean; value: number }[], t: number) => void) {
  const teacher = new Teacher('some wheel'.replace('wheel', 'thing')), taken: string[] = []; let t = 0, last: PadMove | null = null, since = 0;
  for (let n = 0; n < 60 * 90 && teacher.asks; n++, t += 1 / 60) {
    const move = teacher.asks; if (move !== last) { last = move; since = t; }
    const now = t - since, it = moves[move], axes = [...rest], buttons = Array.from({ length: keys }, () => ({ pressed: false, value: 0 }));
    if (!it) { teacher.skip(); continue; }
    const on = now > 0.5 && now < 0.85 + (it.slow ?? 0) * 2 ? Math.min(1, (now - 0.5) / (it.slow ?? 0.03), (0.85 + (it.slow ?? 0) * 2 - now) / (it.slow ?? 0.03)) : 0;
    if (it.axis !== undefined) axes[it.axis] = Math.abs(rest[it.axis]!) > 1.05 ? on > 0.5 ? it.to! : rest[it.axis]! : rest[it.axis]! + (it.to! - rest[it.axis]!) * on;
    if (it.button !== undefined) buttons[it.button] = { pressed: on > 0.5, value: Number(on > 0.5) };
    setup?.(axes, buttons, t); teacher.look({ axes, buttons }, t); if (teacher.taken) { taken.push(`${move}: ${teacher.taken}`); teacher.skip(); }
  }
  return { teacher, taken };
}

test('a steering wheel: pedals that rest at the far end, a cross that is one axis, a wheel that turns slowly', () => {
  const wheel = { left: { axis: 0, to: -0.6, slow: 0.8 }, right: { axis: 0, to: 0.62, slow: 0.8 }, go: { axis: 2, to: -1, slow: 0.2 }, brake: { axis: 5, to: -0.9, slow: 0.2 }, hand: { button: 0 }, back: { button: 1 }, up: { axis: 9, to: -1 }, down: { axis: 9, to: 0.143 }, gearUp: { button: 4 }, gearDown: { button: 5 }, horn: { button: 23 }, look: { button: 2 }, camera: { button: 3 }, road: { button: 6 }, menu: { button: 9 } };
  const { teacher, taken } = teach([0.01, 0, 1, 0, 0, 1, 0, 0, 0, 1.286], 25, wheel);
  expect(teacher.asks).toBeNull(); expect(taken).toEqual([]); expect(Object.keys(teacher.taught)).toEqual([...PAD_MOVES]); expect(teacher.wheel).toBe(true);
  const own: OwnPad = { taught: teacher.taught, wheel: true }, state = padState(), at = (axes: number[], down: number[] = []) => { readPad(pad(axes, down, { keys: 25 }), state, own); return state; };
  expect(at([0.01, 0, 1, 0, 0, 1, 0, 0, 0, 1.286])).toMatchObject({ buttons: 0, lt: 0, rt: 0 }); expect(Math.abs(state.x)).toBeLessThan(0.03);
  expect(at([-0.3, 0, 0, 0, 0, 1, 0, 0, 0, 1.286]).x).toBeCloseTo(-0.5, 1); expect(state.rt).toBeCloseTo(0.5, 1); expect(state.lt).toBe(0);
  expect(at([0.9, 0, -1, 0, 0, -1, 0, 0, 0, 1.286])).toMatchObject({ x: 1, rt: 1, lt: 1 });
  at([0, 0, 1, 0, 0, 1, 0, 0, 0, -1], [0, 23]); expect(state.buttons & (OK | HAND | HORN)).toBe(OK | HAND | HORN); expect(state.way).toBe(UP); expect(making(state, 'up')).toBe(true); expect(making(state, 'down')).toBe(false);
  at([0, 0, 1, 0, 0, 1, 0, 0, 0, 0.143], [6]); expect(state.way).toBe(DOWN); expect(state.buttons).toBe(ROAD);
});

test('a controller that a browser mixes up can be shown to the game: pedals that say 0 until they move, buttons that are never up', () => {
  const stuck = (_: number[], b: { pressed: boolean; value: number }[]) => { b[6] = { pressed: true, value: 0.5 }; b[7] = { pressed: true, value: 0.5 }; };
  let touched = false; const first = (axes: number[], b: { pressed: boolean; value: number }[]) => { stuck(axes, b); if (axes[6]! > -1 && !touched) touched = true; if (!touched) axes[6] = 0; };
  const { teacher } = teach([0, 0, 0, 0, 0, 0, -1, -1], 17, { left: { axis: 0, to: -0.8 }, right: { axis: 0, to: 1 }, go: { axis: 6, to: 1, slow: 0.1 }, brake: { axis: 7, to: 1, slow: 0.1 }, hand: { button: 0 }, back: { button: 1 }, up: { axis: 1, to: -1 }, down: { axis: 1, to: 1 }, menu: { button: 9 } }, first);
  expect(teacher.wheel).toBe(false); expect(teacher.taught.left).toEqual({ axis: 0, rest: 0, far: -1 }); expect(teacher.taught.go).toEqual({ axis: 6, rest: -1, far: 1 }); expect(teacher.taught.brake).toEqual({ axis: 7, rest: -1, far: 1 });
  expect(teacher.taught.horn).toBeUndefined(); expect(teacher.taught.menu).toEqual({ button: 9 });
});

test('pedals and crosses that show only when they are let go where they rest; triggers that are buttons can be pulled a little', () => {
  let seen = 0; const quiet = (axes: number[]) => { for (const i of [2, 3]) if (axes[i]! < -0.99 && !(seen & 1 << i)) axes[i] = 0; else seen |= 1 << i; }; // the first word comes when the pedal is on its way
  const { teacher } = teach([0, 0, -1, 0], 17, { left: { axis: 0, to: -1 }, right: { axis: 0, to: 1 }, go: { axis: 2, to: 1, slow: 0.03 }, brake: { button: 6 }, hand: { button: 0 } }, quiet);
  expect(teacher.taught.go).toEqual({ axis: 2, rest: -1, far: 1 });
  const state = padState(), p = pad([0, 0, -1, 0], [], { keys: 17 }); Object.assign(p.buttons[6]!, { pressed: true, value: 0.3 }); readPad(p, state, { taught: teacher.taught }); expect(state).toMatchObject({ lt: 0.3, rt: 0, buttons: 0 });
  let t = 0; const late = new Teacher('x'), hands = (axes: number[], seconds: number) => { for (const end = t + seconds; t < end; t += 1 / 60) late.look({ axes, buttons: [] }, t); };
  while (late.asks !== 'up') late.skip(); hands([0, 0], 0.5); hands([0, -1], 0.4); expect(late.heard).toBe(true); hands([0, 1.286], 0.4); expect(late.taught.up).toEqual({ axis: 1, rest: 1.286, far: -1, spot: true });
  hands([0, 0.143], 0.4); hands([0, 1.286], 0.4); expect(late.taught.down).toEqual({ axis: 1, rest: 1.286, far: 0.143, spot: true });
  const slow = new Teacher('x'); slow.skip(); slow.skip(); t = 0; const foot = (v: number, seconds: number) => { for (const end = t + seconds; t < end; t += 1 / 60) slow.look({ axes: [0, v], buttons: [] }, t); };
  foot(0, 0.5); foot(-0.4, 0.02); foot(0.5, 0.3); foot(1, 0.3); expect(slow.heard).toBe(true); foot(-0.2, 0.05); foot(-1, 0.5); expect(slow.taught.go).toEqual({ axis: 1, rest: -1, far: 1 });
});

test('nothing can mean two things at once, except on the road and in the menus', () => {
  const { teacher, taken } = teach([0, 0], 8, { left: { axis: 0, to: -1 }, right: { axis: 0, to: -1 }, go: { button: 3 }, brake: { button: 3 }, hand: { button: 0 }, back: { button: 1 }, gearUp: { button: 1 }, gearDown: { button: 0 }, horn: { button: 1 } });
  expect(taken).toEqual(['right: left', 'brake: go', 'gearDown: hand', 'horn: gearUp']); expect(teacher.taught.gearUp).toEqual({ button: 1 }); expect(teacher.taught.back).toEqual({ button: 1 });
});

test('the book of controllers survives a full, a broken and an old store', () => {
  const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }, book = new PadBook(store);
  expect(book.of('a')).toBeUndefined(); book.change('a', { signs: 'shapes' }); book.change('a', { taught: { hand: { button: 2 }, go: { axis: 4, rest: 1, far: -1 } }, wheel: true, signs: undefined });
  expect(new PadBook(store).of('a')).toEqual({ taught: { hand: { button: 2 }, go: { axis: 4, rest: 1, far: -1 } }, wheel: true });
  book.change('a', null); expect(new PadBook(store).of('a')).toBeUndefined();
  kept.set('foc.v1.pads', '{"a":{"signs":"runes","wheel":1,"taught":{"hand":{"button":-3},"go":{"axis":2,"rest":null,"far":1},"fly":{"button":1},"horn":{"button":5}}},"b":7,"__proto__":{"wheel":true}}');
  const old = new PadBook(store); expect(old.of('a')).toEqual({ taught: { horn: { button: 5 } } }); expect(old.of('b')).toEqual({}); expect(old.of('toString')).toBeUndefined();
  for (const text of ['', 'null', '[', '"x"']) { kept.set('foc.v1.pads', text); expect(new PadBook(store).of('a')).toBeUndefined(); }
  const full = new PadBook({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); } }); full.change('a', { wheel: true }); expect(full.of('a')).toEqual({ wheel: true });
});
