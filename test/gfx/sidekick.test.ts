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
  return { m, car, act, update: () => act.update(m), part: (n: string) => act.pose(n,[0,0,0,1],[0,0,0]) };
}

test('both riders can reach the bars and the edges of the notes at either lock and over either wheel', () => {
  const {car,update,part} = outfit();
  for (const change of [0,-1]) for (const steer of [-.49,0,.49]) for (const lean of [-1,-.5,0,.5,.9,1]) {
    car.wheels[0].steer = car.wheels[1].steer = steer;
    car.shed = [1,lean,change,0]; update();
    const who = change ? 'crew_rider_' : 'crew_reader_', head = part(who+'head')!.at;
    expect(gap(head,part(who+'sleeve_L')!.at)).toBeGreaterThan(.25);
    for (const x of [-.126,0,.126]) for (const y of [-.166,0,.166]) expect(gap(head,offset(part('board')!,[x,y,0]))).toBeGreaterThan(.19);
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

test('a page catches on the passenger, even after a swap, and soon blows free', () => {
  const {m,car,part,update} = outfit();
  for (const change of [0,-1]) for (const inside of [false,true]) {
    car.shed = [1,0,change,0]; m.inside = inside; car.s = 200; update();
    const head = part(change ? 'crew_rider_head' : 'crew_reader_head')!;
    expect(gap(part('leaf')!.at,offset(head,[0,.016,-.18]))).toBeLessThan(.05);
    car.s += 14; update();
    expect(gap(part('leaf')!.at,head.at)).toBeGreaterThan(.5);
    car.s += 20; update(); expect(part('leaf')).toBeNull();
  }
});

test('the front hub and rim share an axle and a fork throughout its travel', async () => {
  const {act,car,update,part} = outfit();
  const lamp = (await Bun.file('assets/car/sidekick/car.json').json()).lamps.head[0] as Vec3;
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
    expect(act.headlamp!.turn).toBeCloseTo(steer,3);
    if (!steer) expect(gap(lamp,act.headlamp!.at)).toBeLessThan(.001);
    const yoke = offset(part('caliper_FR')!,[0,.622-travel,(.622-travel)*.247/.622]);
    expect(gap(yoke,part('bars')!.at)).toBeLessThan(.001);
  }
});
