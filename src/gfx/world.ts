import type { Ground, Quality, SceneFrame, Settings, StageData, WorldView } from '../contracts.ts';
import { CAR_SPEC, GARAGE, liveryOf } from '../contracts.ts';
import { createAnimals, type Animals } from './animals/index.ts';
import { Car } from './car.ts';
import { CarModel } from './carmodel.ts';
import { CarRays } from './carrays.ts';
import { createCover, type Cover } from './cover/index.ts';
import { createEffects, type Effects } from './fx/index.ts';
import { Hall } from './hall.ts';
import { Backlog, Pace, firstScale, remember, remembered } from './pace.ts';
import { createProps, type Props } from './props/index.ts';
import { room } from '../shared/files.ts';
import { Renderer } from './renderer.ts';

/** The graphics side as the game sees it. */
export function createWorld(canvas: HTMLCanvasElement, small = false): World { room.small = small; return new World(canvas); }

/** joins the car to a renderer: drawn, mirrored, and shading the ground under it */
export function addCar(r: Renderer): { car: Car; rays: CarRays; attach(): void } {
  const car = new Car(r), rays = new CarRays(r.g);
  r.onFrame = b => {
    const w = car.where, m = car.model, glow = car.glow; rays.follow(m);
    r.lamps.update(b, r.view.pos, m && w.on ? { pos: w.pos, quat: w.quat, spec: CAR_SPEC[m.id] } : null, [1.10, 0.90, 0.64], glow[0] > 0 ? r.air.lampPower ?? 14 : 0, (glow[2] * 0.35 + glow[3] * 0.5) * 0.056, glow[4] * 0.28);
    if (!m || !w.on) { b.set4('CarPos', 0, -1e4, 0, 0).set4('CarQuat', 0, 0, 0, 0); return; } const s = CAR_SPEC[m.id].size;
    b.set4('CarPos', w.pos[0], w.pos[1], w.pos[2], 1).set('CarQuat', w.quat).set4('Misc0', s[0] / 2, s[2] / 2, 0.2, s[1] * 0.85);
  };
  r.onReflect = p => { rays.bind(p, car.glow, car.dirt, car.soilColor, car.where.on); };
  return { car, rays, attach() { r.things.push(car); if (!r.veils.includes(car.glass)) { r.veils.push(car.glass); r.veils.sort((a, b) => a.order - b.order); } } };
}

/** how far grass and detailed trees reach, how fine the mirrors are, whether rays look for the car in them */
const RICHNESS: Record<Quality, { cover: number; flora: number; mirror: number; trace: boolean }> = {
  low: { cover: 0.45, flora: 0.6, mirror: 0.5, trace: false }, medium: { cover: 0.75, flora: 0.8, mirror: 0.66, trace: true }, high: { cover: 1, flora: 1, mirror: 1, trace: true }, ultra: { cover: 1.4, flora: 1.35, mirror: 1, trace: true },
};

export class World implements WorldView {
  readonly r: Renderer; readonly car: Car; readonly cover: Cover; readonly fx: Effects; readonly props: Props; readonly animals: Animals; private hall: Hall; private joined: ReturnType<typeof addCar>; readonly stats = { fps: 0, scale: 1 }; private width = 0; private height = 0; private scale = 1;
  constructor(readonly canvas: HTMLCanvasElement) { this.r = new Renderer(canvas); this.joined = addCar(this.r); this.car = this.joined.car; this.hall = new Hall(this.r, this.car); this.cover = createCover(this.r); this.fx = createEffects(this.r); this.props = createProps(this.r); this.animals = createAnimals(this.r);
    const cars = this.r.onReflect!; this.r.onReflect = p => { cars(p); this.fx.dust.bind(p); p.f('uDustOn', 1); };
    this.r.dustBehind = rear => this.fx.dust.behind(rear); this.r.glass = this.fx.lens; this.r.marks = this.fx.tracks; this.fx.tracks.asDecal = false;
  }

