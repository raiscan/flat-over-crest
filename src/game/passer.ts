import type { CarId, Ground, PropPlacement, RivalFrame, RoadData, VehicleState } from '../contracts.ts';
import { clamp, lerp, saturate } from '../shared/mathx.ts';
import { isLegend } from '../shared/dust.ts';
import { vehicleState } from './pose.ts';

/** The huge van of The Big Nothing: half as long and half as wide as it is, metres; the radius of its wheels; kilograms. It is the Daft. In previews and in the race of two, where no other car has room, a stand-in made of simple shapes (src/gfx/outback/wrecks.ts) takes its place */
export const VAN = { long: 3.75, wide: 1.6, wheel: 0.75, mass: 10500 };
/** the same for whoever drives into it */ export const VAN_SHAPE = { end: VAN.long - VAN.wide, radius: VAN.wide };
/** it begins so far behind; comes past so much quicker, and is never slower than this; so much air is left between the two of them (m, m/s) */
export const FLAT_OUT = 76; const BEHIND = 270, QUICKER = 17, LEAST = 46, AIR = 3.1, HALF_CAR = 0.9;
/** metres behind the player's car at which the horn is pressed and let go: long, short, short; and once more when it is past */
const HORN = [[-150, -118], [-72, -62], [-52, -42], [46, 54]] as const;
export const horn = (past: number): boolean => { for (const [a, b] of HORN) if (past > a && past < b) return true; return false; };
const HZ = 60, FILM = HZ * 90;

/**
 * Somebody comes past: horn first, then the shadow, then the dust. It keeps to the player, wherever in the band that is, and to the side on which the sun stands, so that its shadow falls over the
 * car. It does not wait and it never changes lanes in front of anybody: whoever drives straight on is not touched. Whoever steers towards it finds that it gives way, as far as ten tons can.
 */
export class Passer {
  readonly car: VehicleState = vehicleState(); private state: 'waits' | 'comes' | 'gone' = 'waits';
  private s = 0; private d = 0; private v = 0; private across = 0; /** where the player's car was a moment ago beside the track, and how fast it moves sideways */ private his = 0; private drift = 0; private began = 0; private count = 0; private readonly tape = new Float32Array(FILM * 3);
  private readonly frame: RivalFrame = { car: this.car, id: 'dripper', livery: { primary: '', secondary: '', accent: '', number: 0, wrap: 'none' }, metal: 0, tyres: 'gravel', ringed: false, lights: { head: true, brake: false, reverse: false }, horn: false, hornKind: 'train', events: [], jumped: false, huge: 8 };
  /** `from`: the metre of the road from which on it may come; `side`: the side on which it passes, 1 right, -1 left */
  constructor(private readonly road: RoadData, private readonly ground: Ground, private readonly from: number, private readonly side: number, look: Pick<RivalFrame, 'id' | 'livery'> | null = null) { if (look) Object.assign(this.frame, look); this.car.wheels.forEach(w => { w.contact = true; w.load = 20000; w.surface = road.surface[0] as 0; }); this.car.gear = 5; this.car.throttle = 1; }
  /** whoever drives the van itself is not overtaken by it */
  static comesFor(car: CarId): boolean { return !isLegend(car); }

  /** it is there, to be seen, heard and bumped into */ get here(): boolean { return this.state === 'comes'; }

