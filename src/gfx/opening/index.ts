import type { Guest, Renderer } from '../renderer.ts';
import { CLUB_ROOM } from './room.ts';
import { Atlas } from '../atlas/index.ts';
import { Flight, type Look } from './flight.ts';
import { SCALE } from './score.ts';
import { Works, worksSurface } from './works.ts';
import { programme } from './works/index.ts';
import type { Title } from './works/badge.ts';
import { Toys } from './toys.ts';
import { beam, dust } from './beam.ts';
import { dome } from './works/globe.ts';
import type { Veil } from '../veil.ts';
import { ease } from './motion.ts';

/** One visit to the table. The caller, whether a music player or a recorder, owns the clock. */
export class Opening {
  readonly flight: Flight;
  private table: Atlas;
  private scene!: Guest & { time: number; prevTime: number; frame: number };
  private surface: ReturnType<typeof worksSurface>;
  private works: Works[] = [];
  private toys: Toys;
  private shaft: Veil; private motes: Veil;
  private glass: Veil;
  private stop = new AbortController();
  private release: () => void;
  private live = false;
  constructor(private r: Renderer, private look: Look & { title?: Title } = {}) {
    const first = r.g.asked;
    this.flight = new Flight(look);
    this.glass = dome(r);
    this.table = new Atlas(r, SCALE, look.work ? undefined : CLUB_ROOM); this.surface = worksSurface(r); this.toys = new Toys(r); this.shaft = beam(r); this.motes = dust(r);
    this.release = r.g.ownPrograms(first);
  }
  async build(small: boolean, live = false) {
    this.live = live;
    const { signal } = this.stop;
    const r = this.r, scene = this.scene = Object.assign(await this.table.build(small, signal), { time: 0, prevTime: 0, frame: 0 });
    signal.throwIfAborted();
    // The garage car has no part in these reflections. Bind a real texture even on a fresh renderer.
    const reflect = scene.onReflect;
    scene.onReflect = p => {
      reflect?.(p); p.t('uCarRays', scene.maps.far).i('uCarRays2', 0, 0);
      // Screen reflections sample the previous picture even on the first temporal sample.
      if (r.reset) p.t('uPrev', scene.maps.far);
    };
    for (const group of programme(this.look.work, this.look.title).values()) {
      const land = new Works(r, this.surface, group, small);
      this.works.push(land); scene.things.push(land);
      await new Promise(resolve => setTimeout(resolve, 0));
      signal.throwIfAborted();
    }
    if (!small && (!this.look.work || this.look.work === 'coast')) scene.veils.push(this.shaft);
    if (!small && (!this.look.work || this.look.work === 'noel')) scene.veils.push(this.glass);
    if (!small && !this.look.work) scene.veils.push(this.motes);
    await this.toys.build(scene, small, this.look.work, live);
    signal.throwIfAborted();
    if (!live) await r.g.finishPrograms();
    scene.veils.sort((a,b) => a.order - b.order);
    scene.motionBlur = small || this.look.work ? 0 : .27;
    if (this.look.work) {
      scene.sky.sunDir = [-.43, .76, .49]; scene.sky.sunColor = [3.57, 3.36, 3.14];
      scene.lens = null;
    }
  }
  private dt = 0; private last = -Infinity;
  private render = () => this.r.render(this.dt);
  /** On a seek, start a fresh run of temporal samples. The recorder counts from the first picture. */
  show(t: number, dt = 1/60, cut = false) {
    const { r, scene, flight } = this;
    flight.at(t).set(r.view);
    // Preserve the full width of the title and cards on tablets. Wider screens see more of the workshop.
    if (this.live && r.outW * 9 < r.outH * 16) r.view.fov = 2 * Math.atan(Math.tan(flight.fov/2) * r.outH*16 / (r.outW*9));
    if (scene.lens) {
      scene.lens.focus = flight.focus;
      scene.lens.fstop = Math.min(.48, 4.7 / flight.focus);
    }
    if (!this.look.work) {
      const sun = scene.sky.sunDir, a = -.77 + .46 * Math.sin(t * .21) + .51 * ease(t,86,89);
      const bulb = scene.sky.sunColor, power = t < 1.5 || t >= 94.5 ? .06 : 1;
      bulb[0] = 5.3*power; bulb[1] = 4.23*power; bulb[2] = 2.76*power;
      sun[0] = Math.sin(a) * .78; sun[1] = Math.sqrt(1 - .78**2); sun[2] = Math.cos(a) * .78;
      // A sliver of window light catches the pull before it swings into shade.
      scene.stops = t < 1.5 ? .5 - 2.4 * ease(t, .11, 1.14) : t < 94.5 ? .57 * (1 - ease(t, 1.5, 1.94)) : -12;
    }
    this.dt = dt;
    scene.time = scene.prevTime = t - dt;
    scene.frame = this.live ? scene.frame + 1 : Math.round(t / dt) + 127;
    for (let i = 0; i < this.works.length; i++) this.works[i].move(t, t - dt);
    this.toys.move(t, t - dt);
    if (cut || Math.abs(t - this.last - dt) > .00001) { r.reset = true; r.probe.restart(); }
    this.last = t;
    r.shadows.fresh = true;
    r.visit(scene, this.render);
  }
  dispose() {
    if (this.stop.signal.aborted) return;
    this.stop.abort();
    for (const work of this.works) work.dispose();
    this.toys.dispose(); this.table.dispose(); this.release();
    if (this.scene) { this.scene.things.length = this.scene.veils.length = 0; }
    this.r.reset = true;
  }
}
