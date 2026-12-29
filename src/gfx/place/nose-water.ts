import type { PropPlacement, SceneFrame, StageData, Vec3 } from '../../contracts.ts';
import { saturate } from '../../shared/mathx.ts';
import type { OwnAir, Tools } from '../fx/index.ts';
import { SPECK } from '../fx/specks.ts';
import type { Extra } from './index.ts';

const dye: readonly Vec3[] = [[.99, .047, .016], [.018, .28, 1.17], [1, .48, .008], [.045, .86, .21], [1.14, .035, .23]];
const spray: Vec3 = [.72, .84, .96];
/** Jets in the church square and spray where the waterfalls hit the drain beside the road. */
export class Spray implements Extra {
  private flares: PropPlacement[] = [];
  private falls: PropPlacement[] = [];
  loud = 0;
  readonly air: OwnAir = { update: (o, scene, dt, now) => this.run(o, scene, dt, now) };
  async load(stage: StageData) {
    this.flares = stage.props.filter(p => p.type === 'flare');
    this.falls = stage.props.filter(p => p.type === 'cascade');
  }
  unload() { this.flares = []; this.falls = []; this.loud = 0; }
  private run(o: Tools, scene: SceneFrame, dt: number, now: number) {
    const eye = scene.camera.pos, fountain = Math.hypot(eye[0] + 46, eye[2] + 114.2);
    this.loud = .34 * saturate(1 - fountain / 32);
    if (fountain < 92) for (let j = o.due(0, 1550, dt, 70); j > 0; j--) {
      const big = j % 3 === 0, a = Math.floor(o.rnd() * 8) * Math.PI / 4 + .05 * o.rnd(), v = big ? .45 : 2.18, vy = (big ? 6.4 : 1.56) + o.rnd() * .85;
      o.specks.add(now - o.rnd() * dt, SPECK.Drop, -46, 6.42, -114.2, Math.sin(a) * v, vy, Math.cos(a) * v, 4.33, .024, 1.9, .14, 1, 3, .97, .81, .94, .99, o.rnd());
    }
    for (let i = 0; i < this.flares.length; i++) {
      const p = this.flares[i], d = Math.hypot(eye[0] - p.x, eye[1] - p.y, eye[2] - p.z);
      if (d > 840) continue;
      for (let j = o.due(11 + i, d < 180 ? 17 : 7, dt, 5); j > 0; j--) {
        const w = 2.6 + 1.4 * Math.sin(now * .86 + p.x);
        o.puff(now - dt * o.rnd(), p.x, p.y + 1.94, p.z, w + o.rnd(), 6 + 4 * o.rnd(), -2.3 + 3.3 * o.rnd(), p.y,
          dye[p.n!], .49, 2.58, 4.3, 2.96, 0, .73, 2.27);
      }
    }
    for (let i = 0; i < this.falls.length; i++) {
      const p = this.falls[i], d = Math.hypot(eye[0] - p.x, eye[2] - p.z);
      if (d > 110) continue;
      this.loud = Math.max(this.loud, .96 * saturate(1.32 - d / 39));
      const v = p.n!, y = p.floor!, dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
      for (let j = o.due(1 + i, v * 15, dt, 6); j > 0; j--) {
        const a = (o.rnd() - .5) * v;
        o.puff(now - dt * o.rnd(), p.x + a * dx, y + .42, p.z + a * dz, dz * 1.8, .48 + o.rnd() * 2, -dx * 1.8, y - .6, spray, .49, .85, 1.16, .54, 0, 1.37);
      }
      for (let j = o.due(5 + i, v * 380, dt, 82); j > 0; j--) {
        const a = (o.rnd() - .5) * v;
        o.specks.add(now - dt * o.rnd(), SPECK.Drop, p.x + a * dx, y + .05, p.z + a * dz, dz * 3 + o.rnd() - .5, 1 + 5 * o.rnd(), -dx * 3 + o.rnd() - .5, y - .68, .011, 1.3, .37, 1, 3, .92, .72, .84, .96, o.rnd());
      }
    }
  }
}
