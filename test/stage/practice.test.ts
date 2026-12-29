import { beforeAll, expect, test } from 'bun:test';
import { Surface, type Ground, type GroundHit, type SimEvent, type StageData } from '../../src/contracts.ts';
import { makePreview } from '../../src/game/rules.ts';
import { testOf } from '../../src/shared/career.ts';
import { classOf, passMark } from '../../src/shared/privateer/events.ts';
import { newFit } from '../../src/shared/privateer/motor.ts';
import { ARCH, LINE, LOOPS, PITS, RAMP, SPARE_MILE, loopAt, pit } from '../../src/shared/privateer/track.ts';
import { createOwned } from '../../src/sim/workshop.ts';
import { EVERY, createGround, generateStage } from '../../src/stage/index.ts';
import { kindsOf, woodOf } from '../../src/stage/species.ts';
import { checkTiles } from './checks.ts';

const hit = {} as GroundHit;
let stage: StageData, ground: Ground;
beforeAll(async () => { stage = await generateStage(SPARE_MILE); ground = createGround(stage); }, 30000);

test('all three clocks belong to one place, outside the calendar', () => {
  expect(checkTiles(stage)).toEqual([]);
  expect(stage.scatter.map(group => group.kind).sort()).toEqual(kindsOf(woodOf(stage.spec)).sort());
  expect(EVERY.some(s => s.id === SPARE_MILE.id)).toBe(false);
  const r = stage.road;
  const preview = makePreview(r); expect(preview.xz.every(Number.isFinite) && preview.y.every(Number.isFinite)).toBe(true);
  expect(r.length).toBe(LOOPS.reduce((a, l) => a + l.length, 0));
  for (const loop of LOOPS) {
    let miss = 0, wrong = 0, left = 0, right = 0, straight = 0;
    for (let i = loop.base; i < loop.base + loop.length; i++) {
      ground.sample(r.x[i], r.z[i], hit);
      miss = Math.max(miss, Math.abs(hit.s - i), Math.abs(hit.d));
      if (hit.surface !== loop.surface || loopAt(hit.s) !== loop) wrong++;
      left = Math.max(left, r.k[i]); right = Math.max(right, -r.k[i]);
      if (i === loop.base + straight && Math.abs(r.k[i]) < .0001) straight++;
    }
    expect(wrong).toBe(0); expect(miss).toBeLessThan(.01);
    expect(Math.min(left, right)).toBeGreaterThan(.01); expect(Math.max(left, right)).toBeGreaterThan(1 / 27);
    expect(straight).toBeGreaterThanOrEqual(300);
    expect(r.z[pit(loop)]).toBeCloseTo(LINE + PITS, 1);
    expect(stage.props.some(p => p.type === 'stripes0' && p.s === loop.base)).toBe(true);
  }
  expect(stage.props.some(p => p.type === 'finish' && p.s === ARCH)).toBe(true);
  expect(stage.props.some(p => p.type === 'flags' && p.s === ARCH - 12)).toBe(true);
});

test('there is a level way across the pits and room beyond each hairpin', () => {
  for (let x = LOOPS[1].x as number; x <= LOOPS[2].x; x++) {
    ground.sample(x, LINE + PITS, hit);
    expect(hit.ny).toBeGreaterThan(.99);
    expect(Math.abs(hit.d)).toBeLessThan(75); // within reach of the marshals on either side
    expect(LOOPS.some(l => l.surface === hit.surface)).toBe(true);
  }
  const c = stage.colliders.circles;
  for (let i = 0; i < c.length; i += 5) {
    const x = c[i], z = c[i + 1];
    if (x > -148 && x < 219) expect(Math.abs(z - LINE - PITS) - c[i + 2]).toBeGreaterThan(8);
    expect(Math.abs(ground.sample(x, z, hit).d) - c[i + 2]).toBeGreaterThan(15);
  }
});

test('a run out of the pits, over the join, can clear each speed mark and the long jump', () => {
  for (const id of ['i1', 'w3']) {
    const loop = id === 'i1' ? LOOPS[0] : LOOPS[2], cls = classOf(id), snow = loop.surface === Surface.Snow;
    const v = createOwned(stage, ground, { ...cls.ref, side: 1, fit: { ...newFit(), tyres: snow ? 'snow' : 'gravel' } });
    v.place(pit(loop));
    const car = v.state, events: SimEvent[] = [], hands = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
    let flew = 0, land = 0, speed = 0;
    for (let step = 0; step < 120 * 30; step++) {
      events.length = 0; v.step(1 / 120, hands, events);
      const s = car.s - loop.base, now = Math.hypot(car.vel[0], car.vel[2]);
      if (car.airTime && s > RAMP - 5 && s < RAMP + 80) flew += now / 120;
      else if (flew && !land) land = s;
      if (s >= loop.trap && s < loop.trap + 1) { speed = now; break; }
    }
    expect(speed).toBeGreaterThan(passMark(cls, testOf(id)!, true));
    if (!snow) { expect(flew).toBeGreaterThan(passMark(cls, testOf('i2')!, true)); expect(land).toBeGreaterThan(RAMP); }
  }
});
