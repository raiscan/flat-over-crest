import { Hit, type ColliderData, type HitKind, type SimEvent, type Vec3, type VehicleState } from '../contracts';
import { caught, muzzle } from '../shared/fishtank';
import { clamp } from '../shared/mathx';
import type { Tuning } from './tuning';

interface Obstacle {
  x: number; z: number; dx: number; dz: number; invLengthSq: number;
  r: number; top: number; kind: HitKind; gone: boolean;
  /** share of the speed it costs to run it down; 0 = it stands like a rock */ loss: number;
}

/** another car on the road: a long shape with round ends, like our own, that moves by itself */
export interface Moving { x: number; y: number; z: number; sin: number; cos: number; vx: number; vz: number; end: number; radius: number; belly?: number; /** s ago: when it had this speed */ lag: number; /** how much of a knock is ours: half when both weigh the same, nearly all of it against a truck */ share: number; /** a light sofa meeting the tank's sloping bow */ ramp?: boolean; fish?: number }

function key(x: number, z: number) { return x * 1048576 + z; }
function lossOf(c: Tuning['crash'], kind: number): number {
  switch (kind) {
    case Hit.Post: return c.postLoss;
    case Hit.Bush: return c.bushLoss;
    case Hit.Bale: return c.baleLoss;
    case Hit.Fence: return c.fenceLoss;
    case Hit.Pole: return c.poleLoss;
    case Hit.Block: return c.blockLoss;
    default: return 0;
  }
}

/** a car that scrapes along a wall touches it for single moments and flies off again in between: each touch counts for so many seconds */
const RUB = 0.2;

// Index expanded bounds once. A single cell lookup covers the entire car.
export class Contacts {
  private cells = new Map<number, Obstacle[]>();
  private breakable: Obstacle[] = [];
  private cooldown = 0;
  /** seconds for which the last touch of a wall still holds the car back */ private rubbing = 0;
  yawImpulse = 0;
  rollImpulse = 0;
  /** the other cars, each in its own place in the list; null: nobody there */
  readonly others: (Moving | null)[] = [];
  /** what our knocks of the last moments have done to it over there: changes of speed and place we shall see only later */
  private readonly given: { at: number; vx: number; vz: number; x: number; z: number }[][] = [];
  private time = 0;

  /** `scrape`: share of its speed a car loses in every second along a wall, besides what the knock costs */
  constructor({ circles, segments }: ColliderData, private readonly tuning: Tuning, private readonly scrape = 0) {
    for (let i = 0; i < circles.length; i += 5)
      this.add(circles[i], circles[i+1], circles[i], circles[i+1], circles[i+2], circles[i+3], circles[i+4]);
    for (let i = 0; i < segments.length; i += 7)
      this.add(segments[i], segments[i+1], segments[i+2], segments[i+3], segments[i+4], segments[i+5], segments[i+6]);
  }

  private add(x: number, z: number, x1: number, z1: number, r: number, top: number, kind: number) {
    const c = this.tuning.crash;
    const dx = x1 - x, dz = z1 - z, pad = c.end + c.radius + r;
    const item = { x, z, dx, dz, invLengthSq: 1 / (dx*dx + dz*dz || 1), r, top, kind: kind as HitKind, gone: false, loss: lossOf(c, kind) };
    if (item.loss) this.breakable.push(item);
    for (let i = Math.floor((Math.min(x,x1)-pad)/c.cell); i <= Math.floor((Math.max(x,x1)+pad)/c.cell); i++) {
      for (let j = Math.floor((Math.min(z,z1)-pad)/c.cell); j <= Math.floor((Math.max(z,z1)+pad)/c.cell); j++) {
        const k = key(i,j), cell = this.cells.get(k);
        if (cell) cell.push(item);
        else this.cells.set(k, [item]);
      }
    }
  }

  /** The same candidates the wheels pass, including what somebody has already knocked over. */
  near(x: number, z: number): readonly Readonly<Obstacle>[] | undefined {
    const w = this.tuning.crash.cell;
    return this.cells.get(key(Math.floor(x/w), Math.floor(z/w)));
  }

  reset(again = true) {
    if (again) for (const item of this.breakable) item.gone = false;
    this.cooldown = this.rubbing = 0; for (const g of this.given) if (g) g.length = 0;
  }

