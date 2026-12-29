/**
 * How does somebody get on who is six, holds "go" all the time, presses left or right a bit late and reads only the red signs?
 * The same steering keys, driving help and rescue as in the game; no picture. One process per stage.
 *   bun tools/clumsy.ts [--car vesper] [--stages glen-1,col-2|career|lr,c1] [--levels off,light,strong+turning2] [--engine 3] [--fit thumbs|road|snow|gravel] [--real] [--jobs 5] [--tries 1] [--aside]
 *   bun tools/clumsy.ts --one nose-1 --cars vesper,daft,conker --levels full --child --edge   one stage made once for all three
 * --held: three drives holding left, neither, then right, from start to finish.
 * --edge: the least room left between the middle of the car and the edge of the road, and how often they went over.
 * At the end the sums over all stages: a level is worth having if everybody gets on clearly better with it than with the one below.
 * Roads of the career by their short names; for a rally (lr) also which place they come in there, at the first four tries, against the seven others.
 * --aside: at a fork they take the other way. --tries: so often each of them, every time a little quicker or slower to react. Behind the times: where somebody was put back on the road, and why (r = on the roof, l = lost, w = wedged).
 * Drivers: child = never lets go of "go", steers only once the nose points the wrong way; learner = brakes for the orange and red signs and half foresees where the nose will be;
 * grown-up = brakes for the yellow ones too and foresees the turn of the car.
 */
