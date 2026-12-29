/**
 * Ride every line with each bike. T = top, B = on your back, S = stuck, R = rock, X = outside the tape.
 *   bun tools/climb.ts [--hill sand] [--bike conker] [--shed] [--check] [--lines 25] [--map folder]
 * Use tools/cheese.ts for the three rows on Hard Cheese. --hill cheese still draws the map without dodging.
 * The maps show the face as seen from below. Each dot is where the back tyre got to.
 * With --check, fail if a garage bike can't beat its time or the clumsy rider is getting nowhere.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Surface, type Controls, type VehicleState, type GroundHit, type SimEvent, type StageData } from '../src/contracts.ts';
import { neutral, smoothSteering } from '../src/game/input.ts';
import { FRAME, type Bike } from '../src/shared/bikes.ts';
import { CLIMBERS, HILLS, room, rut, shelf, solo, type Hill } from '../src/shared/climb.ts';
import { inGarage } from '../src/shared/shed.ts';
import { Rng } from '../src/shared/rng.ts';
import { LIP, SLAB, spine, STEP } from '../src/shared/ascent.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp, smoothstep } from '../src/shared/mathx.ts';
import { HillBike, type End } from '../src/sim/climb.ts';
import { createGround, generateStage } from '../src/stage/index.ts';

const dt = 1 / 120, ways = ['flat out', 'nine tenths', 'feather', 'short shift', 'slow away'] as const;
const pedalling = ['legs', 'too soon', 'one blast', 'short toots', 'hold on'] as const;
type Way = typeof ways[number] | typeof pedalling[number] | 'child';
const code: Record<End, string> = { top: 'T', stuck: 'S', back: 'B', out: 'X', rock: 'R', cheese: 'C', home: 'H' };
const ink: Record<End, string> = { top: '#ffd04d', back: '#ff8355', stuck: '#73ccff', out: '#9d9e92', rock: '#d798ff', cheese: '#ffc538', home: '#92c47e' };
export interface Ride { id: Bike; x: number; s: number; time: number; height: number; why: End; way: Way | Rider; line: number; speed: number }

type Help = keyof typeof LEVELS;
const still = ['open', 'nine tenths', 'feather'] as const, learnt = ['off', 'light', 'medium'] as const;
type Rider = typeof still[number] | 'first' | 'knows' | 'exact' | 'wide' | typeof pedalling[number];
type Trial = Ride & { help: Help; go: number; way: Rider };
const levels = Object.keys(LEVELS) as Help[];

/** One decision every 50 ms. The response comes three pictures later, five on a familiar
 * hill, eight on the first evening. Look up the face, never at the result of another try. */
