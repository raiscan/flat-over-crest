/**
 * Compare fixed lines, late steering, a practised route and the same route ridden precisely.
 *   bun tools/climb.ts [--hill sand] [--bike conker] [--shed] [--check] [--lines 25] [--jobs 4] [--map folder]
 * The maps show the face as seen from below. Each dot is where the back tyre got to.
 * See also tools/cheese.ts for the view of the wheels from the saddle and the race down.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Surface, type Controls, type VehicleState, type GroundHit, type SimEvent, type StageData } from '../src/contracts.ts';
import { neutral, smoothSteering } from '../src/game/input.ts';
import { FRAME, type Bike } from '../src/shared/bikes.ts';
import { CLIMBERS, HILLS, room, rut, shelf, solo, type Hill } from '../src/shared/climb.ts';
import { inGarage } from '../src/shared/shed.ts';
import { Rng } from '../src/shared/rng.ts';
import { LIP, SILL, SLAB, spine, STEP } from '../src/shared/ascent.ts';
import { LEVELS } from '../src/shared/help.ts';
import { clamp, smoothstep } from '../src/shared/mathx.ts';
import { HillBike, type End } from '../src/sim/climb.ts';
import { createGround, generateStage } from '../src/stage/index.ts';

const pedalling = ['legs', 'too soon', 'one blast', 'short toots', 'hold on'] as const;
const ink: Record<End, string> = { top: '#ffd04d', back: '#ff8355', stuck: '#73ccff', out: '#9d9e92', rock: '#d798ff', cheese: '#ffc538', home: '#92c47e' };
type Help = keyof typeof LEVELS;
const still = ['open', 'nine tenths', 'feather'] as const, learnt = ['off', 'light', 'medium'] as const;
// A single sweep at a steady throttle, repeated against each of the three rows.
const touches = [
  { throttle: .7, steer: 1, seconds: .4, aim: 0 },
  { throttle: .8, steer: 1, seconds: .4, aim: 0 },
  { throttle: .45, steer: -1, seconds: .3, aim: 0 },
  { throttle: .7, steer: -1, seconds: 1.1, aim: -8 },
];
type Rider = typeof still[number] | 'once' | 'first' | 'knows' | 'exact' | 'wide' | typeof pedalling[number];
type Trial = {
  id: Bike; help: Help; way: Rider; go: number; line: number;
  x: number; s: number; height: number; time: number; why: End; speed: number;
};
const levels = Object.keys(LEVELS) as Help[];

/** One decision every 50 ms. The response comes three pictures later, five on a familiar
 * hill, eight on the first evening. Look up the face, never at the result of another try. */
