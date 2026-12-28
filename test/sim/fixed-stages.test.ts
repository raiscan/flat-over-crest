import { expect, test } from 'bun:test';
import { RALLY_CARS, type CarId } from '../../src/contracts';
import { knownMedals, PLATINUM } from '../../src/game/medals';
import { medalTimes, platinumTime } from '../../src/game/rules';
import { bikeTime, referenceTime } from '../../src/sim';
import { TEAM, tuningFor } from '../../src/sim/tuning';
import { CAR_PACE } from '../../src/shared/carpace';
import { MOTORBIKES, inShed } from '../../src/shared/shed';
import { createGround, generateStage, MEASURED } from '../../src/stage';
import { PLACE } from '../../src/stage/places';
import { lap } from './measure';

// Generate the actual roads so a stale development cache cannot mask changes
// to braking zones, obstacles or surfaces. Only one stage is held at a time.
for (const spec of MEASURED) {
  test(`${spec.id} all cars share medal pace and finish cleanly`, async () => {
    const stage = await generateStage(spec), ground = createGround(stage);
    const [careful, good, great] = [0.35, 0.75, 1].map(skill => referenceTime(stage, ground, skill)), medals = medalTimes(stage.road.length, careful, good, great), known = knownMedals(spec)!;
    for (const k of ['gold', 'silver', 'bronze'] as const) expect(known[k], `${k}: the table is out of date, run bun tools/medals.ts`).toBeCloseTo(medals[k], 1);
    // the cars' own medals: another two on every stage, in both settings
    const at = MEASURED.indexOf(spec);
    // and one of the motorbikes. The table allows for the horn of those from the shed: the mildest is worth 1.6 per cent
    { const id = MOTORBIKES[at%MOTORBIKES.length]!, gold = medalTimes(stage.road.length, careful, good, bikeTime(stage, ground, id, tuningFor(id, TEAM, false))).gold, less = CAR_PACE.off[id]![at]!/1000+1;
      expect(less*known.gold/gold, `${id}: the table is out of date, run bun tools/medals.ts --bikes`).toBeWithin(...(inShed(id) ? [.88, .99] : [.9985, 1.0015]) as [number, number]); }
    for (const id of [RALLY_CARS[at%RALLY_CARS.length]!, RALLY_CARS[(at+9)%RALLY_CARS.length]!]) for (const set of ['off', 'on'] as const) {
      const gold = medalTimes(stage.road.length, careful, good, referenceTime(stage, ground, 1, id, tuningFor(id, TEAM, set==='on'))).gold;
      expect(CAR_PACE[set][id]?.[at], `${id}, ${set}: the table is out of date, run bun tools/medals.ts`).toBeWithin((gold/known.gold-1)*1000-1.5, (gold/known.gold-1)*1000+1.5);
    }
    // platinum: for a nearly perfect drive in one of the quickest real cars, and out of reach of the slow ones
    const quickest = Math.min(...(['dorata','baram','bock'] as const).map(id => referenceTime(stage,ground,1,id,tuningFor(id,TEAM,true))));
    expect(PLATINUM[spec.id], 'the table is out of date, run bun tools/medals.ts').toBeCloseTo(platinumTime(known.gold,quickest),0); expect(PLATINUM[spec.id]).toBeLessThan(known.gold*.97);
    const times = {} as Record<CarId, number>;
    for (const id of RALLY_CARS) {
      const bot = lap(stage,ground,.8,false,id);
      const easy = lap(stage,ground,.8,true,id);
      for (const r of [bot,easy]) {
        expect(r.impacts, id+' impacts').toBe(0);
        expect(r.off, id+' road departure near '+Math.round(r.worstAt)+' m').toBe(0);
        expect(r.astray, id+' leaves the road behind the finish').toBe(0);
        expect(r.upright && r.stop<195, id+' stops '+Math.round(r.stop)+' m behind the finish').toBeTrue();
      }
      times[id] = bot.time;
    }
    console.log(spec.id, RALLY_CARS.map(id=>id+' '+times[id].toFixed(2)).join('   '));
    expect(times.tarn/times.vesper).toBeWithin(.98,1.02);
    // The alpine hairpins should erase most of the straight-line advantage.
    for (const id of ['trophee','dorata'] as const) {
      const ratio = times[id]/times.vesper;
      expect(ratio,id+' pace').toBeWithin(PLACE[spec.place].like==='col' ? .97 : .92,1.03);
      if (spec.place==='jarvi') expect(ratio).toBeLessThan(1);
    }
  }, 60000);
}
