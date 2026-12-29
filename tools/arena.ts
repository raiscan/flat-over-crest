/** bun tools/arena.ts — one standing lap, a little way in from the boards. No tricks and no rear steer. */
import type { SimEvent } from '../src/contracts.ts';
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