  async prepare(progress: (done: number, label: string) => void) { progress(0.1, 'Rolling out the car'); await this.car.choose(this.wanted); await this.r.g.finishPrograms(d => progress(0.5 + d * 0.5, 'Switching on the lights'), this.hall.programs); this.hall.open(); progress(1, 'Ready'); }
  /** the car in the garage, with or without a stage outside; false while there is no car yet */
  garage(scene: SceneFrame): boolean {
    if (!this.car.model || !this.hall.ready) return false; const r = this.r, c = scene.camera;
    this.hall.show(() => this.car.asNew(() => { r.view.basis([...c.pos], [...c.right], [...c.up], [...c.back]); r.view.fov = c.fov; r.view.near = c.near; if (c.cut) r.reset = true; this.car.rain = 0; this.car.update(scene); r.render(scene.dt); })); this.last = scene; this.inside = true;
    if (scene.dt > 0) this.stats.fps += (1 / scene.dt - this.stats.fps) * 0.05; return true;
  }
  get standing() { return this.car.model?.id ?? null; }
  private inside = false;
  /** the car on the road, when it is another than the one chosen for the next start; null = the chosen one */
  drive(id: Settings['car'] | null) { this.driven = id; if (this.settings) this.apply(this.settings); }
  private driven: Settings['car'] | null = null;
  private wanted: Settings['car'] = 'vesper';
  async load(stage: StageData, ground: Ground, progress: (done: number, label: string) => void) {
    await this.r.load(stage, room.small ? 1024 : 2048, d => progress(d * 0.7, 'Painting the hills')); this.r.flora!.reach = this.rich.flora; progress(0.72, 'Growing the grass'); await this.cover.load(stage); this.r.things.push(this.cover); await this.props.load(stage, ground, d => progress(0.74 + d * 0.14, 'Setting out the stage')); this.r.things.push(this.props); await this.animals.load(stage, ground).then(() => this.r.things.push(this.animals), e => console.warn('No animals today', e)); await this.fx.load(stage, ground); this.joined.attach(); this.car.stage(stage.spec.place); this.car.reset(); await this.r.g.finishPrograms(d => progress(0.9 + d * 0.1, 'Lighting the scene'));
  }
  private rich = RICHNESS.high; private pace: Pace | null = null; private backlog: Backlog | null = null; private paceId = ''; private settings: Settings | null = null;
  apply(settings: Settings) {
    const r = this.r, rich = this.rich = RICHNESS[settings.quality] ?? RICHNESS.high; this.settings = settings; r.motionBlur = settings.motionBlur; r.grain = settings.grain; r.rayTracing = settings.rayTracing && rich.trace; r.reflScale = rich.mirror; this.cover.reach = rich.cover; if (r.flora) r.flora.reach = rich.flora;
    this.resize(this.width, this.height); this.wanted = this.driven ?? settings.car; this.car.look(id => liveryOf(settings, id), settings.metal); if (this.car.model && this.car.model.id !== this.wanted) this.car.choose(this.wanted).catch(e => console.warn('This car could not be loaded', e));
  }
  /** a sharpness chosen by hand stays; 0 means we find it ourselves */
  private choose() {
    const s = this.settings; if (!s) return; if (s.renderScale) { this.pace = null; this.scale = s.renderScale; return; }
    const id = `${this.width}x${this.height}:${s.quality}:${this.r.rayTracing ? 1 : 0}`; if (this.pace && id === this.paceId) return; this.paceId = id; this.pace = new Pace(remembered(id) ?? firstScale(this.width, this.height)); this.scale = this.pace.scale;
  }
  /** the page is running but nothing is drawn: a good moment to see how fast the screen itself is */
  idle() { this.pace?.watch(performance.now()); }
  carReady() { return this.car.ready(); }
  private fetching: Promise<void> | null = null;
  fetchCars() { this.fetching ??= (async () => { for (const id of GARAGE) await CarModel.fetch(id); })().catch(() => { this.fetching = null; }); /* no line: they come when they are chosen */ }
  resetCar() { this.car.reset(); this.fx.reset(); }
  resize(width: number, height: number) { if (!width || !height) return; this.width = width; this.height = height; this.choose(); if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; } this.r.resize(width, height, this.scale); this.stats.scale = this.scale; }
  frame(scene: SceneFrame) {
    const r = this.r, c = scene.camera; if (!r.terrain) return; this.last = scene; this.inside = false;
    if (this.pace) { this.backlog ??= new Backlog(r.g.gl); if (this.pace.frame(performance.now(), this.backlog.waiting(), c.mode === 'menu' || scene.dt === 0)) { this.scale = this.pace.scale; r.resize(this.width, this.height, this.scale); this.stats.scale = this.scale; remember(this.paceId, this.scale); } }
    r.view.basis([...c.pos], [...c.right], [...c.up], [...c.back]); r.view.fov = c.fov; r.view.near = c.near; if (c.cut) r.reset = true;
    r.lens = scene.lens; r.stops = scene.exposure; r.film = scene.filter as typeof r.film;
    r.behind = scene.car && c.mode === 'cockpit' ? scene.car : null; r.probeAt = scene.car ? [scene.car.pos[0], scene.car.pos[1] + 0.9, scene.car.pos[2]] : null; this.car.rain = r.air.rain; this.car.update(scene); this.props.update(scene.dt, r.time, scene.car, scene.horn); this.animals.update(scene.dt, r.time, scene.car, scene.horn); if (this.car.model) this.fx.pipes = CAR_SPEC[this.car.model.id].pipes; this.fx.update(scene); r.render(scene.dt); if (this.pace) this.backlog!.mark();
    if (scene.dt > 0) this.stats.fps += (1 / scene.dt - this.stats.fps) * 0.05;
  }
  /** the browser empties the canvas after showing it, so the picture is drawn once more before it is kept */
  snapshot(): Promise<Blob | null> { if (this.last) { const again = { ...this.last, dt: 0, events: [] }; if (this.inside) this.garage(again); else this.frame(again); } return new Promise(done => this.canvas.toBlob(done, 'image/png')); }
  private last: SceneFrame | null = null;
}
