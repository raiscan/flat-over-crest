import type { Ground, Livery, PlaceId, Quality, RivalFrame, SceneFrame, Settings, StageData, StageSpec, Thud, WorldView } from '../contracts.ts';
import { CAR_SPEC, GARAGE, liveryOf, type CarId } from '../contracts.ts';
import { mateOf } from '../shared/onesies.ts';
import { createAnimals, type Animals } from './animals/index.ts';
import { RingView } from './arena/index.ts';
import { Car } from './car.ts';
import { Cheeses } from './cheese.ts';
import { CarModel, paintPrograms } from './carmodel.ts';
import { HillPosts } from './climb.ts';
import { CarRays } from './carrays.ts';
import { createCover, type Cover } from './cover/index.ts';
import { createEffects, type Effects } from './fx/index.ts';
import { City } from './desert/city.ts';
import { Guest } from './guest.ts';
import { table } from './atlas/visit.ts';
import { Atlas } from './atlas/index.ts';
import { Hall } from './hall.ts';
import { Backlog, Pace, firstScale, remember, remembered } from './pace.ts';
import { LooseThings } from './loosedraw.ts';
import { createProps, crowdClothes, crowdFiles, type Props } from './props/index.ts';
import { frameYield, shownOn } from '../shared/card.ts';
import { expect, fetchAhead, forget, listing, Overtaken, overtake, plenty, room } from '../shared/files.ts';
import { kindsOf, woodOf, type Wood } from '../stage/species.ts';
import { groundFiles } from './ground.ts';
import { lateLook, type Extra, type LaterLook } from './place/index.ts';
import { CANNON } from '../shared/privateer/track.ts';
import { PRACTICE, cannon } from './place/practice.ts';
import { AIRS, GROUNDS } from './places.ts';
import { Renderer, type Drawable } from './renderer.ts';

/** The graphics side as the game sees it. */
export function createWorld(canvas: HTMLCanvasElement, small = false): World { room.small = small; return new World(canvas); }

