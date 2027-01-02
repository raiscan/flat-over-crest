import { quad } from '../shared/quads.ts';
import { CAR_SPEC, Hit, type CarId, type CameraMode, type Ground, type SceneFrame, type StageData, type Vec3, type VehicleState } from '../contracts.ts';
import { FIRST, LOW, outside, RISE, TREAD } from '../shared/bullring.ts';
import { landing, slide } from '../shared/climb.ts';
import { frameOf, type Frame } from '../shared/bikes.ts';
import { clamp, damp, lerp, saturate, smoothstep, wrapPi } from '../shared/mathx.ts';
import { follow } from './catching.ts';
import { factsOf } from '../shared/places.ts';

export const DRIVE_CAMERAS: readonly CameraMode[] = ['chase', 'far', 'bonnet', 'bumper', 'cockpit'];
export type ViewMode = CameraMode | 'intro' | 'photo' | 'helicopter' | /** behind the line of the strip: back at the machine and its parachute */ 'chute';
const RAD = Math.PI / 180;
/** how far the right stick turns the view, and how quickly: nine tenths of the way take 0.28 seconds */
const ASIDE = 30 * RAD, ASIDE_PACE = 14;
/** metres to the side of the car: there a camera is still above the road or its edge. Further out stand houses, poles and trunks */
const BESIDE = 3.4;
const BYTE_GRID = 16;
const gridKey = (x: number, z: number) => x * 65536 + z;

export function newCamera(): SceneFrame['camera'] {
  return { pos: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 64 * RAD, near: 0.08, mode: 'chase', cut: true };
}

/** a turn round the car (radians) and metres higher */
const STRAIGHT: readonly [number, number] = [0, 0];
const WAYS: readonly (readonly [number, number])[] = [[0, 1.4], [0, 2.8], [0.5, 0.2], [-0.5, 0.2], [0.95, 0.4], [-0.95, 0.4], [1.5, 0.6], [-1.5, 0.6], [0, 4.5]];

/** where the free camera would like to be, best first: metres beside the middle of the road and above it */
const FLIGHTS: readonly (readonly [number, number])[] = [[7, 12], [-7, 12], [5, 9], [-5, 9], [0, 9.5], [2.5, 6.5], [-2.5, 6.5], [0, 4.6], [0, 2.5]];
/** a crown is about a quarter as wide (to each side) as the tree is tall, that of a low tree half */
const crownOf = (high: number, wide?: number) => high * (wide && high < 16 ? wide : high > 9 ? 0.27 : 0.52);

export class CameraRig {
  private readonly treeGrid = new Map<number, number[]>();
  private readonly crowns = new Map<number, number[]>(); private readonly feet = new Map<number, number>();
  private flight = FLIGHTS[0]; private flightTime = 0; private beside = 7; private above = 12; private drift = 0; private climb = 0; private settled = 0; private pace = 0; private lastS = 0; private rail = 0; private blind = 0;
  private readonly head: Vec3 = [0, 0, 0];
  private readonly arm: Vec3 = [0, 0, 0];
  private readonly aim: Vec3 = [0, 0, 0];
  private readonly xAxis: Vec3 = [1, 0, 0];
  private readonly yAxis: Vec3 = [0, 1, 0];
  private readonly zAxis: Vec3 = [0, 0, 1];
  private mode: ViewMode | '' = '';
  private reverse = false;
  private mustCut = true;
  private shot = -1;
  private shotTime = 0;
  private recheck = 0;
  private time = 0;
  downhill?: SceneFrame['cheese'];
  /** on the drag strip: whoever is in the lane on the right. The camera steps over a little so that both are in the picture */ rival?: VehicleState; private nudge = 0;
  private heading = 0;
  private aimHeading = 0;
  private aimPitch = 0;
  private speed = 0;
  private hit = 0;
  private bob = 0;
  private swing = 0;
  private rideY = 0;
  private pan = 0;
  private tilt = 0;
  private radius = 7.4;
  private lift = 0;
  private roll = 0;
  private distance = 6;
  /** how the camera looks past something that stands right behind the car: turned round it, raised over it */
  private way = STRAIGHT;
  private turn = 0;
  private raise = 0;
  private introHeading = 0;
  /** the view turned to the right with the stick (radians), and how fast it is turning */
  private aside = 0; private turning = 0;
  /** pieces of wall that are taller than a car; how far a turned camera may go to the side between them, and to which side it leans */
  private readonly tall: number[] = []; private room = BESIDE; private lean = 0;
  private car = CAR_SPEC.vesper; private bike?: Frame; private quad = false; private readonly wide?: number;