  solve(p: Vec3, v: Vec3, sin: number, cos: number, yaw: number, events: SimEvent[]) {
    this.yawImpulse = this.rollImpulse = 0;
    this.cooldown -= 1 / this.tuning.chassis.hz; this.time += 1 / this.tuning.chassis.hz;
    for (let i = 0; i < this.others.length; i++) { const o = this.others[i]; if (o) { this.meet(o, i, this.given[i] ??= [], p, v, sin, cos, yaw, events); this.sweep(o); } }
    this.walls(p, v, sin, cos, yaw, events);
    if (this.scrape && this.rubbing > 0) { const keep = 1 - this.scrape / this.tuning.chassis.hz; this.rubbing -= 1 / this.tuning.chassis.hz; v[0] *= keep; v[2] *= keep; }
  }

  // Every computer moves only its own car and does its own half of a knock:
  // half the push apart, half the change of speed. Both halves see the same
  // two cars a few centimetres apart, so together they make one honest bump.
  // The speed we see is that of a moment ago, from before the bump. Our half
  // would be paid again at every step until that news comes, and the two cars
  // would swap their speeds: so what the other one has done over there by now
  // is reckoned in here, for as long as the news is older than the bump.
  private meet(o: Moving, seat: number, news: Contacts['given'][number], p: Vec3, v: Vec3, sin: number, cos: number, yaw: number, events: SimEvent[]) {
    const { chassis: b, crash: c } = this.tuning;
    o.x += o.vx / b.hz; o.z += o.vz / b.hz; o.lag += 1 / b.hz;
    let ox = o.x, oz = o.z, ovx = o.vx, ovz = o.vz;
    while (news.length && this.time - news[0].at > c.carNews + o.lag) news.shift();
    for (const g of news) { ovx += g.vx; ovz += g.vz; ox += g.x + g.vx*(this.time-g.at); oz += g.z + g.vz*(this.time-g.at); }
    const reach = c.end + c.radius + o.end + o.radius, apartX = p[0]-ox, apartZ = p[2]-oz;
    if (apartX*apartX + apartZ*apartZ > reach*reach || Math.abs(p[1]-o.y) > c.carHeight) return;
    // Its spine from tail to nose; the closest pair has an end of one of the two in it.
    const x0 = ox+o.end*o.sin, z0 = oz+o.end*o.cos, dx = -2*o.end*o.sin, dz = -2*o.end*o.cos, inv = 1/(4*o.end*o.end);
    let dist2 = Infinity, nx = 0, nz = 0, arm = 0;
    for (let j = 0; j < 4; j++) {
      let f: number, t: number;
      if (j < 2) {
        f = j === 0 ? -c.end : c.end;
        t = clamp(((p[0]-sin*f-x0)*dx + (p[2]-cos*f-z0)*dz)*inv, 0, 1);
      } else {
        t = j - 2;
        f = clamp((p[0]-x0-t*dx)*sin + (p[2]-z0-t*dz)*cos, -c.end, c.end);
      }
      const x = p[0]-f*sin-x0-t*dx, z = p[2]-f*cos-z0-t*dz;
      if (x*x+z*z < dist2) { dist2 = x*x+z*z; nx = x; nz = z; arm = f; }
    }
    const radius = c.radius + o.radius;
    if (dist2 >= radius*radius) return;
    const r = Math.sqrt(dist2);
    if (r > 1e-6) { nx /= r; nz /= r; }
    else { nx = cos; nz = -sin; }
    const side = nx*cos - nz*sin, relX = v[0]-ovx, relZ = v[2]-ovz;
    const closing = -(nx*relX+nz*relZ), speed = Math.max(0, closing + yaw*arm*side);
    if (speed > c.eventSpeed && this.cooldown <= 0) {
      events.push({ type: 'impact', kind: Hit.Barrier, car: seat, speed: speed*o.share, normal: [nx,0,nz],
        pos: [p[0]-sin*arm-nx*c.radius, p[1]+b.cg, p[2]-cos*arm-nz*c.radius] });
      this.cooldown = c.eventDelay;
    }
    // Two cars put down in the same place slide apart instead of being thrown.
    const push = Math.min((radius-r)*o.share, c.carPush/b.hz);
    p[0] += nx*push; p[2] += nz*push;
    const given = { at: this.time, vx: 0, vz: 0, x: -nx*push, z: -nz*push }; news.push(given);
    const impulse = o.share*(1+c.carBounce)*closing;
    if (impulse <= 0) return;
    if (o.ramp && impulse > 5 && nx*o.sin+nz*o.cos < -.6 && nx*ovx+nz*ovz > 4)
      v[1] = Math.max(v[1], Math.min(5.8, (impulse-5)*.29));
    const drag = c.carFriction*impulse, resist = clamp((relX*nz-relZ*nx)*o.share,-drag,drag);
    v[0] += nx*impulse - nz*resist; v[2] += nz*impulse + nx*resist;
    given.vx = nz*resist - nx*impulse; given.vz = -nz*impulse - nx*resist;
    this.yawImpulse -= arm*side*impulse*c.spin;
    this.rollImpulse += side*impulse*c.trip*o.share;
  }

