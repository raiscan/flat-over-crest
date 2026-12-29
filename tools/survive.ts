/** bun tools/survive.ts [--rounds 3] [--car vesper] [--help strong] [--trucks 1] [--driver alert] [--json file]
 * A stationary car, a hiding place, a steady circuit, a late stab at a key and a driver who watches the trucks. */
import type { CarId, Controls, SimEvent, VehicleState } from '../src/contracts.ts';
import { ArenaRun } from '../src/game/arena.ts';
import { BULLS, yaw } from '../src/game/bull.ts';
import { neutral, smoothSteering } from '../src/game/input.ts';
import { DODGERS, SECONDS, TARGETS, type Survive, wheelOn } from '../src/game/survive.ts';
import { STEP } from '../src/game/rules.ts';
import { SURVIVE } from '../src/shared/arena-set.ts';
import { EAST, SOUTH, START, outside } from '../src/shared/bullring.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp, saturate, wrapPi } from '../src/shared/mathx.ts';
import { hash01 } from '../src/shared/rng.ts';
import { createVehicle } from '../src/sim/vehicle.ts';
import { bullring } from '../src/stage/bullring.ts';
import { createGround } from '../src/stage/ground.ts';

const stage = bullring(SURVIVE), ground = createGround(stage);
const rx = EAST + 1.4, rz = SOUTH + 1.4;
const modes = ['still', 'ramp', 'bank', 'other-way', 'pedal', 'clumsy', 'alert'] as const;
type Driver = typeof modes[number];
type Help = keyof typeof LEVELS;

function lap(c: VehicleState, h: Controls, direction: number) {
  const [x,,z] = c.pos, a = yaw(c), phi = Math.atan2(z / rz, x / rx);
  const pace = Math.hypot(c.vel[0], c.vel[2]), travel = pace > 3 ? Math.atan2(-c.vel[0], -c.vel[2]) : a;
  const look = phi + direction * .27, goal = Math.atan2(x - rx * Math.cos(look), z - rz * Math.sin(look));
  const best = 12.5 + Math.abs(Math.sin(look)) * 4.6;
  h.steer = clamp((wrapPi(a - goal) * .73 + wrapPi(travel - goal) * .27) * 1.64, -1, 1);
  h.throttle = saturate((best - c.speed) * .57 + .11); h.brake = saturate((c.speed - best - 1.5) * .34);
}

/** Choose a short arc with room to turn again. No access to the aiming point, the outcome or any future input. */
function dodge(c: VehicleState, game: Survive, h: Controls, seed: number, order: number) {
  const [x,,z] = c.pos, a = yaw(c), pace = Math.max(0, c.speed);
  const target = 12.5 + hash01(seed, order, 10) * 9;
  const prefer = (hash01(seed, order, 9) * 2 - 1) * .25, smooth = .14 + .37 * hash01(seed, order, 17);
  let best = Infinity, want = 0, gas = 0;
  for (const stick of [0, -.42, .42, -.86, .86]) for (const throttle of [1, 0]) {
    const speed = clamp(pace + (throttle ? 4.8 : -4), 0, 24);
    let cost = smooth * Math.abs(stick - h.steer) + .02 * (speed - target) ** 2 + prefer * stick;
    for (const t of [.55, 1, 1.45, 1.9]) {
      const heading = a + c.angVel[1] * .22 - .5 * stick * t * Math.min(1.3, speed * .132);
      const d = t * (.4 * pace + .6 * speed), px = x - d * Math.sin(heading), pz = z - d * Math.cos(heading);
      cost += .055 * Math.max(0, outside(px, pz) + 7) ** 2 + .18 * ground.height(px, pz);
      for (const b of game.bulls) {
        const truck = b.truck.state, charging = b.phase === 'go';
        const along = charging ? Math.min(30 * t, t * Math.max(0, truck.speed + t * 5)) : 0;
        const angle = yaw(truck), dx = truck.pos[0] - along * Math.sin(angle) - px, dz = truck.pos[2] - along * Math.cos(angle) - pz;
        cost += (charging ? 230 : 24) / (2 + dx * dx + dz * dz);
      }
    }
    if (cost < best) { best = cost; want = stick; gas = throttle; }
  }
  h.steer = want; h.throttle = gas; h.brake = gas || pace < 13 ? 0 : .55;
}