export function rider(hill: Hill, id: Bike, way: Rider, help: Help, go = 0, aim = 0) {
  const rng = new Rng(14317 + go, hill.seed), miss = (n: number) => rng.range(-n, n);
  const touch = way === 'once' ? touches[Math.floor(go / 3)] : null;
  const straight = way === 'open' || way === 'nine tenths' || way === 'feather';
  const first = way === 'first', knows = way === 'knows', feet = id === 'secondwind', delay = first ? 8 : knows ? 5 : 3;
  const sand = hill.hill === 'sand', grass = hill.hill === 'grass', rock = hill.hill === 'rock', cheese = hill.hill === 'cheese';
  const lip = grass ? STEP : rock ? SLAB : cheese ? SILL : LIP;
  const error = miss(first ? rock ? .04 : .07 : knows ? .038 : .005);
  const early = miss(knows ? rock || cheese ? .25 : .20 : .012);
  const near = first ? grass ? 2.25 : .88 : knows ? cheese ? 1.3 : rock ? .96 : .72 : .06;
  const a = miss(near), b = miss(near), c = miss(near);
  // On the dune most take the rib in front. The two slowest motors and the pedals can go round the left.
  const lane = first ? go % 8 === 0 ? -1 : go % 8 === 1 ? 1 : 0 : feet || id === 'kettle' || id === 'conker' ? -1 : id === 'toaster' ? 1 : 0;
  // Dodge to the right of the big cheese. The heavy bikes need the short grass sooner.
  // Long Weekend is slow to turn, and its back wheel gets to the planks a moment later.
  const long = id === 'longweekend', heavy = long || id === 'kettle', across = heavy ? 3.8 : 4.1;
  const back = (s: number) => heavy ? smoothstep(58, id === 'kettle' ? 86 : 83, s) : smoothstep(67, 90, s);
  const want = (s: number) => cheese ? (across + a) * smoothstep(14, 48, s) - (across + a - b) * back(s) + (c - b) * smoothstep(86, 104, s) :
    rock ? shelf(s) + a + (b - a) * smoothstep(61, 78, s) + (c - b) * smoothstep(81, 97, s) :
    grass ? (-4.6 + a) * smoothstep(0, 60, s) + (8.75 + b - a) * smoothstep(61, 82, s) - (9.32 + b - c) * (first ? smoothstep(89, 104, s) : long ? smoothstep(79, 97, s) : smoothstep(81, 100, s)) :
    spine(s, lane) + a + (b - a) * smoothstep(55, 71, s) + (c - b) * smoothstep(78, 94, s);
  const rate = .65 - .06 * LEVELS[help].lane;
  // With one correction, set the heading at the gate to the nearest tick at full lock.
  const angle = touch ? Math.round(-touch.aim * Math.PI / 180 / rate * 120) * rate / 120 :
    straight ? aim : cheese ? error : Math.atan((rock ? want(35) : want(52) + (grass && first ? lane * 8 : 0)) / (rock ? 35 : 52)) + error;
  const gate = { ...neutral, steer: clamp(angle / rate, -1, 1) };
  const hand = { ...neutral, throttle: 1 }, stick = new Float64Array(delay), gas = new Float64Array(delay).fill(1);
  let i = 0, easing = 0, spent = false;
  const ride = (car: VehicleState) => {
    const s = car.s, v = car.speed, forward = -car.vel[2], k = i % delay;
    if (touch) {
      hand.steer = i * .05 < touch.seconds ? touch.steer : 0;
      hand.throttle = touch.throttle;
    } else if (straight) {
      if (way === 'feather' && !car.wheels[0].contact && car.angVel[0] > .12) easing = .13;
      hand.throttle = way === 'nine tenths' ? .9 : easing > 0 ? .48 : 1;
      easing -= .05;
    } else {
      // A beginner looks a second up the hill and uses the keys. An old hand can plan a bend.
      const ahead = first ? Math.max(3, forward) : Math.max(5.4, forward * (feet ? 1.24 : grass && knows ? 1.10 : 1.03) + 1.5);
      const turn = Math.atan2(want(s + ahead) - car.d, ahead) - Math.atan2(car.vel[0], forward || .001);
      hand.steer = first ? smoothSteering(hand.steer, stick[k], v, .05) : stick[k];
      stick[k] = first ? s > 28 && Math.abs(turn) > .10 ? Math.sign(turn) : 0 : clamp(turn * (help === 'full' ? 4.8 : 2.7) + car.angVel[1] * .62, -1, 1);
      const time = (lip - s) / Math.max(sand ? 2.8 : .9, forward) - delay * .05 - early;
      hand.throttle = gas[k];
      const slow = (rock || cheese) && v < 4.5;
      const clear = slow ? time > .16 || time < (cheese ? -.18 : -.42) : time > .26 || time < (long ? -.14 : -.10);
      const ease = !sand && v < 4.5 ? rock ? .58 : .5 : .18;
      gas[k] = first || way === 'wide' || clear ? 1 : ease;
    }
    if (feet && !first) {
      const [air, , , open] = car.shed!;
      hand.brake = Number(sand ? i % 24 < 12 : Math.floor(car.shed![2] + .00001) % 2 === 0); hand.throttle = 1 - hand.brake;
      if (!straight && way !== 'wide' && s > lip - (sand ? 2 : 1.4) && s < lip + .5) hand.brake = hand.throttle = 0;
      if (way === 'one blast') {
        hand.aero = !spent && s > (grass ? 64 : rock || cheese ? 58 : lip) && air >= .98 || open > 0 && air > .01;
        if (hand.aero) spent = true;
      } else hand.aero = way === 'legs' ? false : way === 'too soon' ? s > 16 && s < 30 :
        way === 'hold on' || way === 'open' ? air >= .99 || open > 0 && air > .01 : air >= (rock || cheese ? .98 : .87) || open > 0 && open < .5 || car.pos[1] > hill.rise - (rock || cheese ? 30 : 15);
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

const best = (a: Trial, b: Trial) => Number(b.why === 'top') - Number(a.why === 'top') || b.height - a.height || a.time - b.time;
const show = (r: Trial) => r.why + ' ' + (r.why === 'top' ? r.time.toFixed(2) + 's' : r.height.toFixed(1) + 'm');
function map(hill: Hill, stage: StageData, rides: Trial[]) {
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
    if (hill.hill === 'cheese') return [-11, -6, 0, 6, 11].some(lane => Math.abs(d - lane) < 1) ? '#536637' : '#324633';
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
  for (const r of rides) svg.push(`<circle cx="${x(r.x)}" cy="${y(r.height)}" r="${r.way === 'first' ? 7 : 3}" opacity=".75" stroke="${r.way === 'first' ? 'white' : 'none'}" fill="${ink[r.why]}"><title>${r.id}, ${r.way}, line ${r.line.toFixed(1)}, x ${r.x.toFixed(1)}, s ${r.s.toFixed(1)}, ${show(r)}</title></circle>`);
  Object.entries(ink).filter(([why]) => why !== 'home').forEach(([why, fill], i) => svg.push(`<text x="${65 + i * 150}" y="706" fill="${fill}">● ${why}</text>`));
  return svg.join('\n') + '<text x="945" y="706">◯ first</text></svg>';
}

/** Cover every ray that could meet the crest. Take the limits of the actual steering help at the gate. */
export function measure(v: HillBike, lines = 25) {
  const { hill } = v, rides: Trial[] = [];
  const reach = Math.atan(hill.width / (hill.hill === 'sand' ? 108 : hill.length));
  for (const help of levels) {
    const limit = Math.min(reach, .63 + (Math.atan(hill.width * .96 / hill.length) - .63) * LEVELS[help].lane * .25);
    if (v.cheese && v.id !== 'secondwind') for (let go = 0; go < 3 * touches.length; go++) rides.push(trial(v, 'once', help, go));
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
    const once = gs.find(x => x.way === 'once' && x.why === 'top');
    if (once) fail(id + ' one correction, ' + once.help + ', row ' + once.go % 3 + ', ' + JSON.stringify(touches[Math.floor(once.go / 3)]));
    // The bikes from the shed ride for fun and win nothing.
    if (bronze < 72 || gold > (inGarage(id) ? 8 : 16)) fail(id + ' first evening');
    if (exact.length < 36 || target && (time >= target || time < target * .86)) fail(id + ' check the time on the good line');
    if (target) {
      if (Math.min(...wins) < 8) fail(id + ' no reliable way up without help');
      scores.set(id, wins.reduce((a, b) => a + b, 0));
    }
  }
  const garage = rides.filter(x => inGarage(x.id)), firsts = garage.filter(x => x.way === 'first'), known = garage.filter(x => x.way === 'knows');
  if (bikes.length > 1 && garage.length) {
    const silver = total(firsts, hill.silver) / firsts.length, success = total(known) / known.length;
    // On Hard Cheese silver is less than a metre above the planks.
    if (silver < .3 || silver > (hill.hill === 'cheese' ? .6 : .5)) fail('silver on the first evening');
    if (success < .3 || success > .6) fail('knowing the hill');
  }
  return scores;
}

// A worker measures whole bikes. The table and the map always stay in garage order.
async function bank(hill: Hill, bikes: Bike[], lines: number) {
  const stage = await generateStage(hill), ground = createGround(stage);
  return bikes.flatMap(id => measure(new HillBike(stage, ground, id), lines));
}

async function ridesOn(hill: Hill, bikes: Bike[], lines: number, jobs: number) {
  const n = Math.min(jobs, bikes.length);
  if (n === 1) return bank(hill, bikes, lines);
  const batches = await Promise.all(Array.from({ length: n }, async (_, slot) => {
    const group = bikes.filter((_, i) => i % n === slot);
    const p = Bun.spawn([process.execPath, import.meta.path, '--hill', hill.hill, '--lines', String(lines), '--batch', group.join(',')], { stdout: 'pipe', stderr: 'inherit' });
    const text = await new Response(p.stdout).text();
    if (await p.exited) throw new Error(hill.name + ' on ' + group.join(', '));
    return JSON.parse(text) as Trial[];
  }));
  return bikes.flatMap((id, i) => batches[i % n].filter(r => r.id === id));
}

if (import.meta.main) {
  const args = process.argv.slice(2), get = (name: string) => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
  const check = args.includes('--check'), folder = get('--map'), batch = get('--batch')?.split(',');
  const hills = HILLS.filter(h => !get('--hill') || get('--hill') === h.hill);
  const lines = Math.max(check ? 25 : 3, Number(get('--lines') ?? 25) | 0), jobs = Math.max(1, Number(get('--jobs') ?? 4) | 0);
  const bikes = (args.includes('--shed') || batch ? Object.keys(FRAME).filter(solo) : CLIMBERS).filter(id => batch ? batch.includes(id) : !get('--bike') || get('--bike') === id);
  if (!hills.length || !bikes.length) throw new Error('No such hill or motorbike');
  if (folder) mkdirSync(folder, { recursive: true });
  const totals = new Map<Bike, number>();
  for (const hill of hills) {
    if (batch) { console.log(JSON.stringify(await bank(hill, bikes, lines))); continue; }
    const rides = await ridesOn(hill, bikes, lines, jobs);
    for (const [id, wins] of table(hill, bikes, rides, check)) totals.set(id, (totals.get(id) ?? 0) + wins);
    if (folder) {
      await Bun.write(join(folder, hill.hill + '.svg'), map(hill, await generateStage(hill), rides));
      await Bun.write(join(folder, hill.hill + '.json'), JSON.stringify(rides));
    }
  }
  if (totals.size > 1 && hills.length === HILLS.length) {
    const order = [...totals].sort((a, b) => a[1] - b[1]), [least, low] = order[0], [most, high] = order[order.length - 1];
    console.log('\nOn a familiar line, out of', 40 * hills.length * learnt.length, 'tries,', least, low, 'to', most, high);
    if (check && high > 2 * low) { console.error('One bike wins more than twice as often as another'); process.exitCode = 1; }
  }
}
