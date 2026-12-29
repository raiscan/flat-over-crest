/** Compare the same five lines and three rows with and without looking up.
 * bun tools/cheese.ts [--shed] [--bike conker] [--check]
 * The rider can see a wheel only in the chase camera, over the ground in front.
 * It takes forty steps for the rider to answer a change (a third of a second). */
import { BIKES, type Controls, type Ground, type SimEvent, type StageData, type VehicleState } from '../src/contracts.ts';
import { CameraRig, newCamera } from '../src/game/camera.ts';
import { neutral } from '../src/game/input.ts';
import { FRAME, type Bike } from '../src/shared/bikes.ts';
import { CHEESES, FLAG, type Wheel } from '../src/shared/cheese.ts';
import { inGarage } from '../src/shared/shed.ts';
import { ride } from './climb.ts';
import { HILLS, solo } from '../src/shared/climb.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp } from '../src/shared/mathx.ts';
import { HillBike } from '../src/sim/climb.ts';
import { createGround, generateStage } from '../src/stage/index.ts';

const dt = 1 / 120, lines = [-11, -6, 0, 6, 11], offsets = [0, -2.3, 2.3, -3.6, 3.6];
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

export function climb(stage: StageData, ground: Ground, id: Bike, line: number, row: number, dodge: boolean) {
  const bike = new HillBike(stage, ground, id), race = bike.cheese!, car = bike.state, events: SimEvent[] = [];
  const cam = newCamera(), rig = new CameraRig(stage, ground, cam); rig.setCar(id);
  bike.setAids(LEVELS.off); race.reset(row);
  const aim = (s: number) => line * clamp(s / 68, 0, 1), hand = { ...neutral, steer: Math.atan(aim(30) / 30) / .65 };
  for (let i = 0; i < 120; i++) bike.step(dt, hand, events);
  const delay = new Float64Array(40), costs = new Float64Array(offsets.length);
  const seen: number[] = [];
  let wanted = 0, turns = 0, easing = 0;
  for (let i = 0; i < 120 * 66 && !bike.end; i++) {
    rig.update(car, 'chase', false, 0, dt);
    if (i % 8 === 0) {
      for (let j = 0; j < costs.length; j++) costs[j] = Math.abs(offsets[j]) * .25 + Math.abs(wanted - offsets[j]) * .18;
      for (const w of race.live.wheels) {
        if (w.number < 0 || w.age <= 0 || w.caught >= 0 || !visible(cam, w, ground)) continue;
        seen[w.number] ??= bike.time;
        if (!dodge || w.split >= 0) continue;
        const gap = -w.z - car.s;
        if (gap < -1) continue;
        const t = gap / Math.max(6, w.vz - car.vel[2] + 2);
        if (t > 2.6) continue;
        const cross = w.x + w.vx * t * .7, lane = aim(car.s - car.vel[2] * t), room = 1.5 + CHEESES[w.kind].width;
        for (let j = 0; j < costs.length; j++) costs[j] += Math.max(0, room - Math.abs(cross - lane - offsets[j])) * 6 / (1 + t);
      }
      const next = offsets[costs.indexOf(Math.min(...costs))];
      if (dodge && next !== wanted) { wanted = next; turns++; }
    }
    const old = delay[i % delay.length]; delay[i % delay.length] = wanted;
    const ahead = Math.max(4.2, car.speed * .9);
    const error = Math.atan2(aim(car.s + ahead) + old - car.d, ahead) - Math.atan2(car.vel[0], Math.max(.1, -car.vel[2]));
    hand.steer = clamp(error * 7 + car.angVel[1] * .56, -.95, .95);
    if (!car.wheels[0].contact && car.angVel[0] > .16) easing = .12;
    hand.throttle = easing > 0 ? .51 : 1; easing -= dt;
    if (id === 'secondwind') pedal(hand, car, i);
    events.length = 0; bike.step(dt, hand, events);
  }
  const warning = race.live.hit < 0 ? Infinity : bike.time - (seen[race.live.hit] ?? bike.time);
  return { id, line, row, dodge, turns, warning, time: bike.time, height: bike.height, end: bike.end };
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
  const args = process.argv.slice(2), bikes = (args.includes('--shed') ? Object.keys(FRAME).filter(solo) : BIKES).filter(id => !args.includes('--bike') || id === args[args.indexOf('--bike') + 1]);
  if (!bikes.length) throw new Error('No such bike');
  let eyes = 0, straight = 0, over = 0;
  const totals: Record<string, number> = {};
  let failed = false, least = Infinity;
  console.log('              looks up         stays put         best');
  for (const id of bikes) {
    let quickest = Infinity;
    const beaten = new Set<number>();
    const run = (dodge: boolean) => [0, 1, 2].map(row => lines.map(line => {
      const r = climb(stage, ground, id, line, row, dodge);
      if (!r.end || !Number.isFinite(r.time + r.height)) throw new Error(id + ' still going');
      const k = (dodge ? 'looks ' : 'stays ') + r.end; totals[k] = (totals[k] ?? 0) + 1;
      least = Math.min(least, r.warning);
      if (r.end === 'top') {
        if (dodge) { beaten.add(row); eyes++; quickest = Math.min(quickest, r.time); } else straight++;
        return '+';
      }
      return r.end[0];
    }).join('')).join(' ');
    const a = run(true), b = run(false);
    console.log(id.padEnd(13), a, b, quickest.toFixed(2));
    if (beaten.size === 3) over++; else failed = true;
    if (inGarage(id) && quickest >= hill.beat[id]) failed = true;
  }
  const n = bikes.length * 15;
  console.log('Over', over + '/' + bikes.length, 'bikes on all three rows,', eyes + '/' + n, 'looking up,', straight + '/' + n, 'staying put'); console.log(totals);
  let safe = 0, firsts = 0;
  console.log('              Full   Left           Middle          Right  Won in');
  for (const id of bikes) {
    const r = race(stage, ground, id);
    if (r.full && r.full <= 4) safe++; else failed = true;
    if (Number.isFinite(r.best)) firsts++; else failed = true;
    console.log(id.padEnd(14), r.full || '×', '   ', r.placings, r.best.toFixed(3));
  }
  console.log(safe + '/' + bikes.length, 'down upright and in the first four with full help,', firsts + '/' + bikes.length, 'can win upright unaided');
  const loan = new HillBike(stage, ground, 'conker');
  const kids = Array.from({ length: 10 }, (_, i) => ride(loan, hill.width * (i / 9 - .5) * 1.6, 'child', i));
  const bronze = kids.filter(r => r.height >= hill.bronze).length, wins = kids.filter(r => r.why === 'top').length;
  console.log('Least warning', least.toFixed(2) + ' s. Late steering with full help on the Conker', bronze + '/10 past bronze,', wins, 'over.');
  if (args.includes('--check') && (failed || bikes.length > 1 && (eyes < n / 2 || straight > n / 4) || least < 1 / 3 || bronze < 9 || wins < 1 || wins > 2)) process.exitCode = 1;
}
