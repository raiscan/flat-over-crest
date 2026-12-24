import { CAR_SPEC, type CarId, type SceneFrame } from '../contracts.ts';
import { damp, lerp, wrapPi } from '../shared/mathx.ts';
import { vehicleState } from './pose.ts';

/** from the front, the nose towards the menu: the side a car likes to be seen from */
const BEST = Math.PI + 0.74;

/** The car in the garage, behind the menus: how it stands there, and the way the camera goes round it. The car is at the origin, nose towards -Z. */
export class Showroom {
  readonly scene: SceneFrame = {
    dt: 0, camera: { pos: [0, 1.4, 8], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 0.68, near: 0.075, mode: 'menu', cut: true },
    car: vehicleState(), ghost: null, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false,
  };
  private angle = BEST; private time = 0; private height = 1.2; private away = true; private id: CarId | null = null;
  /** the camera is where the car looks best */
  get front(): boolean { return Math.abs(wrapPi(this.angle - BEST)) < 0.3; }

  constructor() { const car = this.scene.car!; car.handwheel = -0.7; for (const i of [0, 1]) car.wheels[i].steer = -0.30; /* the rims turned to whoever looks */ for (const w of car.wheels) w.contact = true; }

  /** the next picture is the first of a visit */
  enter() { this.away = true; }

  /** `round`: walk all the way round it (garage page), beginning at the front with every new car; otherwise the camera only sways a little */
  update(dt: number, id: CarId, round: boolean, aspect: number, doors: boolean): SceneFrame {
    const { scene } = this, c = scene.camera, size = CAR_SPEC[id].size, other = id !== this.id; this.id = id; if (other && round) { this.away = true; this.angle = BEST - 0.12; } const ease = this.away ? 1 : damp(1.6, dt); this.time += dt;
    if (this.away && !round) this.angle = BEST; if (round) this.angle += dt * 0.16; else this.angle += wrapPi(BEST + 0.16 * Math.sin(this.time * 0.17) - this.angle) * ease;
    this.height = lerp(this.height, round ? 1.62 : 1.18, ease);
    // the car stands low and to the right: on the left is the menu, above it its name. A narrow screen is looked at from further away
    const far = (size[2] + (round ? 3.55 : 3.2)) * Math.max(1, 1.62 / aspect), aim = 0.74, sin = Math.sin(this.angle), cos = Math.cos(this.angle), turn = this.angle + 0.232 * Math.min(1, aspect / 1.62), tilt = Math.atan2(this.height - aim, far) - 0.086;
    const sh = Math.sin(turn), ch = Math.cos(turn), sp = Math.sin(tilt), cp = Math.cos(tilt);
    c.pos[0] = sin * far; c.pos[1] = this.height; c.pos[2] = cos * far; c.back[0] = sh * cp; c.back[1] = sp; c.back[2] = ch * cp; c.right[0] = ch; c.right[1] = 0; c.right[2] = -sh; c.up[0] = -sh * sp; c.up[1] = cp; c.up[2] = -ch * sp;
    c.cut = this.away; this.away = false; scene.dt = dt; scene.doors = doors; return scene;
  }

  /** where the car is in the picture, 0..1: left, top, right, bottom */
  box(aspect: number): [number, number, number, number] {
    const c = this.scene.camera, size = CAR_SPEC[this.id ?? 'vesper'].size, up = 1 / Math.tan(c.fov / 2), out: [number, number, number, number] = [1, 1, 0, 0];
    for (let i = 0; i < 8; i++) {
      const v = [(i & 1 ? 0.5 : -0.5) * size[0] - c.pos[0], (i & 2 ? size[1] : 0) - c.pos[1], (i & 4 ? 0.5 : -0.5) * size[2] - c.pos[2]], on = (a: readonly number[]) => v[0] * a[0] + v[1] * a[1] + v[2] * a[2], w = -on(c.back);
      const x = 0.5 + 0.5 * on(c.right) * up / aspect / w, y = 0.5 - 0.5 * on(c.up) * up / w; out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], y); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], y);
    }
    return out;
  }
}
