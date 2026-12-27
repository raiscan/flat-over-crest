import { expect, test } from 'bun:test';
import type { Vec3 } from '../../src/contracts';
import { vehicleState } from '../../src/game/pose';
import { qturn } from '../../src/gfx/car';
import { parseGLB } from '../../src/gfx/glb';
import { LOWER } from '../../src/gfx/shed/crew';
import { actOf, type Moment, type Place } from '../../src/gfx/shed';

const offset = ({at,q}: Place, v: Vec3): Vec3 => { const d = qturn(q,v); return [at[0]+d[0],at[1]+d[1],at[2]+d[2]]; };
const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function outfit() {
  const car = vehicleState(), act = actOf('sidekick')!;
  const m: Moment = { car, events:[], dt:1/60, time:0, push:[0,0,0], parked:false, inside:false };
  car.speed = 19; car.s = 101;
  return { m, car, update: () => act.update(m), part: (n: string) => act.pose(n,[0,0,0,1],[0,0,0]) };
}

test('both riders can reach the bars and the edges of the notes at either lock and over either wheel', () => {
  const {car,update,part} = outfit();
  for (const change of [0,-1]) for (const steer of [-.49,0,.49]) for (const lean of [-1,-.5,0,.5,1]) {
    car.wheels[0].steer = car.wheels[1].steer = steer;
    car.shed = [1,lean,change,0]; update();
    for (const side of [-1,1]) {
      const grip = (who: string) => offset(part('crew_'+who+'_sleeve_'+(side < 0 ? 'L' : 'R'))!,[0,-LOWER,0]);
      expect(gap(grip(change ? 'reader' : 'rider'),offset(part('bars')!,[side*.316,.092,.206]))).toBeLessThan(.005);
      expect(gap(grip(change ? 'rider' : 'reader'),offset(part('board')!,[side*.126,0,0]))).toBeLessThan(.005);
    }
  }
});

test('a replay can start half way through a vault, a swap or a loose page', () => {
  const {m,car,update,part} = outfit();
  for (const [push,change] of [[.45,0],[.82,-1],[-.32,-1],[0,-.54],[0,.26]]) {
    const fresh = outfit();
    fresh.car.shed = car.shed = [.29,0,change,push];
    fresh.update(); update();
    for (const name of ['crew_reader_head','crew_rider_shin_L','board','silk','leaf']) {
      expect(part(name)).toBeTruthy(); expect(part(name)).toEqual(fresh.part(name));
    }
  }
  car.s = 48; m.inside = true; car.shed = [1,0,-1,0]; update();
  expect(part('leaf')).toBeNull(); expect(part('crew_reader_head')).toBeNull(); expect(part('crew_rider_head')).toBeTruthy();
  m.parked = true; m.inside = false; update();
  for (const name of ['crew_reader_head','crew_rider_head','board','silk','woolly']) expect(part(name)).toBeNull();
});

test('the front hub and rim share an axle and a fork throughout its travel', async () => {
  const {car,update,part} = outfit();
  for (const suffix of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/sidekick/car'+suffix+'.glb').arrayBuffer());
    const names = nodes.map(n => n.name), first = names.indexOf('wheel_FL');
    expect(names.slice(first,first+4)).toEqual(['wheel_FL','wheel_FR','wheel_RL','wheel_RR']);
    expect(nodes[first].translation).toEqual(nodes[first+1].translation);
    for (const n of ['board','leaf','crew_reader_chest','crew_rider_chest','bars','caliper_FR']) expect(names).toContain(n);
  }
  for (const steer of [-.47,0,.47]) for (const travel of [-.09,0,.1]) {
    Object.assign(car.wheels[1],{ steer, travel, spin:21 }); update();
    expect(part('wheel_FL')).toEqual(part('wheel_FR'));
    const yoke = offset(part('caliper_FR')!,[0,.622-travel,(.622-travel)*.247/.622]);
    expect(gap(yoke,part('bars')!.at)).toBeLessThan(.001);
  }
});
