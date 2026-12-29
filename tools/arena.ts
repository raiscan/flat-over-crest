/** bun tools/arena.ts [--rounds 32] — one standing lap, then the price of a cup. */
import { POINTS } from '../src/shared/arena-set.ts';
import { hash01 } from '../src/shared/rng.ts';
import { CameraRig, newCamera } from '../src/game/camera.ts';
import type { Controls, SimEvent } from '../src/contracts.ts';
import { ArenaRun } from '../src/game/arena.ts';
import { neutral } from '../src/game/input.ts';
import { Flight } from '../src/game/roses.ts';
import { ROUND, CUPS } from '../src/game/chain.ts';
import { STEP } from '../src/game/rules.ts';
import { START, EAST, SOUTH, outside } from '../src/shared/bullring.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp, saturate, wrapPi } from '../src/shared/mathx.ts';
import { MONSTERS, type Monster } from '../src/shared/monsters.ts';
import { createVehicle } from '../src/sim/vehicle.ts';
import { bullring } from '../src/stage/bullring.ts';
import { createGround } from '../src/stage/ground.ts';

const grounds = (points: boolean) => { const stage = points ? bullring(POINTS) : bullring(); return { stage, ground: createGround(stage) }; };
const empty = grounds(false), set = grounds(true);
// No shortcuts to the score. Only the feet, steering, second stick and horn. The camera matters when the rows stand up again.
const goals = [
  [-13,0],[13,0],[40,0],[46,-10],[27,-29],[8,-26],[-13,-33],[-41,-13],[-42,15],[-17,23],[-6,29],[21,26],[40,10],
  [24,0],[9,0],[-14,0],[-37,-10],[-27,-27],[-2,-32],[29,-22],[42,-13],[37,14],[20,22],[4,29],[-23,20],[-41,6],[-39,-10],
];

