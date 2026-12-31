import { expect, test } from 'bun:test';
import { SHED } from '../../src/contracts.ts';
import { actOf } from '../../src/gfx/shed/index.ts';
import { RunTape, vehicleState } from '../../src/game/pose.ts';
import { properFromGuest } from '../../src/net/proper.ts';
import { readPose, Signal, writePose } from '../../src/net/wire.ts';
import { TRICK } from '../../src/shared/shed.ts';

test('every machine can sit down at the table, change seats and do its trick', () => {
  for (const car of SHED) {
    const entry = { car, livery: { primary: '#fff', secondary: '#000', accent: '#f00', number: 7, wrap: 'none' }, metal: 0, tyres: 'team', horn: 'own' };
    expect(properFromGuest({ t: 'hello', key: 'chair', build: '', name: 0, entry })).toBe(true);
    expect(properFromGuest({ t: 'entry', entry })).toBe(true);
    expect(properFromGuest({ t: 'event', race: 1, event: { type: 'trick', what: TRICK[car].event, size: 1, pos: [0, 0, -1] } })).toBe(true);
  }
  const a = vehicleState(), b = vehicleState(), head = { at: 350, race: 1, signals: Signal.Horn, jump: 0, no: 0 };
  a.shed = [.125, 1, 2, -3]; const packet = writePose(head, a); a.shed[0] = 1;
  expect(readPose(packet, head, b)).toBe(true); expect(b.shed).toEqual([.125, 1, 2, -3]);
});

test('no number the other computer may send stops the picture here', () => {
  for (const id of SHED) for (const shed of [[-1, -3, -7, -2], [1e9, 1e9, 1e9, 1e9], [0, 7.3, 1e9, 0], undefined]) {
    const a = vehicleState(), car = vehicleState(); a.shed = shed as typeof a.shed;
    expect(readPose(writePose({ at: 1, race: 1, signals: 0, jump: 0, no: 0 }, a), { at: 0, race: 0, signals: 0, jump: 0, no: 0 }, car)).toBe(true);
    actOf(id)!.update({ car, dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, inside: false, parked: false });
  }
});

test('a body goes across the table by its short name. The tape and the line carry the beam and the rear steering', () => {
  const accepts = (car: string, body: unknown) => properFromGuest({ t: 'entry', entry: { car, livery: { primary: '#fff', secondary: '#000', accent: '#f00', number: 7, wrap: 'none', body }, metal: 0, tyres: 'team', horn: 'own' } });
  for (const name of ['hedge', 'fromtomorrow', undefined]) expect(accepts('sixpence', name)).toBeTrue();
  for (const bad of [true, {}, [], 'a'.repeat(25), 'body.png', 'a/b', '']) expect(accepts('stilts', bad)).toBeFalse();
  expect(accepts('tarn', 'overbite')).toBeFalse();
  const tape = new RunTape(), a = vehicleState(), out = vehicleState(), head = { at: 3, race: 1, signals: 0, jump: 0, no: 0 };
  a.shed = [0, .5, .25, -.25]; a.wheels[2].steer = -.125; a.wheels[2].travel = .25; a.wheels[2].load = 10874; tape.push(a, 0);
  expect(readPose(writePose(head, a), head, out)).toBeTrue();
  expect(out.shed).toEqual(a.shed); expect(out.wheels[2].steer).toBe(-.125); expect(out.wheels[2].travel).toBe(.25); expect(out.wheels[2].load).toBe(10874);
  a.shed[2] = 0; a.wheels[2].steer = 0; tape.push(a, 1);
  tape.sample(.5, out); expect(out.wheels[2].steer).toBe(-.0625); expect(out.shed?.[2]).toBe(.125);
});
