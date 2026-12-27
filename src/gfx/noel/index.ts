import type { Ground, PropPlacement, SceneFrame, SimEvent, StageData, Vec3 } from '../../contracts.ts';
import type { Animals } from '../animals/index.ts';
import type { IdList } from '../ids.ts';
import type { Extra } from '../place/index.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import type { Veil } from '../veil.ts';
import { Flakes } from './flakes.ts';
import { HOUSES } from './houses.ts';
import { CANDLE, Lights, RED, type Lamp } from './lights.ts';
import { Things } from './things.ts';

/** the way through the sky (stage/noel.ts): metres between its points, and how far along the road the car should be when the sleigh passes over that road ahead of it */
const STEP = 20, MEET = 240, /** larger than life, or nobody would know from down here who that is */ LARGE = 1.35;

/** Santa's Wood: what stands there, what shines there, and what flies over it once. */
export class Noel implements Extra {
  readonly things: Things; readonly lights: Lights; readonly veils: Veil[]; private animals: Animals | null = null; private last = 0; private lamps = new Map<PropPlacement, number>(); private way: PropPlacement | null = null; private gone = -1; private speed = 0; private clock = 0; private s0 = 0;
  /** bells: a harness shaken now and then beside a waiting sleigh, faint ones in the air before the other comes, and loud ones when it is overhead */ loud = 0; private waiting: PropPlacement[] = [];
  /** the reindeer everybody knows */ private red = -1; private nose: Lamp | null = null; /** what the lanterns of the flying sleigh throw on its team, and on the trees below it */ private glow: Lamp[] = [];
  constructor(private r: Renderer) { this.things = new Things(r); this.lights = new Lights(r); this.veils = [this.lights, new Flakes(r, this.lights)]; this.things.onOut = p => { if (!p) for (const l of this.lights.lamps) l.on = 1; else { const i = this.lamps.get(p); if (i !== undefined) this.lights.lamps[i].on = 0; } }; }
  /** after the animals: the first of those round the waiting sleigh has the nose */
  async load(stage: StageData, ground: Ground) {
    const [, lamps] = await Promise.all([this.things.load(stage, ground), this.lights.load(stage)]); this.lamps = lamps; this.way = stage.props.find(p => p.type === 'crossing') ?? null; this.s0 = this.way?.s ?? 0; this.waiting = stage.props.filter(p => p.type === 'sleigh'); this.things.homely = 2.0 / this.r.air.exposure;
    const glade = stage.props.find(p => p.type === 'reindeer') ?? this.way, all = (this.animals = this.r.things.find((t): t is Animals => 'herds' in t) ?? null)?.all ?? []; let near = 1e9; this.red = -1; if (glade) all.forEach((a, i) => { const d = Math.hypot(a.x - glade.x, a.z - glade.z); if (a.kind.name === 'reindeer' && d < near) { near = d; this.red = i; } });
    this.nose = this.red < 0 ? null : this.lights.lamps[this.lights.lamp(0, -500, 0, 0.35, 4.5, RED, 0.05)]; this.glow = this.way ? [14, 26].map(reach => this.lights.lamps[this.lights.lamp(0, -500, 0, reach === 14 ? 9 : 14, reach, CANDLE, 0.8)]) : []; for (const l of this.glow) l.on = 0; this.reset();
  }
  unload() { this.things.dispose(); this.lights.dispose(); this.way = this.nose = this.animals = null; this.waiting = this.glow = []; this.loud = 0; this.red = -1; }
  collect(...a: Parameters<NonNullable<Drawable['collect']>>) { this.things.collect(...a); this.lights.collect(a[0], a[1], a[2]); }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) { this.things.draw(pass, index, ids); this.lights.draw(pass, index); }
  /** everything stands again, and the sleigh has yet to come */
  private reset() { this.gone = -1; this.things.reset(); this.land(); }
  update(scene: SceneFrame) {
    const car = scene.car; if (car) { if (car.s < 5 && this.last > 40) this.reset(); this.last = car.s; } // back at the start
    (scene.events as SimEvent[]).push(...this.things.update(scene)); // the snow of whatever has been knocked over, for the effects that come next
    const few: number[] = []; let spark: ((i: number) => Vec3) | null = null; this.clock += scene.dt;
    if (this.nose) { const p = this.animals?.face(this.red, 0, 0.972, -1.340); this.nose.on = p ? 1 : 0; if (p) { [this.nose.x, this.nose.y, this.nose.z] = p; few.push(...p, 1); } }
    if (this.way && car) { // it comes from behind, over the car, and leaves along the road ahead: there the sky is open
      if (this.gone < 0 && car.s > this.s0 && car.s < this.s0 + 60) { this.gone = 0; this.speed = 50; }
      if (this.gone >= 0 && this.gone < 1e6) { // whoever dawdles is waited for, whoever hurries is overtaken all the same
        const left = this.way.n! - this.gone, time = (MEET - car.s + this.s0) / Math.max(8, Math.hypot(car.vel[0], car.vel[2])), wish = left < 0 ? 46 : Math.min(78, Math.max(26, left / Math.max(0.5, time))); this.speed += (wish - this.speed) * Math.min(1, scene.dt * 1.5); this.gone += this.speed * scene.dt; if (this.gone < this.far) spark = this.fly(few); else { this.gone = 1e6; this.land(); } }
    }
    this.lights.trail(few, spark); this.listen(scene, !!spark);
  }
  private listen({ camera: { pos }, car }: SceneFrame, flying: boolean) {
    const near = (p: { x: number; y: number; z: number }) => (p.x - pos[0]) ** 2 + (p.y - pos[1]) ** 2 + (p.z - pos[2]) ** 2; let loud = 0; for (const p of this.waiting) loud = Math.max(loud, 0.22 / (1 + near(p) / 170));
    if (flying) loud = Math.max(loud, Math.min(1, 1.3 / (1 + near(this.things.team[0]) / 1500))); else if (this.way && car && this.gone < 0 && car.s < this.s0 + 60) loud = Math.max(loud, 0.23 * Math.min(1, Math.max(0, (car.s - this.s0 + 150) / 150)));
    this.loud = loud;
  }

  private get far() { return (this.way!.path!.length / 3 - 3) * STEP - 20; }
  /** a point of the way through the sky, `m` metres from its beginning */
  private at(m: number): Vec3 {
    const p = this.way!.path!, u = Math.min(p.length / 3 - 3.001, Math.max(0, m / STEP)), i = Math.floor(u), t = u - i, q = (k: number) => { const [a, b, c, d] = [0, 1, 2, 3].map(j => p[(i + j) * 3 + k]); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
    return [q(0) + 0.9 * Math.sin(m * 0.021), q(1) + 0.8 * Math.sin(m * 0.045), q(2)];
  }
  private fly(few: number[]) {
    const team = this.things.team, head = this.gone, small = Math.min(1, (this.far - head) / 90);
    team.forEach((d, i) => {
      const m = head + LARGE * (i === 0 ? 0 : i === 1 ? 16.4 : 4.0 + 3.1 * ((9 - i) >> 1)), a = this.at(m), b = this.at(m + 1.5), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], yaw = Math.atan2(-dx, -dz), up = Math.atan2(dy, Math.hypot(dx, dz)), side = LARGE * (i < 2 ? 0 : i % 2 ? 0.7 : -0.7);
      const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(up / 2), sp = Math.sin(up / 2), S = d.s = (i ? 1.3 : 1.5) * LARGE * small; d.q = [cy * sp, sy * cp, -sy * sp, cy * cp]; d.x = a[0] + Math.cos(yaw) * side; d.y = a[1]; d.z = a[2] - Math.sin(yaw) * side;
      const spot = (x: number, y: number, z: number) => [d.x + (Math.cos(yaw) * x + Math.sin(yaw) * z) * S, d.y + (y - z * Math.sin(up)) * S, d.z + (Math.cos(yaw) * z - Math.sin(yaw) * x) * S];
      if (i === 0) for (const s of [-1, 1]) few.push(...spot(s * 0.70, 1.22, -0.94), 0); else if (i === 1) few.push(...spot(0, 1.42, -1.36), 1);
    });
    this.glow.forEach((l, i) => { const p = this.at(head + LARGE * (i ? 1 : 9)); l.on = small; [l.x, l.y, l.z] = [p[0], p[1] + (i ? 1.5 : 4.5), p[2]]; });
    const { rider } = this.things, { x, y, z, q, s } = team[0]; if (rider) Object.assign(rider, { x, y, z, q, s });
    return (i: number): Vec3 => { const m = head - 2 - i * 0.55 - 3 * ((this.clock * 0.9 + i * 0.618) % 1), p = this.at(m), w = 0.2 + i * 0.011; return [p[0] + Math.sin(i * 12.9) * w, p[1] + 0.4 - i * 0.02 + Math.sin(i * 78.2) * w, p[2] + Math.sin(i * 37.7) * w]; };
  }
  private land() { for (const l of this.glow) l.on = 0; for (const t of this.things.team) t.s = 0; if (this.things.rider) this.things.rider.s = 0; }
}

/** where smoke rises */
export const chimneys = (props: readonly PropPlacement[]): Vec3[] => props.filter(p => p.type === 'house' || p.type === 'workshop').map(p => { const [x, y, z] = p.type === 'workshop' ? [2.6, 9.2, 3.4] : HOUSES[(p.n ?? 0) % 3].smoke, c = Math.cos(p.yaw), k = Math.sin(p.yaw); return [p.x + c * x + k * z, p.y + y, p.z - k * x + c * z]; });
