import { expect, test } from 'bun:test';
import type { CoDriverId, Vec3 } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { angles, offset, LOWER, SHIN } from '../../src/gfx/shed/crew.ts';

function picture(mate: CoDriverId) {
  const act = actOf('piggyback')!, car = vehicleState();
  const m: Moment = { mate, car, dt: 1 / 60, time: .73, push: [0, 0, 0], events: [], parked: false, inside: false };
  function show(t: number, rise: number, recoil = 0, fall = 0) { car.shed = [t / 3, fall, rise, recoil]; act.update(m); }
  function at(name: string, x = 0, y = 0, z = 0) {
    const p = act.pose(name, [0, 0, 0, 1], [0, 0, 0])!, v: Vec3 = [0, 0, 0];
    offset(v, p.at, p.q, x, y, z); return v;
  }
  return { car, show, at };
}
const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('the pigeon walks his head round with the wheel, then gives up and claps just once', () => {
  const { car, show, at } = picture('gravel');
  function head(turn: number) {
    for (const w of car.wheels) w.spin = turn;
    show(3, 0); return at('crew_pig_head');
  }
  car.speed = 2;
  expect(gap(head(.5 * Math.PI), head(1.5 * Math.PI))).toBeGreaterThan(.085);
  expect(gap(head(.5 * Math.PI), head(2.5 * Math.PI))).toBeLessThan(.0001);
  car.speed = 18;
  expect(head(.5 * Math.PI)).toEqual(head(1.5 * Math.PI));
  let claps = 0, together = false;
  for (let frame = 0; frame < 90; frame++) {
    show(frame / 60, Math.min(1, frame / 12));
    const meet = gap(at('suit_0', 0, -.685), at('suit_1', 0, -.685)) < .05;
    if (meet && !together) claps++;
    together = meet;
  }
  expect(claps).toBe(1);
});

test('the flamingo on one foot stays on the right shoulder through bends and descent', () => {
  const { car, show, at } = picture('fabian');
  car.speed = 23; car.throttle = 1;
  for (const roll of [-.55, 0, .55]) for (const rise of [1, .39]) {
    angles(car.quat, .62, .08, roll); show(rise === 1 ? .7 : 1.9, rise);
    const shoulder = at('crew_driver_chest', .19, .507, .026);
    expect(gap(at('crew_pig_shin_R', 0, -SHIN), shoulder)).toBeLessThan(.012);
    expect(at('crew_pig_shin_L', 0, -SHIN)[1] - shoulder[1]).toBeGreaterThan(.41);
  }
});

test('the penguin dives flat with flippers tucked while the squirrel stretches the cloth to all four cuffs', () => {
  const dive = picture('penny'), glide = picture('isla');
  dive.show(.7, 1);
  for (const s of ['L', 'R']) {
    glide.show(.7, 1);
    const boot = dive.at('crew_pig_shin_' + s, 0, -SHIN), beak = dive.at('crew_pig_head');
    expect(Math.abs(boot[1] - beak[1])).toBeLessThan(.1); expect(boot[2] - beak[2]).toBeGreaterThan(1.5);
    expect(Math.abs(dive.at('crew_pig_sleeve_' + s, 0, -LOWER)[0])).toBeLessThan(.5);
    const d = s === 'L' ? -1 : 1, wing = 'wing_' + s + '0';
    expect(gap(glide.at(wing, d * .814, .451), glide.at('crew_pig_sleeve_' + s, 0, -LOWER))).toBeLessThan(.04);
    expect(gap(glide.at(wing, d * .519, -.743), glide.at('crew_pig_shin_' + s, 0, -SHIN))).toBeLessThan(.085);
    glide.show(1.81, .39);
    expect(gap(glide.at(wing, d * .814, .451), glide.at('crew_pig_sleeve_' + s, 0, -LOWER))).toBeLessThan(.04);
  }
});

test('the pilot only lets go of the divers’ feet as they leave the board', () => {
  for (const mate of ['penny', 'monty', 'isla'] as const) for (const side of ['L', 'R']) {
    const { car, show, at } = picture(mate), boot = () => at('crew_pig_shin_' + side, 0, -SHIN);
    car.speed = 22; show(3, 0);
    const held = boot();
    show(3, 0, 0, 1 / 112);
    expect(gap(held, boot())).toBeLessThan(.15);
    show(3, 0, 0, .15);
    expect(gap(held, boot())).toBeGreaterThan(1);
  }
});

test('the bowler lifts on landing and the eyes dip after the frog, even in reverse', () => {
  const snake = picture('monty'), frog = picture('declan');
  function landed(t: number) {
    snake.show(2, 0, t); frog.show(2, 0, t);
    return { hat: gap(snake.at('suit_0'), snake.at('crew_pig_head')), hips: frog.at('crew_pig_chest')[1],
      eyes: gap(frog.at('suit_0'), frog.at('crew_pig_head')) };
  }
  const start = landed(1), squat = landed(.62), dip = landed(.31), end = landed(0);
  expect(squat.hat - start.hat).toBeGreaterThan(.09); expect(start.hat).toBeCloseTo(end.hat);
  expect(squat.hips).toBeLessThan(dip.hips - .21); expect(dip.eyes - squat.eyes).toBeGreaterThan(.049);
  expect(landed(.31)).toEqual(dip); expect(landed(.62)).toEqual(squat);
});
