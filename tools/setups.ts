/** What each kind of tyres, springs, gears and engine gains or loses, driven by the bot: bun tools/setups.ts [--cars vesper,tarn] [--skill 1] [--stages glen-1,col-2] [--only soft,rocket] [--jobs 4] */
import { CARS, type CarId, type Fit } from '../src/contracts.ts';
import { suits } from '../src/shared/fit.ts';
import { referenceTime } from '../src/sim/index.ts';
import { TEAM } from '../src/sim/tuning.ts';
import { createGround, generateStage, stageById, STAGES } from '../src/stage/index.ts';

const opt = (name: string, usual: string) => { const i = process.argv.indexOf('--' + name); return i < 0 ? usual : process.argv[i + 1]; }, list = (name: string, usual: string) => opt(name, usual).split(',').filter(Boolean);
const TRIES: Record<string, Partial<Fit> | 'thumbs'> = { gravel: { tyres: 'gravel' }, road: { tyres: 'road' }, snow: { tyres: 'snow' }, soft: { springs: -1 }, hard: { springs: 1 }, bends: { gears: -1 }, fast: { gears: 1 }, thumbs: 'thumbs', strong: { engine: 1 }, super: { engine: 2 }, rocket: { engine: 3 } };
const cars = list('cars', 'vesper') as CarId[], only = list('only', Object.keys(TRIES).join()), skill = Number(opt('skill', '1')), alone = opt('alone', '');
for (const id of cars) if (!CARS.includes(id)) throw new Error(`no car called ${id}`);

if (alone) { // one stage in a process of its own
  const spec = stageById(alone)!, stage = await generateStage(spec), ground = createGround(stage), time = (id: CarId, fit: Partial<Fit>) => referenceTime(stage, ground, skill, id, { ...TEAM, ...fit });
  console.log(JSON.stringify(cars.map(id => [time(id, {}), ...only.map(k => { const t = TRIES[k]; return time(id, t === 'thumbs' ? suits(spec) : t); })]))); process.exit(0);
}
const stages = list('stages', STAGES.map(s => s.id).join()), todo = [...stages], found = new Map<string, number[][]>();
await Promise.all(Array.from({ length: Number(opt('jobs', '4')) }, async () => {
  for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn([process.execPath, import.meta.path, '--alone', id, '--cars', cars.join(), '--only', only.join(), '--skill', String(skill)], { stdout: 'pipe', stderr: 'inherit' }); found.set(id, JSON.parse(await new Response(p.stdout).text())); }
}));
for (const [c, car] of cars.entries()) {
  console.log(`\n${car}: as the team sends it out in seconds, the rest in per cent of that (- = faster)\n${''.padEnd(9)}${['team', ...only].map(t => t.padStart(8)).join('')}`);
  for (const id of stages) { const t = found.get(id)![c]; console.log(id.padEnd(9) + t.map((x, i) => (i ? ((x / t[0] - 1) * 100).toFixed(2) : x.toFixed(1)).padStart(8)).join('')); }
}
