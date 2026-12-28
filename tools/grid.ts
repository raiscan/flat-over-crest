/** bun tools/grid.ts [jobs] to write the pace book after changing cars, circuits
 * or trims. Then compare whole fields with tools/grid-race.ts. */
import type { Ground, StageData, StageSpec } from '../src/contracts.ts';
import { FoeDriver } from '../src/game/foe.ts';
import { vehicleState } from '../src/game/pose.ts';
import { FOES } from '../src/shared/foes.ts';
import { crossPace, hosts } from '../src/shared/privateer/calendar.ts';
import { CLASSES } from '../src/shared/privateer/events.ts';
import { SHEDS, trim } from '../src/shared/privateer/field.ts';
import { newFit } from '../src/shared/privateer/motor.ts';
import { CEILINGS, tuned, type Build } from '../src/sim/workshop.ts';
import { shorter } from '../src/stage/circuit.ts';
import { TRACKS, createGround, generateStage } from '../src/stage/index.ts';

const dt = 1 / 120;
/** as long as it takes to tell cars apart: with the joker once, and more than the start */ const LAPS = 3;
function clock(stage: StageData, ground: Ground, build: Build) {
  const own = tuned(build), who = { ...FOES[0]!, car: build.id }, nobody = vehicleState();
  nobody.s = -1000;
  return (pace: number) => {
    const f = new FoeDriver(who, stage, ground, pace, 0, true, 0,
      { s: 9, d: 0, bias: 0, wait: 0, spurt: pace, grip: 1, own, joker: 2 });
    const rest: FoeDriver[] = [];
    for (let step = -360; f.time === null; step++) {
      if (!step) f.go();
      if (step * dt > 500) return Infinity;
      f.step(dt, nobody, who.car, rest);
    }
    return f.time;
  };
}

// A tenth less haste costs roughly a ninth on the clock. Try the correction
// on the road too. At the limit or in a slow gearbox the slope can be quite different.
function match(time: (pace: number) => number, goal: number, start: number) {
  let pace = start, best = start, error = Infinity;
  for (let i = 0; i < 3; i++) {
    const off = time(pace) / goal - 1;
    if (!Number.isFinite(off)) { pace *= 0.98; continue; }
    if (Math.abs(off) < Math.abs(error)) { best = pace; error = off; }
    if (Math.abs(error) < 0.0015 || pace === 1 && off > 0) break;
    pace = Math.min(1, pace * (1 + off * 1.18));
  }
  return { pace: Math.round(best * 10000), error };
}

async function measure(spec: StageSpec) {
  const stage = shorter(await generateStage(spec), LAPS), ground = createGround(stage);
  const times: Record<string, number[]> = {};
  for (const [i, cls] of CLASSES.entries()) {
    const ids = Object.values(SHEDS).flatMap(s => s[cls.id]);
    if (!hosts(cls, spec)) continue;
    const ref = clock(stage, ground, { ...cls.ref, side: 1, fit: newFit() });
    const speeds = [0, 1, 2, 3].map(n => crossPace(cls, n)), goals = speeds.map(ref);
    for (const id of ids) {
      const run = clock(stage, ground, { id, parts: trim(cls, id), ills: {}, side: 1, fit: newFit(), ceiling: CEILINGS[i] });
      const laps = goals.map((goal, n) => match(run, goal, speeds[n]!));
      if (laps.some(l => !Number.isFinite(l.error))) throw new Error('No time for ' + [spec.place, cls.name, id]);
      if (laps.some(l => Math.abs(l.error) > 0.01)) console.error(spec.place, cls.id, id, laps.map(l => (l.error * 100).toFixed(2)).join(' '));
      times[cls.id + '/' + id] = laps.map(l => l.pace);
    }
  }
  return times;
}

async function write(jobs: number) {
  const list = [...TRACKS], rows: Record<string, Record<string, number[]>> = {};
  async function work() {
    for (let spec; (spec = list.shift());) {
      if (jobs === 1) rows[spec.place] = await measure(spec);
      else {
        const p = Bun.spawn([process.execPath, import.meta.path, spec.place], { stdout: 'pipe', stderr: 'inherit' });
        rows[spec.place] = await new Response(p.stdout).json();
        if (await p.exited) throw new Error(spec.place);
      }
    }
  }
  const done = await Promise.allSettled(Array.from({ length: jobs }, work));
  for (const job of done) if (job.status === 'rejected') throw job.reason;
  const out = ["/** Written by tools/grid.ts. Ten-thousandths of the bot's pace, quickest seat first. */",
    "export const SPEEDS: Record<string, Record<string, readonly number[]>> = {"];
  for (const { place } of TRACKS) {
    out.push('  ' + place + ': {');
    for (const [key, row] of Object.entries(rows[place]!)) out.push("    '" + key + "': [" + row.join(', ') + "],");
    out.push('  },');
  }
  await Bun.write('src/shared/privateer/speeds.ts', [...out, '};', ''].join('\n'));
}
const arg = process.argv[2] ?? '1', track = TRACKS.find(t => t.place === arg);
if (track) console.log(JSON.stringify(await measure(track)));
else if (+arg > 0 && Number.isInteger(+arg)) await write(Math.min(+arg, TRACKS.length));
else throw new Error('Use bun tools/grid.ts [jobs]');
