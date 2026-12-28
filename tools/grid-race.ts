/** Run a heat and final against a player of known skill. All five use the racing bot
 * with normal contact, their own joker laps and rescues. Wait for the last car too:
 * the times on the result page for those still racing are only estimates. */
import type { Ground, StageData } from '../src/contracts.ts';
import { Field, GRID, type Rules } from '../src/game/field.ts';
import { FoeDriver } from '../src/game/foe.ts';
import { meetingRules } from '../src/game/grid.ts';
import { hash01 } from '../src/shared/rng.ts';
import { regulars } from '../src/shared/privateer/field.ts';
import { FOES, foeOf } from '../src/shared/foes.ts';
import { crossPace, hosts, pack } from '../src/shared/privateer/calendar.ts';
import { CLASSES, RIVALS, type Class } from '../src/shared/privateer/events.ts';
import { newFit } from '../src/shared/privateer/motor.ts';
import { tuned } from '../src/sim/workshop.ts';
import { HEAT, shorter } from '../src/stage/circuit.ts';
import { TRACKS, createGround, generateStage } from '../src/stage/index.ts';

const dt = 1 / 120;
function meeting(stage: StageData, ground: Ground, cls: Class, n: number) {
  const seed = 9971 + n * 53, week = 1 + n * 7, car = cls.ref.id, own = tuned({ ...cls.ref, side: 1, fit: newFit() });
  const who = before ? pack(seed, week).map(i => ({ ...foeOf(RIVALS[i])!, car })) : regulars(cls, seed, week, car);
  // Contest the lead, a podium and the wooden spoon. The player drives the same car at the same pace in both trials.
  const skill = 0.04 + 2.44 * ((n % 12 + hash01(n, stage.spec.seed, 740)) / 12);
  const pace = 1 - (1 - 1 / (1 + cls.ease * skill)) / 0.9;
  let slot = 4;
  for (const road of [shorter(stage, HEAT), stage]) {
    const rules: Rules = before ? (_, i) => ({ pace: crossPace(cls, i), own }) : meetingRules(cls, stage.spec, road !== stage);
    const field = new Field(who, road, ground, { pace: 1, wait: 0, spurt: 1, back: 0, grip: 1 }, true, slot, rules);
    const [s, d] = GRID[slot]!, [first, ...rest] = field.drivers;
    const player = new FoeDriver({ ...FOES[0]!, car }, road, ground, pace, 0, true, 0,
      { s, d, bias: 0, wait: 0, spurt: pace, grip: 1, own, joker: 1 + n % (road === stage ? 4 : HEAT) });
    const all = [player, ...field.drivers];
    let shown: number[] = [];
    for (let step = -360; all.some(f => f.time === null); step++) {
      if (!step) { field.go(); player.go(); }
      if (step * dt > 600) throw new Error('Still racing ' + [stage.spec.place, cls.id, n, ...all.map(f => f.who.car + ' ' + f.car.s)]);
      // Park finishers clear of the line. Otherwise a lapped car can meet a wall of parked cars
      // a lap later, long after the game would have put up the results.
      const height = all.map(f => f.car.pos[1]);
      for (const f of all) if (f.time !== null) f.car.pos[1] = 1e4;
      player.see(first.car, first.who.car, rest, first.mass);
      for (const f of field.drivers) f.see(player.car, car, field.drivers, player.mass);
      all.forEach((f, i) => { f.car.pos[1] = height[i]!; });
      for (const f of field.drivers) if (f.time === null) f.step(dt, player.car, car, field.drivers);
      if (player.time === null) {
        player.step(dt, first.car, first.who.car, rest);
        if (player.time !== null) shown = field.table('You', player.time).table.filter(r => !r.you).map(r => r.time);
      }
    }
    slot = field.place(0, player.time) - 1;
    console.log(JSON.stringify({ cls: cls.id, circuit: stage.spec.place, race: road === stage ? 'final' : 'heat', n, skill,
      place: slot + 1, time: player.time, shown, times: field.drivers.map(f => f.time), cars: who.map(f => f.car) }));
  }
}

type Run = { cls: string; race: string; circuit: string; n: number; skill: number; time: number; times: number[]; shown: number[]; place: number };
async function compare(left: string, right: string) {
  const read = async (file: string): Promise<Run[]> => (await Bun.file(file).text()).trim().split('\n').map(row => JSON.parse(row));
  const a = await read(left), b = await read(right), mean = (ns: number[]) => ns.reduce((s, v) => s + v, 0) / ns.length;
  const key = (r: Run) => [r.cls, r.race, r.circuit, r.n, r.skill].join('/');
  const keys = new Set(a.map(key));
  if (!a.length || a.length !== keys.size || b.length !== a.length || b.some(r => !keys.delete(key(r)))) throw new Error('Compare the same meetings');
  for (const cls of CLASSES) {
    for (const race of ['heat', 'final']) {
      const keep = (r: Run) => r.cls === cls.id && r.race === race, old = a.filter(keep), now = b.filter(keep);
      if (!old.length) continue;
      const player = (rs: Run[]) => [rs.filter(r => r.place === 1).length, rs.filter(r => r.place <= 3).length, mean(rs.map(r => r.place)).toFixed(2)].join('/');
      console.log(cls.name, race, old.length, 'wins/podium/mean place', player(old), player(now));
      const playerDelay = mean(now.map(r => r.time)) - mean(old.map(r => r.time));
      for (const k of ['times', 'shown'] as const) {
        const times = (rs: Run[]) => [0, 1, 2, 3].map(i => mean(rs.map(r => r[k].sort((x, y) => x - y)[i]!)));
        const from = times(old), to = times(now), change = to.map((t, i) => t / from[i]! - 1);
        // As in grid.ts. Match the gaps too: a faster launch can cost the player time in traffic.
        if (k === 'times') console.log('Multiply the four paces by', ...change.map((d, i) => (1 + 1.18 * (d - playerDelay / from[i]!)).toFixed(4)));
        console.log(k, ...from.map(t => t.toFixed(2)), 'to', ...to.map(t => t.toFixed(2)), 'change (%)', ...change.map(d => (d * 100).toFixed(2)));
      }
    }
  }
}

if (process.argv[2] === '--compare') {
  await compare(process.argv[3]!, process.argv[4]!);
  process.exit(0);
}
const before = process.argv.includes('--before');
const [count = '24', circuit, start = '0'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
for (const spec of TRACKS.filter(t => !circuit || t.place === circuit)) {
  const stage = await generateStage(spec), ground = createGround(stage);
  for (const cls of CLASSES) if (hosts(cls, spec)) {
    console.error(new Date().toISOString(), spec.place, cls.id);
    for (let n = +start; n < +start + +count; n++) meeting(stage, ground, cls, n);
  }
}