export function rider(hill: Hill, id: Bike, way: Rider, help: Help, go = 0, aim = 0) {
  const rng = new Rng(14317 + go, hill.seed), miss = (n: number) => rng.range(-n, n);
  const straight = way === 'open' || way === 'nine tenths' || way === 'feather';
  const first = way === 'first', knows = way === 'knows', feet = id === 'secondwind', delay = first ? 8 : knows ? 5 : 3;
  const error = miss(first ? hill.hill === 'rock' ? .04 : .07 : knows ? .038 : .005), early = miss(knows ? hill.hill === 'rock' ? .25 : .20 : .012);
  const near = first ? hill.hill === 'grass' ? 2.25 : .88 : knows ? hill.hill === 'rock' ? .96 : .72 : .06, a = miss(near), b = miss(near), c = miss(near);
  // Most take the rib in front. The two slowest motors and the pedals have time to go round the left.
  const lane = first ? go % 8 === 0 ? -1 : go % 8 === 1 ? 1 : 0 : feet || id === 'kettle' || id === 'conker' ? -1 : id === 'toaster' ? 1 : 0;
  const grass = hill.hill === 'grass', rock = hill.hill === 'rock', lip = grass ? STEP : rock ? SLAB : LIP;
  const want = (s: number) => rock ? shelf(s) + a + (b - a) * smoothstep(61, 78, s) + (c - b) * smoothstep(81, 97, s) :
    grass ? (-4.6 + a) * smoothstep(0, 60, s) + (8.75 + b - a) * smoothstep(61, 82, s) - (9.32 + b - c) * (first ? smoothstep(89, 104, s) : smoothstep(81, 100, s)) :
    spine(s, lane) + a + (b - a) * smoothstep(55, 71, s) + (c - b) * smoothstep(78, 94, s);
  const angle = straight ? aim : Math.atan((rock ? want(35) : want(52) + (grass && first ? lane * 8 : 0)) / (rock ? 35 : 52)) + error;
  const gate = { ...neutral, steer: clamp(angle / (.65 - .06 * LEVELS[help].lane), -1, 1) };
  const hand = { ...neutral, throttle: 1 }, stick = new Float64Array(delay), gas = new Float64Array(delay).fill(1);
  let i = 0, easing = 0, spent = false;
  const ride = (car: VehicleState) => {
    const s = car.s, v = car.speed, forward = -car.vel[2], k = i % delay;
    if (straight) {
      if (way === 'feather' && !car.wheels[0].contact && car.angVel[0] > .12) easing = .13;
      hand.throttle = way === 'nine tenths' ? .9 : easing > 0 ? .48 : 1;
      easing -= .05;
    } else {
      // A beginner looks a second up the hill and uses the keys. An old hand can plan a bend.
      const ahead = first ? Math.max(3, forward) : Math.max(5.4, forward * (feet ? 1.24 : grass && knows ? 1.10 : 1.03) + 1.5);
      const turn = Math.atan2(want(s + ahead) - car.d, ahead) - Math.atan2(car.vel[0], forward || .001);
      hand.steer = first ? smoothSteering(hand.steer, stick[k], v, .05) : stick[k];
      stick[k] = first ? s > 28 && Math.abs(turn) > .10 ? Math.sign(turn) : 0 : clamp(turn * (help === 'full' ? 4.8 : 2.7) + car.angVel[1] * .62, -1, 1);
      const time = (lip - s) / Math.max(grass || rock ? .9 : 2.8, forward) - delay * .05 - early;
      hand.throttle = gas[k];
      const slow = rock && v < 4.5;
      const clear = slow ? time > .16 || time < -.42 : time > .26 || time < -.10;
      gas[k] = first || way === 'wide' || clear ? 1 : slow ? .58 : grass && v < 4.5 ? .5 : .18;
    }
    if (feet && !first) {
      const [air, , , open] = car.shed!;
      hand.brake = Number(grass || rock ? Math.floor(car.shed![2] + .00001) % 2 === 0 : i % 24 < 12); hand.throttle = 1 - hand.brake;
      if (!straight && way !== 'wide' && s > lip - (grass || rock ? 1.4 : 2) && s < lip + .5) hand.brake = hand.throttle = 0;
      if (way === 'one blast') {
        hand.aero = !spent && s > (grass ? 64 : rock ? 58 : lip) && air >= .98 || open > 0 && air > .01;
        if (hand.aero) spent = true;
      } else hand.aero = way === 'legs' ? false : way === 'too soon' ? s > 16 && s < 30 :
        way === 'hold on' || way === 'open' ? air >= .99 || open > 0 && air > .01 : air >= (rock ? .98 : .87) || open > 0 && open < .5 || car.pos[1] > hill.rise - (rock ? 30 : 15);
    }
    i++;
    return hand;
  };
  return { gate, ride, angle };
}

export function trial(v: HillBike, way: Rider, help: Help, go = 0, aim = 0, watch?: (b: HillBike, hands: Controls) => void): Trial {
  const { id, hill } = v, controls = rider(hill, id, way, help, go, aim), events: SimEvent[] = [];
  v.setAids(LEVELS[help]); v.setAutoGears(true); v.place(0); v.cheese?.reset(go);
  v.step(1, controls.gate, events);
  let speed = 0;
  for (let i = 0; i < 1320 && !v.end; i++) {
    const hand = controls.ride(v.state);
    if (v.state.s < 30) speed = v.state.speed;
    events.length = 0; v.step(.05, hand, events); watch?.(v, hand);
  }
  if (!v.end || !Number.isFinite(v.state.s + v.state.d + v.height + v.time)) throw new Error([hill.name, id, way, help, go].join(' '));
  return { id, x: v.markX, s: v.markS, time: v.time, height: v.height, why: v.end, way, help, go, line: controls.angle * 180 / Math.PI, speed };
}

