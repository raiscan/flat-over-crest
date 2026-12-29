/** The nozzle is carried by its front mounting, even after the back strap lets go. */
import type { CarPose, Quat, Vec3 } from '../../contracts.ts';
import { rotate } from '../mat.ts';
import { compose } from '../monsters/springs.ts';
import { outlet } from '../monsters/jet.ts';
import type { Place } from '../shed/index.ts';
import { SPECK, type Specks } from './specks.ts';

const aft: Vec3 = [0, 0, 1];

export class Burner {
  constructor(private readonly scale = 1) {}
  private flame = 0;
  private owing = 0;
  private last = -1;
  private credit = 12;
  private angle = 0;
  private core = false;
  private prev: Vec3 = [0, 0, 0];
  private velocity: Vec3 = [0, 0, 0];
  private ray: Vec3 = [0, 0, 0];
  private turn: Quat = [0, 0, 0, 1];
  private axis: Vec3 = [0, 0, 1];
  private at: Vec3 = [0, 0, 0];

  draw(specks: Specks, car: CarPose & { vel?: Vec3 }, mount: Place, eye: Vec3, now: number, dt: number, ghost: boolean, rnd: () => number, night = false) {
    const burn = car.shed?.[2] ?? 0, p = car.pos, v = car.vel;
    const next = Math.abs(now - dt - this.last) < .01;
    if (!next) { this.flame = this.owing = this.angle = 0; this.credit = 12; }
    // A recorded ghost has only positions. Do not take a cut in the film for a spurt of speed.
    for (let i = 0; i < 3; i++) {
      const speed = (p[i] - this.prev[i]) / dt;
      this.prev[i] = p[i];
      if (!v) this.velocity[i] = next && Math.abs(speed) < 70 ? speed : 0;
    }
    this.last = now;
    const power = burn || this.flame * .59, burst = burn ? this.flame ? 0 : 8 : this.flame ? 4 : 0;
    this.flame = burn;
    // At the limiter the Bull gives 13.5 lots of four per second. Even repeated taps share this allowance.
    this.credit = Math.min(12, this.credit + dt * 150);
    if (!power) return;
    this.owing += dt * burn * (ghost ? 72 : 138);
    const n = Math.min(12, Math.floor(this.credit), burst + Math.floor(this.owing));
    this.owing %= 1; this.credit -= n;
    if (!n) return;
    const vel = v ?? this.velocity, q = this.turn;
    compose(q, car.quat, mount.q);
    const axis = rotate(q, aft, this.axis), at = rotate(car.quat, mount.at, this.at), lip = (outlet.z - outlet.pivot) * this.scale;
    const x = p[0] + at[0] + lip * axis[0], y = p[1] + at[1] + lip * axis[1], z = p[2] + at[2] + lip * axis[2];
    const dx = eye[0] - x, dy = eye[1] - y, dz = eye[2] - z;
    const along = (dx * axis[0] + dy * axis[1] + dz * axis[2]) / Math.max(1, Math.hypot(dx, dy, dz));
    // Two interleaved streams, close enough to read as one even looking straight down the nozzle.
    // The short one tints the hottest part of the existing exhaust flame white-blue.
    const strength = (ghost ? .16 : 1) * Math.min(1, Math.max(.32, 4.7 - along * 4.48));
    const closing = !burn && !ghost;
    for (let i = 0; i < n - Number(closing); i++) {
      const core = this.core = !this.core, a = this.angle += 2.4, r = outlet.radius * this.scale * (.026 + .071 * rnd()), ray = this.ray;
      ray[0] = Math.cos(a); ray[1] = Math.sin(a); ray[2] = 0; rotate(q, ray, ray);
      const age = (i + .25 + .5 * rnd()) / n * Math.min(.035, dt), speed = 50 + 5 * rnd(), drift = (core ? .3 : 1.5) * (rnd() - .28);
      const size = outlet.radius * this.scale * (core ? .532 : .956) * (.91 + .18 * rnd());
      const life = (core ? .034 : .072) * (.96 + .08 * rnd()) * (burst === 8 ? 1.19 : .59 + .41 * power);
      const light = strength * power * (core ? 2.24 : night ? .087 : .189);
      specks.add(now - age, SPECK.Flame, x + r * ray[0] - age * vel[0], y + r * ray[1] - age * vel[1], z + r * ray[2] - age * vel[2],
        vel[0] + speed * axis[0] + drift * ray[0], vel[1] + speed * axis[1] + drift * ray[1], vel[2] + speed * axis[2] + drift * ray[2],
        y - 4, size, life, .23, -.3, core ? 1.48 : 1.19, light, core ? .072 : 1, core ? night ? .185 : .291 : .85, 1, rnd());
    }
    // One last puff takes the place of a tongue when the fuel cuts out.
    if (closing) return { x, y, z, vx: vel[0] + axis[0] * 12, vy: vel[1] + axis[1] * 12, vz: vel[2] + axis[2] * 12 };
  }
}
