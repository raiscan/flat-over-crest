/** The other half of the Runner Bean. One sleeping van, in two or three different places. */
import { CAR_SPEC, Surface, type Ground, type RivalFrame, type SimEvent, type StageData, type VehicleState } from '../contracts.ts';
import { clamp } from '../shared/mathx.ts';
import { Rng } from '../shared/rng.ts';
import { vehicleState } from './pose.ts';

const { abs, cos, sin, min, max, atan2, PI, round } = Math;
const along = CAR_SPEC.royal.size[2] / 2, across = CAR_SPEC.royal.size[0] / 2;
interface Bay {
  s: number; d: number; x: number; y: number; z: number; yaw: number; pitch: number; bank: number;
  /** seconds into the run. Infinity until nudged, negative if somebody got here first */ when: number;
}

// Leave room for the roof where it's going to land. A tree, a rail or a line of spectators can disqualify a site.
function clear(stage: StageData, x: number, z: number) {
  const { circles: c, segments: w } = stage.colliders;
  for (let i = 0; i < c.length; i += 5) {
    const dx = x - c[i], dz = z - c[i + 1], r = 2.26 + c[i + 2];
    if (abs(dx) < r && dx * dx + dz * dz < r * r) return false;
  }
  for (let i = 0; i < w.length; i += 7) {
    const dx = x - w[i], dz = z - w[i + 1], u = w[i + 2] - w[i], v = w[i + 3] - w[i + 1], r = 2.16 + w[i + 4];
    if (abs(dx) > abs(u) + r || abs(dz) > abs(v) + r) continue;
    const t = clamp((u * dx + v * dz) / (u * u + v * v || 1), 0, 1);
    if ((dx - t * u) ** 2 + (dz - t * v) ** 2 < r * r) return false;
  }
  for (const p of stage.props) {
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < 11) return false;
    if (p.path && (p.type === 'crowd' || p.type === 'tape'))
      for (let i = 0; i < p.path.length; i += 3) if ((p.path[i] - x) ** 2 + (p.path[i + 2] - z) ** 2 < 12) return false;
  }
  return true;
}

function find(stage: StageData, ground: Ground, rng: Rng, start: number, end: number, other?: readonly Bay[]) {
  const r = stage.road, gap = min(110, (r.lap ?? r.length) / 8);
  let best: Bay | null = null, least = Infinity;
  for (let k = 0; k < 60; k++) {
    const s = rng.int(start, end), i = round(s - r.s0), side = rng.chance(.5) ? 1 : -1;
    if (i < 40 || i + 8 >= r.count || r.surface[i] === Surface.Water || r.surface[i] === Surface.DeepWater) continue;
    const yaw = r.psi[i], a = cos(yaw), b = sin(yaw), width = side > 0 ? r.halfR[i] : r.halfL[i];
    // A straight approach without a blind brow. On a narrow road the outside tyre may stay on the tarmac.
    const bend = abs(r.psi[i - 36] - yaw) + abs(r.psi[i - 17] - yaw) + abs(r.psi[i + 7] - yaw);
    const brow = max(0, 2 * r.y[i - 20] - r.y[i - 40] - r.y[i]);
    if (k < 36 && (bend > .53 || brow > 1.17)) continue;
    const d = side * max(2.46, width + (k < 36 ? .34 : -.32));
    const x = r.x[i] + a * d, z = r.z[i] - b * d, y = ground.height(x, z);
    if (other?.some(v => abs(v.s - s) < gap || (x - v.x) ** 2 + (z - v.z) ** 2 < 625)) continue;
    const up = ground.height(x + a * side * 2.25, z - b * side * 2.25) - y;
    const cost = bend + .4 * brow + abs(up) + (k < 36 ? 0 : .6);
    if (cost >= least || abs(y - r.y[i]) > .83 || abs(up) > .56) continue;
    if (!clear(stage, x + a * side * .74, z - b * side * .74)) continue;
    const front = ground.height(x - b * .965, z - a * .965);
    const l = ground.height(x + b * .965 - a * .61, z + a * .965 + b * .61);
    const h = ground.height(x + b * .965 + a * .61, z + a * .965 - b * .61);
    if (abs(h - l) > .33 || abs(front - .5 * (h + l)) > .51) continue;
    best = { s, d, x, y: .5 * front + .25 * (h + l), z, yaw, pitch: atan2(front - .5 * (h + l), 1.93), bank: atan2(h - l, 1.22), when: Infinity };
    least = cost;
    if (cost < .29) break;
  }
  return best;
}