/** Same late yes-or-no steering as the child in clumsy.ts. A grown-up can aim at the gate and follow a strip of firm ground. */
export function ride(v: HillBike, line: number, way: Way, go = 0): Ride {
  const c = v.state, { hill, id } = v, events: SimEvent[] = [], hands = { ...neutral };
  const child = way === 'child', manual = way === 'short shift';
  v.setAids(child ? LEVELS.full : LEVELS.off); v.setAutoGears(!manual); v.place(0); if (child) v.cheese?.reset(go);
  const delay = Math.round((.28 + .14 * go / 9) / dt), watch = new Float64Array(delay);
  const want = (s: number) => {
    if (hill.hill === 'rock') return shelf(s) + line / hill.width * room(s) * Math.min(1, s / 48);
    if (hill.hill === 'grass') {
      const across = line * 1.5 / hill.width, side = Math.round(across);
      return rut(s, side) + (across - side) * Math.min(s / 6, 8);
    }
    return line * Math.min(1, s / hill.length);
  };
  if (!child) {
    hands.steer = clamp(Math.atan(want(25) / 25) / .65, -1, 1);
    for (let i = 0; i < 120; i++) v.step(dt, hands, events);
    hands.steer = 0;
  }
  let speed = 0, easing = 0, spent = false;
  for (let i = 0; i < 70 / dt && !v.end; i++) {
    const [x, y, z, w] = c.quat, yaw = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y));
    const ahead = Math.max(9, c.speed * .95), error = Math.atan2(want(c.s + ahead) - c.d, ahead) + yaw;
    if (child) {
      hands.steer = smoothSteering(hands.steer, watch[i % delay], c.speed, dt);
      watch[i % delay] = Math.abs(error) > .10 ? Math.sign(error) : 0;
    } else hands.steer = clamp(error * 2.5 + c.angVel[1] * .62, -.75, .75);
    if (c.s < 30) speed = c.speed;
    if (way === 'feather' && !c.wheels[0].contact && c.angVel[0] > .12) easing = .13;
    hands.throttle = way === 'nine tenths' && c.s >= 30 ? .9 : way === 'slow away' && c.s < 25 ? .5 : easing > 0 ? .48 : 1;
    easing -= dt;
    hands.shiftUp = manual && c.rpm > v.tuning.drive.limit * .82;
    hands.shiftDown = manual && c.gear > 1 && c.rpm < v.tuning.drive.shiftDown;
    if (id === 'secondwind' && !child) {
      const [air, , , open] = c.shed!;
      hands.brake = Number(i % 144 < 72); hands.throttle = 1 - hands.brake;
      if (way === 'too soon') hands.aero = c.s > 16 && c.s < 30;
      if (way === 'one blast') {
        hands.aero = (!spent && air >= .98) || (open > 0 && air > .01);
        if (hands.aero) spent = true;
      }
      if (way === 'short toots') hands.aero = air >= .87 || open > 0 && open < .5 || v.height > hill.rise - 15;
      if (way === 'hold on') hands.aero = air >= .99 || open > 0 && air > .01;
    }
    events.length = 0; v.step(dt, hands, events);
  }
  if (!v.end || !Number.isFinite(c.s + c.d + v.height + v.time)) throw new Error([id, hill.name, line, way].join(' '));
  return { id, x: v.markX, s: v.markS, time: v.time, height: v.height, why: v.end, way, line, speed };
}

