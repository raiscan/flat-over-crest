import { expect, test } from 'bun:test';
import { Hit, type SimEvent } from '../../src/contracts.ts';
import { fork, Laps } from '../../src/game/laps.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { createGround, generateStage, otherWay, TRACKS } from '../../src/stage/index.ts';
import { heatOf } from '../../src/stage/circuit.ts';

for (const spec of TRACKS) test(spec.name + ' the other way, with and without the joker', async () => {
  const stage = await generateStage(otherWay(spec)), ground = createGround(stage), heat = heatOf(stage);
  const { side, from, to } = fork(stage)!, shut = stage.shut!;
  expect(Math.abs(shut.from - from)).toBeLessThan(6); expect(Math.abs(shut.to - to)).toBeLessThan(6);
  expect<number>(shut.side).toBe(stage.crossing ? 0 : side); expect(fork(heat)).toBeNull();
  const boards = stage.props.filter(p => /^(joker_.|crossing)$/.test(p.type));
  expect(boards[0]!.type).toBe(side > 0 ? 'joker_R' : 'joker_L'); expect(boards[0]!.s).toBeLessThan(from);
  expect(shut.props.filter(p => p.type === 'shut').map(p => [p.x, p.z, p.yaw])).toEqual(boards.map(p => [p.x, p.z, p.yaw]));
  for (const p of boards) {
    const c = stage.colliders.circles;
    expect(c.filter((x, i) => i % 5 === 0 && c[i + 4] === Hit.Post && Math.hypot(x - p.x, c[i + 1]! - p.z) < 1.5).length).toBe(2);
  }
  for (const race of [heat, stage]) {
    const v = createVehicle(race, ground), car = v.state, laps = new Laps(race), events: SimEvent[] = [];
    v.setAids(LEVELS.full);
    for (let i = 0; car.s < race.road.length && i < 60 * 360; i++) {
      v.turnOff(laps.due(car)); v.step(1 / 60, { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, events); laps.step(car);
    }
    expect(car.s).toBeGreaterThanOrEqual(race.road.length);
    expect(laps.jokers).toBe(race === heat ? 0 : 1); expect(laps.penalty).toBe(0);
    expect(events.some(e => e.type === 'impact' && e.kind === Hit.Block)).toBeFalse();
  }
}, 60000);
