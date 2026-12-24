import { CAR_SPEC, type CarId, type Fit, type SceneFrame, type TyreId } from '../contracts.ts';
import { damp, lerp, wrapPi } from '../shared/mathx.ts';
import { vehicleState } from './pose.ts';

/** what somebody has come to look at: 'menu' = the car beside the menus, 'round' = all the way round it (garage page), 'stickers' = the same beside that wide page, else the part that is being chosen */
export type Look = 'menu' | 'round' | 'stickers' | 'tyres' | 'springs' | 'gears';

/** from the front, the nose towards the menu: the side a car likes to be seen from */
const BEST = Math.PI + 0.74;
/** the front wheels turned so that their rims face whoever stands there */
const TOWARDS = -0.30;

/** The car in the garage, behind the menus: how it stands there, and the way the camera goes round it. The car is at the origin, nose towards -Z. */
export class Showroom {
  readonly scene: SceneFrame = {
    dt: 0, camera: { pos: [0, 1.4, 8], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 0.68, near: 0.075, mode: 'menu', cut: true },
    car: vehicleState(), ghost: null, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false,
  };
  private angle = BEST; private far = 7; private time = 0; private height = 1.2; private aim: [number, number, number] = [0, 0.74, 0]; private shift = 0.232; private away = true; private id: CarId | null = null;
  /** the body on its springs, metres above where it was drawn: height, speed, and where it comes to rest */ private body = { y: 0, v: 0, rest: 0 }; private fit = '';
  /** the camera is where the car looks best */
  get front(): boolean { return Math.abs(wrapPi(this.angle - BEST)) < 0.3; }

  constructor() { this.turn(TOWARDS); for (const w of this.scene.car!.wheels) w.contact = true; }
  private turn(steer: number) { const car = this.scene.car!; car.wheels[0].steer = car.wheels[1].steer = steer; car.handwheel = steer * 2.3; }

  /** the next picture is the first of a visit */
  enter() { this.away = true; }

  /** `lift`: how high the springs hold the body, metres. The first picture of another car, and every visit, begins at the front */
  update(dt: number, id: CarId, look: Look, aspect: number, doors: boolean, fit: Fit, tyres: TyreId, lift: number): SceneFrame {
    const { scene, body } = this, c = scene.camera, spec = CAR_SPEC[id], round = look === 'round' || look === 'stickers', other = id !== this.id; this.id = id; if (other && round) { this.away = true; this.angle = BEST - 0.12; } const ease = this.away ? 1 : damp(look === 'menu' || round ? 1.6 : 3.4, dt); this.time += dt;
    // where to stand, and what to look at: the front wheel on the near side for tyres and springs
    const wheel: [number, number, number] = [-spec.track / 2, spec.radius, -spec.wheelbase / 2], near = Math.hypot(wheel[0], wheel[2]);
    const [bearing, far, height, aim, shift] = look === 'tyres' ? [BEST - 0.10, near + 1.72, 0.66, wheel, 0.33] as const : look === 'springs' ? [BEST + 0.30, near + 2.75, 0.82, [wheel[0], 0.56, wheel[2] + 0.35] as [number, number, number], 0.31] as const
      : [BEST + 0.16 * Math.sin(this.time * 0.17), spec.size[2] + (look === 'stickers' ? 5.8 : round ? 3.55 : 3.2), round ? 1.62 : 1.18, [0, 0.74, 0] as [number, number, number], look === 'stickers' ? 0.325 : 0.232] as const;
    if (this.away && !round) this.angle = BEST; if (round) this.angle += dt * 0.16; else this.angle += wrapPi(bearing - this.angle) * ease;
    // a narrow screen is looked at from further away
    this.height = lerp(this.height, height, ease); this.far = lerp(this.far, far * Math.max(1, 1.62 / aspect), ease); this.shift = lerp(this.shift, shift, ease); for (let k = 0; k < 3; k++) this.aim[k] = lerp(this.aim[k], aim[k], ease);
    this.turn(lerp(scene.car!.wheels[0].steer, look === 'tyres' ? 0.16 : TOWARDS, ease));
    // the body on its springs: a change is a push, soft ones take their time to settle
    const now = fit.springs + fit.tyres, hz = fit.springs < 0 ? 1.25 : fit.springs ? 3.4 : 2.0, give = fit.springs < 0 ? 0.16 : 0.3, w = hz * Math.PI * 2; if (this.away || other) { body.y = lift; body.v = 0; } else if (now !== this.fit) body.v += body.rest !== lift ? -0.42 : 0.3; this.fit = now; body.rest = lift;
    for (let t = Math.min(dt, 0.1); t > 1e-6; t -= 1 / 240) { const h = Math.min(t, 1 / 240); body.v += ((lift - body.y) * w * w - 2 * give * w * body.v) * h; body.y += body.v * h; }
    scene.car!.pos[1] = body.y; for (const q of scene.car!.wheels) q.travel = -body.y;
    // the car stands low and to the right: on the left is the menu, above it its name
    const x = Math.sin(this.angle) * this.far, z = Math.cos(this.angle) * this.far, dx = x - this.aim[0], dz = z - this.aim[2], turn = Math.atan2(dx, dz) + this.shift * Math.min(1, aspect / 1.62), tilt = Math.atan2(this.height - this.aim[1], Math.hypot(dx, dz)) - (look === 'tyres' || look === 'springs' ? 0.02 : 0.086);
    const sh = Math.sin(turn), ch = Math.cos(turn), sp = Math.sin(tilt), cp = Math.cos(tilt);
    c.pos[0] = x; c.pos[1] = this.height; c.pos[2] = z; c.back[0] = sh * cp; c.back[1] = sp; c.back[2] = ch * cp; c.right[0] = ch; c.right[1] = 0; c.right[2] = -sh; c.up[0] = -sh * sp; c.up[1] = cp; c.up[2] = -ch * sp;
    c.cut = this.away; this.away = false; scene.dt = dt; scene.doors = doors; scene.tyres = tyres; scene.ringed = fit.tyres !== 'team'; return scene;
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