const best = (a: Ride, b: Ride) => Number(b.why === 'top') - Number(a.why === 'top') || b.height - a.height || a.time - b.time;
const show = (r: Ride) => code[r.why] + (r.why === 'top' ? r.time.toFixed(2) + 's' : r.height.toFixed(1) + 'm');
function map(hill: Hill, stage: StageData, rides: Ride[]) {
  const svg = ['<svg width="1080" height="744" xmlns="http://www.w3.org/2000/svg" fill="#ede9dd" font-family="sans-serif" font-size="18"><rect width="100%" height="100%" fill="#181b1c"/>'];
  const y = (h: number) => (645 - h / hill.rise * 540).toFixed(1), x = (d: number) => (556 + d * 455 / hill.width).toFixed(1);
  svg.push(`<text x="48" y="52" font-weight="bold" font-size="30">${hill.name}</text><text x="1020" y="52" text-anchor="end">${rides.length} rides · ${rides.filter(r => r.why === 'top').length} over the top</text>`);
  const strips = new Map<string, string[]>(), ground = createGround(stage);
  const hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, wet: 0, surface: Surface.Grass };
  const tone = (d: number, s: number) => {
    if (hill.hill === 'rock') {
      const side = (d - shelf(s)) / room(s);
      return side < -1 ? '#282c30' : side > 1 ? '#131518' : Math.abs(side) > .65 ? '#404143' : '#5c5b59';
    }
    const surface = ground.sample(d, -s, hit).surface;
    if (hill.hill === 'sand') return surface === Surface.FirmSand ? '#694f37' : '#49382b';
    if ([-1, 0, 1].some(side => Math.abs(d - rut(s, side)) < .6)) return '#70634b';
    return surface === Surface.Mud ? '#4d352b' : surface === Surface.Grass ? '#324633' : '#4a4a49';
  };
  // Walk each column from the gate upwards. At the first crossing of a height, paint what the tyre finds there.
  for (let i = 0; i < 182; i++) {
    const d = hill.width * ((i + .5) / 91 - 1);
    let s = 29, paint = '', start = 0;
    for (let j = 1; j <= 181; j++) {
      while (s < hill.length && ground.height(hill.hill === 'rock' ? shelf(s) : d, -s) < (j - .5) * hill.rise / 180) s += .2;
      const now = j > 180 ? '' : tone(d, s);
      if (now !== paint) {
        if (paint) {
          if (!strips.has(paint)) strips.set(paint, []);
          strips.get(paint)!.push(`M${103.5 + i * 5} ${648 - start * 3}v-${3 * (j - start)}`);
        }
        start = j; paint = now;
      }
    }
  }
  for (const [ink, paths] of strips) svg.push(`<path d="${paths.join('')}" fill="none" stroke="${ink}" stroke-width="5.1"/>`);
  const rocks = stage.colliders.circles;
  svg.push('<clipPath id="bank"><rect x="101" y="105" width="910" height="540"/></clipPath><g clip-path="url(#bank)">');
  for (let i = 0; i < rocks.length; i += 5) svg.push(`<ellipse cx="${x(rocks[i])}" cy="${y(ground.height(rocks[i], rocks[i + 1]))}" rx="${rocks[i + 2] * 455 / hill.width}" ry="${rocks[i + 2] * 540 / hill.rise}" fill="#17191c" stroke="#797876"/>`);
  svg.push('</g>');
  for (let h = 0; h < hill.rise + 1; h += 10) svg.push(`<text x="38" y="${y(h)}">${h}m</text><path stroke="#bdbdb6" opacity=".36" d="M101 ${y(h)}h910"/>`);
  for (let d = -1; d <= 1; d += .25) svg.push(`<path stroke="#bbb" opacity=".17" d="M${x(d * hill.width)} 104v540"/>`);
  for (const r of rides) svg.push(`<circle cx="${x(r.x)}" cy="${y(r.height)}" r="${r.way === 'child' || r.way === 'first' ? 7 : 3}" opacity=".75" stroke="${r.way === 'child' || r.way === 'first' ? 'white' : 'none'}" fill="${ink[r.why]}"><title>${r.id}, ${r.way}, line ${r.line.toFixed(1)}, x ${r.x.toFixed(1)}, s ${r.s.toFixed(1)}, ${show(r)}</title></circle>`);
  Object.entries(ink).forEach(([why, fill], i) => svg.push(`<text x="${65 + i * 150}" y="706" fill="${fill}">● ${why}</text>`));
  return svg.join('\n') + '<text x="896" y="706">◯ child</text></svg>';
}

