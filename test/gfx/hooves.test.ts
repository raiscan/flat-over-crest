import { expect, test } from 'bun:test';
import type { CoDriverId, Vec3 } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { angles, LOWER, offset, SHIN, turn } from '../../src/gfx/shed/crew.ts';
import { actOf, type Moment, type Place } from '../../src/gfx/shed/index.ts';
import { hooves } from '../../src/gfx/shed/onesies/hooves.ts';

function rider(mate: CoDriverId) {
  const m: Moment = { mate, car: vehicleState(), events: [], dt: 0, time: .31, push: [.28, 0, -.71], inside: false, parked: false };
  const act = actOf('piggyback')!;
  // pose reuses the same working vector for each part during a fall.
  const part = (name: string): Place => {
    const p = act.pose(name, [0, 0, 0, 1], [0, 0, 0])!;
    return { at: [...p.at], q: [...p.q] };
  };
  const update = (ready: number, k: number, ride: number, land: number) => {
    m.car.shed = [ready, k, ride, land]; act.update(m);
  };
  return { m, part, update };
}

const tip = (p: Place, x: number, y: number, z: number): Vec3 => {
  const v: Vec3 = [0, 0, 0]; offset(v, p.at, p.q, x, y, z); return v;
};

test('the tea stays level and on the left mitten in flight, on landing and through either fall', () => {
  const { m, part, update } = rider('arthur');
  const up: Vec3 = [0, 0, 0];
  for (let i = -80; i <= 160; i++) {
    const t = i / 80;
    angles(m.car.quat, 4 * t, .55 * Math.cos(t * 17), .64 * Math.sin(t * 27));
    if (t < 0) update((t + 1) / 3, 0, t < -.65 ? 1 : t < -.5 ? .39 : 0, t >= -.5 ? -2 * t : 0);
    else update(.32, t, 0, 0);
    const cup = part('suit_1'), hand = tip(part('crew_pig_sleeve_L'), 0, -LOWER, 0);
    turn(cup.q, m.car.quat, cup.q); offset(up, [0, 0, 0], cup.q, 0, 1, 0);
    expect(Math.hypot(up[0], up[1] - 1, up[2])).toBeLessThan(1e-10);
    expect(Math.hypot(...cup.at.map((v, j) => v - hand[j]))).toBeCloseTo(.052, 7);
  }
});

test('the whippet only wags after a clean landing', () => {
  const { m, update, part } = rider('arthur');
  const tail = (roll: number, recoil: number) => {
    angles(m.car.quat, .1, .2, roll);
    update(.8, 0, 0, recoil);
    return part('suit_0').q;
  };
  const still = tail(0, 0);
  expect(tail(0, .5)).not.toEqual(still);
  expect(tail(.57, .5)).toEqual(still);
  expect(tail(0, -.5)).toEqual(still);
});

test('all six follow the same fall and remount in either direction on the film', () => {
  const pig = rider('rory');
  for (const mate of Object.keys(hooves) as CoDriverId[]) {
    const { part, update } = rider(mate);
    const sample = (k: number) => {
      update(1, k, 0, 0); pig.update(1, k, 0, 0);
      expect(part('crew_pig_chest').at).toEqual(pig.part('crew_pig_chest').at);
      return [part('crew_pig_head'), part('crew_pig_sleeve_L'), part('crew_pig_shin_R'), part('notes')];
    };
    const moments = [0, .085, .27, .441, .612, .841, .957, 1], forward = moments.map(sample);
    expect(moments.reverse().map(sample)).toEqual(forward.reverse());
  }
});

test('the cow spreads all four hooves flat and bends the pilot’s knees further on landing', () => {
  const cow = rider('hamish'), pig = rider('rory');
  cow.update(.31, 0, 1, 0);
  const h = cow.part('crew_pig_chest').at[1];
  for (const side of ['L', 'R']) {
    const hand = tip(cow.part('crew_pig_sleeve_' + side), 0, -LOWER, 0);
    expect(Math.abs(hand[0])).toBeGreaterThan(.6);
    expect(Math.abs(hand[1] - h)).toBeLessThan(.08);
    expect(Math.abs(cow.part('crew_pig_shin_' + side).at[0])).toBeGreaterThan(.28);
  }
  cow.update(.8, 0, 0, .59); pig.update(.8, 0, 0, .59);
  expect(cow.part('crew_driver_chest').at[1]).toBeLessThan(pig.part('crew_driver_chest').at[1] - .1);
});

test('the reindeer reaches and gathers at a gallop, with the bells swinging independently', () => {
  const { update, part } = rider('veikko');
  function stride(seconds: number) {
    update(seconds / 3, 0, 1, 0);
    const hoof = (limb: string, length: number) => tip(part('crew_pig_' + limb), 0, -length, 0)[2];
    return {
      fore: hoof('sleeve_L', LOWER) - hoof('sleeve_R', LOWER),
      hind: hoof('shin_L', SHIN) - hoof('shin_R', SHIN),
    };
  }
  const reach = stride(.3), gather = stride(.7);
  expect(reach.fore).toBeLessThan(-.25);
  expect(reach.hind).toBeLessThan(-.35);
  expect(gather.fore).toBeGreaterThan(.25);
  expect(gather.hind).toBeGreaterThan(.35);
  expect(part('suit_0').q).not.toEqual(part('suit_1').q);
});

test('the dragon crosses both arms without flapping them, the walrus raises one hand and returns it to the seam', () => {
  const dragon = rider('dai'), officer = rider('nigel');
  dragon.update(.2, 0, 1, 0);
  const wing = dragon.part('suit_0');
  for (const [t, ride] of [[.21, 1], [.23, 1], [.27, 1], [.61, .39]]) {
    dragon.update(t, 0, ride, 0);
    expect(tip(dragon.part('crew_pig_sleeve_L'), 0, -LOWER, 0)[0]).toBeGreaterThan(.08);
    expect(tip(dragon.part('crew_pig_sleeve_R'), 0, -LOWER, 0)[0]).toBeLessThan(-.08);
    expect(dragon.part('suit_0').q).not.toEqual(wing.q);
  }
  for (const [t, ride, land, high] of [[.05, 1, 0, true], [.38, 1, 0, false], [.67, .39, 0, false], [.8, 0, .45, true]] as const) {
    officer.update(t, 0, ride, land);
    const hand = tip(officer.part('crew_pig_sleeve_R'), 0, -LOWER, 0);
    expect(hand[1] > officer.part('crew_pig_head').at[1] - .04).toBe(high);
  }
});

test('the second head stays a forearm away even as the neck points into the wind', () => {
  const { m, update, part } = rider('ravi');
  for (const bank of [-.54, 0, .54]) {
    angles(m.car.quat, .64, .147, bank);
    for (const ride of [0, .19, .39, .69, 1]) {
      update(.4, 0, ride, 0);
      const root = part('suit_0'), face = part('suit_1');
      expect(Math.hypot(...face.at.map((v, i) => v - root.at[i]))).toBeCloseTo(.425, 6);
      expect(Math.hypot(...face.q)).toBeCloseTo(1, 6);
      if (ride >= .39) {
        expect(root.at[2] - face.at[2]).toBeGreaterThan(.385);
        turn(face.q, m.car.quat, face.q);
        expect(tip(face, 0, 1, 0)[1] - face.at[1]).toBeCloseTo(1, 6);
      }
    }
  }
});
