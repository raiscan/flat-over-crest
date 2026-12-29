/** Time the warning the rider gets from the first wheel, then race all seven down.
 * bun tools/cheese.ts [--shed] [--bike conker] [--check] */
import type { Controls, Ground, SimEvent, StageData, VehicleState } from '../src/contracts.ts';
import { CameraRig, newCamera } from '../src/game/camera.ts';
import { neutral } from '../src/game/input.ts';
import { FRAME, type Bike } from '../src/shared/bikes.ts';
import { FLAG, type Wheel } from '../src/shared/cheese.ts';
import { trial } from './climb.ts';
import { CLIMBERS, HILLS, solo } from '../src/shared/climb.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp } from '../src/shared/mathx.ts';
import { HillBike } from '../src/sim/climb.ts';
import { createGround, generateStage } from '../src/stage/index.ts';

const dt = 1 / 120, lines = [-11, -6, 0, 6, 11];
function visible(c: ReturnType<typeof newCamera>, w: Wheel, ground: Ground) {
  const x = w.x - c.pos[0], y = w.y - c.pos[1], z = w.z - c.pos[2], dot = (a: number[]) => x * a[0] + y * a[1] + z * a[2];
  const size = -dot(c.back) * Math.tan(.5 * c.fov);
  if (size <= 0 || Math.abs(dot(c.up)) > .96 * size || Math.abs(dot(c.right)) > size * 1.65) return false;
  for (let d = 1; d < -z; d += .8) {
    const t = d / -z;
    if (ground.height(c.pos[0] + t * x, c.pos[2] - d) > c.pos[1] + y * t) return false;
  }
  return true;
}

/** Change feet each half turn. Let the air go when the cushion is full. */
function pedal(hand: Controls, car: VehicleState, tick: number) {
  const [air, , , open] = car.shed!;
  hand.brake = Number(tick % 144 < 72); hand.throttle = 1 - hand.brake;
  hand.aero = air >= .99 || open > 0 && air > .01;
}

/** A rider with the bars still should meet the giant on any of the five paths.
 * Count only the time after release. The camera must see over the intervening grass. */
function warning(bike: HillBike, ground: Ground, row: number, x: number) {
  const cam = newCamera(), rig = new CameraRig(bike.stage, ground, cam);
  rig.setCar(bike.id);
  const race = bike.cheese!;
  let seen: number | undefined;
  const run = trial(bike, 'open', 'medium', row, Math.atan(x / bike.hill.length), () => {
    if (seen !== undefined) return;
    rig.update(bike.state, 'chase', false, 0, 1 / 20);
    const w = race.live.wheels[row];
    if (w.age > 0 && visible(cam, w, ground)) seen = bike.time;
  });
  if (run.why !== 'cheese' || race.live.hit !== row) return 0;
  return Math.max(0, run.time - (seen ?? run.time));
}

/** The same field, with a hands-off ride on full help and eleven choices of line unaided.
 * ! means both rider and bike went through, in some order. */
export function race(stage: StageData, ground: Ground, id: Bike) {
  const bike = new HillBike(stage, ground, id), car = bike.state, events: SimEvent[] = [];
  const hands = { ...neutral, throttle: 1 };
  let best = Infinity, full = 0;
  const placings: string[] = [];
  // Left from the top is on the right coming up.
  for (const line of [null, 11, 8.5, 6, 4, 2, 0, -2, -4, -6, -8.5, -11]) {
    bike.setAids(line === null ? LEVELS.full : LEVELS.off);
    bike.place(0); bike.descend();
    hands.steer = hands.brake = 0; hands.throttle = 1; hands.aero = false;
    for (let t = 0; t < 120 * 61 && !bike.end; t++) {
      if (line !== null) {
        if (id === 'secondwind') pedal(hands, car, Math.max(0, t - FLAG));
        const x = line * Math.min(1, (stage.road.length - car.s + 8) / 46);
        hands.steer = clamp(Math.atan2(car.d - x, 12) * 3.6 + car.angVel[1] * .56, -1, 1);
      }
      events.length = 0; bike.step(dt, hands, events);
    }
    const { place, fallen } = bike.down!;
    const home = bike.end === 'home';
    if (line === null) full = home && !fallen ? place : 0;
    else {
      if (home && !fallen && place === 1) best = Math.min(best, bike.time);
      placings.push(home ? place + (fallen ? '!' : ' ') : '× ');
    }
  }
  return { full, best, placings: placings.join(' ') };
}

if (import.meta.main) {
  const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);
  const args = process.argv.slice(2), bikes = (args.includes('--shed') ? Object.keys(FRAME).filter(solo) : CLIMBERS).filter(id => !args.includes('--bike') || id === args[args.indexOf('--bike') + 1]);
  if (!bikes.length) throw new Error('No such bike');
  let failed = false, least = Infinity;
  console.log('              Up on the three rows     Least warning on each row');
  for (const id of bikes) {
    const bike = new HillBike(stage, ground, id);
    const up = [0, 1, 2].map(row => trial(bike, 'exact', 'medium', row));
    const ahead = [0, 1, 2].map(row => Math.min(...lines.map(x => warning(bike, ground, row, x))));
    least = Math.min(least, ...ahead);
    if (up.some(r => r.why !== 'top') || ahead.some(t => t < 1.5)) failed = true;
    console.log(id.padEnd(14), up.map(r => r.why === 'top' ? r.time.toFixed(2) : r.why).join('  '), '     ', ahead.map(t => t.toFixed(2)).join('  '));
  }
  console.log('Least warning across all five paths', least.toFixed(2) + ' s.');
  let safe = 0, firsts = 0;
  console.log('              Full   Left           Middle          Right  Won in');
  for (const id of bikes) {
    const r = race(stage, ground, id);
    if (r.full && r.full <= 4) safe++; else failed = true;
    if (Number.isFinite(r.best)) firsts++; else failed = true;
    console.log(id.padEnd(14), r.full || '×', '   ', r.placings, r.best.toFixed(3));
  }
  console.log(safe + '/' + bikes.length, 'down upright and in the first four with full help,', firsts + '/' + bikes.length, 'can win upright unaided');
  if (args.includes('--check') && failed) process.exitCode = 1;
}
