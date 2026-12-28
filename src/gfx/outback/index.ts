import type { Ground, SceneFrame, StageData, Vec3 } from '../../contracts.ts';
import { Rng } from '../../shared/rng.ts';
import type { Animals } from '../animals/index.ts';
import { hops } from '../animals/hop.ts';
import type { OwnAir, Tools } from '../fx/index.ts';
import type { Extra } from '../place/index.ts';
import type { Renderer } from '../renderer.ts';
import { Movers, times, type Piece, type Turn } from './movers.ts';
import { boomerangPart, HUB, millHeadPart, millWheelPart } from './shapes.ts';

/** seconds of one half of its way; metres it goes out to each side; how much larger than life it is, or nobody would know from a car what that was; turns a second */
const HALF = 1.35 * 2, WIDE = 24, LARGE = 3.4, SPIN = 6.5;

/** What moves in the red land: the wheels of windmills, small whirls of dust, dust under the feet of kangaroos, and one boomerang that nobody has thrown. */
export class Outback implements Extra {
  private readonly movers: Movers; private wheels: Piece[] = [];
  /** the boomerang, and the place of the road over which it flies: origin, heading, side it comes from */ private stick: Piece | null = null; private o: Vec3 = [0, 0, 0]; private dir: [number, number] = [0, 0]; private side = 1; private s0 = 0;
  /** how far it is on its way: -1 not yet, 0..1 out over the road, 1..2 back again, 3 gone */ private flown = -1; private flights = 0; private last = 0; private aim = 0;
  /** how near it is; the strokes of its arms are in the recording (art/place_outback/sound.py) */ loud = 0;
  private devils: { x: number; z: number; y: number; seed: number }[] = []; private animals: Animals | null = null; private steps = new Float32Array(0); private ground: Ground | null = null; private readonly half: Turn = [0, 0, 0, 1]; private readonly whole: Turn = [0, 0, 0, 1];
  constructor(private r: Renderer, /** what the small whirls are made of */ private readonly red: Vec3 = PUFF, /** how many of them wander about; without a number as many as the weather wants */ private readonly whirls?: number) { this.movers = new Movers(r); }
  readonly air: OwnAir = { update: (o, scene, dt, now) => this.dust(o, scene, dt, now) };

  async load(stage: StageData, ground: Ground) {
    const rng = new Rng(stage.spec.seed, 6161), road = stage.road, m = this.movers;
    this.unload(); this.ground = ground; const [wx, wz] = this.r.wind, face = Math.atan2(wx, wz), q: Turn = [0, Math.sin(face / 2), 0, Math.cos(face / 2)]; // every windmill looks into the wind
    const all = stage.props.filter(p => p.type === 'windmill').slice(0, 6); if (all.length) { const head = m.mesh(millHeadPart()), wheel = m.mesh(millWheelPart()); for (const mill of all) { const h = m.add(head, 2.6, mill.x, mill.y + HUB, mill.z, 1, 1400); h.q = [...q]; h.was.q = [...q]; const w = m.add(wheel, 1.8, mill.x - Math.sin(face) * 0.55, mill.y + HUB, mill.z - Math.cos(face) * 0.55, 1, 1400); w.q = [...q]; this.wheels.push(w); } }
    const b = stage.props.find(p => p.type === 'boomerang'); if (b) {
      const i = Math.max(0, Math.min(road.count - 1, Math.round(b.s - road.s0))), psi = road.psi[i]; this.o = [road.x[i], road.y[i], road.z[i]]; this.dir = [-Math.sin(psi), -Math.cos(psi)]; this.side = Math.sign(b.d) || 1; this.s0 = b.s; this.stick = m.add(m.mesh(boomerangPart()), 0.8, b.x, -500, b.z, 0, 260);
    }
    // whirls of dust stand and wander on the open ground; in the storm there are more of them
    for (let n = 0, t = 0; t < 200 && n < (this.whirls ?? (stage.spec.look === 'outback_dust' ? 5 : 3)); t++) { const s = road.length * rng.range(0.08, 0.95), i = Math.round(s - road.s0), d = (rng.chance(0.5) ? 1 : -1) * rng.range(26, 75), x = road.x[i] + Math.cos(road.psi[i]) * d, z = road.z[i] - Math.sin(road.psi[i]) * d; if (this.devils.some(q => Math.hypot(q.x - x, q.z - z) < 300)) continue; this.devils.push({ x, z, y: ground.height(x, z), seed: rng.next() * 100 }); n++; }
    this.animals = this.r.things.find((t): t is Animals => 'herds' in t) ?? null; this.steps = new Float32Array(this.animals?.all.length ?? 0); this.flown = -1; this.last = 0; this.loud = 0;
  }
  unload() { this.movers.clear(); this.wheels.length = this.devils.length = 0; this.stick = null; this.animals = null; this.ground = null; this.loud = 0; }