/** joins the car to a renderer: drawn, mirrored, and shading the ground under it */
export function addCar(r: Renderer): { car: Car; rays: CarRays; attach(): void } {
  const car = new Car(r), rays = new CarRays(r.g);
  r.onFrame = b => {
    const w = car.where, m = car.model, glow = car.glow; rays.follow(m);
    r.lamps.update(b, r.view.pos, m && w.on ? { pos: w.pos, quat: w.quat, spec: CAR_SPEC[m.id], headlamp: car.headlamp } : null, [1.10, 0.90, 0.64], glow[0] > 0 ? (r.air.lampPower ?? 14) * car.power : 0, car.tailGlow, car.backGlow);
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

/** An arch leaves 3.5 metres free. How much higher it has to be pumped up for this one */
const roomOver = (id: CarId | undefined): number => { const { size, top = size[1] } = CAR_SPEC[id ?? 'vesper']; return top > 3.4 ? top - 3.15 : 0; };
const ownThings = (t: LaterLook['things']) => (t ? [t.models, ...[t.also ?? []].flat()].map(f => `props/${f}.glb`).concat(`props/${t.picture}.webp`) : []);
/** what a stage is made of, as far as its place and its weather say so: all but a few hundred kilobytes */
const stageFiles = (s: StageSpec): string[] => ['plants/plants.json', 'rocks/rocks.json', ...listing('plants/').filter(f => /^plants\/models\./.test(f) || /^plants\/[\w-]+\.txt$/.test(f) && f.slice(7, -4).split('-').some(p => s.practice ? p === 'jarvi' || p === 'fjell' : p === s.place)), ...(s.practice ? ['props/practice.glb'] : []), ...new Set((s.practice ? PRACTICE : GROUNDS[s.place]).layers.flatMap(l => groundFiles(l.name))), 'ground/ground.json', 'sky/sky.json', ...listing(`sky/${AIRS[s.look].sky}_`), 'props/surfaces.webp', 'props/people.webp', 'props/dressing.glb', ...crowdFiles(s.place), ...ownThings(lateLook(s.place)?.things), ...(s.place === 'medina' ? listing('props/medina') : [])].filter(f => listing(f).length);

export class World implements WorldView {
  readonly r: Renderer; readonly car: Car; readonly cover: Cover; readonly fx: Effects; readonly props: Props; readonly loose: LooseThings; readonly animals: Animals; private hall: Hall; private joined: ReturnType<typeof addCar>; readonly stats = { fps: 0, scale: 1 }; private width = 0; private height = 0; private scale = 1;
  constructor(readonly canvas: HTMLCanvasElement) { this.r = new Renderer(canvas); this.joined = addCar(this.r); this.car = this.joined.car; this.hall = new Hall(this.r, this.car); this.cover = createCover(this.r); this.fx = createEffects(this.r); this.props = createProps(this.r, this.car.people); this.loose = new LooseThings(this.r, this.fx); this.animals = createAnimals(this.r);
    this.guests = [new Guest(this.r, this.car)]; const own = this.r.onFrame!; this.r.onFrame = b => { own(b); this.close.write(b); };
    this.fx.turbine = seat => seat > 0 ? this.guests[seat - 1]?.car.turbine() : this.car.turbine(seat < 0);
    const cars = this.r.onReflect!; this.r.onReflect = p => { cars(p); this.fx.dust.bind(p); p.f('uDustOn', 1); };
    this.r.dustBehind = rear => this.fx.dust.behind(rear); this.r.glass = this.fx.lens; this.r.marks = this.fx.tracks; this.fx.tracks.asDecal = false;
  }

  async prepare(progress: (done: number, label: string) => void) { progress(0.1, 'Rolling out the car'); do await this.car.choose(this.wanted, this.reader); while (this.car.model?.id !== this.wanted || this.car.model.mate !== this.reader); /* somebody may have chosen another one meanwhile */ await this.r.g.linked(this.hall.programs, d => progress(0.5 + d * 0.5, 'Switching on the lights')); this.hall.open(); progress(1, 'Ready'); void frameYield().then(this.show); }
  private show = () => {}; /** once the car can be seen */ private readonly seen = new Promise<void>(done => { this.show = done; });
  /** counts changes of mind */ private turn = 0;
  expect(spec: StageSpec | null, instead: boolean) {
    if (instead) { this.turn++; overtake(spec ? stageFiles(spec) : []); } else if (spec) expect(stageFiles(spec)); if (!spec) return; if (!this.r.g.gl.isContextLost()) this.r.foresee(spec.place, spec.hill); const turn = this.turn;
    // plants unpack and decode while the road is being made; a moment later, so that whatever was given up has let go of them
    setTimeout(() => {
      if (turn !== this.turn) return; const wood = woodOf(spec), mayCome = !room.small || !this.road || this.road === wood; if (mayCome && this.hall.ready) { this.plant(wood); return; }
      this.r.library.files(kindsOf(wood)).then(f => { if (turn === this.turn) expect(f); }).catch(() => {}); // on a small card those of the stage on the screen have to go first
      if (mayCome) void this.seen.then(() => { if (turn === this.turn) this.plant(wood); }); // the very first car would otherwise stand in line behind them for the graphics card
    }, 0);
  }
  /** the places of the stage loaded last and of the one before it */ private road: Wood | null = null; private before: Wood | null = null;
  /**
   * Brings the plants of a place. They weigh up to 530 MB, those of all five places 1000, so beside them only one more place keeps its own:
   * the one on the road, or the one before it. On a small card none does. Called behind the loading page, never while driving.
   */
  private plant(place: Wood) {
    const other = place === this.road ? this.before : this.road, names = kindsOf(place), lib = this.r.library;
    lib.keep(other && !room.small ? [...names, ...kindsOf(other)] : names); for (const k of names) lib.get(k).catch(() => {});
  }
  private nearing = '';
  fetchNext(specs: StageSpec[]) {
    const id = specs.map(s => s.id).join(); if (id === this.nearing) return; this.nearing = id;
    void (async () => { if (await plenty()) for (const s of specs) for (const f of [...stageFiles(s), ...await this.r.library.files(kindsOf(woodOf(s)))]) { if (id !== this.nearing) return; await fetchAhead(f); } })().catch(() => { if (id === this.nearing) this.nearing = ''; });
  }
  /** the car in the garage, with or without a stage outside; false while there is no car yet */
  private atlas?: Atlas | null; private noMap(e: unknown) { this.atlas?.drop(); this.atlas = null; console.warn('Cannot show the map', e); }
  garage(scene: SceneFrame): boolean {
    if (!this.car.model || !this.hall.ready) return false; const r = this.r, c = scene.camera;
    for (const g of this.guests) g.hide(); this.van?.hide();
    if (table.page && this.atlas !== null) {
      if (this.atlas === undefined && typeof r.g.gl.getParameter(r.g.gl.VERSION) !== 'string') this.atlas = null; // the list alone, on the test bench
      else try {
        if (!this.atlas) { this.atlas = new Atlas(r); void this.atlas.build(this.settings?.quality === 'low').catch(e => this.noMap(e)); }
        if (this.car.where.on) this.car.update({ ...scene, car: null });
        if (this.atlas.show(table.page, scene.dt)) {
          if (scene.dt > 0) this.stats.fps += (1 / scene.dt - this.stats.fps) * 0.05;
          return true;
        }
      } catch (e) { this.noMap(e); }
    }
    this.hall.show(scene, this.settings?.quality === 'low', () => this.car.asNew(() => { r.view.basis([...c.pos], [...c.right], [...c.up], [...c.back]); r.view.fov = c.fov; r.view.near = c.near; if (c.cut) r.reset = true; this.car.rain = 0;
      this.hall.park(scene, this.settings?.quality === 'low');
      const fire = scene.shed?.red && this.fx.inShed(scene);
      if (fire) r.veils.push(fire);
      try { r.render(scene.dt); } finally { if (fire) r.veils.pop(); }
    })); this.last = scene; this.inside = true;
    if (scene.dt > 0) this.stats.fps += (1 / scene.dt - this.stats.fps) * 0.05; return true;
  }
  get standing() { return this.car.model?.id ?? null; }
  private inside = false;
  /** the car on the road, when it is another than the one chosen for the next start; null = the chosen one */
  drive(id: Settings['car'] | null, shelf = false, race?: Livery) { this.race = race; this.driven = id; this.shelf = shelf; if (this.settings) this.apply(this.settings); }
  private race?: Livery; private driven: Settings['car'] | null = null; private shelf = false;
  private wanted: Settings['car'] = 'vesper';
  /** The helmet under the sheet must not suddenly grow antlers. */
  private get reader() { return this.wanted === 'piggyback' ? mateOf(this.shelf ? undefined : this.settings?.coDriver) : undefined; }
  async load(stage: StageData, ground: Ground, progress: (done: number, label: string) => void) {
    if (stage.once) stage = { ...stage, road: stage.once }; // however often it is driven, a circuit is built once
    const turn = this.turn, r = this.r, wanted = () => { if (turn !== this.turn) throw new Overtaken(stage.spec.id); };
    for (const x of this.extras) { for (const v of x.veils ?? []) r.veils.splice(r.veils.indexOf(v) >>> 0, 1); x.unload(); } this.extras.length = 0;
    const place = stage.spec.place, wood = woodOf(stage.spec); this.plant(wood); if (wood !== this.road) { this.before = this.road; this.road = wood; } // nothing of the stage before is drawn any more; and even if this one is given up, it may still be at work with its plants
    // While the ground is painted, the helpers can already round the corners of the houses.
    if (place === 'medina' && !this.made.has(place)) this.made.set(place, lateLook(place)!.extras!(r));
    const city = this.made.get(place)?.find(x => x instanceof City);
    if (city) this.extras.push(city);
    await Promise.all([r.load(stage, room.small ? 1024 : 2048, d => progress(d * 0.7, 'Painting the hills')), city?.load(stage, ground), stage.props.some(p => p.type === 'crowd') && crowdClothes(place)]); wanted(); r.flora!.reach = this.rich.flora;
    progress(0.72, 'Growing the grass'); await this.cover.load(stage); wanted(); r.things.push(this.cover);
    await this.props.load(stage, ground, d => progress(0.74 + d * 0.14, 'Setting out the stage')); wanted(); this.loose.load(stage, ground, this.props.site); r.things.push(this.props, this.loose);
    await this.animals.load(stage, ground).then(() => r.things.push(this.animals), e => { wanted(); console.warn('No animals today', e); }); wanted();
    this.extras.length = 0;
    if (stage.spec.arena) this.extras.push(new RingView(r, this.props.site!.atlas, this.loose.wares));
    else if (stage.spec.hill === 'cheese') this.extras.push(new Cheeses(r, this.props.site, this.car));
    else { if (!this.made.has(place)) this.made.set(place, lateLook(place)?.extras?.(r) ?? []); this.extras.push(...this.made.get(place)!); }
    if (stage.spec.hill) this.extras.push(new HillPosts(r, () => this.settings?.units === 'mph'));
    for (const x of [...this.extras]) { if (x !== city) await x.load(stage, ground); wanted(); if (x.draw) r.things.push(x as Drawable); r.veils.push(...x.veils ?? []); } r.veils.sort((a, b) => a.order - b.order);
    this.fx.own = stage.spec.practice ? cannon(ground.height(CANNON.x, CANNON.z)) : this.extras.find(x => x.air)?.air ?? null; await this.fx.load(stage, ground); this.joined.attach(); this.stands = c => { c.stage(stage.spec.place, stage.road.length); c.ground = ground; c.reset(); }; this.stands(this.car); for (const g of this.guests) { g.attach(); this.stands(g.car); } forget(stageFiles(stage.spec)); await r.g.finishPrograms(d => progress(0.9 + d * 0.1, 'Lighting the scene')); wanted();
  }
  /** what only this place has, and what every place seen so far keeps for the next time */ private readonly extras: Extra[] = []; private readonly made = new Map<PlaceId, Extra[]>();
  private rich = RICHNESS.high; private pace: Pace | null = null; private backlog: Backlog | null = null; private paceId = ''; private settings: Settings | null = null;
  apply(settings: Settings) {
    const r = this.r, rich = this.rich = RICHNESS[settings.quality] ?? RICHNESS.high; this.settings = settings; r.motionBlur = settings.motionBlur; r.grain = settings.grain; r.rayTracing = settings.rayTracing && rich.trace; r.reflScale = rich.mirror; this.cover.reach = rich.cover; if (r.flora) r.flora.reach = rich.flora;
    this.resize(this.width, this.height); this.wanted = this.driven ?? settings.car; if (settings.cars[this.wanted]?.body === 'dafter') this.wanted = 'dafter'; /* the finished van of the career */ this.car.look(id => this.race && id === this.driven ? this.race : liveryOf(settings, id), settings.metal, this.wanted, mateOf(settings.coDriver)); if (this.car.model) this.car.choose(this.wanted, this.reader).catch(e => console.warn('This car could not be loaded', e));
  }
  /** a sharpness chosen by hand stays; 0 means we find it ourselves */
  private choose() {
    const s = this.settings; if (!s) return; if (s.renderScale) { this.pace = null; this.scale = s.renderScale; return; }
    const id = `${this.width}x${this.height}:${s.quality}:${this.r.rayTracing ? 1 : 0}:2`; /* 2: what was found while a quick screen still cost sharpness no longer counts */ if (this.pace && id === this.paceId) return; this.paceId = id; this.pace = new Pace(remembered(id) ?? firstScale(this.width, this.height)); this.scale = this.pace.scale;
  }
  settled() { return this.r.g.done(); }
  /** the page is running but nothing is drawn: a good moment to see how fast the screen itself is. `loading`: nor is anything for a while, and then it is another scene */
  idle(loading = false) { this.pace?.watch(performance.now()); if (loading) this.pace?.leave(); }
  carReady(whole = false) { return this.car.ready(whole); }
  /** the other player's car, and on a circuit the whole field; made when they are first wanted */ private guests: Guest[];
  /** what every car has to know about the stage */ private stands: ((c: Car) => void) | null = null;
  /** the one next to the camera: the ground can only darken under one of them */ private get close(): Guest { return this.visible && !this.company ? this.van! : this.guests[this.nearest]!; } private nearest = 0;
  rival(look: Pick<RivalFrame, 'id' | 'livery' | 'metal' | 'mate'> | null) { for (const g of this.guests.slice(1)) void g.load(null); return this.guests[0]!.load(look); }
  async rivals(looks: readonly Pick<RivalFrame, 'id' | 'livery' | 'metal'>[]) {
    while (this.guests.length < looks.length) { const g = new Guest(this.r, this.car); g.attach(); this.stands?.(g.car); this.guests.push(g); }
    for (const [i, g] of this.guests.entries()) await g.load(looks[i] ?? null).catch(e => console.warn('One of the field stays at home', e));
    const there = looks.map((_, i) => this.guests[i]!.here); this.guests.sort((a, b) => Number(b.here) - Number(a.here)); return there; // whoever came moves up: those who race have no gaps between them either
  }
  // A parked vehicle can share the model machinery without taking a slot on the starting grid.
  private van: Guest | null = null; private visible = false;
  async park(look: Pick<RivalFrame, 'id' | 'livery' | 'metal'> | null) {
    this.visible = false;
    if (!look) { await this.van?.load(null); return; }
    const g = this.van ??= new Guest(this.r, this.car);
    g.attach(); this.stands?.(g.car); await g.load({ id: look.id, livery: look.livery, metal: look.metal });
  }
  get company() { return this.guests[0]!.here; }
  private fetching: Promise<void> | null = null;
  fetchCars() { paintPrograms(this.r.g); this.fetching ??= (async () => { for (const id of GARAGE) await CarModel.fetch(id); })().catch(() => { this.fetching = null; }); /* no line: they come when they are chosen */ }
  resetCar(again = false) { this.car.reset(); this.fx.reset(); if (again) this.loose.reset(); }
  shut(it: boolean) { this.loose.close(it); }
  get thuds(): readonly Thud[] { return this.loose.thuds; }
  /** the wooden horse behind the tractor has come down hard */ private clonk() { const load = this.car.towed; if (load && load.knock > 1.6) { const w = load.wheels[0]; this.loose.thud('dropwood', load.knock * 1.5, w.px, w.py, w.pz); } }
  get heard() { let loud = 0; for (const x of this.extras) loud = Math.max(loud, x.loud ?? 0); return loud; }
  resize(width: number, height: number) { if (!width || !height) return; this.width = width; this.height = height; this.choose(); if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; } this.r.resize(width, height, this.scale); this.stats.scale = this.scale; }
  frame(scene: SceneFrame) {
    const r = this.r, c = scene.camera; if (!r.terrain) return; this.last = scene; this.inside = false;
    if (this.pace) { this.backlog ??= new Backlog(r.g.gl); const p = this.pace, looked = p.looking, other = p.frame(performance.now(), this.backlog.waiting(), c.mode === 'menu' || scene.dt === 0); if (other) { this.scale = p.scale; r.resize(this.width, this.height, this.scale); this.stats.scale = this.scale; } if ((other || looked) && !p.looking) remember(this.paceId, this.scale); }
    r.view.basis([...c.pos], [...c.right], [...c.up], [...c.back]); r.view.fov = c.fov; r.view.near = c.near; if (c.cut) r.reset = true;
    r.lens = scene.lens; r.stops = scene.exposure; r.film = scene.filter as typeof r.film;
    r.behind = scene.car && c.mode === 'cockpit' ? scene.car : null; r.probeAt = scene.car ? [scene.car.pos[0], scene.car.pos[1] + 0.9, scene.car.pos[2]] : null; this.car.rain = r.air.rain; this.car.update(scene); let by = scene.rival, least = 1e18; for (let i = 0; i < this.guests.length; i++) { const o = i ? scene.others?.[i - 1] : scene.rival; this.guests[i]!.update(scene, o ?? null); if (!o) continue; const far = (o.car.pos[0] - c.pos[0]) ** 2 + (o.car.pos[2] - c.pos[2]) ** 2; if (far < least) { least = far; by = o; this.nearest = i; } }
    if (this.visible || scene.parked) { this.van?.update(scene, scene.parked ?? null); this.visible = !!scene.parked && !!this.van?.here; }
    this.props.tall = Math.max(roomOver(this.car.model?.id), roomOver(by?.id)); this.props.update(scene.dt, r.time, scene.car, scene.horn || !!scene.salute || !!scene.cheering, by, scene.events, scene.cheese); this.animals.update(scene.dt, r.time, scene.car, scene.horn, by); this.loose.update(scene, this.car.model?.id, r.time + scene.dt); this.clonk(); for (const a of this.animals.all) if (a.shut) { a.shut = false; this.loose.thud('board', 16, a.x, a.y + 0.3, a.z); } for (const x of this.extras) x.update?.(scene, r.time); if (this.car.model) { this.fx.car = CAR_SPEC[this.car.model.id]; this.fx.noPipes = this.car.model.shell?.engine === 'hum'; this.fx.single = !!scene.bare?.includes('twin'); } this.fx.towed = this.car.towed; this.fx.guestTowed = this.guests[0]!.car.towed; this.fx.update(scene); r.render(scene.dt); if (this.pace) this.backlog!.mark();
    if (scene.dt > 0) this.stats.fps += (1 / scene.dt - this.stats.fps) * 0.05;
  }
  /** the browser empties the canvas after showing it, so the picture is drawn once more before it is kept */
  snapshot(): Promise<Blob | null> { if (this.last) { const again = { ...this.last, dt: 0, events: [] }; if (this.inside) this.garage(again); else this.frame(again); } return new Promise(done => shownOn(this.canvas).toBlob(done, 'image/png')); }
  private last: SceneFrame | null = null;
}
