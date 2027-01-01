import { expect, test } from 'bun:test';
import { CAR_SPEC, type Reel, type SceneFrame, type Vec3 as V } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { giveArms } from '../../src/gfx/arms.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { measureCabin } from '../../src/gfx/people/seats.ts';
import { actOf } from '../../src/gfx/shed/index.ts';
import { offset } from '../../src/gfx/shed/crew.ts';

const bottles = [0,2,3,4,5,6,7,8,10].flatMap(i=>['milkL'+i,'milkR'+i]);
const pieces = {
  earlyriser: ['hammer','crow','ear','wingL','wingR','rollerL','rollerR',...bottles],
  shedload: ['compressor','loose_door','felt_corner','cap','vane','rake','spade','can','reel','potsL','potsR'],
};
type Id = keyof typeof pieces;
for (const id of Object.keys(pieces) as Id[]) for (const file of ['car','car_lod1','car_lod2']) {
  test(id+' '+file+' keeps its fittings clear and winds back to the same picture', async () => {
    const nodes = parseGLB(await Bun.file('assets/car/'+id+'/'+file+'.glb').arrayBuffer());
    const find = (name: string) => nodes.find(n=>n.name===name)!;
    expect(nodes.length).toBeLessThanOrEqual(57);
    expect(new Set(nodes.flatMap(n=>n.parts.map(p=>p.material))).size).toBeLessThanOrEqual(40);
    for (const name of [...pieces[id],'hands','crew_driver','steering_wheel','needle_rpm','shift'])
      expect(find(name)?.parts.length ?? 0,name).toBeGreaterThan(0);
    expect(find('crew_codriver')).toBeUndefined();
    const act = actOf(id)!, car = vehicleState(), pose = (n: Node) => act.pose(n.name,n.rotation,n.translation);
    const frame = (time: number, speed: number, power: number, up: number, playback = 0) => {
      car.speed = speed; car.rpm = 7600*power; car.shed = [1,power,0,up];
      car.wheels[0].spin = car.wheels[2].spin = car.wheels[3].spin = time*speed/CAR_SPEC[id].radius;
      const reel: Reel = { time, duration: 12, sample() {} };
      act.update({ car, time: playback || time, dt: 0, parked: false, inside: false, events: [], push: [0,0,0],
        reel: playback === 42 ? reel : null, race: playback === 99 ? { reel } as SceneFrame : undefined });
      expect(pose(find('shift')) === null).toBe(car.rpm < 6900);
      return pieces[id].map(name=>{
        const { at,q } = pose(find(name))!;
        expect(Math.hypot(...q),name).toBeCloseTo(1,6);
        expect(at.every(Number.isFinite)).toBe(true);
        return [...at,...q];
      });
    };
    const travel = (name: string, distance: (x:number,y:number,z:number)=>number) => {
      const node = find(name), { at,q } = pose(node)!, v: V = [0,0,0];
      let lo = Infinity, hi = -Infinity;
      for (const {position:p} of node.parts) for (let i=0; i<p.length; i+=3) {
        offset(v,at,q,p[i],p[i+1],p[i+2]);
        const d = distance(...v);
        lo = Math.min(lo,d); hi = Math.max(hi,d);
      }
      expect(Number.isFinite(lo+hi),name).toBe(true);
      return {lo,hi};
    };
    const first = frame(.23,90,1,.81), rest = frame(0,0,0,0);
    for (let i=0; i<first.length; i++) expect(first[i],pieces[id][i]).not.toEqual(rest[i]);
    for (const speed of [0,110]) for (let j=0; j<32; j++) {
      frame(j*.047,speed,speed?1:0,speed?1:0);
      if (id === 'earlyriser') {
        // Lower edge of the brass dome. Include both exact strikes as well as the intervening frames.
        if (j<2 && speed) frame((.5+j)*Math.PI/56,speed,1,1);
        const clearance = travel('hammer',(x,y,z) => Math.hypot((.45-Math.abs(x))*.9+(y-1.064)*.436,z+1.86)-.231).lo;
        expect(clearance).toBeGreaterThan(0);
        if (j<2 && speed) expect(clearance).toBeLessThan(.004);
        for (const wing of ['wingL','wingR']) expect(travel(wing,(_,y)=>y).lo).toBeGreaterThan(2.017);
        expect(travel('crow',(_,y)=>y).lo).toBeGreaterThan(2.017);
        expect(travel('ear',(_,y)=>y).lo).toBeGreaterThan(1.32);
        for (const name of bottles) {
          const [u,v,w] = find(name).translation;
          expect(travel(name,(x,y,z)=>Math.max(Math.abs(x-u),Math.abs(z-w))).hi).toBeLessThan(.202);
          expect(travel(name,(_,y)=>y-v).lo).toBeGreaterThan(-.004);
        }
        for (const name of ['rollerL','rollerR']) {
          const floor = travel(name,(_,y,z)=>.3+(y-.3)*Math.cos(.4)-(z-1.15)*Math.sin(.4));
          expect(Math.abs(floor.lo)).toBeLessThan(.012);
        }
        continue;
      }
      const [x,y] = CAR_SPEC[id].pipes[0];
      const fromJet = (a:number,b:number) => Math.hypot(a-x,b-y);
      expect(travel('loose_door',fromJet).lo).toBeGreaterThan(.415);
      expect(travel('compressor',fromJet).hi).toBeLessThan(.36);
      expect(travel('vane',(_,h)=>h).lo).toBeGreaterThan(travel('cap',(_,h)=>h).hi);
      for (const name of ['rake','spade','can','reel','potsL','potsR']) expect(travel(name,x=>Math.abs(x)).lo,name).toBeGreaterThan(.842);
    }
    if (id === 'earlyriser') {
      // The rear springs are on the stops at 120 m. Wheel travel is capped at 60 mm but the body keeps coming down.
      for (const sag of [.042,.065,.077]) {
        car.pos[1] = 1.15*Math.sin(.4)-sag;
        car.quat = [Math.sin(.2),0,0,Math.cos(.2)];
        for (const w of car.wheels.slice(2)) { w.contact = true; w.travel = Math.min(.06,sag); }
        frame(.48,104,1,1);
        const floor = (_:number,y:number,z:number) => car.pos[1]+y*Math.cos(.4)-z*Math.sin(.4);
        for (const n of ['rollerL','rollerR','wheel_RL','wheel_RR']) expect(Math.abs(travel(n,floor).lo),n).toBeLessThan(.009);
        expect(travel('axle_R',floor).lo).toBeGreaterThan(.024);
      }
      car.pos[1] = 0; car.quat = [0,0,0,1];
      for (const w of car.wheels.slice(2)) { w.contact = false; w.travel = 0; }
    }
    // The same moment in the race, even when the renderer has carried on and the film is in the other lane.
    expect(frame(.23,90,1,.81,42)).toEqual(first);
    expect(frame(.23,90,1,.81,99)).toEqual(first);
    expect(frame(.23,90,1,.81)).toEqual(first);
    expect(giveArms(measureCabin(nodes,id),id)?.sides.length).toBe(2);
  });
}
