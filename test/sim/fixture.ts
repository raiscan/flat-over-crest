import { Surface, type CarId, type Ground, type RoadData, type StageData, type SurfaceId, type Controls,
  type SimEvent, type Vehicle } from '../../src/contracts';
import { createVehicle } from '../../src/sim';
import type { Tuning } from '../../src/sim/tuning';

export const gas = (throttle = 1, steer = 0, brake = 0, handbrake = 0): Controls =>
  ({throttle, steer, brake, handbrake, shiftUp:false, shiftDown:false});
export const dt = 1/60;

export function fixture(surface: SurfaceId = Surface.Gravel, elevation = (_s: number, _d: number) => 0,
                        curvature?: (s: number) => number, length = 1500) {
  const count = length+241, s0 = -60;
  const array = () => new Float32Array(count);
  const road: RoadData = {
    count, s0, length, x:array(), y:array(), z:array(), psi:array(), k:array(), grade:array(), bank:array(),
    halfL:array().fill(3.4), halfR:array().fill(3.4), surface:new Uint8Array(count).fill(surface),
  };
  let x = 0, z = -s0, psi = 0;
  for (let i=0; i<count; i++) {
    const s = s0+i;
    road.x[i] = x; road.z[i] = z; road.psi[i] = psi;
    road.y[i] = elevation(s,0); road.grade[i] = (elevation(s+.1,0)-elevation(s-.1,0))*5;
    road.bank[i] = elevation(s,1)-elevation(s,0);
    const k = road.k[i] = curvature?.(s) ?? 0;
    x -= Math.sin(psi+.5*k); z -= Math.cos(psi+.5*k); psi += k;
  }
  const stage: StageData = {
    spec:{id:'test',place:'glen',name:'Test',look:'glen_mist',seed:42,length,difficulty:.5}, road,
    colliders:{circles:new Float32Array(),segments:new Float32Array()},
    terrain:{levels:[], lakes:[],minY:-100,maxY:100,bounds:{x0:-500,z0:-500,x1:500,z1:500}},
    scatter:[],props:[],notes:[],splits:[],cameras:[],medals:{gold:0,silver:0,bronze:0},
  };
  let best = -s0;
  function distance(x: number,z: number,i: number) {
    return (x-road.x[i])**2+(z-road.z[i])**2;
  }
  function nearest(x: number,z: number) {
    if (distance(x,z,best)>100) {
      for (let i=0; i<count; i++) if (distance(x,z,i)<distance(x,z,best)) best = i;
    }
    while (best>0 && distance(x,z,best-1)<distance(x,z,best)) best--;
    while (best<count-1 && distance(x,z,best+1)<distance(x,z,best)) best++;
    return best;
  }
  const ground: Ground = {
    height(x,z) {
      if (!curvature) return elevation(-z,x);
      const i = nearest(x,z), a = road.psi[i];
      return elevation(i+s0-(x-road.x[i])*Math.sin(a)-(z-road.z[i])*Math.cos(a),
        (x-road.x[i])*Math.cos(a)-(z-road.z[i])*Math.sin(a));
    },
    sample(x,z,out) {
      if (curvature) {
        const i = nearest(x,z), a = road.psi[i];
        out.s = i+s0-(x-road.x[i])*Math.sin(a)-(z-road.z[i])*Math.cos(a);
        out.d = (x-road.x[i])*Math.cos(a)-(z-road.z[i])*Math.sin(a);
      } else { out.s = -z; out.d = x; }
      out.y = elevation(out.s,out.d); out.surface = surface; out.wet = 0;
      const nx = (this.height(x-.05,z)-this.height(x+.05,z))*10;
      const nz = (this.height(x,z-.05)-this.height(x,z+.05))*10;
      const inv = 1/Math.sqrt(1+nx*nx+nz*nz);
      out.nx = nx*inv; out.ny = inv; out.nz = nz*inv;
      return out;
    },
  };
  return {stage,ground,vehicle:(id?: CarId, fit?: Tuning)=>createVehicle(stage,ground,id,fit)};
}

export function run(v: Vehicle, frames: number, input: Controls, events: SimEvent[] = []) {
  for (let i=0; i<frames; i++) v.step(dt,input,events);
}

export const winding = (s: number) => {
  if (s<75) return 0;
  const scale = (s-75)%370;
  const bend = scale < 100 ? .028 : scale < 200 ? -.028 : scale < 280 ? -.06 : .06;
  return bend*Math.sin(Math.PI*(scale%100)/100)**2;
};