  // ------------------------------------------------------------------------------------------------ once per picture
  update(scene: SceneFrame, time: number) {
    this.movers.remember();
    const face = Math.atan2(this.r.wind[0], this.r.wind[1]); this.half[0] = this.half[2] = 0; this.half[1] = Math.sin(face / 2); this.half[3] = Math.cos(face / 2);
    this.wheels.forEach((w, i) => { const turn = time * (1.5 + 2.2 * this.r.air.wind) + 0.5 * Math.sin(time * 0.31 + i * 2); this.whole[0] = this.whole[1] = 0; this.whole[2] = Math.sin(turn / 2); this.whole[3] = Math.cos(turn / 2); times(this.half, this.whole, w.q); });
    this.fly(scene, time); this.movers.settle();
  }
  /**
   * Out of the bush on one side, over the road ahead of the car, five metres up, and into the bush on the other side. That is all, most of the time.
   * But every now and then it turns round there, comes after the car, passes over its roof and is gone where it came from.
   */
  private fly(scene: SceneFrame, time: number) {
    const stick = this.stick, car = scene.car; if (!stick) return; if (car) { if (car.s < 5 && this.last > 40) { this.flown = -1; stick.s = 0; } this.last = car.s; }
    const back = this.flights % 3 === 2, v = car ? Math.hypot(car.vel[0], car.vel[2]) : 0;
    if (this.flown < 0) { if (!car || v < 6 || car.s > this.s0 + 4 || this.s0 + 16 - car.s > 30 + v * HALF / 2) return; this.flown = 0; this.flights++; stick.fresh = true; return; }
    if (this.flown > 2) return; const was = this.flown; this.flown += scene.dt / HALF; if (was < 1 && this.flown >= 1) { if (!back || !car) { this.flown = 3; stick.s = 0; this.loud = 0; return; } this.aim = Math.max(16, Math.min(150, car.s - this.s0 + v * HALF / 2 + 11)); } // it knows where the car will be
    if (this.flown >= 2) { this.flown = 3; stick.s = 0; this.loud = 0; return; }
    const out = this.flown < 1, a = this.flown * Math.PI, up = Math.abs(Math.sin(a)), across = this.side * WIDE * Math.cos(a), along = up * (out ? 16 : this.aim), [ux, uz] = this.dir; stick.s = LARGE;
    stick.x = this.o[0] + ux * along - uz * across; stick.z = this.o[2] + uz * along + ux * across; stick.y = Math.max(this.o[1] + 1.7 + 3.6 * up, (this.ground?.height(stick.x, stick.z) ?? 0) + 1.2 + 2.6 * up);
    // it leans into its bend and turns about itself
    const lean = 0.75 - 0.45 * up, spin = -time * SPIN * 6.2832 * this.side, c = Math.cos(lean / 2), n = Math.sin(lean / 2); this.half[0] = ux * n; this.half[1] = 0; this.half[2] = uz * n; this.half[3] = c; this.whole[0] = this.whole[2] = 0; this.whole[1] = Math.sin(spin / 2); this.whole[3] = Math.cos(spin / 2); times(this.half, this.whole, stick.q);
    const e = scene.camera.pos, d2 = (stick.x - e[0]) ** 2 + (stick.y - e[1]) ** 2 + (stick.z - e[2]) ** 2; this.loud = Math.min(1, 1.2 / (1 + d2 / 260));
  }
  private dust(o: Tools, scene: SceneFrame, dt: number, now: number) {
    const eye = scene.camera.pos, { red } = this; let slot = 0;
    for (const w of this.devils) {
      const at = slot++, x = w.x + 11 * Math.sin(now * 0.11 + w.seed) + 5 * Math.sin(now * 0.31 + w.seed * 2), z = w.z + 11 * Math.cos(now * 0.09 + w.seed * 3), far = Math.hypot(x - eye[0], z - eye[2]); if (far > 320) continue; const y = this.ground?.height(x, z) ?? w.y;
      for (let n = o.due(at, 30, dt, 3); n > 0; n--) { // thin at its foot, wide and torn at its head, and everything in it goes round
        const h = o.rnd(), a = o.rnd() * 6.2832 + now * 4, rad = 0.4 + 2.6 * h * h, fast = 5.5 - 2.5 * h; o.puff(now - o.rnd() * dt, x + Math.cos(a) * rad, y + 0.2 + 11 * h, z + Math.sin(a) * rad, -Math.sin(a) * fast, 2.6 + 2 * o.rnd(), Math.cos(a) * fast, y, red, 0.5 + 0.9 * h, 1.4 + 1.6 * h, 1.3 + 1.1 * o.rnd(), 0.55 - 0.3 * h, 0, 0.9, 0.7);
      }
    }
    const all = this.animals?.all; if (!all) return; for (let i = 0; i < this.steps.length; i++) { // where a kangaroo comes down a little red cloud goes up
      const a = all[i]; if (!hops(a.kind)) continue; const step = Math.floor(a.stride), was = this.steps[i]; this.steps[i] = step; if (step === was || a.speed < 5 || Math.hypot(a.x - eye[0], a.z - eye[2]) > 170) continue;
      for (let n = 0; n < 2; n++) o.puff(now, a.x + (o.rnd() - 0.5) * 0.5, a.y + 0.05, a.z + (o.rnd() - 0.5) * 0.5, Math.sin(a.yaw) * 1.6 + (o.rnd() - 0.5) * 1.6, 0.3 + 0.4 * o.rnd(), Math.cos(a.yaw) * 1.6 + (o.rnd() - 0.5) * 1.6, a.y, red, 0.10 + 0.08 * o.rnd(), 0.5 + 0.4 * o.rnd(), 0.6 + 0.5 * o.rnd(), 0.4, 0, 2, 0.2);
    }
  }
  collect(...a: Parameters<Movers['collect']>) { this.movers.collect(...a); }
  draw(...a: Parameters<Movers['draw']>) { this.movers.draw(...a); }
}
/** red dust, as in the palette of the place */ const PUFF: Vec3 = [0.68, 0.31, 0.145];
