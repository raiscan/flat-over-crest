import { Hit, type ColliderData, type HitKind, type SimEvent, type Vec3 } from '../contracts';
import { clamp } from '../shared/mathx';
import type { Tuning } from './tuning';

interface Obstacle {
  x: number; z: number; dx: number; dz: number; invLengthSq: number;
  r: number; top: number; kind: HitKind; gone: boolean;
}

function key(x: number, z: number) { return x * 1048576 + z; }

// Index expanded bounds once. A single cell lookup covers the entire car.
export class Contacts {
  private cells = new Map<number, Obstacle[]>();
  private breakable: Obstacle[] = [];
  private cooldown = 0;
  yawImpulse = 0;
  rollImpulse = 0;

  constructor({ circles, segments }: ColliderData, private readonly tuning: Tuning) {
    for (let i = 0; i < circles.length; i += 5)
      this.add(circles[i], circles[i+1], circles[i], circles[i+1], circles[i+2], circles[i+3], circles[i+4]);
    for (let i = 0; i < segments.length; i += 7)
      this.add(segments[i], segments[i+1], segments[i+2], segments[i+3], segments[i+4], segments[i+5], segments[i+6]);
  }

  private add(x: number, z: number, x1: number, z1: number, r: number, top: number, kind: number) {
    const c = this.tuning.crash;
    const dx = x1 - x, dz = z1 - z, pad = c.end + c.radius + r;
    const item = { x, z, dx, dz, invLengthSq: 1 / (dx*dx + dz*dz || 1), r, top, kind: kind as HitKind, gone: false };
    if (kind === Hit.Post || kind === Hit.Bush || kind === Hit.Bale) this.breakable.push(item);
    for (let i = Math.floor((Math.min(x,x1)-pad)/c.cell); i <= Math.floor((Math.max(x,x1)+pad)/c.cell); i++) {
      for (let j = Math.floor((Math.min(z,z1)-pad)/c.cell); j <= Math.floor((Math.max(z,z1)+pad)/c.cell); j++) {
        const k = key(i,j), cell = this.cells.get(k);
        if (cell) cell.push(item);
        else this.cells.set(k, [item]);
      }
    }
  }

  reset() {
    for (const item of this.breakable) item.gone = false;
    this.cooldown = 0;
  }

  solve(p: Vec3, v: Vec3, sin: number, cos: number, yaw: number, events: SimEvent[]) {
    const { chassis: b, crash: c } = this.tuning;
    this.yawImpulse = this.rollImpulse = 0;
    this.cooldown -= 1 / b.hz;
    const cell = this.cells.get(key(Math.floor(p[0]/c.cell), Math.floor(p[2]/c.cell)));
    if (!cell) return;
    for (let i = 0; i < cell.length; i++) {
      const o = cell[i];
      if (o.gone || p[1] + b.belly > o.top) continue;
      // Closest pair on the car spine and obstacle. For disjoint segments
      // at least one closest point is an endpoint. Circles have zero span.
      let dist2 = Infinity, nx = 0, nz = 0, arm = 0;
      for (let j = o.dx || o.dz ? 0 : 2; j < (o.dx || o.dz ? 4 : 3); j++) {
        let f: number, t: number;
        if (j < 2) {
          f = j === 0 ? -c.end : c.end;
          t = clamp(((p[0]-sin*f-o.x)*o.dx + (p[2]-cos*f-o.z)*o.dz)*o.invLengthSq, 0, 1);
        } else {
          t = j - 2;
          f = clamp((p[0]-o.x-t*o.dx)*sin + (p[2]-o.z-t*o.dz)*cos, -c.end, c.end);
        }
        const x = p[0]-f*sin-o.x-t*o.dx, z = p[2]-f*cos-o.z-t*o.dz;
        if (x*x+z*z < dist2) { dist2 = x*x+z*z; nx = x; nz = z; arm = f; }
      }
      const radius = c.radius + o.r;
      if (dist2 >= radius*radius) continue;
      const r = Math.sqrt(dist2);
      if (r > 1e-6) { nx /= r; nz /= r; }
      else { nx = cos; nz = -sin; }
      const side = nx*cos - nz*sin;
      const closing = -(nx*v[0]+nz*v[2]);
      const speed = Math.max(0, closing + yaw*arm*side);
      const kind = o.kind;
      const soft = kind === Hit.Post || kind === Hit.Bush || kind === Hit.Bale;
      if (soft || (speed > c.eventSpeed && this.cooldown <= 0)) {
        events.push({ type: 'impact', kind, speed, normal: [nx,0,nz],
          pos: [p[0]-sin*arm-nx*c.radius, Math.min(o.top,p[1]+b.cg), p[2]-cos*arm-nz*c.radius] });
        if (!soft) this.cooldown = c.eventDelay;
      }
      if (soft) {
        const loss = kind === Hit.Post ? c.postLoss : kind === Hit.Bush ? c.bushLoss : c.baleLoss;
        v[0] *= 1-loss; v[2] *= 1-loss;
        o.gone = true;
        continue;
      }
      // Packed snow yields over a short stroke. Keep a rigid core so a
      // square hit at full speed cannot travel through a narrow bank.
      const snow = kind === Hit.SnowBank;
      const penetration = radius-r;
      const depth = Math.max(0,penetration-(snow ? c.snowCrush : 0));
      p[0] += nx*depth; p[2] += nz*depth;
      const impulse = snow ? Math.max(depth>0 ? closing : 0,
        (c.snowSpring*penetration+c.snowDamping*closing)/b.hz) : (1+c.restitution)*closing;
      if (impulse <= 0) continue;
      const tangent = v[0]*nz-v[2]*nx;
      const drag = (snow ? c.snowFriction : c.wallFriction)*impulse;
      const resist = clamp(tangent,-drag,drag);
      v[0] += nx*impulse - nz*resist; v[2] += nz*impulse + nx*resist;
      this.yawImpulse -= arm*side*impulse*c.spin;
      this.rollImpulse += side*impulse*c.trip;
    }
  }
}
