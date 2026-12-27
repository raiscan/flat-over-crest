import type { CarSpec, Vec3 } from '../../contracts.ts';
import type { Isle, Point } from '../../shared/privateer/world.ts';
import { height } from '../atlas/relief.ts';
import { itinerary } from '../atlas/ways.ts';
import { Pose } from './motion.ts';
import { SCALE } from './score.ts';

const { hypot, min, max, atan2, sin, cos } = Math;

/** A centre line in three dimensions. Distance, including the climbs, is what turns the wheels. */
export class Road {
  readonly length: number;
  private marks: number[] = [0];
  constructor(private path: Vec3[]) {
    let d = 0;
    for (let i = 1; i < path.length; i++) {
      const [x,y,z] = path[i-1], q = path[i];
      this.marks.push(d += hypot(q[0]-x, q[1]-y, q[2]-z));
    }
    this.length = d;
  }
  at(s: number, p: Vec3) {
    const d = this.marks;
    let a = 0, b = d.length-1;
    while (a+1 < b) {
      const m = (a+b) >> 1;
      if (d[m] < s) a = m; else b = m;
    }
    const t = (s-d[a])/(d[b]-d[a]);
    for (let i = 0; i < 3; i++) p[i] = this.path[a][i]*(1-t) + this.path[b][i]*t;
    return p;
  }
}

/** Round the joins of the card strips within their cream edges. Water breaks are ferry routes. */
export function lane(from: Isle, to: Isle, points: Point[] = itinerary(from,to)) {
  const path: Vec3[] = [];
  for (let i = 1; i < points.length; i++) {
    const [x,z] = points[i-1], [u,w] = points[i], d = hypot(u-x,w-z), n = Math.ceil(d/.047);
    const dx = (w-z)*.044/d, dz = (x-u)*.044/d;
    for (let j = i === 1 ? 0 : 1; j <= n; j++) {
      const a = x+(u-x)*j/n, b = z+(w-z)*j/n;
      const y = max(height(from,a,b), height(from,a-dx,b-dz), height(from,a+dx,b+dz));
      path.push([a, y+.038, b]);
    }
  }
  for (let j = 0; j < 3; j++) {
    const old = path.slice();
    for (let i = 1; i < old.length-1; i++) {
      const a = old[i-1], b = old[i], c = old[i+1];
      path[i] = [(a[0]+2*b[0]+c[0])/4, (a[1]+2*b[1]+c[1])/4, (a[2]+2*b[2]+c[2])/4];
    }
  }
  return new Road(path);
}

export class Axles {
  readonly body = new Pose();
  private front: Vec3 = [0,0,0]; private rear: Vec3 = [0,0,0]; private ahead: Vec3 = [0,0,0];
  yaw = 0; pitch = 0; roll = 0; steer = 0; distance = 0;
  constructor(readonly spec: CarSpec) {}
  set(x: number, y: number, z: number, yaw: number, distance = 0, pitch = 0, steer = 0, roll = 0) {
    this.yaw = yaw; this.pitch = pitch; this.roll = roll; this.steer = steer; this.distance = distance;
    return this.body.clear().turn('z',roll).turn('x',pitch).turn('y',yaw).shift(x,y,z);
  }
  drive(road: Road, s: number, speed: number) {
    const h = this.spec.wheelbase/(2*SCALE);
    const a = road.at(s-h,this.rear), b = road.at(s+h,this.front), c = road.at(s+h+.08,this.ahead);
    const dx = b[0]-a[0], dz = b[2]-a[2], yaw = atan2(-dx,-dz), pitch = atan2(b[1]-a[1],hypot(dx,dz));
    const turn = atan2(b[0]-c[0],b[2]-c[2])-yaw, steer = min(.54,max(-.54,1.42*atan2(sin(turn),cos(turn))));
    return this.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,yaw,s,pitch,steer,-steer*min(.14,speed*speed*.2));
  }
}