function drive(who: Driver, id: CarId, help: Help, count: number, seed = 0) {
  const v = createVehicle(stage, ground, id), c = v.state, aids = LEVELS[help];
  const run = new ArenaRun(ground, id, v, stage, count, aids), game = run.survive!;
  const events: SimEvent[] = [], h = { ...neutral };
  v.setAids(aids); v.setHeld(false);
  // Give the two hiding strategies a head start. The western ramp lies between the car and the truck.
  if (who === 'ramp') v.place(START - 17, 8);
  const direction = who === 'bank' ? 1 : who === 'other-way' ? -1 : 0;
  if (direction) v.place(START, -rz * direction);
  // Every decision, even taking one's foot off the pedal, arrives forty physics steps late.
  const period = 8 + seed % 8, choose = { ...neutral }, lag = Array.from({ length: 40 }, () => ({ ...neutral }));
  let order = 0, act = Infinity, until = 0, side = 0, edge = 0, delay = Infinity, shoves = 0, first = Infinity;
  for (let tick = 0; tick < SECONDS / STEP && !game.done; tick++) {
    const t = tick * STEP;
    for (const b of game.bulls) if (b.phase === 'go' && !b.time) {
      if (who === 'clumsy') {
        act = t + .57 + .52 * hash01(seed, order, 1); until = act + .65 + .82 * hash01(seed, order, 2);
        side = hash01(seed, order, 3) < .5 ? -1 : 1;
      }
      order++;
    }
    if (direction) { lap(c, h, direction); edge = Math.min(edge, outside(c.pos[0], c.pos[2])); }
    if (who === 'pedal') h.throttle = 1;
    if (who === 'clumsy') {
      h.throttle = 1;
      h.steer = smoothSteering(h.steer, t >= act && t < until ? side : 0, c.speed, STEP);
    }
    if (who === 'alert') {
      if (!(tick % period)) dodge(c, game, choose, seed, order);
      const due = lag[tick % lag.length];
      Object.assign(h, due); Object.assign(due, choose);
    }
    events.length = 0; v.step(STEP, h, events);
    for (const e of events) if (e.type === 'impact' && e.car !== undefined) shoves++;
    run.step(STEP, h, events);
    for (const b of game.bulls) {
      if (b.phase === 'go' && wheelOn(b.truck.state, c, id)) {
        first = Math.min(first, b.time);
        if (b.landing) delay = Math.min(delay, b.time);
      }
    }
    if (game.squashed) break;
  }
  const charges = game.bulls.reduce((n, b) => n + b.launches, 0);
  return { who, id, help, count, seed, won: game.won, time: SECONDS - game.seconds, roses: game.roses, charges, shoves, delay, first, edge };
}

function option(key: string) {
  const i = process.argv.indexOf('--' + key);
  return i < 0 ? undefined : process.argv[i + 1];
}
const rounds = Number(option('rounds') ?? 3), car = option('car'), help = option('help') as Help | undefined;
const cars = DODGERS.filter(id => !car || id === car), numbers = BULLS.map((_, i) => i + 1).filter(n => !option('trucks') || n === Number(option('trucks')));
if (!cars.length || !numbers.length || help && !LEVELS[help] || !Number.isInteger(rounds) || rounds < 1) throw new Error('Check the car, truck count, help and rounds');
const lines: ReturnType<typeof drive>[] = [];
for (const who of modes) {
  if (option('driver') && who !== option('driver')) continue;
  const tries = who === 'clumsy' || who === 'alert', level = help ?? (who === 'clumsy' ? 'strong' : 'medium');
  for (const count of numbers) {
    if (!tries && !option('trucks') && count > 1) continue;
    const runs: typeof lines = [];
    for (const id of cars) for (let seed = 0; seed < (tries ? rounds : 1); seed++) runs.push(drive(who, id, level, count, seed));
    lines.push(...runs);
    if (option('json')) continue;
    const wins = runs.filter(r => r.won), carsWon = new Set(wins.map(r => r.id)), first = new Set(wins.filter(r => r.seed < 3).map(r => r.id));
    const times = runs.map(r => r.time).sort((a,b) => a - b), soon = Math.min(...runs.map(r => r.delay));
    const mean = (key: 'charges' | 'roses') => (runs.reduce((n, r) => n + r[key], 0) / runs.length).toFixed(2);
    console.log(who, level, count, TARGETS.some(n => n === count) ? 'cup' : '-', wins.length + '/' + runs.length, 'cars', carsWon.size + '/' + cars.length, 'first 3', first.size + '/' + cars.length,
      'seconds', times[0].toFixed(2), times[Math.floor(times.length / 2)].toFixed(2), times[times.length - 1].toFixed(2),
      'earliest', Number.isFinite(soon) ? soon.toFixed(3) : '–', 'charges', mean('charges'), 'roses', mean('roses'),
      'wins without a shove', wins.filter(r => !r.shoves).length);
  }
}
if (!lines.length) throw new Error('No drives');
if (option('json')) await Bun.write(option('json')!, JSON.stringify(lines));
