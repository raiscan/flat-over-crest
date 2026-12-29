/** bun tools/arena.ts — a standing lap without tricks or rear steer, then four ways to play for points. */
import { POINTS } from '../src/shared/arena-set.ts';
import { hash01 } from '../src/shared/rng.ts';
import { CameraRig, newCamera } from '../src/game/camera.ts';
import type { Controls, SimEvent } from '../src/contracts.ts';
import { ArenaRun } from '../src/game/arena.ts';
import { neutral } from '../src/game/input.ts';
import { STEP } from '../src/game/rules.ts';
import { START } from '../src/shared/bullring.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp, saturate, wrapPi } from '../src/shared/mathx.ts';
import { MONSTERS } from '../src/shared/monsters.ts';
import { createVehicle } from '../src/sim/vehicle.ts';
import { bullring } from '../src/stage/bullring.ts';
import { createGround } from '../src/stage/ground.ts';

const stage = bullring(), ground = createGround(stage);
for (const id of MONSTERS) {
  const v = createVehicle(stage, ground, id), c = v.state, run = new ArenaRun(ground, id), events: SimEvent[] = [], pedal = { ...neutral };
  const rx = 56, rz = 40;
  v.setAids(LEVELS.medium); v.setHeld(false); v.place(START, -rz);
  let before = -Math.PI / 2, angle = 0, metres = 0, speed = 0, t = 0;
  for (; t < 60; t += STEP) {
    const [x, , z] = c.pos, q = c.quat, phi = Math.atan2(z / rz, x / rx);
    angle += wrapPi(phi - before); before = phi;
    if (angle >= 2 * Math.PI) break;
    const yaw = Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
    const pace = Math.hypot(c.vel[0], c.vel[2]), travel = pace > 3 ? Math.atan2(-c.vel[0], -c.vel[2]) : yaw;
    const look = phi + .27, goal = Math.atan2(x - rx * Math.cos(look), z - rz * Math.sin(look)), best = 12.5 + Math.abs(Math.sin(look)) * 4.6;
    pedal.steer = clamp((wrapPi(yaw - goal) * .73 + wrapPi(travel - goal) * .27) * 1.64, -1, 1);
    pedal.throttle = saturate((best - c.speed) * .57 + .11); pedal.brake = saturate((c.speed - best - 1.5) * .34);
    events.length = 0; v.step(STEP, pedal, events); run.step(v, STEP, pedal, events);
    metres += pace * STEP; speed = Math.max(speed, pace);
  }
  if (t >= 60) throw new Error(id + ' did not get round');
  console.log(id, t.toFixed(2) + ' s,', Math.round(metres) + ' m, up to', Math.round(3.6 * speed) + ' km/h');
}

// No shortcuts to the score. Only the feet, steering, second stick and horn. The camera matters when the rows stand up again.
const goals = [
  [-13,0],[13,0],[40,0],[46,-10],[27,-29],[8,-26],[-13,-33],[-41,-13],[-42,15],[-17,23],[-6,29],[21,26],[40,10],
  [24,0],[9,0],[-14,0],[-37,-10],[-27,-27],[-2,-32],[29,-22],[42,-13],[37,14],[20,22],[4,29],[-23,20],[-41,6],[-39,-10],
];
const show = bullring(POINTS), floor = createGround(show);
for (const id of MONSTERS) for (const who of ['pedal', 'clumsy', 'average', 'good']) {
  const run = new ArenaRun(floor, id, true), board = run.chain!, v = createVehicle(show, floor, id), c = v.state;
  const events: SimEvent[] = [], pedal: Controls = { ...neutral }, cam = newCamera(), rig = new CameraRig(show, floor, cam);
  rig.setCar(id); v.setAids(LEVELS.medium); v.setHeld(false); v.place(0);
  let target = 0, since = 0, tapped = -5, bronze = 0, atBell = 0, ticks = 0;
  while (!board.done && ticks < 180 / STEP) {
    const t = ticks * STEP, part = Math.floor(t / 4.5), turn = t - part * 4.5;
    pedal.throttle = 1; pedal.steer = 0;
    if (who === 'clumsy') {
      // Try full lock for a second now and then and forget to let go of the throttle.
      if (part && turn < 1) pedal.steer = part % 3 === 0 ? -1 : 1;
    } else if (who === 'average') {
      if (part && turn < 1.1) pedal.steer = hash01(part,4,8) < .5 ? 1 : -1;
      pedal.aero = c.airTime > .12 && t - tapped > 5;
    } else if (who === 'good') {
      const [a,b] = goals[target % goals.length], [x,,z] = c.pos, q = c.quat;
      const yaw = Math.atan2(2*(q[0]*q[2] + q[1]*q[3]), 1 - 2*(q[0]*q[0] + q[1]*q[1]));
      const aim = Math.atan2(x - a, z - b), error = wrapPi(yaw - aim), distance = Math.hypot(x - a, z - b);
      const speed = Math.hypot(c.vel[0], c.vel[2]), travel = speed > 3 ? Math.atan2(-c.vel[0], -c.vel[2]) : yaw;
      const best = error * error < .3 ? 19 : 11.4;
      pedal.steer = clamp((error * .72 + wrapPi(travel - aim) * .28) * 1.72, -1, 1);
      pedal.rear = speed < 9 ? .8 * pedal.steer : 0;
      pedal.throttle = saturate((best - c.speed) * .7 + .22); pedal.brake = saturate((c.speed - best - 1) * .30);
      pedal.aero = t - tapped > 4.2 && (c.airTime > .13 || distance > 13 && Math.abs(error) < .12);
      if (distance < 5 || distance < 9 && Math.abs(error) > 1.28 || t - since > 6) { target++; since = t; }
    }
    if (pedal.aero) tapped = t;
    events.length = 0; v.step(STEP, pedal, events); run.step(v, STEP, pedal, events, cam);
    if (!(ticks++ % 2)) rig.update(c, 'chase', false, 1, STEP * 2);
    if (!bronze && board.cups) bronze = ticks * STEP;
    if (ticks === 90 / STEP) atBell = board.score;
  }
  if (!board.done || !bronze) throw new Error(id + ' ' + who + ' failed to finish with a cup');
  console.log(id, who, 'bronze at', bronze.toFixed(1), 's,', atBell, 'at the bell,', board.score, 'at', (ticks * STEP).toFixed(1), 's,', board.roses, 'roses,', board.cups, 'cups, best ×' + board.highest);
}
