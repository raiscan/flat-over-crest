import { CAR_SPEC, type CarId, type Vec3 } from '../../contracts.ts';
import type { Sample } from './diecast.ts';
import { catchAt, ease, ramp, type Pose } from './motion.ts';
import { Axles, Road } from './road.ts';
import { SCALE, cue } from './score.ts';

export type Seat = readonly [Pose,Pose] | undefined;
export type Drive = (t: number, axles: Axles, prev: 0|1) => Pose | undefined;

export function drive(id: CarId, route: Drive, action?: 'serve'|'tip'): Sample {
  const spec = CAR_SPEC[id], a = new Axles(spec);
  return (t,prev,pose,at) => {
    const car = route(t,a,prev);
    if (!car) return false;
    const body = pose[0].clear().scale(1/SCALE).follow(car);
    for (let i = 1; i <= 8; i++) {
      const p = pose[i].clear(), v = at[i], front = (i-1)%4 < 2;
      if (i <= 4) p.turn('x',-a.distance*SCALE/(front ? spec.radius : spec.rear?.[0] ?? spec.radius));
      if (front) p.turn('y',a.steer);
      p.shift(v[0],v[1]-v[0]*Math.sin(a.roll),v[2]).follow(body);
    }
    if (id === 'dripper') {
      const v = at[9];
      pose[9].clear().turn('x',.094*Math.sin(t*19)*Math.sin(a.distance*3)).turn('z',a.roll*1.7)
        .scale(action==='serve'?0:1).shift(v[0],v[1],v[2]).follow(body);
    }
    if (id === 'flatpack') for (let i=10; i<=13; i++) {
      const v = at[i], p = pose[i].clear().shift(v[0],v[1],v[2]).follow(body);
      if (action === 'tip') parcel(t,i-10,p);
    }
    return true;
  };
}

// Top carton first. Each has its own arc over the end post. The shelf is level
// at 1.856, and the die-cast parts have their origins on the underside.
const order = [3,0,1,2];
function parcel(t: number, index: number, part: Pose) {
  const rank = order[index], start = cue('fjell')+4.38+.087*rank;
  if (t<=start) return;
  const u = ramp(t,start,start+.735), v = 1-u, bounce = ease(t,start+.735,start+.772)-ease(t,start+.772,start+.821);
  const x = v*part.row[3]+u*(.206-.121*rank), z = v*part.row[11]-u*4.64+.106*u*v;
  const y = v*part.row[7]+u*1.857+1.77*u*v+.024*bounce;
  part.clear().scale(1/SCALE).turn('x',u*2*Math.PI).turn('z',2.4*u*v)
    .turn('y',-Math.PI/2+.056*bounce).shift(x,y,z);
}

/** Down the garage ramp, left at the foot, right at the post office. */
export function pip(lift?: Seat): Drive {
  const path: Vec3[] = [[-1.68,.262,1],[-1.48,.262,1]];
  for (let i=0; i<=12; i++) {
    const q = i*Math.PI/24;
    path.push([-1.35+.165*Math.sin(q), .249-.016*Math.sin(q), .835+.165*Math.cos(q)]);
  }
  path.push([-1.21,.233,.71]);
  for (let i=0; i<=12; i++) {
    const q = i*Math.PI/24;
    path.push([-1.135+.194*(1-Math.cos(q)),.233,.335-.191*Math.sin(q)]);
  }
  path.push([-.65,.233,.2],[0,.233,.19],[.81,.233,.04],[1.54,.233,-.15]);
  const road = new Road(path);
  return (t,a,prev) => {
    if (t < 15.8) return;
    if (t < 18.08) {
      const p = a.set(-1.68,.262,1,-Math.PI/2);
      return lift ? p.follow(lift[prev]) : p.shift(0,.29*(1-catchAt(t,17.15,18)),0);
    }
    const u = ease(t,18.08,23.3);
    return a.drive(road,u*(road.length-.2),1.05);
  };
}
