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

for (const file of levels) test(file+': the heel clears the helmet, blower and tyres and the claw never lets go', async () => {
  const {picture,points,node} = await model('flipflop',file,['sandal','crab','ticket']);
  const pose = (name:string) => ({at:node(name).translation,q:node(name).rotation});
  const pivot = node('sandal').translation;
  const upright = points('crew_driver',pose('crew_driver'),'helmet');
  const hood = points('body',pose('body'),'enamel').filter(([x,y,z])=>z<-.88 && y>.86);
  const spring = points('body',pose('body'),'sun').filter(([,y,z])=>z>1 && z<1.7 && y>.55);
  const fixed = [...upright,...hood,...spring];
  expect(hood.length).toBeGreaterThan(0);
  for (const lift of [0,.1,.24,.3,.44,.56,.76,.95,1]) {
    const {sandal,crab,ticket} = picture(110,12,lift), [s,,,w] = sandal.q;
    expect(Math.atan2(-s,w)*360/Math.PI).toBeCloseTo(28*lift,5);
    expect(sandal.at).toEqual(pivot);
    // Measure in sandal space, so the port through the foam always lies flat.
    const back = (q:V):V=>{
      const p: V = [0,0,0];
      offset(p,pivot,[-s,0,0,w],q[0]-pivot[0],q[1]-pivot[1],q[2]-pivot[2]); return p;
    };
    expect(back(crab.at).map(v=>+v.toFixed(5))).toEqual(node('crab').translation.map(v=>+v.toFixed(5)));
    expect(back(ticket.at).map(v=>+v.toFixed(5))).toEqual(node('ticket').translation.map(v=>+v.toFixed(5)));
    const surface = (z:number) => 1.052+.067*z+.026*Math.cos(3*z)+.024*Math.max(0,-z-1.86);
    for (const [x,y,z] of fixed.map(back)) {
      if (y<=surface(z)-.165 || y>=surface(z)) continue;
      expect(z<0 ? z> -1.69 && z<-.8 && Math.abs(x)<.269 : z<1.093 && Math.abs(x)<.392).toBe(true);
    }
    const shell = points('sandal',sandal);
    expect(shell.every(v=>v.every(Number.isFinite))).toBe(true);
    // Full bump. Check the inside edge of the slicks as well as the top.
    for (const [z,r,edge] of [[-1.55,.31,.62],[1.55,.44,.48]]) {
      const clearance = shell.filter(([x,,b])=>Math.abs(x)>=edge && Math.abs(b-z)<r).map(([,y,b])=>Math.hypot(y-r-.06,b-z)-r);
      if (lift===0) expect(clearance.length).toBeGreaterThan(0);
      expect(Math.min(...clearance)).toBeGreaterThan(.003);
    }
    const feet = points('crab',crab).map(back);
    const overHeel = (x:number,z:number) => Math.abs(x-.037*Math.sin(2.07*z))<(.885-.055*z-.095*Math.cos((z-.38)*2.47))*Math.sqrt(Math.max(0,1-(z/2.5)**6));
    expect(feet.every(([x,y,z])=>!overHeel(x,z) || y>surface(z)-.003)).toBe(true);
    expect(points('ticket',ticket,'ticket').map(back).every(([x,y])=>x>.868 && y>1.1)).toBe(true);
  }
});