type Driver = 'lap' | 'pedal' | 'bank' | 'bank+horn' | 'clumsy' | 'horn' | 'aim';
function trial(id: Monster, who: Driver, seed = 0) {
  const lap = who === 'lap', bank = who === 'bank' || who === 'bank+horn';
  const { stage, ground } = lap ? empty : set;
  const run = new ArenaRun(ground, id, !lap), board = run.chain!, v = createVehicle(stage, ground, id), c = v.state;
  const events: SimEvent[] = [], pedal: Controls = { ...neutral }, cam = newCamera(), rig = new CameraRig(stage, ground, cam), flight = new Flight();
  const rx = lap ? 56 : EAST + 1.4, rz = lap ? 40 : SOUTH + 1.4;
  rig.setCar(id); v.setAids(LEVELS.medium); v.setHeld(false);
  if (lap || bank) v.place(START, -rz); else v.place(0);
  let target = 0, since = 0, tapped = -5, bronze = 0, atBell = 0, ticks = 0, hits = 0, turnIn = 4.5, duration = 1, lock = 0;
  let before = -Math.PI / 2, angle = 0, metres = 0, speed = 0, furthest = 0;
  while (lap ? ticks < 60 / STEP : !board.done && ticks < 180 / STEP) {
    const t = ticks * STEP, [x,,z] = c.pos, q = c.quat;
    const yaw = Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
    const pace = Math.hypot(c.vel[0], c.vel[2]), travel = pace > 3 ? Math.atan2(-c.vel[0], -c.vel[2]) : yaw;
    pedal.throttle = 1; pedal.steer = 0;
    if (bank || lap) {
      const phi = Math.atan2(z / rz, x / rx);
      angle += wrapPi(phi - before); before = phi;
      if (lap && angle >= 2 * Math.PI) break;
      if (bank) furthest = Math.min(furthest, outside(x, z));
      const look = phi + .27, goal = Math.atan2(x - rx * Math.cos(look), z - rz * Math.sin(look)), best = 12.5 + Math.abs(Math.sin(look)) * 4.6;
      pedal.steer = clamp((wrapPi(yaw - goal) * .73 + wrapPi(travel - goal) * .27) * 1.64, -1, 1);
      pedal.throttle = saturate((best - c.speed) * .57 + .11); pedal.brake = saturate((c.speed - best - 1.5) * .34);
      pedal.aero = who === 'bank+horn' && t - tapped > 4;
    } else if (who === 'clumsy' || who === 'horn') {
      // Full lock for about a second at a time, without aiming or ever coming off the pedal.
      if (t >= turnIn) {
        lock = hash01(seed, target, 8) < .5 ? 1 : -1;
        duration = .7 + .69 * hash01(seed, target, 15);
        since = t; turnIn = t + 3.3 + 2.4 * hash01(seed, target++, 75);
      }
      if (t - since < duration) pedal.steer = lock;
      pedal.aero = who === 'horn' && c.airTime > .08 && t - tapped > 3.9;
    } else if (who === 'aim') {
      const [a,b] = goals[target % goals.length], aim = Math.atan2(x - a, z - b), error = wrapPi(yaw - aim), distance = Math.hypot(x - a, z - b);
      const best = error * error < .3 ? 19 : 11.4;
      pedal.steer = clamp((error * .72 + wrapPi(travel - aim) * .28) * 1.72, -1, 1);
      pedal.rear = pace < 9 ? .8 * pedal.steer : 0;
      pedal.throttle = saturate((best - c.speed) * .7 + .22); pedal.brake = saturate((c.speed - best - 1) * .30);
      pedal.aero = t - tapped > 4.2 && (c.airTime > .13 || distance > 13 && Math.abs(error) < .12);
      if (distance < 5 || distance < 9 && Math.abs(error) > 1.28 || t - since > 6) { target++; since = t; }
    }
    if (pedal.aero) tapped = t;
    events.length = 0; v.step(STEP, flight.hands(c,pedal), events); run.step(v, STEP, pedal, events, cam);
    if (!(ticks++ % 2)) rig.update(c, 'chase', false, 1, STEP * 2);
    metres += pace * STEP; speed = Math.max(speed, pace);
    if (lap) continue;
    for (const e of events) if (e.type === 'smash') hits++;
    if (!bronze && board.cups) bronze = ticks * STEP;
    if (ticks === ROUND / STEP) atBell = board.score;
  }
  const time = (ticks * STEP).toFixed(2);
  if (lap) {
    if (angle < 2 * Math.PI) throw new Error(id + ' did not get round');
    console.log(id, time, 's,', Math.round(metres), 'm, up to', Math.round(speed * 3.6), 'km/h');
    return;
  }
  if (!board.done) throw new Error(id + ' ' + who + ' still playing at ' + time);
  if (who === 'pedal' && !bronze || who === 'aim' && board.cups < 3 || bank && board.cups >= 2) throw new Error(id + ' ' + who + ' earned ' + board.roses + ' roses');
  if (!seed) console.log(id, who, 'bronze', bronze ? bronze.toFixed(1) + 's' : '–', atBell, 'at bell,', board.score, 'at', time, 's,', board.roses,
    'roses,', board.cups, 'cups, best ×' + board.highest, bank ? hits + ' hits, ' + (-furthest).toFixed(1) + ' m in' : '');
  return { points: board.score, roses: board.roses, bronze };
}

const arg = process.argv.indexOf('--rounds'), count = arg < 0 ? 1 : Number(process.argv[arg + 1]);
const all = [];
for (const id of MONSTERS) {
  trial(id, 'lap'); trial(id, 'pedal'); trial(id, 'bank'); trial(id, 'bank+horn'); trial(id, 'clumsy'); trial(id, 'aim');
  const runs = Array.from({ length: count }, (_, seed) => trial(id, 'horn', seed)!);
  all.push(...runs);
  if (count > 1) stats(id, runs);
}
if (count > 1) stats('all', all);
function stats(name: string, runs: NonNullable<ReturnType<typeof trial>>[]) {
  runs.sort((a,b) => a.roses - b.roses);
  const roses = (f: number) => runs[Math.floor((runs.length - 1) * f)].roses;
  console.log(name, runs.length, 'horn rounds, roses at 0/20/50/80/100%', ...[0,.2,.5,.8,1].map(roses),
    'cups', ...CUPS.map(n => runs.filter(r => r.roses >= n).length), 'last bronze', Math.max(...runs.map(r => r.bronze)).toFixed(1));
}