import type { Aids, CarId, Controls, Fit, SimEvent } from '../src/contracts.ts';
import { smoothSteering } from '../src/game/input.ts';
import { knownMedals } from '../src/game/medals.ts';
import { Rescue, overEdge, room } from '../src/game/rescue.ts';
import { awardMedal } from '../src/game/rules.ts';
import { LEVELS as LICENCES, letUp, ROADS, standings, type Run } from '../src/shared/career.ts';
import { noseTimes } from '../src/shared/ascent-clock.ts';
import { oneSet, suits } from '../src/shared/fit.ts';
import { LEVELS } from '../src/shared/help.ts';
import { createVehicle } from '../src/sim/index.ts';
import { TEAM, tuningFor } from '../src/sim/tuning.ts';
import { createGround, generateStage, stageById, STAGES } from '../src/stage/index.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, car = opt('car', 'vesper') as CarId, engine = Number(opt('engine', '0')) as Fit['engine'], tyres = opt('fit', 'team'), levels = opt('levels', 'strong').split(','), one = opt('one', ''), held = args.includes('--held'), tries = held ? 3 : Number(opt('tries', '1'));
/** a level of the driving help, with single kinds of it at another strength */
const aidsOf = (text: string) => { const [level, ...but] = text.split('+'); return { ...LEVELS[level as keyof typeof LEVELS], ...Object.fromEntries(but.map(b => [b.slice(0, -1), Number(b.at(-1))])) } as Aids; };
const short = (s: { id: string }) => s.id.replace('random-career-', ''), rallies = LICENCES.map(l => ({ level: l, ...l.rally }));
if (!one) {
  const todo = opt('stages', STAGES.map(s => s.id).join(',')).split(',').flatMap(w => w === 'career' ? ROADS.map(short) : rallies.find(r => r.id === w)?.roads.map(short) ?? [w]), out: Record<string, string> = {}, order = [...todo];
  await Promise.all(Array.from({ length: Number(opt('jobs', '5')) }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', import.meta.path, ...args, '--one', id], { stdout: 'pipe', stderr: 'inherit' }); out[id] = await new Response(p.stdout).text(); await p.exited; } }));
  console.log('stage     help             driver   time     medal    rescues  hits  off the road'); for (const id of order) process.stdout.write(out[id]);
  const sums = new Map<string, number[]>(), took = new Map<string, number>(); // rescues, hits, seconds off the road, seconds in all, points for medals, never arrived
  for (const line of Object.values(out).join('').trim().split('\n')) {
    const [id, level, driver, time, medal, rescues, hits, off] = line.trim().split(/\s+/), sum = sums.get(`${level} ${driver}`) ?? [0, 0, 0, 0, 0, 0], [min, s] = time.split(':').map(Number);
    [Number(rescues), Number(hits), Number(off), time === 'never' ? 900 : min * 60 + s, ({ gold: 3, silver: 2, bronze: 1 } as Record<string, number>)[medal] ?? 0, Number(time === 'never')].forEach((x, i) => { sum[i] += x; }); sums.set(`${level} ${driver}`, sum); took.set(`${id} ${level} ${driver}`, time === 'never' ? 900 : min * 60 + s);
  }
  console.log('\nhelp             driver    rescues  hits  off the road     time  medals (gold 3, silver 2, bronze 1)  never');
  for (const [k, [rescues, hits, off, time, points, never]] of [...sums].sort((a, b) => a[0].split(' ')[1].localeCompare(b[0].split(' ')[1]))) console.log(`${k.split(' ')[0].padEnd(16)} ${k.split(' ')[1].padEnd(9)} ${String(rescues).padStart(6)} ${String(hits).padStart(5)} ${off.toFixed(0).padStart(11)} s ${time.toFixed(0).padStart(6)} s ${String(points).padStart(7)} ${String(never).padStart(37)}`);
  for (const r of rallies.filter(r => r.roads.every(q => out[short(q)]))) {
    console.log(`\n${r.name}: place at the first four tries, always driving like this; behind the first`);
    for (const k of sums.keys()) { const runs: Run[] = r.roads.map(q => ({ time: took.get(`${short(q)} ${k}`)!, car })), tries = [0, 1, 2, 3].reduce<{ n: number; out: string[] }>(a => { const rows = standings(r.level, a.n, runs), i = rows.findIndex(q => q.who < 0); a.out.push(`${i + 1}. (${(rows[i]!.time - rows[0]!.time).toFixed(0)} s)`); a.n = letUp(r.level, a.n, runs); return a; }, { n: 0, out: [] }).out; console.log(`${k.split(' ')[0]!.padEnd(16)} ${k.split(' ')[1]!.padEnd(9)} ${tries.join('  ')}`); }
  }
} else {
  const spec = stageById(one) ?? ROADS.find(s => short(s) === one)!, stage = await generateStage(spec), ground = createGround(stage), road = stage.road, DT = 1 / 120;
  const cars = opt('cars', car).split(',') as CarId[];
  const slow = (grade: number) => [9, 11, 14, 17.5, 22, 28, 60][grade] ?? 60; // m/s that a sign asks for
  for (const car of cars) for (const level of levels) for (const [driver, foresight, reads, late, least] of [['child', 0, -1, 0.35, 0.10], ['learner', 0.4, 3, 0.3, 0.08], ['grown-up', 1, 4, 0.25, 0.06], ['gamer', 1, 4, 0.18, 0.05]] as const) {
    if (args.includes('--child') && driver !== 'child') continue;
    const fit = oneSet(spec, { ...TEAM, engine, ...(tyres === 'thumbs' ? suits(spec, car, args.includes('--real')) : { tyres }) } as Fit);
    const medals = spec.place === 'nose' ? noseTimes(car, args.includes('--real')) : knownMedals(spec);
    for (let go = 0; go < tries; go++) { const v = createVehicle(stage, ground, car, tuningFor(car, fit, args.includes('--real'))), c = v.state, events: SimEvent[] = [], rescue = new Rescue(); v.setAids(aidsOf(level)); let steer = 0, time = 0, resets = 0, hits = 0, off = 0, spare = Infinity, drops = 0, down = false, resetAt = 0, calm = 0; const seen: { key: number; go: boolean; brake: boolean }[] = [], where: string[] = [];
    v.place(0); const n = Math.round(late * (1 + 0.4 * (go && (go - 0.7) / (tries - 1) - 0.5)) / DT);
    while (c.s < road.length && time < 900) {
      const at = Math.min(road.count - 1, Math.max(0, Math.round(c.s - road.s0))), speed = Math.hypot(c.vel[0], c.vel[2]), [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y));
      const j = Math.min(road.count - 1, at + Math.round(Math.max(9, speed * 0.95))), way = args.includes('--aside') && stage.joker || road, want = Math.atan2(-(way.x[j] - c.pos[0]), -(way.z[j] - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * (late + 0.12) * foresight;
      const sign = stage.notes.find(q => q.kind === 'corner' && q.apex > c.s - 4 && q.s < c.s + Math.max(25, speed * 2.2)), must = !sign || sign.grade! > reads ? 99 : slow(sign.grade!);
      seen.push({ key: err > least ? -1 : err < -least ? 1 : 0, go: speed < must, brake: speed > must + 4 }); const act = seen[Math.max(0, seen.length - 1 - n)];
      steer = smoothSteering(steer, held ? go - 1 : act.key, c.speed, DT); const k: Controls = { throttle: act.go ? 1 : 0, brake: act.brake ? 1 : 0, handbrake: 0, steer, shiftUp: false, shiftDown: false }; // the angle grows to the left, the stick to the right
      events.length = 0; v.step(DT, k, events); time += DT; calm -= DT; for (const e of events) if (e.type === 'impact' && e.speed > 3 && calm <= 0) { hits++; calm = 1; }
      const lane = road.wide && c.joker && stage.joker || road, near = Math.abs(c.d) <= room(lane, at, c.d); if (near && !c.upsideDown && c.airTime === 0) resetAt = c.s; if (!near) off += DT;
      const fallen = overEdge(stage, c, at);
      if (!down && fallen) drops++;
      down = fallen; spare = Math.min(spare, room(lane, at, c.d) - Math.abs(c.d));
      if (rescue.step(c, k, lane, ground, DT, fallen, car === 'secondwind') !== 'no') { resets++; where.push(Math.round(c.s) + (c.upsideDown ? 'r' : Math.abs(c.d) > room(lane, at, c.d) ? 'l' : 'w')); v.place(resetAt, 0, true, road.wide ? 14 : 0); rescue.clear(); seen.length = 0; steer = 0; }
    }
    time = Math.floor(time * 10) / 10; const done = c.s >= road.length; console.log(`${cars.length > 1 ? (short(spec) + '/' + car).padEnd(24) : short(spec).padEnd(9)} ${level.padEnd(16)} ${driver.padEnd(8)} ${done ? `${Math.floor(time / 60)}:${(time % 60).toFixed(1).padStart(4, '0')}` : 'never  '}  ${String(done && medals ? awardMedal(time, medals) ?? 'none' : '-').padEnd(8)} ${String(resets).padStart(4)}   ${String(hits).padStart(4)}   ${off.toFixed(0).padStart(4)} s   ${args.includes('--edge') ? `${spare.toFixed(2)} m  ${drops} drops  ` : ''}${where.slice(0, 12).join(' ')}`); }
  }
}
