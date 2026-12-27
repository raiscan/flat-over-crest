import type { Vec3 } from '../../contracts.ts';
import { catchAt } from './motion.ts';
import type { Drive, Seat } from './drive.ts';
import type { Land } from './work.ts';
import { cue, SCALE } from './score.ts';

const { atan2, cos, sin, hypot, max, min, floor } = Math;
type Track = (t: number,p: Vec3) => Vec3;

/** Follow the point supplied by a moving work. Tabulate the odometer once,
 * so a seek onto the crest or onto a later lap gives the same wheel phase. */
export function follow(land: Land, path: Track, start: number, end: number, lap = false, lift?: Seat): Drive {
  const zero = cue(land)+start, period = end-start, n = 256, distance = new Float64Array(n+1);
  const p: Vec3 = [0,0,0], a: Vec3 = [0,0,0], b: Vec3 = [0,0,0];
  path(start,a);
  for (let i=1;i<=n;i++) {
    path(start+i*period/n,b);
    distance[i] = distance[i-1]+hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    a[0]=b[0]; a[1]=b[1]; a[2]=b[2];
  }
  return (t,axles,prev)=>{
    const early = t<zero;
    if (early && (!(lift||lap) || t<cue(land))) return;
    const turns = max(0,t-zero)/period, laps = lap?floor(turns):0;
    const f = min(1,turns-laps), k = min(n-1,floor(f*n)), u = start+period*f;
    const s = laps*distance[n]+distance[k]+(f*n-k)*(distance[k+1]-distance[k]);
    const speed = (distance[k+1]-distance[k])*n/period;
    const dt = min(.12,axles.spec.wheelbase/(2*SCALE*max(.1,speed)));
    path(u,p); path(lap?u-dt:max(start,u-dt),a); path(lap?u+dt:min(end,u+dt),b);
    const dx = b[0]-a[0], dz = b[2]-a[2];
    const yaw = atan2(-dx,-dz), pitch = atan2(b[1]-a[1],hypot(dx,dz));
    const bend = atan2(a[0]-p[0],a[2]-p[2])-atan2(p[0]-b[0],p[2]-b[2]);
    const steer = !lap && (f===0 || f===1) ? 0 : -.9*atan2(sin(bend),cos(bend));
    const car = axles.set(p[0],p[1],p[2],yaw,s,pitch,steer,-steer*.147);
    if (early && lift) car.follow(lift[prev]);
    if (early && lap) car.shift(0,.86*(catchAt(t,zero-.285,zero,.018)-1),0);
    return car;
  };
}
