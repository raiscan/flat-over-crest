/** The nozzle is carried by its front mounting, even after the back strap lets go. */
import type { CarPose, Vec3 } from '../../contracts.ts';
import { quatMul, rotate } from '../mat.ts';
import { outlet } from '../monsters/jet.ts';
import type { Place } from '../shed/index.ts';
import { SPECK, type Specks } from './specks.ts';

export class Burner {
  private flame = 0;
  private owing = 0;
  private last = -1;
  private credit = 12;
  private angle = 0;
  private prev: Vec3 = [0, 0, 0];
  private velocity: Vec3 = [0, 0, 0];
  private ray: Vec3 = [0, 0, 0];

  draw(specks: Specks, car: CarPose & { vel?: Vec3 }, mount: Place, eye: Vec3, now: number, dt: number, ghost: boolean, rnd: () => number) {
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
    const vel = v ?? this.velocity, q = quatMul(car.quat, mount.q), axis = rotate(q, [0, 0, 1]);
    const at = rotate(car.quat, mount.at), lip = outlet.z - outlet.pivot;
    const x = p[0] + at[0] + lip * axis[0], y = p[1] + at[1] + lip * axis[1], z = p[2] + at[2] + lip * axis[2];
    const dx = eye[0] - x, dy = eye[1] - y, dz = eye[2] - z;
    const along = (dx * axis[0] + dy * axis[1] + dz * axis[2]) / Math.max(1, Math.hypot(dx, dy, dz));
    // From the driving view one sees through the middle of a ring of fire.
    const strength = (ghost ? .26 : 1) * Math.min(1, Math.max(.16, 4.7 - along * 4.84));
    for (let i = 0; i < n; i++) {
      const a = this.angle += 2.4, r = outlet.radius * (.48 + .24 * rnd()), ray = this.ray;
      ray[0] = Math.cos(a); ray[1] = Math.sin(a); ray[2] = 0; rotate(q, ray, ray);
      const age = (i + rnd()) / n * Math.min(.035, dt), speed = 56 + 13 * rnd(), drift = .85 - 4 * rnd();
      const size = outlet.radius * (.37 + .22 * rnd()), life = (.057 + .009 * rnd()) * (.57 + .43 * power);
      specks.add(now - age, SPECK.Flame, x + r * ray[0] - age * vel[0], y + r * ray[1] - age * vel[1], z + r * ray[2] - age * vel[2],
        vel[0] + speed * axis[0] + drift * ray[0], vel[1] + speed * axis[1] + drift * ray[1], vel[2] + speed * axis[2] + drift * ray[2],
        y - 4, size, life, .23, -.3, 1.62, strength * power, 1, 1, 1, rnd());
    }
  }
}
