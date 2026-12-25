/** One car's engine by itself, driven by the real gearbox and turbocharger: for people who listen, and for measuring. */
import type { AudioFrame, CarId, SimEvent } from '../../src/contracts';
import { CAR_FLOATS, packCar, vehicleState } from '../../src/game/pose';
import { Revving } from '../../src/game/revving';
import { Motors } from '../../src/sim/motors';
import { Powertrain } from '../../src/sim/powertrain';
import { createBot, createVehicle } from '../../src/sim';
import { tuningFor } from '../../src/sim/tuning';
import { createGround, generateStage, stageById } from '../../src/stage';

export type Act = readonly [until: number, pedal: number, brake: number, how?: 'stand' | 'cockpit' | 'still'];
/** started, idling, three blips, three gears from behind, foot off and down through them, and the same pull from the driver's seat */
export const FULL: readonly Act[] = [
  [2.6, 0, 0, 'stand'], [2.95, 0.8, 0, 'stand'], [3.7, 0, 0, 'stand'], [4.1, 1, 0, 'stand'], [5, 0, 0, 'stand'], [5.8, 1, 0, 'stand'], [7.3, 0, 0, 'stand'],
  [12.3, 1, 0], [15.1, 0, 0.55], [15.2, 0, 0, 'still'], [20.2, 1, 0, 'cockpit'], [21.6, 0, 0.4, 'cockpit'],
];
/** the same six seconds for every car */
export const SHORT: readonly Act[] = [[0.7, 0, 0, 'stand'], [1.05, 1, 0, 'stand'], [1.6, 0, 0, 'stand'], [4.9, 1, 0], [6, 0, 0.4]];

export function audition(id: CarId, acts: readonly Act[]) {
  const tuning = tuningFor(id), engine = tuning.electric ? new Motors(tuning, tuning.electric) : new Powertrain(tuning), car = vehicleState(), { chassis, drive } = tuning;
  const frame: AudioFrame = {
    car, camera: { pos: [0, 1.4, 5.2], forward: [0, 0, -1], up: [0, 1, 0], vel: [0, 0, 0], mode: 'chase' },
    place: 'glen', rain: 0, wind: 0, forest: 0.5, crowdDistance: 200, crowd: 0, horn: false, paused: false,
  };
  car.rpm = drive.idle; car.gear = 1;
  const events: SimEvent[] = [];
  let now = 0;
  return {
    frame, seconds: acts.at(-1)![0],
    /** goes on to `time` and returns what happened meanwhile */
    step(time: number): SimEvent[] {
      events.length = 0;
      const act = acts.find(([until]) => time < until) ?? acts.at(-1)!;
      const [, pedal, brake, how] = act, held = how === 'stand' || how === 'still';
      if (how === 'still') { car.speed = 0; car.gear = 1; car.boost = 0; engine.reset(); }
      frame.camera.mode = how === 'cockpit' ? 'cockpit' : 'chase';
      for (; now < time; now += 1 / chassis.hz) {
        engine.update(car, held, pedal, brake, 0, 0, events);
        let push = 0;
        for (let i = 0; i < 4; i++) push += engine.torque(i, 0) / chassis.radius;
        // hard on the brakes and gone in five seconds: light enough to be through three gears by then
        const grip = Math.min(push, chassis.mass * 9.5);
        if (!held) car.speed = Math.max(0, car.speed + ((grip - chassis.drag * car.speed ** 2) / (chassis.mass * 1.15) - brake * 11) / chassis.hz);
        for (const wheel of car.wheels) wheel.spinRate = car.speed / chassis.radius;
      }
      car.vel[2] = -car.speed; frame.camera.vel[2] = -car.speed;
      return events;
    },
  };
}

/** Somebody in the garage: a touch, a little pedal, three stabs, all of it, and off the pedal until it is switched off. */
const STABS: readonly (readonly [until: number, foot: number])[] = [[0.3, 0], [0.5, 1], [2.2, 0], [3.4, 0.3], [4.2, 0], [4.6, 1], [5.4, 0], [5.8, 1], [6.6, 0], [8.6, 1], [15, 0]];
export function garage(id: CarId) {
  const engine = new Revving(), car = vehicleState(); let now = 0, starts = false;
  return { car, engine, seconds: STABS.at(-1)![0], step(time: number) {
    for (starts = false; now < time; now += 1 / 60) starts = engine.update(1 / 60, (STABS.find(([until]) => now < until) ?? [0, 0])[1], id, car) || starts;
    return starts;
  } };
}

/** One minute on a real stage with the computer at the wheel: the real car, tyres and stones. Two stabs at the pedal on the line, then off. */
export async function minute(id: CarId, stageId = 'glen-1') {
  const spec = stageById(stageId)!, stage = await generateStage(spec), car = createVehicle(stage, createGround(stage), id), bot = createBot(stage, 0.8, id);
  const frames = 60 * 60, states = new Float32Array(frames * CAR_FLOATS), events: [frame: number, event: SimEvent][] = [];
  car.setHeld(true);
  for (let i = 0; i < frames; i++) {
    const t = i / 60, now: SimEvent[] = []; if (i === 300) car.setHeld(false);
    const pedal = t > 2.4 && t < 2.75 || t > 3.3 && t < 3.8 || t > 4.6 ? 1 : 0;
    car.step(1 / 60, t < 5 ? { steer: 0, throttle: pedal, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false } : bot.control(car.state, 1 / 60), now);
    packCar(states, i * CAR_FLOATS, car.state); for (const event of now) events.push([i, event]);
  }
  return { place: spec.place, states: Array.from(states), events };
}