/** Cover every ray that could meet the crest. Take the limits of the actual steering help at the gate. */
export function measure(v: HillBike, lines = 25) {
  const { hill } = v, rides: Trial[] = [];
  const reach = Math.atan(hill.width / (hill.hill === 'sand' ? 108 : hill.length));
  for (const help of levels) {
    const limit = Math.min(reach, .63 + (Math.atan(hill.width * .96 / hill.length) - .63) * LEVELS[help].lane * .25);
    for (const way of still) for (let i = 0; i < lines; i++) {
      const aim = limit * (2 * i / (lines - 1) - 1);
      for (let row = 0; row < (v.cheese ? 3 : 1); row++) rides.push(trial(v, way, help, row, aim));
    }
  }
  for (let i = 0; i < 40; i++) {
    rides.push(trial(v, 'first', 'full', i * 2), trial(v, 'first', 'full', i * 2 + 1));
    for (const help of learnt) rides.push(trial(v, 'knows', help, i));
    rides.push(trial(v, 'exact', 'medium', i));
  }
  return rides;
}

const total = (r: Trial[], at: 'top' | number = 'top') => r.filter(x => at === 'top' ? x.why === 'top' : x.height >= at).length;
function table(hill: Hill, bikes: Bike[], rides: Trial[], check: boolean) {
  const fail = (what: string) => { if (check) { console.error(hill.name, what); process.exitCode = 1; } };
  console.log('\n' + hill.name, '      still    first of 80    knows of 40   exact    time / beat');
  console.log('            all helps    B   S   G   off lit med   of 40     seconds');
  const scores = new Map<Bike, number>();
  for (const id of bikes) {
    const gs = rides.filter(x => x.id === id), first = gs.filter(x => x.way === 'first');
    const fixed = gs.filter(x => x.way === 'open' || x.way === 'nine tenths' || x.way === 'feather');
    const bronze = total(first, hill.bronze), silver = total(first, hill.silver), gold = total(first);
    const wins = learnt.map(h => total(gs.filter(x => x.way === 'knows' && x.help === h)));
    const exact = gs.filter(x => x.way === 'exact' && x.why === 'top').sort(best);
    const time = exact[Math.floor(exact.length / 2)]?.time ?? Infinity, target = inGarage(id) ? hill.beat[id] : undefined;
    const numbers = (ns: number[]) => ns.map(x => String(x).padStart(3)).join(' ');
    console.log(id.padEnd(12), (total(fixed) + '/' + fixed.length).padStart(7), ' ', numbers([bronze, silver, gold]), ' ', numbers(wins), '  ', String(exact.length).padStart(3), '  ', Number.isFinite(time) ? time.toFixed(2) : '–', '/', target ?? '–');
    const through = fixed.find(x => x.why === 'top');
    if (through) fail(id + ' straight through, ' + through.way + ', ' + through.help + ', aim ' + through.line.toFixed(3) + '°, row ' + through.go);
    if (bronze < 72 || gold > 8) fail(id + ' first evening');
    if (exact.length < 36 || target && (time >= target || time < target * .86)) fail(id + ' check the time on the good line');
    if (target) {
      if (Math.min(...wins) < 8) fail(id + ' no reliable way up without help');
      scores.set(id, wins.reduce((a, b) => a + b, 0));
    }
  }
  const garage = rides.filter(x => inGarage(x.id)), firsts = garage.filter(x => x.way === 'first'), known = garage.filter(x => x.way === 'knows');
  if (bikes.length > 1 && garage.length) {
    const silver = total(firsts, hill.silver) / firsts.length, success = total(known) / known.length;
    if (silver < .3 || silver > .5) fail('silver on the first evening');
    if (success < .3 || success > .6) fail('knowing the hill');
  }
  return scores;
}

