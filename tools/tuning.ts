/** The specials on the clock. bun tools/tuning.ts [pip vesper citizen] [--all | --plumbing]
 * Same roads and surfaces as tools/privateer.ts --gains. Drive the singles, then a few builds that
 * could never be in a one-part table. Print seconds per mile against this same car without them.
 * On a bike, what needs a compressor is measured behind the belt-driven one. --tyres: with better tyres on, where the bot leaves the road without. */
import type { SimEvent } from '../src/contracts';
import { saddled, type PrivateCar } from '../src/shared/privateer/cars';
import { ROADS } from '../src/shared/career';
import { readMotor } from '../src/game/privateer';
import { newFit } from '../src/shared/privateer/motor';
import { EXTRA, EXTRAS, offered, type Kit } from '../src/shared/privateer/specials';
import { createBot } from '../src/sim';
import { bargain, createOwned, type Build } from '../src/sim/workshop';
import { createGround, generateStage } from '../src/stage';

const args = process.argv.slice(2), ids = args.filter(s => !s.startsWith('--')) as PrivateCar[];
const pairs: Kit[] = [
  { charger: 'big', controller: 'controller', cooler: 'large', anti: 'anti', forged: 'forged', map: 'works', pump: 'pump', jets: 'jets' },
  { charger: 'small', clutch: 'clutch', valve: 'valve', flat: 'flat', map: 'club', diff: 'plate' },
  { charger: 'screw', cooler: 'water', bore: 'bore', cams: 'cams', intake: 'intake', tail: 'box' },
  { rims: 'rims', camber: 'camber', pads: 'pads', bars: 'bars', lip: 'lip', diff: 'active' },
];
const roads: { stage: Awaited<ReturnType<typeof generateStage>>; ground: ReturnType<typeof createGround> }[] = [];
for (const r of ['cr2','cr3','cr1','nr2']) {
  const stage = await generateStage(ROADS.find(s => s.id.endsWith('-'+r))!);
  roads.push({ stage, ground: createGround(stage) });
}
for (const id of ids.length ? ids : ['pip','vesper','citizen'] as const) {
  const m: Build = { id, parts: args.includes('--tyres') ? { tyres: 1 } : {}, fit: newFit(), ills: {}, side: 1 };
  function run(kit?: Kit) {
    const times = roads.map(({ stage, ground }) => {
      const car = createOwned(stage,ground,{ ...m, kit }), c = car.state, bot = createBot(stage,1,id,car.tuning), events: SimEvent[] = [];
      car.place(0);
      for (let frame=1; frame<30000; frame++) {
        const before = c.s;
        events.length = 0; car.step(1/60,bot.control(c,1/60),events);
        if (c.s >= stage.road.length) return (frame-(c.s-stage.road.length)/(c.s-before))/60*1609/stage.spec.length;
      }
      return Infinity;
    });
    return [(times[0]+times[1])*.5,times[2],times[3]];
  }
  const car = readMotor(m)!;
  const start = run();
  const print = (name: string, kit: Kit, from = start) => console.log(id,name,...run(kit).map((t,i) => (t-from[i]).toFixed(2)));
  console.log(id,'base',...start.map(t => t.toFixed(2)));
  for (const x of EXTRAS) {
    const { socket,rack } = EXTRA[x];
    if (args.includes('--plumbing') && !['control','charge'].includes(rack) && x !== 'flat') continue;
    if (saddled(id) && offered(id,x) && EXTRA[x].needs) { const blown: Kit = { charger: 'centrifugal' }; print(x,{ ...blown, [socket]: x },run(blown)); continue; }
    if (!offered(id,x) || !args.includes('--all') && !args.includes('--plumbing') && socket !== 'charger' || bargain(car,x).need) continue;
    print(x,{ [socket]: x });
  }
  if (!args.includes('--plumbing')) pairs.forEach((kit,i) => {
    if (Object.values(kit).every(x => offered(id,x))) print('build'+i,kit);
  });
}