  // What the other car has run down is gone for us as well, as it is in the picture.
  private sweep(o: Moving) {
    const { chassis: b, crash: c } = this.tuning;
    const cell = this.cells.get(key(Math.floor(o.x/c.cell), Math.floor(o.z/c.cell)));
    if (!cell) return;
    for (const item of cell) {
      if (!item.loss || item.gone || o.y + (o.belly ?? b.belly) > item.top) continue;
      for (let i = -2; i <= 2 && !item.gone; i++) {
        const x = o.x-o.sin*o.end*i/2-item.x, z = o.z-o.cos*o.end*i/2-item.z;
        const t = clamp((x*item.dx+z*item.dz)*item.invLengthSq, 0, 1);
        item.gone = Math.sqrt((x-t*item.dx)**2+(z-t*item.dz)**2) < o.radius+item.r;
      }
    }
  }

  // A rival's shot can remove a fence too. Only the one that fired gets the count.
  private wind: Vec3 = [0, 0, 0];
  blownBy(car: VehicleState) { muzzle(car, this.wind); this.blast(this.wind); }
  blast(at: Vec3, events?: SimEvent[]) {
    const size = this.tuning.crash.cell, cell = this.cells.get(key(Math.floor(at[0]/size), Math.floor(at[2]/size)));
    if (!cell) return;
    for (const o of cell) {
      if (o.kind !== Hit.Fence || o.gone || !o.loss) continue;
      const t = caught(at, o.x, o.z, o.dx, o.dz, o.top);
      if (t < 0) continue;
      o.gone = true;
      events?.push({ type: 'impact', kind: Hit.Fence, speed: 0, pos: [o.x + t*o.dx, o.top, o.z + t*o.dz], normal: [0,1,0] });
    }
  }
  private walls(p: Vec3, v: Vec3, sin: number, cos: number, yaw: number, events: SimEvent[]) {
    const { chassis: b, crash: c } = this.tuning;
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
      const soft = o.loss > 0;
      if (soft || (speed > c.eventSpeed && this.cooldown <= 0)) {
        events.push({ type: 'impact', kind, speed, normal: [nx,0,nz],
          pos: [p[0]-sin*arm-nx*c.radius, Math.min(o.top,p[1]+b.cg), p[2]-cos*arm-nz*c.radius] });
        if (!soft) this.cooldown = c.eventDelay;
      }
      if (soft) {
        v[0] *= 1-o.loss; v[2] *= 1-o.loss;
        o.gone = true;
        continue;
      }
      // Packed snow yields over a short stroke. Keep a rigid core so a
      // square hit at full speed cannot travel through a narrow bank.
      const snow = kind === Hit.SnowBank, kerb = kind === Hit.Kerb;
      const penetration = radius-r;
      const depth = Math.max(0,penetration-(snow ? c.snowCrush : 0));
      p[0] += nx*depth; p[2] += nz*depth;
      this.rubbing = RUB;
      const impulse = snow ? Math.max(depth>0 ? closing : 0,
        (c.snowSpring*penetration+c.snowDamping*closing)/b.hz) : kerb ? closing : (1+c.restitution)*closing;
      if (impulse <= 0) continue;
      const tangent = v[0]*nz-v[2]*nx;
      const drag = (snow ? c.snowFriction : c.wallFriction)*impulse;
      const resist = clamp(tangent,-drag,drag);
      v[0] += nx*impulse - nz*resist; v[2] += nz*impulse + nx*resist;
      // The tyre rubs along a round earthen lip. No edge high enough to catch the body and trip it over.
      if (kerb) { this.yawImpulse -= arm*side*impulse*c.spin*.35; continue; }
      this.yawImpulse -= arm*side*impulse*c.spin;
      this.rollImpulse += side*impulse*c.trip;
    }
  }
}
