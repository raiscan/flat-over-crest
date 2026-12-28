import type { Act } from './shed/index.ts';
import type { CarSpec } from '../contracts.ts';
import { FrameBlock, View } from './frame.ts';
import type { Device, Target } from './gl.ts';
import { m4, type V3 } from './mat.ts';

/** The lamps on the car's nose as one eye: what it cannot see lies in their shadow. Drawn as shadow view number 4, after the sun's four. */
export const LAMP_VIEW = 4;
const W = 2048, H = 1024, TANX = 1.5, TANY = 0.62;

export class LampShadow {
  readonly target: Target; readonly block: FrameBlock; readonly view: View; on = false;
  constructor(private g: Device, clip: boolean) {
    this.target = g.target([], g.texture({ width: W, height: H, format: 'd32f', filter: 'nearest', name: 'lamp shadows' })); this.block = new FrameBlock(g); this.view = new View(clip);
  }
  /** where the car is and how bright its lamps are; fills in the lamp fields of the main view */
  update(main: FrameBlock, cam: V3, car: { pos: V3; quat: ArrayLike<number>; spec: CarSpec; headlamp?: Act['headlamp'] } | null, color: V3, power: number, tail: number, back: number) {
    this.on = !!car && power > 0; if (!car) { main.set4('LampCol', 0).set4('Misc1', 0); return; }
    const [x, y, z, w] = [car.quat[0], car.quat[1], car.quat[2], car.quat[3]], R: V3 = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], U: V3 = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], B: V3 = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
    const at = (r: number, u: number, b: number): V3 => [car.pos[0] + R[0] * r + U[0] * u + B[0] * b, car.pos[1] + R[1] * r + U[1] * u + B[1] * b, car.pos[2] + R[2] * r + U[2] * u + B[2] * b], nose = -car.spec.size[2] / 2 - 0.06, side = car.spec.size[0] * 0.33, high = car.spec.lamps ?? 0.68;
    const lamp = car.headlamp, c = lamp ? Math.cos(lamp.turn) : 1, s = lamp ? Math.sin(lamp.turn) : 0;
    const l = lamp ? at(...lamp.at) : at(-side, high, nose), r = lamp ? l : at(side, high, nose);
    main.set4('Lamp0', l[0] - cam[0], l[1] - cam[1], l[2] - cam[2], c).set4('Lamp1', r[0] - cam[0], r[1] - cam[1], r[2] - cam[2], s).set4('LampCol', color[0] * power, color[1] * power, color[2] * power, power > 0 ? 1 : 0).set4('Misc1', tail, back, car.spec.size[2] / 2, car.spec.size[0] * 0.36);
    if (!this.on) return;
    if (lamp) for (let i = 0; i < 3; i++) {
      const x = R[i], z = B[i]; R[i] = c * x - s * z; B[i] = s * x + c * z;
    }
    const v = this.view; v.basis(lamp ? l : at(0, high + 0.06, nose), R, U, B); v.fov = 2 * Math.atan(TANY); v.aspect = TANX / TANY; v.near = 0.2; v.update();
    const m = v.vp, o = M, d = [cam[0] - v.pos[0], cam[1] - v.pos[1], cam[2] - v.pos[2]]; o.set(m); for (let i = 0; i < 4; i++) o[12 + i] = m[i] * d[0] + m[4 + i] * d[1] + m[8 + i] * d[2] + m[12 + i]; main.set('LampM', o);
  }
  render(main: FrameBlock, draw: () => void) {
    const g = this.g; this.block.copy(main); this.view.write(this.block, W, H); this.block.set4('Sun', this.view.back[0], this.view.back[1], this.view.back[2], 0); // flat far trees turn towards this light
    g.setTarget(this.target); g.blend('none'); g.bias(true, -1.5, -2); g.clearDepth(); g.depth(true, true); this.block.use(); draw(); g.bias(false);
  }
}
const M = m4();
