import { CAR_SPEC, type RivalFrame, type SceneFrame } from '../contracts.ts';
import { mateOf } from '../shared/onesies.ts';
import { bodyFor } from './monsters/rack.ts';
import { Car } from './car.ts';
import { CarModel } from './carmodel.ts';
import type { FrameBlock } from './frame.ts';
import type { Renderer } from './renderer.ts';

type Look = Pick<RivalFrame, 'id' | 'livery' | 'metal' | 'mate'>;

/** A truck passing behind the little car can put the camera right inside its body. */
function acrossLens(scene: SceneFrame, o: RivalFrame) {
  if (!scene.car) return false;
  const a = scene.car.pos, b = scene.camera.pos, p = o.car.pos;
  const dx = b[0] - a[0], dz = b[2] - a[2], x = p[0] - a[0], z = p[2] - a[2];
  const length = Math.max(1, Math.sqrt(dx * dx + dz * dz)), along = (x * dx + z * dz) / length;
  if (along < 2.6 || along > length + 3.5 || Math.abs(x * dz - z * dx) > length * 2.65) return false;
  const high = a[1] + .72 + (b[1] - a[1] - .72) * Math.min(1, along / length);
  return p[1] < high + .85 && p[1] + 4.4 > high;
}

/**
 * The other player's car. It is drawn like our own: paint, dirt, dents, lamps, glass, shadow, and it shows in our paint and mirrors.
 * Two things are simpler: its head lamps throw no shadows but that of our car, and single rays (puddles) do not look for it.
 */
export class Guest {
  readonly car: Car; private on = false; private look = ''; private turn = 0;
  /** what should stand there; whether it is on its way; when to ask again after it did not come */ private wanted: Look | null = null; private coming = false; private again = 0;
  private scene: SceneFrame | null = null;
  constructor(private r: Renderer, private mine: Car) { this.car = new Car(r, mine); }

  /** it can be drawn: its model is there, and so is the one of ours it borrows from */
  get here() { const m = this.car.model; return !!m && (!m.of || m.of === this.mine.model); }
  /** brings the model and paints it; the same kind of car as ours borrows everything but the paint */
  async load(look: Look | null) {
    const turn = ++this.turn; this.wanted = look; this.coming = true;
    try { await this.bring(look, turn); } catch (e) { this.again = performance.now() + 3000; throw e; } finally { if (turn === this.turn) this.coming = false; }
  }
  private async bring(look: Look | null, turn: number) {
    const key = JSON.stringify(look), own = this.mine.model;
    if (!look) { this.look = ''; this.on = false; this.car.adopt(null); return; }
    if (key === this.look && this.here) return;
    this.look = ''; this.car.adopt(null); // first the old one goes: there may not be room for three
    const mate = look.id === 'piggyback' ? mateOf(look.mate) : undefined;
    const m = own?.id === look.id && own.mate === mate && own.shell === bodyFor(look.id, look.livery.body) ? own.twin() : await CarModel.load(this.r.g, look.id, true, { look: look.livery }, mate, this.car.clothes);
    m.paint(look.livery, look.metal); await m.dry();
    if (turn !== this.turn) { m.dispose(); return; }
    this.car.adopt(m); this.look = key;
  }
  attach() { const { r, car } = this; if (r.things.includes(car)) return; r.things.push(car); if (!r.veils.includes(car.glass)) { r.veils.push(car.glass); r.veils.sort((a, b) => a.order - b.order); } }

  /** no other car in this picture */
  hide() { this.on = false; }
  update(scene: SceneFrame, o = scene.rival) {
    // it did not come over the line, or our own car went and took along what this one had borrowed
    if (this.wanted && !this.here && !this.coming && performance.now() > this.again) this.load(this.wanted).catch(e => console.warn('The other car has not come yet', e));
    this.car.obstructs = scene.flat !== undefined && !!o && acrossLens(scene, o);
    this.on = !!o && this.here; this.car.faint = !!o?.ghost; if (o?.jumped) this.car.reset();
    const f = this.scene ??= { ...scene }; Object.assign(f, scene, { car: this.on ? o!.car : null, tyres: o?.tyres ?? 'gravel', ringed: !!o?.ringed, ghost: null, lights: o?.lights ?? scene.lights, events: o?.events ?? [], doors: false });
    if (o?.engine) { f.bare = o.bare; f.limit = o.engine.limit; f.odometer = undefined; }
    this.car.rain = this.r.air.rain; this.car.update(f, o?.id === 'soletrader' ? mateOf(o.mate) : undefined);
  }
  /** what the ground and the air around it have to know (see RIVAL in glsl.ts) */
  write(b: FrameBlock) {
    const m = this.car.model; if (!this.on || !m || this.car.faint) { b.set4('RivPos', 0, -1e4, 0, 0).set4('RivQuat', 0, 0, 0, 1).set4('RivSize', 0).set4('RivLamp', 0); return; }
    const { pos, quat } = this.car.where, g = this.car.glow, s = CAR_SPEC[m.id].size, power = g[0] > 0 ? this.r.air.lampPower ?? 14 : 0;
    b.set4('RivPos', pos[0], pos[1], pos[2], 1 + power).set('RivQuat', quat).set4('RivSize', s[0] / 2, s[2] / 2, 0.2, s[1] * 0.85).set4('RivLamp', this.car.tailGlow, this.car.backGlow, s[2] / 2, s[0] * 0.36);
  }
}
