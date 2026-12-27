import { traffic } from './traffic.ts';
import type { CarId } from '../../contracts.ts';
import type { Sample } from './diecast.ts';
import { drive, pip, type Seat, type Drive } from './drive.ts';
import { follow } from './rail.ts';
import { cue } from './score.ts';
import type { Land } from './work.ts';
import { colRoad } from './works/col.ts';
import { islandRoad } from './works/island.ts';
import { jarviRoad } from './works/jarvi.ts';

type SeatAt = (land: Land, name: string) => Seat;
export interface Call { id: CarId; number: number; roles: Sample[] }
// Six casts cover the live show. The two convoys still get different bodies
// in every slot. The recorder and each fixed-camera study use the full roster.
const liveCast: Partial<Record<CarId,CarId>> = {
  bogey:'pip', bock:'cricket', bull:'flatpack', vesper:'pip',
  fubuki:'twostep', oni:'trophee', citizen:'pip', baram:'cricket',
  moonster:'flatpack', dado:'cricket', lama:'pip', dorata:'trophee',
};
export const callTime: Partial<Record<CarId,number>> = {
  pip:0, dripper:4, flatpack:14, cricket:14, twostep:34, trophee:34,
};
export function cars(only: Land|undefined, seat: SeatAt, live=false) {
  const calls = new Map<CarId,Call>();
  function cast(land: Land,id: CarId,number: number,route: Drive,action?: 'serve'|'tip') {
    if (only && only!==land) return;
    if (live && !only) id = liveCast[id] ?? id;
    const job = calls.get(id) ?? {id,number,roles:[] as Sample[]};
    job.roles.push(drive(id,route,action)); calls.set(id,job);
  }
  cast('village','pip',21,pip(seat('village','car lift')));
  const deck = seat('village','ice lift');
  if (deck) cast('village','dripper',99,(t,a,prev)=> t < cue('village') ? undefined :
    a.set(.56,.273,.54,Math.PI/2).follow(deck[prev]),'serve');
  const lift = seat('fjell','snow lift');
  if (lift) cast('fjell','flatpack',42,(t,a,prev)=> t < cue('fjell')+1.4 ? undefined :
    a.set(-.55,1.865,-4.64,-Math.PI/2).follow(lift[prev]),'tip');
  cast('jarvi','twostep',22,follow('jarvi',jarviRoad,3.64,5.57,false,seat('jarvi','crest 0')));
  cast('col','trophee',11,follow('col',colRoad,.37,2.38));
  cast('island','cricket',7,follow('island',islandRoad,.89,3.42,true));
  traffic(only,cast);
  return calls;
}