  step(dt: number, me: VehicleState, clock: number): void {
    if (this.state === 'waits') { if (me.s < this.from || me.s > this.from + 500 || me.speed < 18) return; this.state = 'comes'; this.began = clock; this.s = me.s - BEHIND; this.d = me.d + this.side * 9; this.his = me.d; this.v = me.speed + QUICKER; }
    if (this.state !== 'comes') return;
    const past = this.s - me.s, speed = Math.max(0, me.speed), want = past < 10 ? Math.max(LEAST, speed + QUICKER * (0.65 + 0.6 * saturate(-past / 160))) : Math.max(FLAT_OUT, speed + QUICKER); this.v += clamp(want - this.v, -7 * dt, (past < 10 ? 9 : 5) * dt); this.s += this.v * dt;
    // beside the player's car there is always the same air between them; far behind and far in front it drives its own line
    const swerve = (me.d - this.his) / dt; this.his = me.d; if (Math.abs(swerve) < 40) this.drift += (swerve - this.drift) * Math.min(1, 9 * dt);
    // it makes room at once for somebody who comes towards it, and comes nearer again without haste
    const room = AIR + HALF_CAR + VAN.wide, near = Math.abs(past) < 60, comes = near ? Math.max(0, this.drift * this.side) : 0, lane = past > 70 ? this.d : me.d + this.side * (room + comes * 0.55), off = (lane - this.d) * this.side;
    const toward = this.side * clamp(off * (off > 0 ? 3.2 : 0.7) + comes, -3.5, 17), firm = (toward - this.across) * this.side > 0 ? 34 : 9; this.across += clamp(toward - this.across, -firm * dt, firm * dt); this.d += this.across * dt;
    this.put(this.car, this.s, this.d, this.v, this.across, dt); const n = Math.floor((clock - this.began) * HZ); if (n >= this.count && n < FILM) { for (let i = this.count; i <= n; i++) { this.tape[i * 3] = this.s; this.tape[i * 3 + 1] = this.d; this.tape[i * 3 + 2] = this.v; } this.count = n + 1; }
    if (past > 1500 || this.s > this.road.length + 600) this.state = 'gone';
  }
  private put(car: VehicleState, s: number, d: number, v: number, across: number, dt: number): void {
    const r = this.road, f = clamp(s - r.s0, 0, r.count - 1.001), i = f | 0, t = f - i, psi = lerp(r.psi[i]!, r.psi[i + 1]!, t), over = s - r.s0 - f, ux = -Math.sin(psi), uz = -Math.cos(psi), x = lerp(r.x[i]!, r.x[i + 1]!, t) + Math.cos(psi) * d + ux * over, z = lerp(r.z[i]!, r.z[i + 1]!, t) - Math.sin(psi) * d + uz * over;
    const yaw = psi - Math.atan2(across, Math.max(10, v)), a = this.ground.height(x + ux * 2.4, z + uz * 2.4), b = this.ground.height(x - ux * 2.4, z - uz * 2.4), pitch = Math.atan2(a - b, 4.8), sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2), sp = Math.sin(pitch / 2), cp = Math.cos(pitch / 2);
    car.pos[0] = x; car.pos[1] = (a + b) / 2; car.pos[2] = z; car.quat[0] = cy * sp; car.quat[1] = sy * cp; car.quat[2] = -sy * sp; car.quat[3] = cy * cp; car.vel[0] = -Math.sin(yaw) * v; car.vel[1] = 0; car.vel[2] = -Math.cos(yaw) * v; car.speed = v; car.s = s; car.d = d;
    car.rpm = 2500 + 900 * saturate(v / 80); for (const w of car.wheels) { w.spin += v / VAN.wheel * dt; w.spinRate = v / VAN.wheel; }
  }
  /** what one sees and hears of it now; null: nobody there */
  show(me: VehicleState | null): RivalFrame | null { if (this.state !== 'comes' || !me) return null; const past = this.s - me.s; this.frame.horn = horn(past); return this.frame; }
  /** the same from the film of this run */
  film(time: number, me: VehicleState | null): RivalFrame | null {
    const n = Math.floor((time - this.began) * HZ); if (this.state === 'waits' || !me || n < 0 || n >= this.count) return null; const [s, d, v] = [this.tape[n * 3]!, this.tape[n * 3 + 1]!, this.tape[n * 3 + 2]!]; this.put(this.car, s, d, v, 0, 0); for (const w of this.car.wheels) w.spin = s / VAN.wheel;
    this.frame.horn = horn(s - me.s); return this.frame;
  }
}

/** The same van on its left side in the sand, with its wheels still turning: only for the picture, once it is one of our cars. What one drives into was put down with the stage */
export function wreck(p: PropPlacement, look: Pick<RivalFrame, 'id' | 'livery'>): RivalFrame {
  const car = vehicleState(), h = p.yaw / 2, k = Math.SQRT1_2; car.pos = [p.x, p.y + VAN.wide - 0.3, p.z]; car.quat = [Math.sin(h) * k, Math.sin(h) * k, Math.cos(h) * k, Math.cos(h) * k]; car.rpm = 900; for (const w of car.wheels) w.contact = false;
  return { car, ...look, metal: 0, tyres: 'gravel', ringed: false, lights: { head: true, brake: false, reverse: false }, horn: false, hornKind: 'own', events: [], jumped: false };
}
