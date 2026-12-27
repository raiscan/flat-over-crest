import type { Ground, PlaceId, SceneFrame, StageData, VehicleState } from '../../contracts.ts';
import { Fallen } from '../fallen.ts';
import { FarPeak } from '../far-peak.ts';
import { Petals } from '../fx/petals.ts';
import { SPECK, Specks } from '../fx/specks.ts';
import type { IdList } from '../ids.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { Things } from '../things.ts';
import type { Veil } from '../veil.ts';
import type { Extra } from './index.ts';

/** how thick the petals lie before a car whirls them up, and how many it takes along per metre */
const LOOSE = 0.08, PER_METRE = 64;

/** What only Hanamori has: its houses, gates and lanterns, the petals in the air, on the ground and behind the car, and the white mountain. */
export class Spring implements Extra {
  private things: Things; private petals: Petals; private wake: Specks; private peak: FarPeak; private fallen: Fallen | null = null; private ground: Ground | null = null; private owe = 0; readonly veils: Veil[]; /** the bell of the shrine */ loud = 0; private bell: [number, number] | null = null;
  constructor(private r: Renderer, from?: PlaceId) { this.things = new Things(r, from); this.petals = new Petals(r); this.wake = new Specks(r); this.wake.order = 42; this.peak = new FarPeak(r); this.veils = [this.things.lanterns, this.petals, this.wake]; }
  async load(stage: StageData, ground: Ground) {
    const holy = stage.props.find(p => p.type === 'own:shrine'); this.bell = holy ? [holy.x, holy.z] : null; this.ground = ground; this.wake.pool.clear(); this.peak.load(stage, ground); const wind = this.r.air.wind;
    const trees = this.r.flora!.groups.filter(q => q.kind.entry.bloom).map(q => ({ radius: q.kind.radius, data: q.data, count: q.count })), fallen = this.fallen = new Fallen(this.r.g, stage, trees, [wind * 4, wind * 3]);
    await this.things.load(stage, ground); if (this.fallen !== fallen) return;
    this.things.fallen = this.petals.fallen = fallen; this.petals.amount = 1; this.r.underfoot = p => fallen.bind(p);
  }
  unload() { this.r.underfoot = null; this.petals.fallen = this.things.fallen = null; this.fallen?.dispose(); this.fallen = null; this.things.unload(); this.peak.unload(); this.wake.pool.clear(); this.loud = 0; this.bell = null; }
  update(scene: SceneFrame, time: number) {
    this.petals.speed = scene.car ? Math.abs(scene.car.speed) : 0; if (scene.dt > 0) { if (scene.car) this.whirl(scene.car, scene.dt, time); if (scene.rival) this.whirl(scene.rival.car, scene.dt, time); } this.wake.pool.send();
    const { pos } = scene.camera, near = this.bell ? 1 - Math.hypot(pos[0] - this.bell[0], pos[2] - this.bell[1]) / 260 : 0; this.loud = near > 0 ? near * near : 0;
  }
  /** a car sweeps the road: what lay there comes up behind it, spins a while and sinks */
  private whirl(car: VehicleState, dt: number, now: number) {
    const f = this.fallen, v = car.vel, fast = Math.hypot(v[0], v[2]); if (!f || !this.ground || fast < 5 || car.airTime > 0.15) return; const [px, py, pz] = car.pos, here = Math.max(0.12, f.at(px, pz));
    this.owe = Math.min(60, this.owe + fast * dt * PER_METRE * (here - LOOSE) * Math.min(1, fast / 16)); const ux = v[0] / fast, uz = v[2] / fast, rnd = Math.random;
    for (; this.owe >= 1; this.owe--) {
      const side = rnd() < 0.5 ? -1 : 1, across = side * (0.35 + 0.75 * rnd()), back = 1.4 + rnd() * 0.9 + rnd() * fast * dt, x = px - ux * back - uz * across, z = pz - uz * back + ux * across, y = this.ground.height(x, z), up = 0.7 + rnd() * rnd() * (1.6 + fast * 0.13), take = fast * (0.45 + 0.5 * rnd()), out = side * (0.2 + 1.7 * rnd()), c = 0.8 + 0.25 * rnd();
      this.wake.add(now, SPECK.Flake, x, Math.max(y, py - 0.4) + 0.05 + 0.3 * rnd(), z, ux * take - uz * out, up, uz * take + ux * out, y, 0.009 + 0.0055 * rnd(), 1.4 + 2.4 * rnd(), 0.8 + 1.1 * rnd(), 0.08 + 0.08 * rnd(), 0, 1, 0.86 * c, 0.63 * c, 0.69 * c, rnd());
    }
  }
  collect(...a: Parameters<NonNullable<Drawable['collect']>>) { this.things.collect(...a); }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) { this.things.draw(pass, index, ids); if (pass !== 'shadow') this.peak.draw(pass); }
}
