import { expect, test } from 'bun:test';
import { CAR_SPEC, type Vec3 as V } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { offset } from '../../src/gfx/shed/crew.ts';
import { actOf, type Moment, type Place } from '../../src/gfx/shed/index.ts';
import { CORDS } from '../../src/shared/topfuel.ts';

type Car = 'longstory' | 'flipflop';
const levels = ['car','car_lod1','car_lod2'];

async function model(id: Car, file: string, moving: string[]) {
  const nodes = parseGLB(await Bun.file('assets/car/'+id+'/'+file+'.glb').arrayBuffer()), rig = actOf(id)!;
  const car = vehicleState(), m: Moment = { car, events: [], time: 0, dt: 0, push: [0,0,0], inside: false, parked: false };
  const node = (name: string) => nodes.find(n=>n.name === name)!;
  const points = (name: string, pose: Place, material?: string) => {
    const rows: V[] = [];
    for (const part of node(name).parts) if (!material || part.material === material) {
      const a = part.position;
      for (let i=0;i<a.length;i+=3) {
        const v: V = [0,0,0];
        offset(v,pose.at,pose.q,a[i],a[i+1],a[i+2]); rows.push(v);
      }
    }
    return rows;
  };
  const pose = (name:string) => rig.pose(name,node(name).rotation,node(name).translation);
  const picture = (speed:number, spin:number, lift:number) => {
    car.speed = speed; car.wheels[0].spin = spin; car.shed = [1,1,lift===1 ? 1 : 0,lift];
    rig.update(m);
    return Object.fromEntries(moving.map(name=>{
      const part = pose(name)!;
      expect(part,name).toBeTruthy();
      expect(Math.hypot(...part.q)).toBeCloseTo(1,6);
      expect(part.at.every(Number.isFinite)).toBe(true);
      return [name,structuredClone(part)];
    }));
  };
  for (const name of [...moving,'hands','crew_driver','steering_wheel','change','needle_rpm']) expect(node(name)?.parts.length,name).toBeGreaterThan(0);
  expect(nodes.length).toBeLessThanOrEqual(57);
  expect(new Set(nodes.flatMap(n=>n.parts.map(p=>p.material))).size).toBeLessThanOrEqual(40);
  const still = picture(93,17,.28);
  car.rpm = 7500; picture(110,102,1); expect(pose('change')).toBeUndefined();
  car.rpm = 0; m.time = 400; m.dt = .1;
  expect(picture(93,17,.28)).toEqual(still); expect(pose('change')).toBeNull();
  const frame = points('body',{at:[0,0,0],q:[0,0,0,1]});
  expect(frame.every(v=>v.every(Number.isFinite))).toBe(true);
  const near = ([x,y,z]:V,r:number) => frame.some(([a,b,c])=>Math.hypot(x-a,y-b,z-c)<r);
  for (const mouth of CAR_SPEC[id].pipes) expect(near(mouth,.051)).toBe(true);
  expect(near(CORDS[id],.016)).toBe(true);
  return {picture,points,node};
}

for (const file of levels) test(file+': the pages lift off the print, the bookmark clears the rubber and stays in one piece', async () => {
  const leaves = ['corner_L','corner_R','leaf_L','leaf_R'];
  const {picture,points} = await model('longstory',file,[...leaves,'ribbon','fold','tail']);
  for (const speed of [0,27,110]) for (let spin=0;spin<=72;spin+=6) {
    const row = picture(speed,spin,0);
    for (const name of leaves) {
      const page = points(name,row[name]);
      const rise = page.map(([x,y,z])=>{
        const u = (Math.abs(x)-.012)/1.005;
        return y-(1.869+.225*(z-2.84)/1.18+.164*Math.sin(Math.PI*u)+.039*u);
      });
      expect(Math.min(...rise),name).toBeGreaterThan(0);
    }
    let previous = row.ribbon.at;
    for (const name of ['ribbon','fold','tail']) {
      expect(row[name].at).toEqual(previous);
      expect(points(name,row[name]).every(([,y,z])=>y>1.3 && z>4.05)).toBe(true);
      previous = [0,0,0]; offset(previous,row[name].at,row[name].q,0,0,.233);
    }
  }
});