if (import.meta.main) {
  const args = process.argv.slice(2), get = (name: string) => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
  const hills = HILLS.filter(h => get('--hill') ? get('--hill') === h.hill : h.hill !== 'cheese'), lines = Math.max(3, Number(get('--lines') ?? 25) | 0);
  const bikes = (args.includes('--shed') ? Object.keys(FRAME).filter(solo) : CLIMBERS).filter(b => !get('--bike') || get('--bike') === b);
  if (!hills.length || !bikes.length) throw new Error('No such hill or motorbike');
  const check = args.includes('--check'), folder = get('--map'); if (folder) mkdirSync(folder, { recursive: true });
  const tops = new Set<Bike>();
  for (const hill of hills) {
    const stage = await generateStage(hill), ground = createGround(stage), rides: Ride[] = [];
    if (hill.hill !== 'cheese') {
      const trials = bikes.flatMap(id => measure(new HillBike(stage, ground, id), check ? Math.max(25, lines) : lines));
      table(hill, bikes, trials, check);
      if (folder) { await Bun.write(join(folder, hill.hill + '.svg'), map(hill, stage, trials)); await Bun.write(join(folder, hill.hill + '.json'), JSON.stringify(trials)); }
      continue;
    }
    console.log('\n' + hill.name, hill.rise + 'm', lines, 'lines ×', ways.length, 'ways');
    for (const id of bikes) {
      const bike = new HillBike(stage, ground, id), group: Ride[] = [];
      const waysUp = (id === 'secondwind' ? pedalling : ways).map(way => {
        let line = '';
        for (let i = 0; i < lines; i++) {
          const r = ride(bike, hill.width * .94 * (i * 2 / (lines - 1) - 1), way);
          group.push(r); line += code[r.why];
        }
        return line;
      });
      const first = group.sort(best)[0], n = group.filter(r => r.why === 'top').length;
      const target = inGarage(id) ? hill.beat[id] : 0;
      if (check && target && (first.why !== 'top' || first.time >= target)) {
        console.error(hill.name, id, 'could not beat', target, 'seconds'); process.exitCode = 1;
      }
      if (id === 'secondwind') {
        const high = (way: Way) => group.find(r => r.way === way)!;
        const kids = Array.from({ length: 10 }, (_, i) => ride(bike, hill.width * (i / 9 - .5) * 1.6, 'child', i));
        const bronze = kids.filter(r => r.height >= hill.bronze).length;
        console.log(pedalling.map(w => w + ' ' + show(high(w))).join(', '), '· hold go', bronze + '/10 bronze or better');
        if (check && (high('legs').height < hill.bronze || high('legs').height >= hill.silver ||
          high('too soon').height >= hill.silver || high('one blast').height < hill.silver || high('short toots').why !== 'top' || bronze < 9)) {
          console.error(hill.name, 'check the pedals and the timing of the horn'); process.exitCode = 1;
        }
        rides.push(...kids);
      }
      if (n) tops.add(id); rides.push(...group);
      console.log(id.padEnd(14), String(n).padStart(3), show(first).padEnd(9), first.line.toFixed(1).padStart(6), first.way.padEnd(12), waysUp.join(' '));
    }
    const loan = new HillBike(stage, ground, 'conker');
    const children = Array.from({ length: 10 }, (_, i) => ride(loan, hill.width * (i / 9 - .5) * 1.6, 'child', i));
    const bronze = children.filter(r => r.height >= hill.bronze).length, gold = children.filter(r => r.why === 'top').length;
    if (check && (bronze < 9 || gold < 1 || gold > 2)) {
      console.error(hill.name, 'child with full help', bronze, 'bronze or better,', gold, 'gold'); process.exitCode = 1;
    }
    rides.push(...children);
    console.log('Child, full help', children.map(show).join(' '));
    if (folder) { await Bun.write(join(folder, hill.hill + '.svg'), map(hill, stage, rides)); await Bun.write(join(folder, hill.hill + '.json'), JSON.stringify(rides)); }
  }
  if (tops.size) console.log(tops.size + '/' + bikes.length, 'up, still trying:', bikes.filter(b => !tops.has(b)).join(' ') || 'none');
}