  constructor(private readonly stage: StageData, private readonly ground: Ground, readonly view: SceneFrame['camera']) {
    const data = stage.colliders.circles; this.wide = factsOf(stage.spec.place)?.crowns;
    for (let i = 0; i < data.length; i += 5) {
      if (data[i + 4] !== Hit.Tree && data[i + 4] !== Hit.Rock && data[i + 4] !== Hit.Building) continue;
      if (data[i + 4] === Hit.Tree) {
        const foot = ground.height(data[i], data[i + 1]), R = crownOf(data[i + 3] - foot, this.wide) + 0.7; this.feet.set(i, foot);
        for (let x = Math.floor((data[i] - R) / BYTE_GRID); x <= Math.floor((data[i] + R) / BYTE_GRID); x++) for (let z = Math.floor((data[i + 1] - R) / BYTE_GRID); z <= Math.floor((data[i + 1] + R) / BYTE_GRID); z++) { const key = gridKey(x, z), cell = this.crowns.get(key); if (cell) cell.push(i); else this.crowns.set(key, [i]); }
      }
      const r = data[i + 2] + 0.24;
      const x0 = Math.floor((data[i] - r) / BYTE_GRID), x1 = Math.floor((data[i] + r) / BYTE_GRID);
      const z0 = Math.floor((data[i + 1] - r) / BYTE_GRID), z1 = Math.floor((data[i + 1] + r) / BYTE_GRID);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const key = gridKey(x, z), cell = this.treeGrid.get(key);
        if (cell) cell.push(i); else this.treeGrid.set(key, [i]);
      }
    }
    const walls = stage.colliders.segments;
    for (let i = 0; i < walls.length; i += 7) { // one that holds a hillside is only tall as seen from the road
      const x = (walls[i] + walls[i + 2]) / 2, z = (walls[i + 1] + walls[i + 3]) / 2, dx = walls[i + 2] - walls[i], dz = walls[i + 3] - walls[i + 1], off = (walls[i + 4] + 0.4) / (Math.hypot(dx, dz) || 1);
      if (walls[i + 5] - Math.min(ground.height(x + dz * off, z - dx * off), ground.height(x - dz * off, z + dx * off)) > 1.7) this.tall.push(i);
    }
  }

  setCar(id: CarId): void { this.car = CAR_SPEC[id]; this.bike = frameOf(id); this.quad = quad(id); this.cut(); }

  cut(): void { this.mustCut = true; this.shot = -1; this.recheck = this.shotTime = 0; }
  bump(magnitude: number): void { this.hit = Math.max(this.hit, saturate(magnitude)); }

  photo(yaw: number, pitch: number, zoom: number, height: number, tilt: number): void {
    this.pan = wrapPi(this.pan + yaw);
    this.tilt = clamp(this.tilt + pitch, -0.12, 1.42);
    this.radius = clamp(this.radius * Math.exp(zoom), 2, 45);
    this.lift = clamp(this.lift + height, -1.4, 15);
    this.roll = clamp(this.roll + tilt, -0.9, 0.9);
  }

  /** put the photo camera somewhere exactly: angle round the car, angle up, metres away, metres higher, tilt */
  compose(pan: number, tilt: number, radius: number, lift = 0, roll = 0): void {
    this.mode = 'photo'; this.pan = pan; this.tilt = tilt; this.radius = radius; this.lift = lift; this.roll = roll; this.cut();
  }

  focusDistance(car: VehicleState): number {
    const p = this.view.pos, back = this.view.back, c = car.pos;
    return Math.max(0.4, (p[0] - c[0]) * back[0] + (p[1] - c[1] - 0.85) * back[1] + (p[2] - c[2]) * back[2]);
  }

  private blocked(x: number, y: number, z: number, clearance: number): boolean {
    if (y < this.ground.height(x, z) + clearance) return true;
    const cell = this.treeGrid.get(gridKey(Math.floor(x / BYTE_GRID), Math.floor(z / BYTE_GRID)));
    if (!cell) return false;
    const data = this.stage.colliders.circles;
    for (let n = 0; n < cell.length; n++) {
      const i = cell[n], dx = x - data[i], dz = z - data[i + 1], r = data[i + 2] + 0.21;
      if (y <= data[i + 3] + 0.15 && dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  /** is this point among the leaves or branches of a tree? */
  leafy(x: number, y: number, z: number): boolean {
    const cell = this.crowns.get(gridKey(Math.floor(x / BYTE_GRID), Math.floor(z / BYTE_GRID))), data = this.stage.colliders.circles; if (!cell) return false;
    for (const i of cell) { const foot = this.feet.get(i)!, high = data[i + 3] - foot, r = crownOf(high, this.wide) + 0.6, dx = x - data[i], dz = z - data[i + 1]; if (y < data[i + 3] + 0.6 && y > foot + high * 0.16 && dx * dx + dz * dz < r * r) return true; }
    return false;
  }

  /**
   * The free camera flies along the road behind the car, as high as the trees leave room. It looks well ahead, sinks before a crown is there,
   * and only climbs again where the way stays open for a while. Nothing about it jumps: it is on a spring, sideways and up and down.
   */
  private fly(car: VehicleState, dt: number, cut: boolean): void {
    const road = this.stage.road, arm = this.arm, head = this.head;
    this.pace = cut ? Math.max(0, car.speed) : dt > 0 ? lerp(this.pace, clamp((car.s - this.lastS) / dt, 0, 400), damp(1.5, dt)) : this.pace; this.lastS = car.s; // a replay may run faster than the car did
    this.rail = cut || Math.abs(car.s - this.rail) > 12 ? car.s : this.rail + this.pace * dt + (car.s - this.rail) * damp(3, dt); const from = this.rail - 12; // near the line of a lap car.s goes in steps of a metre
    const place = (s: number, beside: number, above: number) => {
      const at = clamp(s - road.s0, 0, road.count - 1.001), i = Math.floor(at), f = at - i, psi = lerp(road.psi[i], road.psi[i + 1], f);
      arm[0] = lerp(road.x[i], road.x[i + 1], f) + Math.cos(psi) * beside; arm[2] = lerp(road.z[i], road.z[i + 1], f) - Math.sin(psi) * beside;
      arm[1] = Math.max(lerp(road.y[i], road.y[i + 1], f) + above, this.ground.height(arm[0], arm[2]) + 1.6);
    };
    const clear = ([beside, above]: readonly [number, number], seconds: number) => {
      const far = this.pace * seconds, steps = Math.max(2, Math.ceil(far / 5)); for (let n = 0; n <= steps; n++) { place(from + far * n / steps, beside, above); if (this.leafy(arm[0], arm[1], arm[2]) || this.blocked(arm[0], arm[1], arm[2], 0.8)) return false; }
      place(from, beside, above); for (let t = 0.15; t < 0.95; t += 0.1) if (this.leafy(lerp(arm[0], head[0], t), lerp(arm[1], head[1], t), lerp(arm[2], head[2], t))) return false;
      return true;
    };
    this.flightTime -= dt; this.settled -= dt;
    if (cut || this.flightTime <= 0) {
      this.flightTime = 0.2; const now = this.flight;
      if (cut || !clear(now, 2.6)) { // the nearest place that stays free; low over the middle of the road if there is none
        let best = FLIGHTS[FLIGHTS.length - 1], least = Infinity; for (const f of FLIGHTS) { const way = cut ? FLIGHTS.indexOf(f) : Math.abs(f[0] - now[0]) + Math.abs(f[1] - now[1]) * 0.8; if (way < least && clear(f, 2.6)) { best = f; least = way; } }
        if (best !== now) { this.flight = best; this.settled = 3; }
      } else if (this.settled <= 0) { const up = FLIGHTS.find(f => f[1] > now[1] + 1.8 && clear(f, 5)); if (up) { this.flight = up; this.settled = 3; } }
    }
    const [beside, above] = this.flight;
    if (cut) { this.beside = beside; this.above = above; this.drift = this.climb = 0; }
    else for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120), k = above < this.above ? 3 : 1.3; this.drift += (k * k * (beside - this.beside) - 2 * k * this.drift) * h; this.climb += (k * k * (above - this.above) - 2 * k * this.climb) * h; this.beside += this.drift * h; this.above += this.climb * h; }
    place(from, this.beside, this.above);
  }

  /** how many metres are free on the side a turned camera goes to (q), all the way from before the car to behind the camera (a): walls lower than the camera do not count */
  private clearance(ax: number, az: number, qx: number, qz: number, before: number, behind: number, y: number): number {
    const walls = this.stage.colliders.segments, head = this.head; let room = BESIDE;
    for (const i of this.tall) {
      if (walls[i + 5] < y - 0.3) continue;
      const x0 = walls[i] - head[0], z0 = walls[i + 1] - head[2], x1 = walls[i + 2] - head[0], z1 = walls[i + 3] - head[2], a0 = x0 * ax + z0 * az, a1 = x1 * ax + z1 * az;
      if (Math.max(a0, a1) < -before || Math.min(a0, a1) > behind) continue;
      const q0 = x0 * qx + z0 * qz, q1 = x1 * qx + z1 * qz, long = a1 - a0 || 1e-9, last = lerp(q0, q1, saturate((behind - a0) / long)); let first = lerp(q0, q1, saturate((-before - a0) / long));
      if (first * last <= 0) { if (Math.max(a0, a1) < 0) continue; first = lerp(q0, q1, saturate(-a0 / long)); } // it runs across: beside and behind the car it is in the way, ahead it is not yet
      if (Math.max(first, last) > 0) room = Math.min(room, Math.max(0, Math.min(first, last) - walls[i + 4] - 0.4));
    }
    return room;
  }

  /** how far one gets from the car (starting at height `from`) towards a point before something is in the way */
  private sweep(from: number, x: number, y: number, z: number): number {
    const head = this.head, dx = x - head[0], dy = y - from, dz = z - head[2], dist = Math.hypot(dx, dy, dz);
    const steps = Math.min(112, Math.max(2, Math.ceil(dist * 3)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this.blocked(head[0] + dx * t, from + dy * t, head[2] + dz * t, 0.31)) return dist * (i - 1) / steps;
    }
    return dist;
  }

  /**
   * Sweep back from the car along the camera arm, pulling in before an obstacle. When something stands right behind the car, look over it,
   * or past it on the side that is free. Squeezed in all the same, the camera rises above the roof: it is never inside the car.
   */
  private placeArm(x: number, y: number, z: number, dt: number, cut: boolean, recover = true): void {
    const head = this.head, arm = this.arm, from = Math.max(head[1], this.ground.height(head[0], head[2]) + 0.6); // a car that sinks in a lake pulls no camera under
    const ox = x - head[0], oz = z - head[2], near = Math.min(this.car.size[2] * 0.5 + 1.2, Math.hypot(ox, oz));
    if (recover) {
      const free = (way: readonly [number, number]) => {
        const c = Math.cos(way[0]), s = Math.sin(way[0]), px = head[0] + ox * c + oz * s, pz = head[2] + oz * c - ox * s;
        return this.sweep(from, px, Math.max(y + way[1], this.ground.height(px, pz) + 0.48), pz) >= near;
      };
      if (free(STRAIGHT)) this.way = STRAIGHT; else if (this.way === STRAIGHT || !free(this.way)) this.way = WAYS.find(free) ?? WAYS[WAYS.length - 1];
      const k = cut ? 1 : damp(this.way === STRAIGHT ? 1.5 : 7, dt);
      this.turn = lerp(this.turn, this.way[0], k); this.raise = lerp(this.raise, this.way[1], k);
      const c = Math.cos(this.turn), s = Math.sin(this.turn); x = head[0] + ox * c + oz * s; z = head[2] + oz * c - ox * s; y += this.raise;
    }
    y = Math.max(y, this.ground.height(x, z) + 0.48);
    const dx = x - head[0], dy = y - from, dz = z - head[2], dist = Math.hypot(dx, dy, dz), visible = this.sweep(from, x, y, z);
    this.distance = cut || !recover ? visible : Math.min(visible, lerp(this.distance, visible, damp(5, dt)));
    const t = dist > 0 ? this.distance / dist : 0;
    arm[0] = head[0] + dx * t; arm[1] = from + dy * t; arm[2] = head[2] + dz * t;
    if (recover) arm[1] = Math.max(arm[1] + Math.max(0, near - Math.hypot(dx, dz) * t) * 0.9, this.ground.height(arm[0], arm[2]) + 0.35);
  }

  private lineClear(x: number, y: number, z: number): boolean {
    const head = this.head, dx = x - head[0], dy = y - head[1], dz = z - head[2];
    const steps = Math.min(120, Math.max(2, Math.ceil(Math.hypot(dx, dy, dz) * 1.35)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this.blocked(head[0] + dx * t, head[1] + dy * t, head[2] + dz * t, 0.12)) return false;
    }
    return true;
  }

  /** leaves and branches between a camera and a place on the road: a twig is no harm, a crown is */
  private veiled(x: number, y: number, z: number, tx: number, ty: number, tz: number): boolean {
    const steps = Math.min(60, Math.ceil(Math.hypot(tx - x, ty - y, tz - z) / 1.5)); let leaves = 0;
    for (let i = 0; i < steps; i++) { const t = i / steps; if (this.leafy(lerp(x, tx, t), lerp(y, ty, t), lerp(z, tz, t)) && ++leaves > 1) return true; }
    return false;
  }

  /** Meet the near edge of a boulder on the way up. Ease down more slowly so we can still see the rider. */
  private overStone = 0;
  private aboveRocks(x: number, y: number, z: number, dt: number, cut: boolean, riding: boolean) {
    const arm = this.arm, dx = arm[0] - x, dz = arm[2] - z, inv = 1 / Math.max(.1, dx * dx + dz * dz);
    // Stay low through a gap. The very high view is for a fall behind a rock.
    const rocks = this.stage.colliders.circles, start = arm[1], margin = riding ? .77 : 1.54;
    for (let i = 0; i < rocks.length; i += 5) {
      const top = rocks[i + 3] + .33;
      if (top < Math.min(start, y)) continue;
      const u = rocks[i] - x, v = rocks[i + 1] - z, r = rocks[i + 2];
      const fraction = clamp((u * dx + v * dz) * inv, .19, 1);
      const a = u - dx * fraction, b = v - dz * fraction, limit = r + margin;
      if (a * a + b * b > limit * limit) continue;
      const clear = smoothstep(riding ? .08 : .24, margin, Math.sqrt(a * a + b * b) - r);
      const entry = fraction - Math.sqrt(Math.max(0, (r + .12) * (r + .12) - a * a - b * b) * inv);
      const above = y + (top - y) / Math.max(.19, entry);
      arm[1] = Math.max(arm[1], lerp(Math.min(start + (riding ? 2.1 : 5.2), above), start, clear));
    }
    const want = arm[1] - start;
    this.overStone = cut ? want : this.overStone + clamp((want - this.overStone) * damp(want > this.overStone ? 19 : 6, dt), -7 * dt, 12 * dt);
    arm[1] = start + this.overStone;
  }

  private trackside(car: VehicleState, dt: number): boolean {
    const list = this.stage.cameras, fast = Math.max(0, car.speed), hill = this.stage.spec.hill;
    const down = !!this.downhill;
    this.shotTime += dt;
    this.recheck -= dt;
    if (this.recheck <= 0) {
      this.recheck = hill ? 0 : 0.18;
      const current = list[this.shot], reach = Math.max(115, fast * 2.4); // a tree that hides the car for a moment ends no shot
      const passed = current && (down ? car.s < current.s - 28 || car.s > current.s + reach + 20 : car.s > current.s + 28 || car.s < current.s - reach - 20);
      this.blind = current && !this.lineClear(current.x, current.y, current.z) ? this.blind + 1 : 0;
      if (!current ? this.shotTime > 2 || this.mustCut : this.shotTime > 0.75 && passed || this.blind > (hill ? 0 : 3)) {
        let chosen = -1, score = Infinity;
        for (let i = 0; i < list.length; i++) {
          const q = list[i], ahead = down ? car.s - q.s : q.s - car.s;
          const behind = down ? ahead < -28 : ahead < fast * 1.4 - 28 && !(this.mustCut && ahead > -22);
          if (q.kind === 'heli' || behind || ahead > reach || this.wide && this.leafy(q.x, q.y, q.z) && q.kind === 'high') continue;
          const rank = Math.abs(ahead - 25) + (ahead < 0 ? 25 : 0);
          if (rank >= score || !this.lineClear(q.x, q.y, q.z) || this.veiled(q.x, q.y, q.z, this.head[0], this.head[1], this.head[2])) continue;
          const road = this.stage.road, by = clamp(Math.round(q.s + (down ? 12 : -12) - road.s0), 0, road.count - 1); // and where the car will be when it is large in the picture
          if (!this.veiled(q.x, q.y, q.z, road.x[by], road.y[by] + 0.8, road.z[by])) { chosen = i; score = rank; }
        }
        if (chosen !== this.shot) {
          this.shot = chosen;
          this.shotTime = this.blind = 0;
          this.mustCut = true;
        }
      }
    }
    const shot = list[this.shot];
    if (!shot) return false;
    this.arm[0] = shot.x; this.arm[1] = shot.y; this.arm[2] = shot.z;
    // Look in from below the gate. Behind the people you see nothing but their hats.
    if (down && shot.s > this.stage.road.length) { this.arm[0] = 7; this.arm[1] += .65; this.arm[2] += 9; }
    // On the steep face keep the giant beyond the rider as it comes past.
    else if (down && shot.x > 0) { this.arm[0] = -shot.x; this.arm[1] = this.ground.height(-shot.x, shot.z) + 3.6; }
    return true;
  }

  update(car: VehicleState, mode: ViewMode, lookBack: boolean, shake: number, dt: number, intro = 0, focal = 50, stick = 0): void {
    const { pos: p, vel: v, quat: q, angVel } = car;
    const speed = Math.hypot(v[0], v[2]), view = this.view, arm = this.arm, head = this.head, aim = this.aim;
    const xAxis = this.xAxis, yAxis = this.yAxis, zAxis = this.zAxis;
    const x = q[0], y = q[1], z = q[2], w = q[3];
    xAxis[0] = 1 - 2 * (y * y + z * z); xAxis[1] = 2 * (x * y + z * w); xAxis[2] = 2 * (x * z - y * w);
    yAxis[0] = 2 * (x * y - z * w); yAxis[1] = 1 - 2 * (x * x + z * z); yAxis[2] = 2 * (y * z + x * w);
    zAxis[0] = 2 * (x * z + y * w); zAxis[1] = 2 * (y * z - x * w); zAxis[2] = 1 - 2 * (x * x + y * y);
    const arena = !!this.stage.spec.arena, nose = Math.atan2(zAxis[0], zAxis[2]);
    if (arena) shake = 0;
    const drift = car.speed > 1 ? clamp(wrapPi(Math.atan2(-v[0], -v[2]) - nose), -0.95, 0.95) * 0.78 * saturate((speed - 2) / 9) : 0;
    const hill = this.stage.spec.hill;
    const travel = hill && car.shed?.[1] ? this.heading : nose + drift;
    const isOnboard = mode === 'bonnet' || mode === 'cockpit' || mode === 'bumper';
    const changed = this.mode !== mode;
    if (changed) {
      this.cut(); this.time = 0; this.introHeading = nose;
      if (mode === 'photo') { this.pan = 0.58; this.tilt = 0.21; this.radius = 7.4; this.lift = this.roll = 0; }
    }
    if (lookBack !== this.reverse) this.mustCut = true;
    this.mode = mode; this.reverse = lookBack; this.time += dt;
    if (isOnboard || mode === 'chase' || mode === 'far') { // a spring that does not bounce, worked out exactly: the same at any number of pictures
      const goal = stick * ASIDE, off = this.aside - goal, push = (this.turning + ASIDE_PACE * off) * dt, fade = Math.exp(-ASIDE_PACE * dt);
      this.aside = goal + (off + push) * fade; this.turning = (this.turning - ASIDE_PACE * push) * fade;
      if (!goal && Math.abs(this.aside) < 1e-5 && Math.abs(this.turning) < 1e-4) this.aside = this.turning = 0;
    } else this.aside = this.turning = 0;
    const aside = this.aside;
    let cut = this.mustCut;
    const turn = wrapPi(travel - this.heading);
    this.heading = cut ? travel : this.heading + (arena ? clamp(turn * damp(8, dt), -dt * 2.4, dt * 2.4) * (car.airTime ? .23 : 1) : turn * damp(11, dt));
    this.speed = cut ? speed : lerp(this.speed, speed, damp(3, dt));
    this.rideY = cut ? p[1] : lerp(this.rideY, p[1], damp(car.airTime > 0 ? 10 : 14, dt));
    const road = this.stage.road, si = clamp(Math.round(car.s + 8 + speed * 0.22 - road.s0), 0, road.count - 1);
    const corner = arena ? 0 : clamp(wrapPi(road.psi[si] - nose), -0.65, 0.65);
    this.hit *= Math.exp(-dt * 6);
    if (this.car === CAR_SPEC.fishtank && isOnboard && car.shed && car.shed[0] < .025) this.bump(.83);
    this.bob = cut ? 0 : lerp(this.bob, clamp(v[1] * -0.018, -0.09, 0.09), damp(8, dt));
    this.swing = cut ? 0 : lerp(this.swing, clamp(angVel[1] * 0.025, -0.05, 0.05), damp(6, dt));
    const speedMix = saturate(this.speed / 46), phase = this.time * (35 + speedMix * 20);
    const grains = car.wheels[0].contact || car.wheels[1].contact ? 0.006 + Math.min(0.026, Math.abs(car.wheels[0].travel - car.wheels[1].travel) * 0.5) : 0.002;
    const { brawn = 0 } = this.car, rush = brawn && saturate((this.speed - 12) / 64), shove = brawn * car.throttle * car.boost * (car.airTime > 0 ? 0.3 : 1);
    // The first kick opens the view. What lasts while the jet burns is a much smaller tremor.
    const jet = this.car === CAR_SPEC.stilts || this.car === CAR_SPEC.moonster ? car.shed?.[2] ?? 0 : 0;
    const kick = jet ? saturate(1 - car.shed![1] * 3) : 0;
    const jitter = shake * (speedMix * grains + this.hit * 0.12 + .04 * kick + .004 * jet + shove * 0.004 + brawn * rush * 0.004), roar = shake * (shove + brawn * rush) * 0.012;
    const bodyHeight = this.car.size[1], bodyLength = this.car.size[2], eye = this.car.eye, lid = this.car.lid, rope = this.car.hook ? 3.6 : 0 /* something bounces along behind it */, { behind } = this.car, long = Math.max(0, bodyLength - 5);
    const roof = this.car === CAR_SPEC.runnerbean, rack = this.car === CAR_SPEC.royal, board = this.car === CAR_SPEC.piggyback;
    head[0] = p[0]; head[1] = p[1] + (roof ? 1.36 : board ? 1.44 : bodyHeight * 0.63); head[2] = p[2];
    let fov = 50, bank = 0, near = 0.075, round = 0;
    view.mode = mode === 'intro' ? 'menu' : mode === 'helicopter' || mode === 'photo' || mode === 'chute' ? 'replay' : mode;

    if (isOnboard && !(hill && car.shed?.[1])) {
      const chair = roof ? car.shed : undefined, van = rack ? car.shed : undefined;
      // Follow the armchair. In the van move enough with the driver to keep the other helmet out of the way.
      const lean = van ? van[1] * .223 + van[2] * .138 : 0;
      const side = mode === 'cockpit' ? eye[0] + this.swing + (chair ? chair[1] * 1.55 : lean) : 0;
      const up = mode === 'cockpit' ? eye[1] + 0.05 + this.bob + (chair ? chair[3] * .66 : -Math.abs(lean) * .086) : mode === 'bonnet' ? lid?.[0] ?? bodyHeight * 0.84 : bodyHeight * 0.29;
      const rear = mode === 'cockpit' ? eye[2] + (chair ? chair[2] * 1.46 : 0)
        : lookBack ? bodyLength / 2 + 0.24 : mode === 'bonnet' ? -(lid?.[1] ?? bodyLength * 0.23) : -bodyLength / 2 - 0.24;
      arm[0] = p[0] + side * xAxis[0] + up * yAxis[0] + rear * zAxis[0];
      arm[2] = p[2] + side * xAxis[2] + up * yAxis[2] + rear * zAxis[2];
      arm[1] = Math.max(p[1] + side * xAxis[1] + up * yAxis[1] + rear * zAxis[1] + jitter * Math.sin(phase), this.ground.height(arm[0], arm[2]) + 0.21);
      const facing = nose + corner * (mode === 'cockpit' ? 0.18 : 0.08) + (lookBack ? Math.PI : 0);
      aim[0] = arm[0] - Math.sin(facing) * 20; aim[1] = arm[1] - 20 * zAxis[1] * (lookBack ? -0.45 : 0.75) - (mode === 'cockpit' ? this.car.gaze ?? 1.15 : mode === 'bonnet' ? 0.75 : 0.1);
      aim[2] = arm[2] - Math.cos(facing) * 20;
      fov = mode === 'cockpit' ? (roof ? 70 : 60) + speedMix * 4 : (mode === 'bonnet' ? 54 : 58) + speedMix * 8; bank = clamp(xAxis[1] * 0.55, -0.34, 0.34); fov += rush * 8;
      if (board || this.bike || this.quad) {
        // The rider looks through the bend and keeps looking down the road when the front comes up.
        bank = clamp(xAxis[1] * .19, -.13, .13);
        const wheelie = this.bike?.wheelie ? car.shed?.[2] ?? 0 : 0;
        const tip = clamp(-zAxis[1] - wheelie * .52, -.31, .31);
        if (!lookBack) {
          // Rise with the roadbook as the fork comes up. Follow the actual pitch, even as the wheelie button is released.
          if (mode === 'cockpit' && this.bike?.wheelie) arm[1] += .85 * Math.max(0, -zAxis[1] - .065);
          aim[1] = arm[1] + tip * 12 - (mode === 'cockpit' ? this.car.gaze ?? 1.15 : .45);
        }
        if (board && !lookBack && mode === 'cockpit') {
          // Look down the inside of a carve. Leave enough room below the horizon to see the leading boot.
          const carve = smoothstep(.065, .47, Math.abs(xAxis[1])), dip = Math.abs(car.shed?.[3] ?? 0);
          const back = .38 + carve * .59;
          arm[0] += back * zAxis[0]; arm[2] += back * zAxis[2]; arm[1] -= .11 * Math.sin(dip * Math.PI);
          aim[1] = arm[1] + tip * 7.5 - 4.1 - carve * 2.2;
          fov = 71 + speedMix * 3 + carve * 4;
        }
        const fall = (car.shed?.[1] ?? 0) % 1;
        if (fall) {
          // Let the machine slide away from under the camera. See the rider catch up with it.
          const out = smoothstep(0, .24, fall) * (1 - smoothstep(.74, 1, fall));
          arm[0] = lerp(arm[0], p[0] + 4.6 * zAxis[0], out);
          arm[2] = lerp(arm[2], p[2] + 4.6 * zAxis[2], out);
          arm[1] = Math.max(lerp(arm[1], p[1] + 2.1, out), this.ground.height(arm[0], arm[2]) + .35);
          aim[0] = arm[0] - 20 * Math.sin(facing); aim[2] = arm[2] - 20 * Math.cos(facing);
          aim[1] = lerp(aim[1], arm[1] - 5.2, out); bank *= 1 - out;
          if (out > .45) view.mode = 'chase';
        }
      }
      if (hill) {
        const along = this.heading + (lookBack ? Math.PI : 0), sx = Math.sin(along), sz = Math.cos(along);
        const slope = (this.ground.height(p[0] - 8 * sx, p[2] - 8 * sz) - p[1]) / 8;
        aim[0] = arm[0] - sx * 8; aim[2] = arm[2] - sz * 8;
        aim[1] = arm[1] + 8 * (slope + (this.downhill ? .06 : lookBack ? -.15 : .16 - .26 * smoothstep(12, 45, car.s)));
        fov = 70;
      }
      near = 0.07;
    } else if (mode === 'chute') { // ahead of it, between its lane and the wall, with a long lens: the parachute is ten metres further off than the machine and has to be as big
      const sin = Math.sin(this.heading), cos = Math.cos(this.heading), before = bodyLength / 2 + 14, after = bodyLength / 2 + 5.5;
      arm[0] = Math.max(p[0] - sin * before - cos * 4.1, -4.3); arm[1] = p[1] + 2.1; arm[2] = p[2] - cos * before + sin * 4.1;
      aim[0] = p[0] + sin * after; aim[1] = p[1] + 2.2; aim[2] = p[2] + cos * after; fov = 26;
    } else if (mode === 'photo' || mode === 'intro') {
      const angle = mode === 'intro' ? this.introHeading + lerp(1.12, 0.16, intro) : this.heading + this.pan;
      const distance = mode === 'photo' ? this.radius * Math.cos(this.tilt) : lerp(6.3, 5.4, intro) + rope * intro + long * 2.4;
      const height = mode === 'photo' ? this.radius * Math.sin(this.tilt) + this.lift : lerp(1.9, 1.3, intro) + rope * 0.14 * intro + long * 0.4;
      this.placeArm(p[0] + Math.sin(angle) * distance, head[1] + height, p[2] + Math.cos(angle) * distance, dt, cut, mode !== 'photo');
      aim[0] = p[0]; aim[1] = p[1] + 0.78 + long * 0.55; aim[2] = p[2];
      fov = mode === 'photo' ? 2 * Math.atan(12 / focal) / RAD : 56;
      bank = mode === 'photo' ? this.roll : 0;
    } else if (hill && (mode === 'replay' || mode === 'helicopter') && car.shed && car.shed[1] > 0) {
      // At the fall take one shot from the side of the bank. Hold both of them, then pan down after the bike.
      const [, t, x, z] = car.shed, rx = landing(hill, x, z, t), rz = slide(z, t), ry = this.ground.height(rx, rz) + .94;
      const pair = 1 - smoothstep(1.28, 2.72, t), gap = Math.hypot(rx - p[0], ry - p[1], rz - p[2]), spread = pair * Math.max(0, gap - 2);
      aim[0] = lerp(p[0], rx, .57 * pair); aim[1] = lerp(p[1] + .42, ry, .57 * pair); aim[2] = lerp(p[2], rz, .57 * pair);
      if (mode === 'helicopter') {
        const ease = cut ? 1 : damp(4, dt);
        arm[0] = lerp(arm[0], aim[0] + 7 + spread * .44, ease); arm[2] = lerp(arm[2], aim[2] + 12 + spread * .37, ease);
        arm[1] = Math.max(lerp(arm[1], aim[1] + 10 + spread, ease), this.ground.height(arm[0], arm[2]) + 3);
        fov = 45 + Math.min(22, 3 * spread);
      } else {
        if (this.shot !== -2) { this.shot = -2; cut = true; }
        arm[0] = x + (hill === 'sand' ? -12 : 12); arm[2] = z + 9.6;
        arm[1] = Math.max(this.ground.height(x, z) + 9, this.ground.height(arm[0], arm[2]) + 2.8);
        const d = Math.hypot(arm[0] - aim[0], arm[1] - aim[1], arm[2] - aim[2]);
        fov = clamp(2 * Math.atan((2.8 + .87 * gap * pair) / Math.max(3, d)) / RAD, 12, 74);
      }
    } else if (mode === 'menu' || mode === 'replay' || mode === 'helicopter') {
      const fixed = mode !== 'helicopter' && this.trackside(car, dt);
      cut ||= this.mustCut;
      if (hill && !fixed) {
        // Follow the chosen line. On the dune it can be fifty metres from the middle.
        const ease = cut ? 1 : damp(4, dt);
        arm[0] = lerp(arm[0], p[0] + 7, ease); arm[2] = lerp(arm[2], p[2] + 12, ease);
        arm[1] = Math.max(lerp(arm[1], p[1] + 10, ease), this.ground.height(arm[0], arm[2]) + 3);
      } else if (!fixed) this.fly(car, dt, cut);
      aim[0] = head[0] + v[0] * 0.09; aim[1] = head[1]; aim[2] = head[2] + v[2] * 0.09;
      const d = Math.hypot(arm[0] - aim[0], arm[1] - aim[1], arm[2] - aim[2]);
      fov = fixed ? clamp(2 * Math.atan((4.4 + long * 1.3) / Math.max(3, d)) / RAD, 15, 58) : 45;
    } else if (this.downhill) {
      if (isOnboard) view.mode = 'chase';
      fov = follow(this.downhill, car, this.ground, arm, aim, mode === 'far', lookBack);
    } else if (arena) {
      const small = this.stage.spec.arena === 'survive', far = mode === 'far', side = lookBack ? -1 : 1, distance = small ? 7.1 : far ? 14 : 10.7, ahead = small ? 3.6 : 5;
      round = aside;
      const sx = side * Math.sin(this.heading - round), sz = side * Math.cos(this.heading - round);
      arm[0] = p[0] + distance * sx; arm[2] = p[2] + distance * sz;
      const row = (outside(arm[0], arm[2]) - FIRST) / TREAD;
      arm[1] = Math.max(this.rideY + (small ? 3.75 : far ? 8.2 : 6.3), LOW + 3.2 + row * RISE);
      aim[0] = p[0] - sx * ahead; aim[1] = this.rideY + (small ? .8 : Math.max(.9, bodyHeight * .4)); aim[2] = p[2] - sz * ahead;
      fov = far ? 52 : 54;
    } else if (hill) {
      if (isOnboard) view.mode = 'chase';
      // Stand off one footrest as the ground comes up. Keep the horizon level so both wheels and the drop are in view.
      const far = mode === 'far', high = smoothstep(16, 58, car.s);
      const t = car.shed?.[1] ?? 0, fall = Math.max(0, t), win = smoothstep(.03, 2, -t);
      const down = lookBack ? 1 : smoothstep(.07, 1.44, fall);
      // For a moment we see both of them. Then the camera stays with the rider, watching the bike go on down.
      const near = smoothstep(.03, .43, fall) * (1 - smoothstep(.72, 1.18, fall));
      const hold = smoothstep(0, .2, fall), wide = smoothstep(2.12, 4.76, fall);
      const side = hill === 'rock' ? 1 : -1;
      const angle = lerp(this.heading * (1 - .38 * high) + side * (.055 + (far ? .24 : .39) * high + 1.03 * win), side * (2.14 + .44 * wide), down);
      const dx = Math.sin(angle), dz = Math.cos(angle), past = -side * high * (1 - down) * .37;
      const distance = lerp((far ? 8.3 : 4.95 + 1.4 * high) + .45 * speedMix, 3.94 + 1.83 * wide, down) + near * (1.64 * smoothstep(.13, .54, fall) - .8);
      let x = p[0], y = p[1], z = p[2], px = x, py = y, pz = z;
      if (hold && car.shed) {
        px = landing(hill, car.shed[2], car.shed[3], fall); pz = slide(car.shed[3], fall);
        py = this.ground.height(px, pz);
        // Give the bike at most a metre of the shot once the rider has let go.
        const gap = Math.hypot(px - x, py - y, pz - z);
        const follow = hold * (1 - (1 - smoothstep(.65, 1.34, fall)) / Math.max(2.5, gap));
        x = lerp(x, px, follow); y = lerp(y, py, follow); z = lerp(z, pz, follow);
      }
      arm[0] = x + dx * distance; arm[2] = z + dz * distance;
      const lift = lerp((far ? 2 : .9) + .04 * high + .62 * win, 3.42 + 4.54 * wide, down) + near * .27;
      arm[1] = Math.max(this.ground.height(arm[0], arm[2]) + .46, y + lift + jitter * Math.sin(phase));
      aim[0] = x + past * dz; aim[2] = z - past * dx + down * (.68 + .96 * wide);
      const edge = hill === 'rock' ? (1 - high) * (1 - down) : 0;
      aim[1] = y + lerp(far ? 3.75 - 1.2 * high : 1.81 - .87 * high, .43 + .41 * smoothstep(1.3, 2.1, t) - .7 * wide, down) + (.43 - .71 * smoothstep(.42, .84, fall)) * near + edge * .31;
      if (hold) aim[1] += near * clamp((p[1] - py - 1.1) * .36, 0, .68); // room for the bike above the rider's head
      fov = lerp((far ? 54 : 56) + high + speedMix * 4, 58, down) + edge * 3;
      // Keep the next crossing above the bars. Look up early on the meadow to see the first push.
      const look = (hill === 'cheese' ? smoothstep(3, 39, car.s) : smoothstep(9, 54, car.s)) * (1 - down) * (1 - win);
      aim[1] = lerp(aim[1], arm[1] + .277 * distance, look);
      fov += (far ? 15 : 17) * look;
      if (hill === 'grass' && (car.s > 48 || fall)) {
        this.aboveRocks(px, py + .97 - .23 * smoothstep(.25, .81, fall), pz, dt, cut, !fall);
      } else this.overStone = 0;
      if (hill === 'sand') {
        const above = y + .83 * (1 - wide);
        for (let i = 1; i < 6; i++) {
          const k = i / 6, sand = this.ground.height(lerp(x, arm[0], k), lerp(z, arm[2], k));
          arm[1] = Math.max(arm[1], above + (sand + .38 - above) / k);
        }
      }
    } else {
      const far = mode === 'far', side = lookBack ? -1 : 1, lag = clamp((speed - this.speed) * (0.10 + 0.4 * brawn), -0.7, 0.9 + brawn); // it runs away from the camera
      // Leave sky above the reader even when he stands up on the driver's shoulders.
      const wings = board ? car.shed?.[2] ?? 0 : 0;
      const distance = (behind ? behind[0] * (far ? 4 / 3 : 1) : far ? bodyLength + 4.9 + rope * 0.55 : bodyLength + 1.35 + rope) + speedMix * (far ? 1.9 : 0.75) + lag + (board ? (far ? 1.5 : 2.58) + .63 * wings : roof ? far ? .74 : 2.37 : rack && !far ? .68 : 0);
      const height = (behind ? behind[1] * (far ? 4 / 3 : 1) : bodyHeight + (far ? 2.2 : 0.74) + (rope ? far ? 0.3 : 0.5 : 0)) + speedMix * 0.15 + (board ? (far ? 1.42 : 1.79) + .61 * wings : roof ? far ? 1.79 : 2.13 : rack && !far ? .3 : 0);
      const lean = Math.sign(aside), ax = side * Math.sin(this.heading), az = side * Math.cos(this.heading);
      if (lean) { const room = this.clearance(ax, az, -lean * az, lean * ax, 3 + speed * 0.15, distance + 1, this.rideY + height); this.room = cut || lean !== this.lean ? room : lerp(this.room, room, damp(room < this.room ? 9 : 1.5, dt)); }
      this.lean = lean; round = aside * Math.min(1, Math.asin(Math.min(1, this.room / distance)) / ASIDE); // round the car as far as there is room; the rest of the way only the look turns
      const near = this.rival && !lookBack ? 1 - smoothstep(6, 46, Math.abs(this.rival.s - car.s + 2)) : 0, over = this.nudge = cut ? near : lerp(this.nudge, near, damp(1.6, dt));
      const sin = Math.sin(this.heading - round), cos = Math.cos(this.heading - round), away = distance + .8 * over;
      this.placeArm(p[0] + side * sin * away + (jitter + roar) * Math.sin(phase) * cos + 2.3 * over * az,
        this.rideY + height + (jitter + roar) * Math.sin(phase * 1.17), p[2] + side * cos * away - (jitter + roar) * Math.sin(phase) * sin - 2.3 * over * ax, dt, cut);
      const heading = this.heading + corner * 0.33 - round;
      const ahead = side * (3 + speedMix * 3.3) * Math.min(1, this.distance / 2);
      aim[0] = p[0] - Math.sin(heading) * ahead + 1.2 * over * az; aim[1] = p[1] + (board ? (far ? 1.65 : 1.43) + .31 * wings : roof ? far ? 1.94 : 1.6 : rack && !far ? .95 : behind ? bodyHeight * 0.62 : 0.8); aim[2] = p[2] - Math.cos(heading) * ahead - 1.2 * over * ax;
      fov = (far ? 47 : roof || board ? 54 : rack ? 53 : 50) + speedMix * 9 + rush * 7;
    }

    if (isOnboard || mode === 'chase' || mode === 'far') fov += 7 * kick * shake;
    if (arena && isOnboard) bank = 0;
    const dx = arm[0] - aim[0], dy = arm[1] - aim[1], dz = arm[2] - aim[2];
    const a = Math.atan2(dx, dz) + round, b = Math.atan2(dy, Math.hypot(dx, dz));
    const panDamp = cut ? 1 : damp(mode === 'menu' || mode === 'replay' ? 10 : 24, dt);
    this.aimHeading += wrapPi(a - this.aimHeading) * panDamp;
    this.aimPitch = lerp(this.aimPitch, b, panDamp);
    if (mode === 'photo' && dt === 0) { this.aimHeading = a; this.aimPitch = b; }
    const sh = Math.sin(this.aimHeading - aside), ch = Math.cos(this.aimHeading - aside); // the stick has a spring of its own: only what the car does is smoothed here
    const sp = Math.sin(this.aimPitch), cp = Math.cos(this.aimPitch), sr = Math.sin(bank), cr = Math.cos(bank);
    view.back[0] = sh * cp; view.back[1] = sp; view.back[2] = ch * cp;
    view.right[0] = ch * cr - sh * sp * sr; view.right[1] = cp * sr; view.right[2] = -sh * cr - ch * sp * sr;
    view.up[0] = -sh * sp * cr - ch * sr; view.up[1] = cp * cr; view.up[2] = -ch * sp * cr + sh * sr;
    view.pos[0] = arm[0]; view.pos[1] = arm[1]; view.pos[2] = arm[2];
    view.fov = cut || mode === 'photo' ? fov * RAD : lerp(view.fov, fov * RAD, damp(5, dt)); view.near = near;
    view.cut = cut;
    this.mustCut = false;
  }
}
