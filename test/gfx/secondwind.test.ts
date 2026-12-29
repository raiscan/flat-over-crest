import { expect, test } from 'bun:test';
import { CO_DRIVERS } from '../../src/contracts';
import { vehicleState } from '../../src/game/pose';
import { add, rotate } from '../../src/gfx/mat';
import { actOf, type Moment } from '../../src/gfx/shed';
import { SHIN } from '../../src/gfx/shed/crew';
import { FOLDS } from '../../src/shared/secondwind';

test('every reader fits, and the shoes meet the cranks even standing on the pedals', () => {
  const bike = actOf('secondwind')!, car = vehicleState();
  const pose = (name: string) => bike.pose(name, [0, 0, 0, 1], [0, 0, 0])!;
  car.speed = 36; car.throttle = 1;
  const m: Moment = { car, dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, parked: false, inside: false, pillion: true };
  for (const mate of CO_DRIVERS) for (const climbing of [false, true]) for (let i = 0; i < 24; i++) {
    m.mate = mate; car.shed = [i / 24, 0, i / 12, i > 12 ? .4 : 0]; car.quat = climbing ? [.18, 0, 0, Math.sqrt(1 - .18 ** 2)] : [0, 0, 0, 1];
    bike.update(m);
    const a = pose('crew_rider_head').at, b = pose('crew_mate_head').at;
    expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan(.34);
    expect(pose('notes').at[2]).toBeLessThan(-1);
    const crank = pose('cranks');
    for (const s of [-1, 1]) {
      const side = s < 0 ? '_L' : '_R', shin = pose('crew_rider_shin' + side), shoe = pose('crew_rider_boot' + side), pedal = pose('pedal' + side);
      const pin = add(crank.at, rotate(crank.q, [s * .155, -s * .16, 0])), foot = add(shin.at, rotate(shin.q, [0, -SHIN, 0]));
      for (let j = 0; j < 3; j++) { expect(pin[j]).toBeCloseTo(pedal.at[j], 5); expect(foot[j]).toBeCloseTo(shoe.at[j], 5); }
      expect(shoe.at[1]).toBeCloseTo(pin[1] + .012, 5); expect(shoe.at[2]).toBeCloseTo(pin[2] + .068, 5);
    }
    expect(Array.from({ length: FOLDS + 1 }, (_, i) => pose('bag' + i)).filter(Boolean).length).toBe(1);
  }
});

test('at the top the cranks stop even if the rider was in mid stroke', () => {
  const bike = actOf('secondwind')!, car = vehicleState();
  const m: Moment = { car, dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, parked: false, inside: false, hill: 'sand' };
  const turn = () => { bike.update(m); return bike.pose('cranks', [0, 0, 0, 1], [0, 0, 0])!.q[0]; };
  car.shed = [.64, 0, 1, .7];
  expect(Math.abs(turn())).toBeCloseTo(1);
  car.shed[1] = -.01;
  expect(turn()).toBe(0);
});

test('a full cushion trembles on the way up and lies still once the ride is over', () => {
  const bike = actOf('secondwind')!, car = vehicleState();
  const m: Moment = { car, dt: 1 / 60, events: [], push: [0, 0, 0], time: .1, parked: false, inside: false, hill: 'sand' };
  const tilt = () => { bike.update(m); return bike.pose('upper', [0, 0, 0, 1], [0, 0, 0])!.q[2]; };
  car.shed = [1, 0, 1, 0];
  expect(Math.abs(tilt())).toBeGreaterThan(.001);
  car.shed[1] = -.01;
  expect(tilt()).toBeCloseTo(0, 12);
});