// Test the outlines on both cars' axes, including a paint-to-paint touch at walking speed.
function nudged(car: VehicleState, bay: Bay) {
  const dx = car.pos[0] - bay.x, dz = car.pos[2] - bay.z;
  if (abs(dx) > 3.8 || abs(dz) > 3.8 || abs(car.pos[1] - bay.y) > 1.34) return false;
  const q = car.quat, a = cos(bay.yaw), b = sin(bay.yaw);
  const u = 1 - 2 * (q[1] * q[1] + q[0] * q[0]), v = 2 * (q[0] * q[2] + q[3] * q[1]);
  const c = abs(u * a + v * b), s = abs(v * a - u * b);
  const w = CAR_SPEC.runnerbean.size[0] / 2, l = CAR_SPEC.runnerbean.size[2] / 2;
  return abs(dx * a - dz * b) <= across + w * c + l * s && abs(dx * b + dz * a) <= along + l * c + w * s &&
    abs(dx * u - dz * v) <= w + across * c + along * s && abs(dx * v + dz * u) <= l + along * c + across * s;
}

export class Verge {
  readonly bays: Bay[] = [];
  readonly van: RivalFrame = {
    id: 'royal', car: vehicleState(), livery: { ...CAR_SPEC.royal.works, number: 0, wrap: 'none', plain: true }, metal: 0,
    tyres: 'gravel', ringed: false, events: [], jumped: false, horn: false, hornKind: 'own', lights: { head: false, brake: false, reverse: false },
  };
  private last: Bay | null = null;

  constructor(stage: StageData, ground: Ground, run: number) {
    const rng = new Rng(stage.spec.seed, run), length = stage.road.lap ?? stage.road.length;
    const n = length < 1170 || rng.chance(.23) ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const bay = find(stage, ground, rng, round((i + .22) * length / n), round((i + .81) * length / n));
      if (bay) this.bays.push(bay);
    }
    // A wall can run the whole length of a sector. Try the rest of the road before giving up a parking place.
    while (this.bays.length < 2) {
      const bay = find(stage, ground, rng, round(.08 * length), round(.93 * length), this.bays);
      if (!bay) break;
      this.bays.push(bay);
    }
    if (this.bays.length > 1 && rng.chance(.085)) this.bays[this.bays.length - 1].when = -1;
  }

  step(car: VehicleState, time: number, events: SimEvent[]) {
    for (let i = 0; i < this.bays.length; i++) {
      const bay = this.bays[i];
      if (bay.when !== Infinity || !nudged(car, bay)) continue;
      bay.when = time;
      events.push({ type: 'trick', what: 'tipped', size: .65, pos: [bay.x, bay.y, bay.z] });
    }
  }

  /** The other driver gets the deed. Our van falls over too. */
  hear(events: readonly SimEvent[], time: number) {
    for (const e of events) if (e.type === 'trick' && e.what === 'tipped') {
      for (const b of this.bays) if (b.when === Infinity && abs(b.x - e.pos[0]) < .5 && abs(b.z - e.pos[2]) < .5) b.when = time;
    }
  }

  /** Rewind by sampling the same hinge at the time on the tape. No running engine, opponent or obstacle on the driving line. */
  show(car: VehicleState, time: number): RivalFrame | null {
    let near: Bay | null = null, least = 175 * 175;
    for (let i = 0; i < this.bays.length; i++) {
      const b = this.bays[i], d = (b.x - car.pos[0]) ** 2 + (b.z - car.pos[2]) ** 2;
      if (d < least) { least = d; near = b; }
    }
    const van = this.van;
    van.jumped = this.last !== near; this.last = near;
    if (!near) return null;
    const { yaw, pitch, bank, when, d } = near, side = Math.sign(d), t = when < 0 ? 5 : max(0, time - when);
    const first = min(1, t * 7), fall = clamp((t - .24) / .23, 0, 1), bounce = clamp((t - .47) / .32, 0, 1);
    const angle = .235 * first * (2 - first) + (PI / 2 - .235) * fall * fall - .145 * abs(sin(2 * PI * bounce)) * (1 - bounce);
    const shift = side * (.61 * (1 - cos(angle)) + .3 * first);
    const v = van.car, q = v.quat;
    v.s = near.s; v.d = d + shift; v.pos[0] = near.x + cos(yaw) * shift; v.pos[2] = near.z - sin(yaw) * shift;
    v.pos[1] = near.y + shift * sin(bank) + (.61 + .125 * fall) * sin(angle);
    const a = cos(yaw / 2), b = sin(yaw / 2), c = cos(pitch / 2), e = sin(pitch / 2);
    const f = cos((bank - side * angle) / 2), g = sin((bank - side * angle) / 2);
    q[0] = a * e * f + b * c * g; q[1] = b * c * f - a * e * g; q[2] = a * c * g - b * e * f; q[3] = a * c * f + b * e * g;
    const spin = min(1, t / 3.8);
    v.wheels[2].spin = side > 0 ? 39 * spin * (2 - spin) : 0; v.wheels[3].spin = side < 0 ? 39 * spin * (2 - spin) : 0;
    return van;
  }
}
