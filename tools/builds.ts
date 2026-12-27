/** Put each bill beside an actual run. Use the same roads and weights as --gains. */
import type { StageSpec } from '../src/contracts.ts';
import { readMotor } from '../src/game/privateer.ts';
import { suits } from '../src/shared/fit.ts';
import { forSale, lineOf } from '../src/shared/privateer/cars.ts';
import { FULL, GROUPS, partPrice, type Parts } from '../src/shared/privateer/parts.ts';
import { type Extra } from '../src/shared/privateer/specials.ts';
import { bargain, CEILINGS, rating, type Build } from '../src/sim/workshop.ts';

type Run = (road: StageSpec, car: Build, skill: number) => Promise<{ time: number }>;

export async function builds(ids: string[], find: (id: string) => StageSpec, run: Run, prepared = false) {
  const roads = ['cr2', 'cr3', 'cr1', 'nr2'].map(find);
  console.log('car,build,limit,kW/t,price,gravel,tarmac,snow,gravel/1000,tarmac/1000,snow/1000');
  const fleet = ids[0] === 'all';
  for (const id of fleet ? forSale() : ids) {
    const fitted: Parts = prepared ? { body: 1, engine: 1, tyres: 2 } : {};
    const car = readMotor({ id, parts: fitted });
    if (!car) throw new Error('Unknown car ' + id);
    const bills: [string, Parts, Extra[], (-1 | 1)?][] = fleet ? [['Works', FULL, []]] : [
      ['Seats', { body: 1 }, []], ['Panels', { body: 2 }, []], ['Springs', { suspension: 1 }, []],
      ['Camber', {}, ['camber']], ['Chassis', { suspension: 1, body: 1 }, ['camber']],
      ['Close gears', { gearbox: 1 }, []], ['Short', { gearbox: 1 }, [], -1], ['Long', { gearbox: 1 }, [], 1],
      ['Dog box', { gearbox: 2 }, []], ['Flat shift', {}, ['flat']],
      ['Diff', { diffs: 1 }, []], ['Viscous', {}, ['viscous']], ['Gravel tyres', { tyres: 1 }, []],
      ['All sets', { tyres: 2 }, []], ['Running gear', { tyres: 2, gearbox: 1, suspension: 1, diffs: 1 }, []],
      ['First engine', { engine: 1 }, []], ['Club map', {}, ['club']], ['Hot map', {}, ['kev']],
      ['Small turbo', {}, ['small']], ['Big turbo', {}, ['big']], ['Twin scroll', {}, ['scroll']],
      ['Roots', {}, ['roots']], ['Centrifugal', {}, ['centrifugal']], ['Electric blower', {}, ['electric']],
      ['Turbo and fuel', {}, ['small', 'pump', 'jets', 'air']],
    ];
    for (const ceiling of [Infinity, CEILINGS[0]]) {
      async function time(m: Build) {
        const t = [];
        for (const road of roads) {
          const fit = { ...m.fit, tyres: suits(road).tyres };
          t.push((await run(road, { ...m, fit, ceiling }, 1)).time * 1609 / road.length);
        }
        return [(t[0] + t[1]) / 2, t[2], t[3]];
      }
      const base = await time(car);
      console.log([id, prepared ? 'Prepared seconds' : 'Stock seconds', ceiling, rating(car), prepared ? '' : lineOf(car.id).price, ...base.map(x => x.toFixed(3)), '', '', ''].join(','));
      next: for (const [name, parts, extras, gears = 0] of bills) {
        let m: typeof car = { ...car, parts: { ...fitted, ...parts }, fit: { ...car.fit, gears } }, cost = 0;
        for (const g of GROUPS) for (let n = (fitted[g] ?? 0) + 1; n <= (parts[g] ?? 0); n++) cost += partPrice(m.id, g, n);
        if (!cost && !extras.length) continue;
        for (const x of extras) {
          const b = bargain(m, x);
          if (b.need) continue next;
          m = b.then; cost += b.price;
        }
        const delta = (await time(m)).map((v, i) => base[i] - v);
        console.log([id, name, ceiling, rating(m), cost, ...delta.concat(delta.map(x => x * 1000 / cost)).map(x => x.toFixed(3))].join(','));
      }
    }
  }
}
