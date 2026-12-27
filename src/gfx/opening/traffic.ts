import type { CarId } from '../../contracts.ts';
import type { Isle } from '../../shared/privateer/world.ts';
import type { Drive } from './drive.ts';
import { ease } from './motion.ts';
import { lane, type Road } from './road.ts';
import type { Land } from './work.ts';

type Cast = (land: Land, id: CarId, number: number, route: Drive) => void;

/** Distances along unbroken card. At the dotted crossings there is only varnish. */
function pass(road: Road, a: number, b: number, start: number, end: number, fade = end+1.2): Drive {
  const speed = 1.5*(b-a)/(end-start);
  return (t,car) => {
    if (t<start-1.6 || t>fade) return;
    const u = ease(t,start,end);
    return car.drive(road,a+(b-a)*u,speed);
  };
}
type Run = [Isle,Isle,CarId,number,number];
// One on every road for the climb past the whole table.
const closing: Run[] = [
  ['village','mainland','bogey',1.34,3.48],
  ['village','col','pip',.45,2.78],
  ['village','savanna','dripper',1.98,4.43],
  ['village','terra','lama',.8,3.29],
  ['mainland','glen','bock',.36,2.77],
  ['glen','fjell','vesper',1.95,5.34],
  ['fjell','noel','citizen',.87,2.47],
  ['noel','jarvi','fubuki',.48,2.8],
  ['col','jarvi','trophee',4.68,6.59],
  ['col','terra','dado',1.79,4.36],
  ['mainland','coast','bull',2.96,3.85],
  ['coast','lava','cricket',.34,1.44],
  ['coast','island','oni',.29,1.024],
  ['mainland','island','pip',3.78,4.22],
  ['jarvi','sakura','baram',.72,2.94],
  ['sakura','outback','moonster',2.4,3.58],
  ['terra','outback','dorata',.15,1.37],
];
export function traffic(only: Land|undefined, cast: Cast) {
  if (!only || only==='mainland') {
    cast('mainland','bogey',8,pass(lane('village','coast'),1.84,4.43,24.48,29.68));
    cast('mainland','bock',14,pass(lane('glen','mainland'),1.91,4.04,25.33,29.72));
  }
  if (!only || only==='coast') cast('coast','bull',5,pass(lane('mainland','coast'),2.96,3.93,29.73,32.54));
  if (!only || only==='glen') cast('glen','vesper',17,pass(lane('mainland','glen'),2.58,4.16,32.85,35.75));
  if (!only || only==='sakura') {
    const trees = lane('jarvi','outback');
    const order: CarId[] = ['fubuki','oni','citizen','baram'];
    order.forEach((id,i) => cast('sakura',id,31+i,pass(trees,5.8-.457*i,6.74-.457*i,63.25,65.86)));
  }
  if (!only || only==='outback') cast('outback','moonster',16,pass(lane('sakura','outback'),2.5,3.72,65.88,68.85));
  if (!only || only==='terra') {
    const road = lane('outback','terra');
    const order: CarId[] = ['dado','lama','dorata'];
    order.forEach((id,i)=>cast('terra',id,63+i,pass(road,4.1-i*.428,4.61-i*.428,68.92,71.77)));
  }
  if (!only || only==='savanna') cast('savanna','dripper',99,pass(lane('village','savanna'),3.61,5.268,71.68,74.38));
  if (!only) for (const [from,to,id,a,b] of closing) cast(from,id,1,pass(lane(from,to),a,b,83.97,87.95,90));
}
