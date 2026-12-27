import { expect, test } from 'bun:test';
import { SHED } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { proper } from '../../src/net/proper.ts';
import { readPose, Signal, writePose } from '../../src/net/wire.ts';
import { TRICK } from '../../src/shared/shed.ts';

test('every machine can sit down at the table, change seats and do its trick', () => {
  for (const car of SHED) {
    const entry = { car, livery: { primary: '#fff', secondary: '#000', accent: '#f00', number: 7, wrap: 'none' }, metal: 0, tyres: 'team', horn: 'own' };
    expect(proper({ t: 'hello', key: 'chair', entry })).toBe(true);
    expect(proper({ t: 'entry', entry })).toBe(true);
    expect(proper({ t: 'event', race: 1, event: { type: 'trick', what: TRICK[car].event, size: 1, pos: [0, 0, -1] } })).toBe(true);
  }
  const a = vehicleState(), b = vehicleState(), head = { at: 350, race: 1, signals: Signal.Horn, jump: 0 };
  a.shed = [.125, 1, 2, -3]; const packet = writePose(head, a); a.shed[0] = 1;
  expect(readPose(packet, head, b)).toBe(true); expect(b.shed).toEqual([.125, 1, 2, -3]);
});
