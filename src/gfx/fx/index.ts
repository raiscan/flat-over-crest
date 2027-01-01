/**
 * Everything the car throws up and everything that falls from the sky: dust, grit, mud, water, snow, rain, sparks, tyre marks.
 * See NOTES.txt in this folder for what the rest of the renderer has to call.
 */
import { CHEESES, GAP, HEDGE, RACK } from '../../shared/cheese.ts';
import { PAN, SPIT, STEAM as FULL, WHISTLE } from '../../shared/bikes.ts';
import { pedalState, seam, width } from '../../shared/secondwind.ts';
import { AGAIN } from '../../shared/dressed.ts';
import { CAR_SPEC, DRAGSTERS, Hit, Surface, type CarPose, type CarSpec, type Ground, type GroundHit, type RivalFrame, type SceneFrame, type SimEvent, type StageData, type Vec3, type VehicleState } from '../../contracts.ts';
import { height as muzzleHeight } from '../../shared/fishtank.ts';
import { MONSTERS, TRAVEL, prizeScale } from '../../shared/monsters.ts';
import { cleats } from '../monsters/wheel.ts';
import { bodyFor } from '../monsters/rack.ts';
import { isStrip } from '../../shared/strip.ts';
import { paired, Tread } from './tyres.ts';
import { PLACE, type OldPlace } from '../../stage/places.ts';
import { lateLook } from '../place/index.ts';
import { chimney } from '../props/layout.ts';
import { AIRS, type AirLook } from '../places.ts';
import type { Program } from '../gl.ts';
import type { Rear } from '../rear.ts';
import type { Renderer } from '../renderer.ts';
import { Puffs, type PuffSpec } from './puffs.ts';
import { SPECK, Specks } from './specks.ts';
import { Burner } from './burner.ts';
import type { Place } from '../shed/index.ts';
import { Stones } from './stones.ts';
import { AuroraLayer } from './aurora.ts';
import { Lens } from './lens.ts';
import { Tracks } from './tracks.ts';
import type { Tow } from '../tow.ts';
export { AURORA_GLSL } from './aurora.ts';
export { LENS_GLSL } from './lens.ts';
import { Weather } from './weather.ts';
export { TRACK_GLSL } from './tracks.ts';
export { DUST_GLSL } from './puffs.ts';

export interface Effects {
  /** place, look, rain/snow amount from AIRS[look] */
  load(stage: StageData, ground: Ground): Promise<void>;
  /** nothing in the air, no marks */
  reset(): void;
  /** once per frame before r.render: emit from the car and events, move what lives on the CPU, send buffers */
  update(scene: SceneFrame): void;
  /** The burner alone also works indoors, without bringing in the weather. */
  inShed(scene: SceneFrame): Specks | null;
  /** n small bits from something light that has been knocked over (src/gfx/loose.ts), or the dust where it lands; now = the clock of the particles */
  shed(now: number, what: 'straw' | 'litter' | 'wood' | 'snow' | 'dust', x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number): void;
  /** the tyre-mark map: tracks.bind(program) for a shader that includes TRACK_GLSL; set tracks.asDecal = false once the ground reads it */
  readonly tracks: Tracks;
  /** what only this place has in the air */ own: OwnAir | null;
  /** what sits on the camera's glass: lens.active, lens.bind(program) for a last pass that includes LENS_GLSL */
  readonly lens: Lens;
  /** the clouds as a picture, for mirror images (puddles): dust.bind(program) for a shader that includes DUST_GLSL and calls dustMirror(); dust.mirror > 0 lays a rough version over all level ground, for trying out */
  readonly dust: { bind(p: Program): void; behind(rear: Rear): void; mirror: number };
  /** northern lights drawn over the sky; set aurora.strength = 0 if the sky shader calls aurora() itself */
  readonly aurora: AuroraLayer;
  /** the player's car: flames and steam come out of its pipes, its tyres leave tracks as wide as they are */ car: CarSpec; noPipes?: boolean; /** it has one engine where there is room for two, and only the chimneys of that one */ single?: boolean;
  /** The actual moving turbine. Zero is our own, −1 our ghost, then the rest of the field from 1. */
  turbine?: (seat: number) => Place | null | undefined;
  /** what it drags along on a rope, and what the other player's car does */ towed: Load | null; guestTowed: Load | null;
}

type RGB = [number, number, number];
const PAPER: RGB[] = [[.98, .025, .06], [.05, .5, 1], [1, .75, .015], [.055, .85, .41], [1, .91, .7], [1, .08, .52]];
type Load = Tow['marks'];
const bars = new Map(MONSTERS.map(id => [CAR_SPEC[id], { n: cleats[id], beam: TRAVEL[id].beam }]));
/** the fire of these is drawn whole (src/gfx/fire.ts), not in sparks */ const nitro = new Set<CarSpec>(DRAGSTERS.map(id => CAR_SPEC[id]));
bars.set(CAR_SPEC.moonster, { n: cleats.stilts, beam: 0 });
/** whatever stirs up the ground: a car on its wheels, a horse on its rockers */
type Roller = VehicleState | Load;
/** seconds after the foot has come off: flames in step with the bangs of the tractor (src/audio/mixer.ts) */
const BANGS = [0.02, 0.1, 0.21, 0.34, 0.47, 0.63];
/** what the ground of a place looks like once it is in the air */
export interface Palette { clodMist: RGB; dust: RGB; mist: RGB; clod: RGB; water: RGB; tuft: RGB; leaf: RGB; stone: RGB }
const PALETTES: Record<OldPlace, Palette> = {
  glen: { clodMist: [0.30, 0.26, 0.21], dust: [0.40, 0.37, 0.32], mist: [0.44, 0.44, 0.44], clod: [0.11, 0.085, 0.06], water: [0.50, 0.46, 0.40], tuft: [0.16, 0.20, 0.07], leaf: [0.34, 0.20, 0.07], stone: [0.30, 0.29, 0.27] },
  jarvi: { clodMist: [0.50, 0.45, 0.38], dust: [0.68, 0.61, 0.50], mist: [0.60, 0.57, 0.52], clod: [0.36, 0.31, 0.24], water: [0.70, 0.70, 0.68], tuft: [0.30, 0.30, 0.10], leaf: [0.62, 0.48, 0.10], stone: [0.50, 0.46, 0.40] },
  fjell: { clodMist: [0.93, 0.95, 0.98], dust: [0.95, 0.96, 0.98], mist: [0.88, 0.90, 0.95], clod: [0.85, 0.88, 0.93], water: [0.85, 0.88, 0.92], tuft: [0.80, 0.84, 0.90], leaf: [0.85, 0.88, 0.93], stone: [0.85, 0.88, 0.93] },
  col: { clodMist: [0.50, 0.51, 0.53], dust: [0.48, 0.47, 0.45], mist: [0.50, 0.52, 0.55], clod: [0.16, 0.15, 0.14], water: [0.80, 0.82, 0.85], tuft: [0.18, 0.24, 0.08], leaf: [0.40, 0.30, 0.10], stone: [0.30, 0.30, 0.30] },
  terra: { clodMist: [0.50, 0.32, 0.22], dust: [0.66, 0.39, 0.22], mist: [0.60, 0.42, 0.30], clod: [0.36, 0.18, 0.09], water: [0.66, 0.50, 0.40], tuft: [0.42, 0.36, 0.16], leaf: [0.40, 0.36, 0.18], stone: [0.44, 0.27, 0.17] },
};

/** how much of each kind of thing a tyre gets out of a surface (before speed, slip and load) */
const M = { dust: 0, mist: 0, grit: 0, mud: 0, water: 0, snow: 0, tuft: 0 };
function material(surface: number, wet: number) {
  const dry = Math.max(0, 1 - wet * 1.55) ** 2; M.dust = M.mist = M.grit = M.mud = M.water = M.snow = M.tuft = 0;
  switch (surface) {
    case Surface.Gravel: M.dust = dry; M.grit = 0.6; M.mud = wet * 0.5; M.water = wet * 0.45; M.mist = wet * 0.8; break;
    case Surface.LooseGravel: M.dust = dry * 1.2; M.grit = 1; M.mud = wet * 0.4; M.water = wet * 0.4; M.mist = wet * 0.7; break;
    case Surface.Dirt: M.dust = dry * 1.1; M.grit = 0.35; M.mud = wet * 0.8; M.water = wet * 0.4; M.mist = wet * 0.7; break;
    case Surface.Sand: M.dust = dry * 1.4; M.grit = 0.3; M.mud = wet * 0.3; M.water = wet * 0.3; M.mist = wet * 0.5; break;
    case Surface.FirmSand: M.dust = 1.2; M.grit = 0.12; break;
    case Surface.SoftSand: M.dust = 1.9; M.grit = 0.3; break;
    case Surface.Mud: M.mud = 1; M.water = 0.5 + wet * 0.5; M.mist = 0.6; M.grit = 0.15; M.dust = dry * 0.2; break;
    case Surface.Tarmac: M.dust = dry * 0.04; M.grit = 0.02; M.water = wet * 0.9; M.mist = wet; break;
    case Surface.WetTarmac: M.water = 0.25 + 0.75 * wet; M.mist = 1.15 * wet * Math.sqrt(wet); break; // damp in the sun is not a storm
    case Surface.Snow: M.snow = 0.8; break;
    case Surface.DeepSnow: M.snow = 1.4; break;
    case Surface.Ice: M.snow = 0.2; break;
    case Surface.Grass: M.tuft = 1; M.dust = dry * 0.12; M.mud = wet * 0.6; M.water = wet * 0.3; M.mist = wet * 0.3; break;
    case Surface.Forest: M.tuft = 1; M.dust = dry * 0.2; M.mud = wet * 0.4; M.mist = wet * 0.2; break;
    case Surface.Rock: M.dust = dry * 0.1; M.grit = 0.12; M.water = wet * 0.3; break;
    case Surface.Water: M.water = 2; M.mist = 1.2; break;
    case Surface.DeepWater: M.water = 2; M.mist = 2; break;
  }
  return M;
}

/** what the effects lend to whoever has something of his own in the air */
export interface Tools {
  rnd(): number; /** how many to make this frame for a rate per second; each of his 40 slots carries its fraction over */ due(slot: number, rate: number, dt: number, most?: number): number; specks: Specks;
  puff(now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, ground: number, c: RGB, size: number, grow: number, life: number, thick: number, kind?: number, drag?: number, lift?: number): void;
}
/** steam, sparks and splashes that only one place has (Extra.air) */
export interface OwnAir { update(o: Tools, scene: SceneFrame, dt: number, now: number, wind: number): void; /** true: this splash was his, the usual one stays away */ splash?(o: Tools, x: number, z: number, vx: number, vz: number, size: number, now: number): boolean }

class Fx implements Effects {
  turbine?: Effects['turbine'];
  private burners = new Map<Place, Burner>();
  own: OwnAir | null = null; private lent: Tools;
  private puffs: Puffs; private specks: Specks; private weather: Weather; private stones: Stones; readonly tracks: Tracks; readonly lens: Lens; readonly aurora: AuroraLayer; get dust() { return this.puffs; } private hitWater = 0; private hitMud = 0;
  private ring = false;
  private dodge = false;
  private place: OldPlace = 'glen'; private air: AirLook = AIRS.glen_mist; private pal: Palette = PALETTES.glen; private veils = 1; private ground: Ground | null = null; /** a drag strip: swept clean, so no dust, and everybody's tyres smoke when they spin, not only a truck's */ private rubber = false;
  private seed = 0x2f6e2b1; private owe = new Float32Array(296 + 3 * 64 + 3); /** where in there the car being worked on keeps its fractions: ours, the other one, our load, theirs; after them what a place has of its own (`lent`) */ private desk = 0; private hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  private finish: StageData['props'][number] | undefined;
  private ringAt = -1; private reel = -1; private trail: [number, number, number] = [0, 0, 0]; private spec: PuffSpec = { size: 0.4, grow: 3, life: 7, drag: 1.6, lift: 0.2, thick: 1.5, r: 0.5, g: 0.5, b: 0.5, kind: 0 };
  /** tops of the chimneys where somebody has the stove on */ private chimneys: Vec3[] = [];
  /** switches for looking at one thing at a time */
  readonly show = { wheels: true, weather: true };
  noPipes = false; single = false; private half: CarSpec['pipes'] = []; private halfOf: CarSpec | null = null; car: CarSpec = CAR_SPEC.vesper; towed: Load | null = null; guestTowed: Load | null = null; /** when the foot came off, and how many of the bangs are over */ private readonly lifts: Record<number, { was: number; at: number; done: number }> = {};
  /** the wheel being worked on, for throwN */
  private k = { dt: 0, now: 0, px: 0, py: 0, pz: 0, vx: 0, vz: 0, tx: 0, tz: 0, slip: 0, speed: 0 }; private spot: [number, number] = [0, 0]; private view: SceneFrame['camera'] | null = null;

  constructor(private r: Renderer) { this.puffs = new Puffs(r); this.specks = new Specks(r); this.weather = new Weather(r); this.stones = new Stones(r); this.tracks = new Tracks(r); this.lens = new Lens(r); this.aurora = new AuroraLayer(r); this.lent = { rnd: () => this.rnd(), due: (slot, ...a) => this.due(256 - this.desk + slot, ...a), puff: (...a) => this.puff(...a), specks: this.specks }; }

  async load(stage: StageData, ground: Ground) {
    this.ring = !!stage.spec.arena;
    this.dodge = stage.spec.arena === 'survive';
    this.tracks.stage(stage.spec.hill ? stage.spec.length : 0); this.rubber = isStrip(stage.spec);
    this.finish = stage.spec.place === 'medina' ? stage.props.find(p => p.type === 'finish') : undefined;
    this.place = PLACE[stage.spec.place].like; this.air = AIRS[stage.spec.look]; this.pal = lateLook(stage.spec.place)?.palette ?? PALETTES[this.place]; this.veils = lateLook(stage.spec.place)?.veils ?? 1; this.ground = ground;
    this.weather.rain = this.air.rain; this.weather.snow = this.air.snow; this.weather.motes = ({ jarvi_evening: 0.7, jarvi_day: 0.3, terra_low: 0.45, terra_noon: 0.2, glen_break: 0.35 } as Record<string, number>)[stage.spec.look] ?? this.air.motes ?? 0;
    const usual: Vec3[] = this.place === 'terra' || this.place === 'col' && stage.spec.look !== 'col_storm' ? [] : stage.props.filter(p => p.type === 'cabin' || p.type === 'barn' && this.place !== 'glen').slice(0, 8).map(p => chimney(p, ground));
    this.chimneys = (lateLook(stage.spec.place)?.chimneys?.(stage.props, usual, ground) ?? usual).slice(0, 16);
    await this.puffs.load();
    for (const v of [this.aurora, this.tracks, this.puffs, this.specks, this.weather, this.lens]) if (!this.r.veils.includes(v)) this.r.veils.push(v);
    this.r.veils.sort((a, b) => a.order - b.order);
    if (!this.r.things.includes(this.stones)) this.r.things.push(this.stones); // the renderer empties its list on every load
    this.reset();
  }
  reset() { this.burners.clear(); this.ringAt = -1; this.puffs.pool.clear(); this.specks.pool.clear(); this.stones.pool.clear(); this.tracks.clear(); this.lens.reset(); this.owe.fill(0); }

  /** 0..1, the same on every machine for the same sequence of calls */
  private rnd() { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; return (s >>> 0) / 4294967296; }
  private sym() { return this.rnd() * 2 - 1; }
  /** how many to make this frame for a rate per second, carrying the fraction over */
  private due(slot: number, rate: number, dt: number, most = 40) { const at = slot + this.desk, v = this.owe[at] + rate * dt, n = Math.min(most, Math.floor(v)); this.owe[at] = Math.min(v - n, 1); return n; }

  update(scene: SceneFrame) {
    const dt = scene.dt, now = this.r.time + dt, car = scene.car, other = scene.rival?.ghost ? null : scene.rival ?? null; // a ghost raises no dust and leaves no marks
    // jumped about in the replay: what hung in the air there does not hang in the air here
    const reel = scene.reel ? scene.reel.time : -1; if (reel >= 0 && (reel < this.reel - 0.02 || reel > this.reel + 1)) {
      this.burners.clear();
      for (const p of [this.puffs.pool, this.specks.pool, this.stones.pool]) if (p.aliveUntil > now) p.clear();
    }
    this.reel = reel;
    if (dt > 0) {
      if (car && this.show.wheels) { this.wheels(car, dt, now); if (this.towed) this.drag(this.towed, 128, dt, now); this.marks(car, now, other, scene.cheese); }
      const smoke = OILY.get(this.car), pot = BOIL.get(this.car); if (car && smoke) this.oil(car, dt, now, smoke); if (car?.shed && pot) this.boil(car, dt, now, pot);
      if (this.car === CAR_SPEC.secondwind && car && pedalState(car.shed, scene.hill)?.[3]) this.breath(car, dt, now);
      if (car && this.car.up && !this.single && !bars.has(this.car) && !nitro.has(this.car)) this.stacks(car, dt, now); if (car && this.car.soot) this.soot(car, dt, now);
      if (car && scene.fumes && !this.car.electric) this.fumes(car, scene.fumes, dt, now);
      for (const e of scene.events) this.event(e, car, now);
      if (car && (this.car === CAR_SPEC.stilts || this.car === CAR_SPEC.moonster)) this.jet(0, car, scene.camera.pos, dt, now, false, this.car === CAR_SPEC.moonster);
      if (scene.ghost?.shed) this.jet(-1, scene.ghost, scene.camera.pos, dt, now, true, scene.ghost.car === 'moonster');
      if (scene.rival) this.guest(scene.rival, scene.camera.pos, dt, now); if (scene.others) for (let i = 0; i < scene.others.length; i++) this.guest(scene.others[i]!, scene.camera.pos, dt, now, 296 + i * 64, i + 2);
      if (this.show.weather) this.fall(scene, dt, now);
      if (scene.salute && this.finish) this.celebrate(now, dt, scene.salute, this.finish);
      this.own?.update(this.lent, scene, dt, now, this.air.wind * 5);
    }
    // which end of the plume is nearer the camera decides the order of drawing
    const mode = scene.camera.mode, near = this.puffs.near; this.specks.cabin = mode === 'cockpit' ? car : null;
    // the lens: open to the weather on the bonnet and the bumper, dry behind the car
    const open = mode === 'bonnet' || mode === 'bumper' ? 0.8 : mode === 'replay' ? 0.4 : 0;
    if (scene.camera.cut) this.lens.cut(); this.lens.hide = !!scene.lens && dt === 0; // a photographer wipes the glass first
    this.lens.update(dt, open, this.air.rain, this.air.snow, car ? Math.abs(car.speed) : 0, this.hitWater, this.hitMud); this.hitWater = this.hitMud = 0;
    // a camera that rides with the car must see the car: what hangs between them is thinned. Replay cameras take it as it is
    if (mode === 'chase' && car?.shed && now - this.ringAt < .4) {
      // The ring takes a fifth of a second to reach the lens. Fade the usual dust screen back in behind it.
      const t = Math.min(1, Math.max(0, (now - this.ringAt - .16) / .24));
      near[0] = .38 + 2.12 * t; near[1] = 1.6 + 5.4 * t;
    } else if (mode === 'replay' || mode === 'menu') { near[0] = 0.2; near[1] = 0.8; } else if (mode === 'chase' || mode === 'far') { near[0] = 2.5; near[1] = 7; } else { near[0] = 1.2; near[1] = 4; }
    if (car) {
      const c = scene.camera.pos, t = this.trail, k = Math.min(1, dt * 1.5); t[0] += (car.pos[0] - t[0]) * k; t[1] += (car.pos[1] - t[1]) * k; t[2] += (car.pos[2] - t[2]) * k;
      this.puffs.reverse = Math.hypot(car.pos[0] - c[0], car.pos[2] - c[2]) > Math.hypot(t[0] - c[0], t[2] - c[2]);
    }
    this.puffs.pool.send(); this.specks.pool.send(); this.stones.pool.send();
  }

  /** the other player's car raises dust like ours, as long as anybody can see it; what it splashes does not reach our lens */
  private guest(o: RivalFrame, eye: Vec3, dt: number, now: number, desk = 64, seat = 1) {
    if (Math.hypot(o.car.pos[0] - eye[0], o.car.pos[2] - eye[2]) > 260) return;
    if (o.id === 'stilts' || o.id === 'moonster') this.jet(seat, o.car, eye, dt, now, o.ghost, o.id === 'moonster');
    if (o.ghost) return;
    const { car, hitWater, hitMud } = this;
    this.desk = desk; this.car = CAR_SPEC[o.id]; if (this.show.wheels) { this.wheels(o.car, dt, now); if (this.guestTowed && desk === 64) this.drag(this.guestTowed, 192, dt, now); }
    if (!this.dodge && this.car.brawn && !bars.has(this.car) && !nitro.has(this.car)) { this.stacks(o.car, dt, now); this.soot(o.car, dt, now); }
    const smoke = OILY.get(this.car), pot = BOIL.get(this.car); if (smoke) this.oil(o.car, dt, now, smoke); if (o.car.shed && pot) this.boil(o.car, dt, now, pot);
    if (this.car === CAR_SPEC.secondwind && o.car.shed?.[3]) this.breath(o.car, dt, now);
    for (const e of o.events) this.event(e, o.car, now, o);
    this.desk = 0; this.car = car; this.hitWater = hitWater; this.hitMud = hitMud;
  }

  /** Fixed points beside the arch. Smoke drifts out over the spectators, only the paper crosses the road. */
  private celebrate(now: number, dt: number, amount: number, line: StageData['props'][number]) {
    const c = Math.cos(line.yaw), s = Math.sin(line.yaw), y = line.y;
    for (let side = -1; side <= 1; side += 2) {
      const tint = PAPER[side < 0 ? 0 : 1];
      for (let i = this.due(this.owe.length - (side < 0 ? 3 : 2), 18 * amount, dt); i > 0; i--) {
        const d = side * (7.95 + this.sym() * .45), u = this.sym() * 1.2;
        this.puff(now - dt * this.rnd(), line.x + c * d + s * u, y + 1.3, line.z - s * d + c * u, c * side * 2, 5 + 4 * this.rnd(), -s * side * 2, y, tint, .8, 2, 3.1, 3.1, 0, .92, 1);
      }
    }
    for (let i = this.due(this.owe.length - 1, 770 * amount, dt, 85); i > 0; i--) {
      const d = 10 * this.sym(), u = 18 * this.sym(), col = PAPER[Math.floor(this.rnd() * PAPER.length)];
      this.specks.add(now - dt * this.rnd(), SPECK.Flake, line.x + c * d + s * u, y + 3.1 + this.rnd() * 3.7, line.z - s * d + c * u,
        this.sym() * 4, this.sym() * 3, this.sym() * 4, y, .067 + this.rnd() * .058, 3.6, 1.3, .55, 0, 1, col[0], col[1], col[2], this.rnd());
    }
  }

  private puff(now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, ground: number, c: RGB, size: number, grow: number, life: number, thick: number, kind = 0, drag = 1.6, lift = 0.2) {
    const s = this.spec, v = 0.92 + 0.16 * this.rnd(); s.size = size; s.grow = grow; s.life = life; s.thick = thick; s.kind = kind; s.drag = drag; s.lift = lift; s.r = c[0] * v; s.g = c[1] * v; s.b = c[2] * v;
    // On the watered sand the plumes are a long way apart. Soften each one with two lighter curls.
    if (this.ring && !kind && size >= .22 && grow > 1.1) {
      s.thick *= .34;
      const d = size * .52;
      this.puffs.add(now, x + d, y, z - d, vx, vy, vz, ground, s, this.rnd());
      this.puffs.add(now, x - d, y + d, z, vx, vy, vz, ground, s, this.rnd());
    }
    this.puffs.add(now, x, y, z, vx, vy, vz, ground, s, this.rnd());
  }

  // ------------------------------------------------------------------------------------------------ from the wheels
  private tread = new Tread();
  private wheels(car: Roller, dt: number, now: number) {
    const q = car.quat, qx = q[0], qy = q[1], qz = q[2], qw = q[3], pal = this.pal;
    // the car's own axes in the world
    const fx = -2 * (qx * qz + qw * qy), fy = -2 * (qy * qz - qw * qx), fz = -(1 - 2 * (qx * qx + qy * qy));
    const rx = 1 - 2 * (qy * qy + qz * qz), ry = 2 * (qx * qy + qw * qz), rz = 2 * (qx * qz - qw * qy);
    const vx = car.vel[0], vy = car.vel[1], vz = car.vel[2], speed = Math.hypot(vx, vy, vz), k = this.k; k.dt = dt; k.now = now; k.vx = vx; k.vz = vz; k.speed = speed;
    const lug = this.car.shed ? bars.get(this.car) : undefined;
    const { brawn = 0 } = this.car, big = 1 + 0.7 * brawn, single = this.car === CAR_SPEC.piggyback ? this.tread.under(car.wheels) : null;
    for (let i = 0; i < (single ? 1 : car.wheels.length); i++) {
      const w = single ?? car.wheels[i], shared = !single && (this.car.shed || this.car.bike) && paired(car.wheels, i); if (!w.contact || shared && (i & 1)) continue;
      const rear = !!single || i >= 2, slip = Math.hypot(w.slipLong, w.slipLat), load = Math.max(0, Math.min(2.5, (shared ? w.load + car.wheels[i + 1].load : w.load) / 3300));
      if (speed < 0.5 && slip < 0.5) continue;
      const wet = Math.max(w.wet, this.air.wet * 0.9), puddle = Math.max(0, Math.min(1, (w.wet - 0.75) * 4)), m = material(w.surface, Math.min(1, wet));
      // what the tread flings: backwards when it spins, sideways when it slides
      const tx = -fx * w.slipLong + rx * w.slipLat, ty = -fy * w.slipLong + ry * w.slipLat, tz = -fz * w.slipLong + rz * w.slipLat;
      const px = w.px, py = w.py, pz = w.pz, late = Math.min(1, speed / 6) * (rear ? 0.55 : 0.2) / Math.max(speed, 1), bx = px - vx * late, bz = pz - vz * late, /* clouds form a little behind the tyre: one sees it stand on the road */ work = (speed * 0.035 + slip * 0.16) * load, o = i * 8; k.px = px; k.py = py; k.pz = pz; k.tx = tx; k.tz = tz; k.slip = slip;
      // A knobbly tyre fans sand and clods out over the drop. The taller the bank the further they can fall.
      if (this.tracks.fixed && rear && w.slipLong > .05) {
        const sand = w.surface === Surface.FirmSand || w.surface === Surface.SoftSand;
        const colour = sand ? pal.dust : m.tuft ? pal.tuft : pal.clod;
        const dig = Math.min(1.5, (sand ? 1 : .65) * Math.min(1, speed * .2 + slip * .4) * (.52 + .18 * slip));
        for (let n = this.due(o + 7, dig * 540, dt, 48); n > 0; n--) {
          const a = this.rnd() * dt, back = 2 + this.rnd() * (5 + dig * 3), side = this.sym() * back * .32, high = this.rnd(), light = .46 + this.rnd() * .85;
          this.specks.add(now - a, SPECK.Clod, px - vx * a + this.sym() * .07, py + .085, pz - vz * a + this.sym() * .07,
            -fx * back + rx * side, high * (2.6 + dig) - fy * back * .29, -fz * back + rz * side, py - Math.max(0, fy * 5),
            (sand ? .008 : .014) * (.6 + this.rnd()), .52 + high * .55, .54, 1, .47, .95, colour[0] * light, colour[1] * light, colour[2] * light, this.rnd());
        }
      }
      // What sticks to a bar leaves as it turns up the back of the tyre. On the walking beam both tyres throw it.
      if (lug && 'rpm' in car && m.mud + m.grit + m.snow + m.dust > .18) {
        const t = car.wheels[i], speed = t.spinRate * this.car.radius, dir = Math.sign(speed), rate = lug.n / (2 * Math.PI);
        const at = (t.spin + Math.PI - .79 * dir) * rate, went = Math.abs(Math.floor(at) - Math.floor(at - t.spinRate * dt * rate));
        const count = Math.min(2, went), beam = rear ? lug.beam : 0;
        for (let j = 0; j < (beam ? 2 : 1); j++) for (let n = 0; n < count; n++) {
          const a = (n + this.rnd()) * dt / count, side = this.sym() * this.car.tyre * .86, lift = .25 + .28 * this.rnd();
          const s = Math.sin(t.steer), c = Math.cos(t.steer), back = .72 * this.car.radius * dir, reach = (j ? beam : -beam) - back * c;
          const offset = side * c + back * s, colour = m.snow ? SNOW : pal.clod, mist = Math.min(1, m.mud + m.snow);
          const x = px - vx * a + fx * reach + rx * offset, y = py + this.car.radius * .295, z = pz - vz * a + fz * reach + rz * offset;
          const throwX = vx * .49 - (fx * c - rx * s) * speed * .58, throwZ = vz * .49 - (fz * c - rz * s) * speed * .58;
          const size = (.021 + .026 * this.rnd()) * (.67 + mist * .93), up = Math.min(9, .66 + Math.abs(speed) * lift);
          this.specks.add(now - a, SPECK.Clod, x, y, z, throwX + rx * side * 5, up, throwZ + rz * side * 5, py, size,
            .8 + this.rnd(), .67, 1, .33, 1, colour[0], colour[1], colour[2], this.rnd());
          if (m.dust > .24 && !n) this.puff(now - a, x, y, z, throwX, up * .45, throwZ, py, pal.dust, .087, .42, .39, .43, 0, 2, -.24);
        }
      }
      // ---- dust: a tight jet at the tyre, then billows that hang
      if (this.dodge && brawn && rear && speed < .5 && slip >= 3) {
        // Two fans of sand stay down by the rear wheels. See the next truck through them.
        for (let n = this.due(o, 3.5 * slip, dt, 6); n > 0; n--) {
          const side = this.sym() * 4, a = this.rnd() * dt;
          this.puff(now - a, px + rx * side * .07, py + .075, pz + rz * side * .07,
            tx * .84 + rx * side, .37 + .83 * this.rnd(), tz * .84 + rz * side, py,
            pal.dust, .18 + .07 * this.rnd(), .65 + .27 * this.rnd(), 1.05 + .62 * this.rnd(), .42 + .32 * this.rnd(), 0, 1.7, -.32);
        }
      } else if (m.dust > 0.02 && !(this.rubber && w.surface === Surface.Tarmac)) {
        // Water the sand before the show. A spinning wheel can still dig through to the dry stuff.
        const damp = this.ring && (this.dodge || !(slip > 9 && speed < 3));
        const k = m.dust * (rear ? 1 : 0.55) * (damp ? .21 : 1);
        for (let n = this.due(o, k * (speed * 0.9 + slip * 4.5) * Math.min(1, load + 0.3), dt, 6); n > 0; n--) {
          const up = (0.7 + 1.6 * this.rnd() + slip * 0.12) * (damp ? .32 : 1), life = (6 + 4 * this.rnd()) * (damp ? .13 : 1), a = this.rnd() * dt;
          this.puff(now - a, bx - vx * a + this.sym() * 0.2, py + 0.15, bz - vz * a + this.sym() * 0.2, vx * 0.42 + tx * 0.35 + this.sym() * 1.1, up, vz * 0.42 + tz * 0.35 + this.sym() * 1.1, py, pal.dust,
            (0.34 + 0.24 * this.rnd()) * big, (3.0 + 2.6 * this.rnd()) * big, life, Math.min(3.2, (0.9 + work * 1.3) * k), 0, 1.5, 0.32);
        }
        for (let n = this.due(o + 1, k * (slip * 9 + speed * 0.5), dt, 5); n > 0; n--) {
          const a = this.rnd() * dt;
          this.puff(now - a, bx - vx * a, py + 0.08, bz - vz * a, vx * 0.25 + tx * 0.8 + this.sym() * 0.8, (0.5 + this.rnd() * 1.5 + slip * 0.1) * (damp ? .37 : 1), vz * 0.25 + tz * 0.8 + this.sym() * 0.8, py, pal.dust,
            (0.22 + 0.14 * this.rnd()) * big, (1.5 + 1.0 * this.rnd()) * big, (1.1 + 1.0 * this.rnd()) * (damp ? .53 : 1), Math.min(2.6, 0.8 + work * 0.7) * (damp ? .36 : 1), 0, 2.2, 0.3);
        }
      }
      const hard = w.surface === Surface.Tarmac || w.surface === Surface.WetTarmac;
      // ---- two thousand horses on dry tar: the tyres smoke. On the drag strip a hundred will do
      const burn = !hard || wet >= .4 || this.ring ? 0 : brawn ? 26 * brawn * Math.max(0, slip - .7) : this.rubber && !lug ? Math.min(44, 5 * Math.max(0, slip - 1.4)) : 0, wide = brawn ? 1 : .68;
      if (burn) for (let n = this.due(60 + i, burn, dt, 4); n > 0; n--) {
        const a = this.rnd() * dt;
        this.puff(now - a, px - vx * a + this.sym() * 0.2, py + 0.15, pz - vz * a + this.sym() * 0.2, vx * 0.4 + tx * 0.5 + this.sym() * 0.9, 0.7 + this.rnd(), vz * 0.4 + tz * 0.5 + this.sym() * 0.9, py, WHITE, (0.5 + 0.3 * this.rnd()) * wide, (3.4 + 2 * this.rnd()) * wide, 1.6 + 1.6 * this.rnd(), 0.75, 0, 1.6, 0.5);
      }
      // ---- fine wet haze behind the car
      if (m.mist > 0.02) {
        for (let n = this.due(o + 2, m.mist * (speed * 0.7 + slip * 1.5) * (rear ? 1 : 0.6), dt, 4); n > 0; n--) {
          // off tarmac the spray is fine, low and soon gone; off mud and gravel it is heavier and hangs
          const a = this.rnd() * dt, life = hard ? 1.2 + 1.4 * this.rnd() : 0.7 + 0.8 * this.rnd();
          this.puff(now - a, bx - vx * a + this.sym() * 0.15, py + 0.2, bz - vz * a + this.sym() * 0.15, vx * 0.5 + tx * 0.3 + this.sym() * 0.8, hard ? 0.3 + 0.7 * this.rnd() : 0.4 + 0.9 * this.rnd(), vz * 0.5 + tz * 0.3 + this.sym() * 0.8, py, pal.mist,
            0.45 + 0.3 * this.rnd(), hard ? 1.4 + 0.9 * this.rnd() : 1.7 + 1.1 * this.rnd(), life, Math.min(hard ? 0.32 : 0.34, (hard ? 0.06 + work * 0.08 : 0.07 + work * 0.09) * m.mist * (1 + puddle * 2.5)), 0, 1.8, -0.1);
        }
        // the fan of spray straight off the tread: torn, quick, gone in a moment
        for (let n = this.due(36 + i, m.mist * (slip * 7 + speed * 0.9) * load, dt, 5); n > 0; n--) {
          const a = this.rnd() * dt, f = 0.5 + 0.6 * this.rnd();
          this.puff(now - a, px - vx * a, py + 0.1, pz - vz * a, vx * 0.3 + tx * f + this.sym() * 0.9, 1.0 + 2.6 * this.rnd() + slip * 0.15, vz * 0.3 + tz * f + this.sym() * 0.9, py, pal.clodMist,
            0.2 + 0.15 * this.rnd(), 0.9 + 0.7 * this.rnd(), 0.5 + 0.6 * this.rnd(), Math.min(hard ? 0.7 : 1.7, (hard ? 0.2 + work * 0.25 : 0.45 + work * 0.5) * m.mist), 1, 2.0, -1.2);
        }
      }
      // ---- grit, clods and drops: thrown, falling, smeared by the shutter
      if (m.grit > 0.02) {
        this.throwN(o + 3, m.grit * (slip * 10 + speed * 0.7) * load, SPECK.Clod, pal.clod, 0.005, 1.2, 1, 1, 0.5);
        const n0 = this.due(32 + i, m.grit * (slip * 60 + speed * 2.5) * load * big, dt, 24);
        if (n0 > 0 && this.ground) {
          const h = this.ground.sample(px, pz, this.hit), sx = -h.nx / Math.max(h.ny, 0.3), sz = -h.nz / Math.max(h.ny, 0.3), c = pal.stone;
          for (let n = n0; n > 0; n--) {
            const a = this.rnd() * dt, f = 0.3 + 0.7 * this.rnd(), keep = 0.1 + 0.45 * this.rnd(), up = (0.7 + slip * 0.3 + speed * 0.04) * (0.25 + 1.5 * this.rnd() * this.rnd());
            this.stones.add(now - a, px - vx * a + this.sym() * 0.12, py + 0.04, pz - vz * a + this.sym() * 0.12, vx * keep + tx * f + this.sym() * 1.3, up, vz * keep + tz * f + this.sym() * 1.3, h.y, sx, sz,
              0.006 + 0.016 * this.rnd() * this.rnd(), 3.5 + 3 * this.rnd(), 12 + 40 * this.rnd(), Math.min(1, wet), c[0], c[1], c[2], this.rnd());
          }
        }
      }
      if (m.mud > 0.02) this.throwN(o + 4, m.mud * (slip * 22 + speed * 1.6) * load, SPECK.Clod, pal.clod, 0.008, 1.3, 1, 1, 0.4);
      if (m.water > 0.02) this.throwN(o + 5, m.water * (slip * 240 + speed * 45) * load * (1 + puddle * 2), SPECK.Drop, pal.water, 0.0011, 1.6, 1, 1, 1.4, 1, 128);
      if (m.tuft > 0.02) this.throwN(o + 6, m.tuft * (slip * 12 + speed * 0.8) * load, SPECK.Flake, this.rnd() < 0.5 ? pal.tuft : pal.leaf, 0.018, 1.5, 1, 0.6, 2.2);
      if (m.snow > 0.02) {
        for (let n = this.due(o + 7, m.snow * (speed * 1.0 + slip * 5) * (rear ? 1 : 0.6), dt, 6); n > 0; n--) {
          const a = this.rnd() * dt;
          this.puff(now - a, px - vx * a + this.sym() * 0.2, py + 0.15, pz - vz * a + this.sym() * 0.2, vx * 0.45 + tx * 0.4 + this.sym() * 1.2, 0.8 + 1.8 * this.rnd(), vz * 0.45 + tz * 0.4 + this.sym() * 1.2, py, pal.dust,
            0.35 + 0.25 * this.rnd(), 3.0 + 2.2 * this.rnd(), 5 + 4 * this.rnd(), Math.min(4, (1.2 + work * 1.4) * m.snow), this.rnd() < 0.2 ? 1 : 0, 1.5, -0.1);
        }
        this.throwN(o + 3, m.snow * (slip * 14 + speed * 1.2) * load, SPECK.Clod, pal.clod, 0.011, 1.4, 0.55, 0.8, 1.2);
      }
    }
  }

  /** something on a rope: it ploughs, strikes sparks from stone and tarmac, and lands in a cloud */
  private drag(m: Load, desk: number, dt: number, now: number) {
    const was = this.desk, v = m.vel, speed = Math.hypot(v[0], v[2]); this.desk = desk; this.wheels(m, dt, now);
    m.wheels.forEach((w, i) => {
      if (!w.contact) return; const what = material(w.surface, Math.max(w.wet, this.air.wet * 0.9)), stone = w.surface === Surface.Tarmac || w.surface === Surface.WetTarmac || w.surface === Surface.Rock;
      if (this.car === CAR_SPEC.soletrader) {
        // Bare heels smoke on a dry road. Save the sparks for metal.
        if (stone && w.wet < .36 && this.air.wet < .36 && (w.slipLong < 0 || speed < 1)) {
          for (let n = this.due(40 + i, Math.abs(w.slipLong) * 4, dt, 4); n > 0; n--)
            this.puff(now, w.px, w.py + .075, w.pz, .5 * v[0] + this.sym(), .55 + this.rnd(), .5 * v[2] + this.sym(), w.py, STEAM, .095, .78, .64, 1.36, 0, 2, .5);
        }
        return;
      }
      if (stone) for (let n = this.due(40 + i, speed * 2.4, dt, 8); n > 0; n--) this.specks.add(now - this.rnd() * dt, SPECK.Spark, w.px + this.sym() * 0.03, w.py + 0.02, w.pz + this.sym() * 0.03, v[0] * 0.7 + this.sym() * 1.4, 0.4 + 1.8 * this.rnd(), v[2] * 0.7 + this.sym() * 1.4, w.py, 0.005 * (0.5 + this.rnd()), 0.2 + 0.4 * this.rnd(), 1.5, 0.6, 1, 1, 1, 1, 1, this.rnd());
      const k = Math.min(1.6, m.knock / 4); if (k > 0.4) for (let n = 0; n < 5 * k; n++) { const a = this.rnd() * 6.2832, s = (1 + 2 * this.rnd()) * k; this.puff(now, w.px, w.py + 0.12, w.pz, v[0] * 0.4 + Math.cos(a) * s, 0.4 + this.rnd(), v[2] * 0.4 + Math.sin(a) * s, w.py, what.mist > what.dust + what.snow ? this.pal.mist : this.pal.dust, 0.25, 1.5 + this.rnd(), 2 + 2 * this.rnd(), Math.min(2.4, (what.dust + what.snow + what.mist * 0.4) * 1.5 * k), 2, 1.8, 0.1); }
    }); this.desk = was;
  }

  private pan = 0;
  private breath(car: VehicleState, dt: number, now: number) {
    const air = Math.max(0, Math.min(1, car.shed![0])), v = car.vel, p = turn(car.quat, 0, seam(air), .81 + width(air));
    const x = car.pos[0] + p[0], y = car.pos[1] + p[1], z = car.pos[2] + p[2], back = turn(car.quat, 0, 0, 3 + air * 4);
    for (let n = this.due(59, 24 + 43 * air, dt, 5); n > 0; n--) {
      const a = this.rnd() * dt;
      this.puff(now - a, x - v[0] * a, y - v[1] * a, z - v[2] * a, back[0] + this.sym(), back[1] + this.sym(), back[2] + this.sym(), car.pos[1], STEAM, .067, .82, .64 + .32 * this.rnd(), .65 + .81 * air);
    }
  }

  /** White steam from whatever boils or sizzles with the horn. */
  private boil(car: VehicleState, dt: number, now: number, { again, lasts, steady = 0, spots }: Boil) {
    const since = car.shed![0] * again, v = car.vel, on = since < lasts; if (!on && !steady) return;
    const spot = spots[on ? this.pan = (this.pan + 1) % spots.length : 0], p = turn(car.quat, spot[0], spot[1], spot[2]), up = turn(car.quat, 0, 1, 0);
    for (let n = this.due(59, on ? 96 * (1 - .57 * since / lasts) : steady * (.3 + car.throttle), dt, 6); n > 0; n--) {
      const a = this.rnd() * dt, s = 1.5 + 1.3 * this.rnd();
      this.puff(now - a, car.pos[0] + p[0] - v[0] * a, car.pos[1] + p[1], car.pos[2] + p[2] - v[2] * a, v[0] * .74 + up[0] * s + .5 * this.sym(), v[1] * .5 + up[1] * s, v[2] * .74 + up[2] * s + .5 * this.sym(), car.pos[1], STEAM, .085, .95 + .6 * this.rnd(), 1 + .8 * this.rnd(), 2.9, 0, 2.1, .8);
    }
  }

  /** A thin blue trail, strongest as the little two-stroke gets going. */
  private oil(car: VehicleState, dt: number, now: number, smoke: number) {
    if (car.rpm < 800) return;
    const pipe = this.car.pipes[0], p = turn(car.quat, pipe[0], pipe[1], pipe[2]), v = car.vel;
    const x = car.pos[0] + p[0], y = car.pos[1] + p[1], z = car.pos[2] + p[2], out = turn(car.quat, 0, 0, 1), gas = car.throttle;
    for (let n = this.due(58, 8 + 14 * gas + car.rpm / 900, dt, 4); n > 0; n--) {
      const a = this.rnd() * dt;
      this.puff(now - a, x - v[0] * a, y, z - v[2] * a, v[0] * .34 + 1.9 * out[0], .27 + this.rnd() * .28, v[2] * .34 + 1.9 * out[2], y - .19, OIL,
        .043, .43 + this.rnd() * .44, .94 + this.rnd() * .54, smoke * (.23 + .51 * gas), 0, 1.7, .17);
    }
  }

  private fumes(car: VehicleState, [smoke, steam]: readonly [number, number], dt: number, now: number) {
    const [x, y, z, w] = car.quat, fx = -2 * (x * z + w * y), fz = -(1 - 2 * (x * x + y * y)), [vx, vy, vz] = car.vel, half = this.car.size[2] / 2, at = car.pos;
    for (let n = this.due(56, smoke * (5 + car.rpm / 500), dt, 4); n > 0; n--) { const a = this.rnd() * dt; this.puff(now - a, at[0] - fx * half - vx * a + this.sym() * 0.05, at[1] + 0.3, at[2] - fz * half - vz * a + this.sym() * 0.05, vx * 0.55 - fx * 1.4 + this.sym() * 0.3, vy * 0.2 + 0.25 + 0.3 * this.rnd(), vz * 0.55 - fz * 1.4 + this.sym() * 0.3, at[1], [0.36, 0.41, 0.5], 0.12, 1.5 + this.rnd(), 1.6 + 1.4 * this.rnd(), 0.35 + 1.1 * smoke, 0, 1.6, 0.35); }
    for (let n = this.due(57, steam * 26, dt, 4); n > 0; n--) { const a = this.rnd() * dt; this.puff(now - a, at[0] + fx * (half - 0.25) - vx * a + this.sym() * 0.45, at[1] + 0.85, at[2] + fz * (half - 0.25) - vz * a + this.sym() * 0.45, vx * 0.85 + this.sym() * 0.4, vy * 0.3 + 1.2 + this.rnd(), vz * 0.85 + this.sym() * 0.4, at[1], [0.86, 0.88, 0.9], 0.2, 1.6 + this.rnd(), 1.1 + this.rnd(), 0.25 + 0.75 * steam, 0, 1.4, 0.8); }
  }

  inShed({ car, camera, dt }: SceneFrame) {
    if (!car?.shed?.[2] || !this.turbine?.(0)) return null;
    if (dt > 0) {
      this.jet(0, car, camera.pos, dt, this.r.time + dt);
      this.specks.pool.send();
    }
    this.specks.cabin = null;
    return this.specks;
  }
  private jet(seat: number, car: CarPose, eye: Vec3, dt: number, now: number, faint = false, prize = false) {
    const mount = this.turbine?.(seat);
    if (!mount) return;
    let fire = this.burners.get(mount);
    if (!fire) {
      if (!car.shed?.[2]) return;
      this.burners.set(mount, fire = new Burner(prize ? prizeScale : 1));
    }
    const tail = fire.draw(this.specks, car, mount, eye, now, dt, faint, this.lent.rnd, !!this.air.stars || !!this.air.aurora);
    if (tail) this.puff(now, tail.x, tail.y, tail.z, tail.vx, tail.vy, tail.vz, tail.y - 3, GREY, .32, .83, .47, .37, 0, 3, .4);
  }

  private get pipes() {
    const { car } = this; if (!this.single || this.desk) return car.pipes;
    if (this.halfOf !== car) { this.halfOf = car; this.half = car.pipes.length > 2 ? car.pipes.slice(2) : car.pipes.slice(0, 1); } return this.half;
  }
  /** two pipes that point at the sky: small flames as long as it bellows, and one with every bang when the foot comes off */
  private stacks(car: VehicleState, dt: number, now: number) {
    const l = this.lifts[this.desk] ??= { was: 0, at: -9, done: 9 }, open = car.throttle, revs = car.rpm / this.car.limit; if (l.was > 0.61 && open < 0.29 && revs > 0.4) { l.at = now; l.done = 0; } if (open > 0.61 || open < 0.29) l.was = open; if (now < l.at) l.done = 9;
    while (l.done < BANGS.length && now >= l.at + BANGS[l.done]!) { this.flare(car, now, 1.15 - l.done * 0.12, 9, l.done % this.car.pipes.length); l.done++; }
    if (open > 0.7 && revs > 0.7) for (let n = this.due(47, 30 * (revs - 0.55), dt, 2); n > 0; n--) this.flare(car, now, 0.42 + 0.3 * this.rnd(), 4, Math.floor(this.rnd() * this.car.pipes.length));
  }

  /** what an old diesel says to a heavy foot before its turbochargers have an answer */
  private soot(car: VehicleState, dt: number, now: number) {
    const { pipes } = this, { brawn = 0 } = this.car, { quat: q, pos: p, vel: v } = car, hard = car.throttle * (1.15 - car.boost + 0.5 * Math.max(0, brawn - 1)); // the Dafter never quite clears
    for (let n = this.due(58, 4 + 60 * hard * (1 + 0.5 * brawn), dt, 6); n > 0; n--) {
      const ex = pipes[Math.floor(this.rnd() * pipes.length)]!, at = turn(q, ex[0], ex[1], ex[2]), a = this.rnd() * dt, k = 0.3 + 0.7 * Math.min(1, hard);
      this.puff(now - a, p[0] + at[0] - v[0] * a, p[1] + at[1] - v[1] * a, p[2] + at[2] - v[2] * a, v[0] * 0.75 + this.sym() * 0.5, v[1] * 0.5 + 2.4 * k + this.rnd(), v[2] * 0.75 + this.sym() * 0.5, p[1], SOOT, 0.16, 1.7 + this.rnd(), 0.9 + 0.8 * this.rnd(), 1.1 * k, 1, 1.5, 0.7);
    }
  }

  /** flames out of the tail pipes. k: how fierce; only: just this pipe */
  private flare(car: VehicleState, now: number, k = 1, tongues = 8, only = -1) {
    const q = car.quat, cv = car.vel, up = this.car.up;
    this.pipes.forEach((ex, n) => {
      if (only >= 0 && only !== n) return; const at = turn(q, ex[0], ex[1], ex[2]), x = car.pos[0] + at[0], y = car.pos[1] + at[1], z = car.pos[2] + at[2], out = up ? turn(q, 0, 1, 0) : turn(q, 0, 0, 1), big = (up ? 2 : 1) * k, long = up ? 1.7 : 1;
      // a few tongues of different length: short fat ones at the pipe, thin ones that reach further
      for (let i = 0; i < tongues; i++) { const far = i / Math.max(1, tongues - 1), s = (1 + 6 * far * (0.6 + 0.4 * this.rnd())) * (up ? 1.3 * k : 1); this.specks.add(now, SPECK.Flame, x, y, z, cv[0] + out[0] * s + this.sym() * 0.5, cv[1] + out[1] * s + this.sym() * 0.4 + 0.2, cv[2] + out[2] * s + this.sym() * 0.5, y - 2, (0.055 - 0.03 * far) * (0.8 + 0.5 * this.rnd()) * big, (0.045 + 0.05 * this.rnd()) * long, 3, -0.1, 1.2, 1, 1, 1, 1, this.rnd()); }
    });
  }

  /** bits thrown by the wheel that `this.k` describes */
  private throwN(slot: number, rate: number, kind: number, c: RGB, size: number, spread: number, alpha: number, weight: number, drag: number, smear = 1, most = 32) {
    const k = this.k, dt = k.dt, now = k.now;
    for (let n = this.due(slot, rate, dt, most); n > 0; n--) {
      const a = this.rnd() * dt, f = 0.35 + 0.65 * this.rnd(), keep = 0.15 + 0.5 * this.rnd(), up = (0.8 + k.slip * 0.28 + k.speed * 0.05) * (0.3 + 1.4 * this.rnd() * this.rnd());
      this.specks.add(now - a, kind, k.px - k.vx * a + this.sym() * 0.1, k.py + 0.05, k.pz - k.vz * a + this.sym() * 0.1,
        k.vx * keep + k.tx * f + this.sym() * spread, up, k.vz * keep + k.tz * f + this.sym() * spread, k.py, size * (0.5 + this.rnd()), 0.5 + 1.2 * this.rnd(), drag, weight, smear, alpha, c[0], c[1], c[2], this.rnd());
    }
  }

  private hedge = new Float32Array(RACK + 1);
  /** Send the leaves with the wheel that punched through the hedge. */
  private scatter(slot: number, now: number, x: number, y: number, z: number, vz: number) {
    const before = this.hedge[slot]; this.hedge[slot] = z;
    if ((before < -HEDGE) === (z < -HEDGE) || Math.abs(before - z) > 5 || Math.abs(x) < GAP - .4) return;
    const foot = this.ground!.height(x, -HEDGE);
    if (y > foot + .62) return;
    this.burst(now, SPECK.Flake, 37, x, foot + .43, -HEDGE, 0, 1, .36 * vz, 3, 0, 3.6, this.pal.leaf, .034, 1.6, 1, .55, 1.7);
  }

  /** what each tyre leaves on the ground */
  private marks(car: VehicleState, now: number, them: RivalFrame | null, race?: SceneFrame['cheese']) {
    const other = them?.car; this.tracks.begin(car.pos[0], car.pos[2], now); this.press(car, 0, this.car); this.furrow(this.towed, 8);
    // the picture of the ground reaches 24 m each way and then begins again: marks from further off would lie in the wrong place
    if (other && Math.max(Math.abs(other.pos[0] - car.pos[0]), Math.abs(other.pos[2] - car.pos[2])) < 21) { this.press(other, 4, CAR_SPEC[them!.id]); this.furrow(this.guestTowed, 10, CAR_SPEC[them!.id]); } else for (const i of [4, 5, 6, 7, 10, 11]) this.tracks.lift(i);
    if (race) {
      const tyre = car.wheels[0];
      this.scatter(RACK, now, tyre.px, tyre.py, tyre.pz, car.vel[2]);
    }
    if (race) for (let i = 0; i < race.wheels.length; i++) {
      const w = race.wheels[i];
      if (w.number >= 0 && w.age > 0) this.scatter(i, now, w.x, w.y - CHEESES[w.kind].radius, w.z, w.vz);
      if (w.number < 0 || w.age <= 0 || w.caught >= 0 || w.split >= 0 || !w.touching) this.tracks.lift(12 + i);
      else {
        const k = CHEESES[w.kind];
        this.tracks.mark(12 + i, w.x, w.z, w.spin * k.radius, w.side ? k.radius : k.width, .17 + .15 * k.radius, .48, .22, 0);
      }
    }
    this.tracks.end();
  }
  /** two narrow furrows where something is dragged along */
  private furrow(m: Load | null, first: number, spec = this.car) {
    const heels = spec === CAR_SPEC.soletrader;
    for (let k = 0; k < 2; k++) {
      const w = m?.wheels[k];
      if (!w?.contact || heels && w.slipLong >= 0 || w.surface === Surface.Tarmac || w.surface === Surface.WetTarmac) this.tracks.lift(first + k);
      else this.tracks.mark(first + k, w.px, w.pz, m!.way, heels ? .069 : .034, w.surface === Surface.Ice ? .15 : .75, .4, .6, .35);
    }
  }
  private press(car: VehicleState, first: number, spec: CarSpec) {
    const t = this.tracks, single = spec === CAR_SPEC.piggyback ? this.tread.under(car.wheels) : null;
    if (single) single.spin = (car.wheels[0].spin + car.wheels[2].spin) * .5;
    for (let i = 0; i < (single ? 1 : 4); i++) {
      const w = single ?? car.wheels[i], shared = !single && (spec.shed || spec.bike) && paired(car.wheels, i); if (!w.contact || shared && (i & 1)) { t.lift(first + i); continue; }
      const slip = Math.hypot(w.slipLong, w.slipLat), press = Math.min(1.4, 0.45 + Math.max(0, shared ? w.load + car.wheels[i + 1].load : w.load) / 6600 + slip * 0.06), wet = Math.max(w.wet, this.air.wet * 0.9), slide = Math.min(1, slip * 0.12);
      let groove = 0, wiped = 0, cleared = 0, thrown = 0;
      switch (w.surface) {
        case Surface.Gravel: groove = 0.28; cleared = 0.5 + slide * 0.5; wiped = wet * 0.5; thrown = slide * 0.7; break;
        case Surface.LooseGravel: groove = 0.55; cleared = 0.9; wiped = wet * 0.4; thrown = slide * 0.9; break;
        case Surface.Dirt: groove = 0.4; cleared = 0.3 + slide * 0.4; wiped = wet * 0.5; thrown = slide * 0.7; break;
        case Surface.Sand: case Surface.FirmSand: groove = 0.7; cleared = 0.2; thrown = slide * 0.8; break;
        case Surface.SoftSand: groove = 1; cleared = 0.1; thrown = 0.3 + slide * 0.7; break;
        case Surface.Mud: groove = 1; wiped = 0.5; thrown = 0.3 + slide * 0.7; break;
        case Surface.Tarmac: groove = slide * 0.5; wiped = wet * 0.9; break; // on tarmac the groove channel means rubber laid down
        case Surface.WetTarmac: groove = slide * 0.2; wiped = 0.9; break;
        case Surface.Snow: groove = 0.7; wiped = 0.6; thrown = slide * 0.6; break;
        case Surface.DeepSnow: groove = 1; wiped = 0.4; thrown = 0.3 + slide * 0.6; break;
        case Surface.Ice: groove = 0.08 + slide * 0.2; wiped = 0.3; break;
        case Surface.Grass: groove = 0.45 + slide * 0.4; wiped = wet * 0.3; thrown = slide * 0.5; break;
        case Surface.Forest: groove = 0.5 + slide * 0.3; cleared = 0.5; thrown = slide * 0.5; break;
        case Surface.Water: wiped = 1; break;
      }
      const puddle = Math.max(0, Math.min(1, (w.wet - 0.75) * 4)); wiped = Math.max(wiped, puddle);
      const tyre = (i > 1 && spec.rear ? spec.rear[1] : spec.tyre) + Math.min(0.22, Math.abs(w.slipLat) * 0.025);
      const churn = t.fixed && i > 1;
      t.mark(first + i, w.px, w.pz, w.spin * spec.radius, churn ? Math.max(.14, tyre) : tyre, groove * (churn ? 1.25 : press), wiped, cleared, thrown);
    }
  }

  // ------------------------------------------------------------------------------------------------ things that happen
  private burst(now: number, kind: number, n: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, spread: number, upMin: number, upMax: number, c: RGB, size: number, life: number, alpha: number, weight: number, drag: number) {
    const gy = this.ground ? this.ground.height(x, z) : y - 0.3;
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.2832, s = spread * Math.sqrt(this.rnd());
      this.specks.add(now, kind, x + this.sym() * 0.1, y, z + this.sym() * 0.1, vx + Math.cos(a) * s, vy + upMin + (upMax - upMin) * this.rnd(), vz + Math.sin(a) * s, gy, size * (0.5 + this.rnd()), life * (0.5 + this.rnd()), drag, weight, 1, alpha, c[0], c[1], c[2], this.rnd());
    }
  }
  /** straw (or splinters): a cloud of thin stalks that drift out of it and lie where they come down */
  private stalks(now: number, n: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, spread: number, upMin: number, upMax: number, long: number, wide: number, life: number, weight: number, drag: number, c?: RGB) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.2832, s = spread * Math.sqrt(this.rnd()), pull = 0.45 + 0.75 * this.rnd(), k = drag * (0.6 + 0.9 * this.rnd()), u = (vx + Math.cos(a) * s) * pull, w = (vz + Math.sin(a) * s) * pull, x0 = x + this.sym() * 0.35, z0 = z + this.sym() * 0.35, m = c ?? (this.rnd() < 0.5 ? HAY : STRAW), l = 0.7 + 0.5 * this.rnd(), out = 0.75 / k;
      this.specks.add(now, SPECK.Stalk, x0, y + this.sym() * 0.25, z0, u, vy * pull + upMin + (upMax - upMin) * this.rnd(), w, this.ground ? this.ground.height(x0 + u * out, z0 + w * out) : y - 0.3, long * (0.5 + this.rnd()), life * (0.5 + this.rnd()), k, weight, wide * (0.7 + 0.6 * this.rnd()), 1, m[0] * l, m[1] * l, m[2] * l, this.rnd());
    }
  }
  private event(e: SimEvent, car: VehicleState | null, now: number, guest?: RivalFrame) {
    const pal = this.pal, cv = car?.vel ?? [0, 0, 0];
    if (e.type === 'splash') {
      if (this.own?.splash?.(this.lent, e.pos[0], e.pos[2], cv[0], cv[2], e.size, now)) return;
      const [x, y, z] = e.pos, k = Math.max(0.2, Math.min(3, e.size)), gy = this.ground ? this.ground.height(x, z) : y;
      this.hitWater += 0.35 * k; if (this.place === 'glen' || this.place === 'terra') this.hitMud += 0.12 * k;
      // a crown of drops, a sheet thrown outwards, a white cloud of fine spray
      this.burst(now, SPECK.Drop, Math.round(260 * k), x, gy + 0.05, z, cv[0] * 0.35, 0, cv[2] * 0.35, 3.5 + 2 * k, 1.5, 4.5 + 2 * k, pal.water, 0.0016, 1.1, 1, 1, 0.8);
      this.burst(now, SPECK.Drop, Math.round(160 * k), x, gy + 0.05, z, cv[0] * 0.6, 0, cv[2] * 0.6, 6 + 2 * k, 0.3, 2.2, pal.water, 0.002, 0.8, 1, 1, 0.5);
      for (let i = 0; i < 10 * k; i++) { const a = this.rnd() * 6.2832, s = 1.5 + 3 * this.rnd(); this.puff(now, x, gy + 0.2, z, cv[0] * 0.45 + Math.cos(a) * s, 1.2 + 2.8 * this.rnd(), cv[2] * 0.45 + Math.sin(a) * s, gy, pal.water, 0.3 + 0.2 * this.rnd(), 1.4 + k * 0.8, 1.2 + 1.3 * this.rnd(), 1.3, 1, 2.2, -0.3); }
      this.specks.add(now, SPECK.Ring, x, gy, z, 0, 0, 0, gy, 1.2 + k, 0.9, 1, 0, 0, 0.09, pal.water[0], pal.water[1], pal.water[2], this.rnd());
    } else if (e.type === 'pancake' && e.pop && car) {
      const [x,,z] = car.pos, ground = this.ground?.height(x, z) ?? 0;
      for (let i = 0; i < 32; i++) {
        const a = i * Math.PI / 16, dx = Math.cos(a), dz = Math.sin(a), speed = 7.2 + 1.8 * this.rnd();
        this.puff(now, x + dx, ground + .1, z + dz, dx * speed, .53 + this.rnd() * .7, dz * speed, ground,
          pal.dust, .18, .88, .83 + .33 * this.rnd(), 1.06, 0, 2, -.29);
      }
    } else if (e.type === 'smash' && e.kind === Hit.Tin) {
      const [x,,z] = e.pos;
      for (let i = 0; i < 6; i++) {
        const a = this.rnd() * 2 * Math.PI, dx = Math.sin(a), dz = Math.cos(a);
        this.puff(now, x + dx, .15, z + dz, dx * 4, .5 + this.rnd(), dz * 4, 0, pal.dust, .23, 1.15, .89, .6, 0, 2, .18);
      }
    } else if (e.type === 'land' && car) {
      const k = Math.max(0.3, Math.min(2.5, e.speed / 4));
      const single = this.car === CAR_SPEC.piggyback ? this.tread.under(car.wheels) : null;
      for (let j = 0; j < (single ? 1 : car.wheels.length); j++) {
        if ((this.car.shed || this.car.bike) && (j & 1) && paired(car.wheels, j)) continue;
        const w = single ?? car.wheels[j], m = material(w.surface, Math.max(w.wet, this.air.wet * 0.9));
        for (let i = 0; i < 5 * k; i++) {
          const a = this.rnd() * 6.2832, s = (1.5 + 2.5 * this.rnd()) * k;
          if (m.dust + m.snow > 0.05) this.puff(now, w.px, w.py + 0.15, w.pz, cv[0] * 0.4 + Math.cos(a) * s, 0.4 + this.rnd(), cv[2] * 0.4 + Math.sin(a) * s, w.py, pal.dust, 0.3, 1.8 + this.rnd(), 3 + 3 * this.rnd(), Math.min(3, (m.dust + m.snow) * 1.6 * k), 2, 1.8, 0.1);
          else if (m.mist > 0.05) this.puff(now, w.px, w.py + 0.15, w.pz, cv[0] * 0.4 + Math.cos(a) * s, 0.6 + this.rnd(), cv[2] * 0.4 + Math.sin(a) * s, w.py, pal.mist, 0.3, 1.6 + this.rnd(), 1.5 + this.rnd(), 0.7 * k, 1, 1.8, 0);
        }
        if (m.grit + m.mud > 0.05) this.burst(now, SPECK.Clod, Math.round(14 * k), w.px, w.py + 0.05, w.pz, cv[0] * 0.5, 0, cv[2] * 0.5, 3 * k, 0.5, 3, pal.clod, 0.014, 1, 1, 1, 0.5);
        if (m.water > 0.3) this.burst(now, SPECK.Drop, Math.round(70 * k), w.px, w.py + 0.05, w.pz, cv[0] * 0.5, 0, cv[2] * 0.5, 3.5 * k, 0.5, 3.5, pal.water, 0.0014, 0.9, 1, 1, 0.8);
      }
    } else if (e.type === 'impact') {
      const [x, y, z] = e.pos, k = Math.max(0.3, Math.min(3, e.speed / 8)), nx = e.normal[0] * 2, nz = e.normal[2] * 2, vx = cv[0] * 0.3 + nx, vz = cv[2] * 0.3 + nz, gy = this.ground ? this.ground.height(x, z) : y - 0.4;
      const grey = GREY, bark = BARK, snow = SNOW;
      switch (e.kind) {
        case Hit.Tree: this.burst(now, SPECK.Flake, Math.round(50 * k), x, y, z, vx, 1, vz, 3.5, 0, 4.5, bark, 0.028, 1.4, 1, 0.8, 1.2); this.burst(now, SPECK.Flake, Math.round(30 * k), x, y + 3 + 3 * this.rnd(), z, 0, 0, 0, 1.6, -0.5, 0.5, pal.leaf, 0.03, 4, 1, 0.12, 2.5); break;
        case Hit.Rock: case Hit.Wall: case Hit.Building: this.burst(now, SPECK.Clod, Math.round(70 * k), x, y, z, vx, 1, vz, 4, 0, 5, grey, 0.02, 1.2, 1, 1, 0.5); this.burst(now, SPECK.Spark, Math.round(24 * k), x, y, z, vx, 1, vz, 4, 0, 3, WHITE, 0.006, 0.35, 1, 0.6, 1.5);
          for (let i = 0; i < 6 * k; i++) this.puff(now, x, y, z, vx + this.sym() * 2, 0.5 + this.rnd() * 1.5, vz + this.sym() * 2, gy, grey, 0.25, 1.5, 2.5 + 2 * this.rnd(), 1.2, 0, 2, 0.15); break;
        case Hit.Barrier: this.burst(now, SPECK.Spark, Math.round(110 * k), x, y, z, cv[0] * 0.6 + nx, 0.5, cv[2] * 0.6 + nz, 4, 0, 3.5, WHITE, 0.007, 0.6, 1, 0.7, 1.2); break;
        case Hit.Post: this.burst(now, SPECK.Flake, Math.round(16 * k), x, y, z, vx, 1, vz, 3, 0, 4, POST, 0.02, 1.4, 1, 0.8, 1.2); break;
        case Hit.Fence: this.burst(now, SPECK.Flake, Math.round(26 * k), x, y, z, cv[0] * 0.45 + nx, 1, cv[2] * 0.45 + nz, 3.2, 0, 4, POST, 0.013, 1.5, 1, 0.9, 1); this.burst(now, SPECK.Flake, Math.round(12 * k), x, y, z, cv[0] * 0.45, 1, cv[2] * 0.45, 3, 0, 4, FRESH, 0.011, 1.5, 1, 0.9, 1); break;
        case Hit.Pole: this.burst(now, SPECK.Flake, Math.round(8 * k), x, y, z, vx, 1, vz, 2.5, 0, 3, PAINT, 0.009, 1.2, 1, 0.9, 1); break;
        case Hit.Block: this.burst(now, SPECK.Flake, Math.round(14 * k), x, y, z, vx, 1, vz, 2.5, 0, 3.5, PAINT, 0.012, 1.3, 1, 0.9, 1); break;
        case Hit.Bush: this.burst(now, SPECK.Flake, Math.round(40 * k), x, y, z, cv[0] * 0.5, 1, cv[2] * 0.5, 3, 0, 3.5, pal.leaf, 0.022, 2.2, 1, 0.25, 2.2); this.burst(now, SPECK.Flake, Math.round(20 * k), x, y, z, cv[0] * 0.5, 1, cv[2] * 0.5, 3, 0, 3, pal.tuft, 0.02, 2, 1, 0.3, 2.2); break;
        case Hit.Bale: this.stalks(now, Math.round(420 * k), x, y, z, cv[0] * 0.7, 1.2, cv[2] * 0.7, 3.6, 0, 4, 0.045, 0.0026, 6, 0.35, 2);
          for (let i = 0; i < 8 * k; i++) this.puff(now, x, y, z, vx + this.sym() * 2, 0.5 + this.rnd() * 1.5, vz + this.sym() * 2, gy, STRAW, 0.3, 1.6, 2.5 + 2 * this.rnd(), 0.8, 1, 2, 0.15); break;
        case Hit.SnowBank: this.burst(now, SPECK.Clod, Math.round(150 * k), x, y, z, vx, 1, vz, 4.5, 0, 6, snow, 0.045, 1.4, 0.95, 0.8, 1);
          for (let i = 0; i < 20 * k; i++) this.puff(now, x, y, z, cv[0] * 0.5 + nx + this.sym() * 3.5, 0.8 + this.rnd() * 3.2, cv[2] * 0.5 + nz + this.sym() * 3.5, gy, snow, 0.4, 3, 3 + 3 * this.rnd(), 3, 0, 1.8, -0.2); break;
        default: for (let i = 0; i < 4 * k; i++) this.puff(now, x, y, z, vx + this.sym() * 2, 0.5 + this.rnd() * 1.5, vz + this.sym() * 2, gy, pal.dust, 0.25, 1.4, 2 + 2 * this.rnd(), 0.8, 0, 2, 0.15);
      }
    } else if (e.type === 'scrape') {
      const [x, y, z] = e.pos, k = Math.max(0.2, Math.min(2, e.speed / 15)), hard = e.surface === Surface.Rock || e.surface === Surface.Tarmac || e.surface === Surface.WetTarmac || e.surface === Surface.Gravel || e.surface === Surface.LooseGravel;
      if (hard) this.burst(now, SPECK.Spark, Math.round(22 * k), x, y + 0.03, z, cv[0] * 0.75, 0.3, cv[2] * 0.75, 1.6, 0, 1.8, WHITE, 0.005, 0.4, 1, 0.6, 1.5);
      else this.burst(now, SPECK.Clod, Math.round(10 * k), x, y + 0.03, z, cv[0] * 0.5, 0.3, cv[2] * 0.5, 2, 0, 2, pal.clod, 0.014, 0.9, 1, 1, 0.6);
    } else if (e.type === 'trick' && e.what === 'fire' && car) {
      const [x, y, z] = e.pos, q = car.quat, sign = e.size > .9 ? 1 : -1;
      const dx = sign * 2 * (q[0] * q[2] + q[3] * q[1]), dz = sign * (1 - 2 * (q[0] * q[0] + q[1] * q[1]));
      if (!this.desk && sign > 0) this.ringAt = now;
      const ground = this.ground?.sample(x, z, this.hit), gy = ground?.y ?? y - muzzleHeight, surface = ground?.surface;
      const wet = surface === Surface.Water || surface === Surface.DeepWater, snow = surface === Surface.Snow || surface === Surface.DeepSnow;
      const vx = cv[0] + 16 * dx, vz = cv[2] + 16 * dz;
      this.burst(now, SPECK.Flame, 22, x, y, z, vx, 1.4, vz, 7, -5, 5, WHITE, .129, .088, 1, 0, 3);
      this.burst(now, SPECK.Drop, 58, x, y, z, vx, 1.4, vz, 4, -3, 4, pal.water, .005, .56, 1, 1, .66);
      // A smoke ring through which the fish comes, and a wave of dust running out under it.
      for (let i = 0; i < 32; i++) {
        const a = i * Math.PI / 16, u = Math.cos(a), v = Math.sin(a);
        this.puff(now - .06, x + .105 * dz * u - vx * .058, y + .105 * v - .17, z - .105 * dx * u - vz * .058, vx + 4.6 * dz * u, 2.8 + 4.6 * v, vz - 4.6 * dx * u, gy, WHITE, .16, .8, .75, 4.6, 1, .96, .45);
        if (y - gy < 2.6) this.puff(now, x + .3 * u, gy + .07, z + .3 * v, u * 11, .47 + this.rnd(), v * 11, gy, wet ? pal.mist : snow ? SNOW : pal.dust, .24, 2.1, 1.13, .62, 2, 2.6, .03);
      }
      if (y - gy < 2.6) {
        if (wet) this.burst(now, SPECK.Drop, 160, x, gy + .04, z, 0, 0, 0, 8, 2, 5, pal.water, .008, .81, 1, 1, 1.3);
        if (surface === Surface.Grass || surface === Surface.Forest)
          this.burst(now, SPECK.Flake, 58, x, gy + .08, z, 2 * dx, 0, 2 * dz, 10, 2, 5, pal.leaf, .024, 1.84, 1, .62, 1.5);
      }
      for (const w of car.wheels) if (w.contact) {
        const m = material(w.surface, w.wet);
        if (m.grit + m.dust + m.mud + m.snow > .02) this.burst(now, SPECK.Clod, 22, w.px, w.py + .09, w.pz, cv[0] * .52 + 6 * dx, 0, cv[2] * .52 + 6 * dz, 4, 1, 4.5, m.snow ? SNOW : pal.clod, .019, .84, 1, 1, .69);
      }
    } else if (e.type === 'backfire' && car) {
      if (guest ? bodyFor(guest.id, guest.livery.body)?.engine === 'hum' : this.noPipes) return;
      this.flare(car, now, this.car.up ? 1.3 : 1, this.car.up ? 14 : 8);
    }
  }

  shed(now: number, what: Parameters<Effects['shed']>[1], x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number) {
    const gy = this.ground ? this.ground.height(x, z) : y, m = Math.max(1, Math.round(n));
    switch (what) {
      case 'straw': this.stalks(now, m * 3, x, y, z, vx, vy, vz, 1.6, -0.5, 1.6, 0.03, 0.0022, 3, 0.4, 2.6); break;
      case 'litter': // comes down over a stretch of road and stays there for a good while
        this.stalks(now, m * 3, x, y, z, vx, vy, vz, 3.4, 0, 3.4, 0.045, 0.0024, 26, 0.45, 1.6); this.stalks(now, m * 4, x, y, z, vx * 0.5, vy, vz * 0.5, 2.6, 0, 2.6, 0.03, 0.002, 34, 0.5, 2.1);
        for (let i = 0; i < m / 14; i++) this.puff(now, x + this.sym() * 0.4, y, z + this.sym() * 0.4, vx * 0.7 + this.sym() * 1.6, 0.5 + this.rnd() * 1.4, vz * 0.7 + this.sym() * 1.6, gy, STRAW, 0.35, 1.9, 2.4 + 2 * this.rnd(), 0.45, 1, 1.8, 0.12); break;
      case 'wood': this.stalks(now, m, x, y, z, vx, vy, vz, 2.6, 0, 3, 0.035, 0.0045, 9, 0.95, 0.8, FRESH); break;
      case 'snow': this.burst(now, SPECK.Clod, m * 2, x, y, z, vx, vy, vz, 2.2, 0, 2.4, SNOW, 0.02, 1.1, 0.95, 0.9, 1); for (let i = 0; i < m / 5; i++) this.puff(now, x, y, z, vx + this.sym() * 1.5, 0.4 + this.rnd(), vz + this.sym() * 1.5, gy, SNOW, 0.25, 1.5, 1.6 + this.rnd(), 0.8, 0, 1.8, 0); break;
      case 'dust': { this.ground?.sample(x, z, this.hit); const k = material(this.hit.surface, Math.max(this.hit.wet, this.air.wet * 0.9)), dry = Math.min(1, k.dust + k.snow); if (dry > 0.08) for (let i = 0; i < Math.min(5, m); i++) this.puff(now, x + this.sym() * 0.3, gy + 0.08, z + this.sym() * 0.3, vx + this.sym() * 0.9, 0.3 + this.rnd() * 0.5, vz + this.sym() * 0.9, gy, this.pal.dust, 0.2, 1, 1.5 + this.rnd(), 0.9 * dry, 0, 2, 0.1); }
    }
  }

  // ------------------------------------------------------------------------------------------------ from the sky
  /** a place in front of the camera, between near and far metres away (the result is reused) */
  private at = (near: number, far: number, spread: number) => {
    const c = this.view!, fx = -c.back[0], fz = -c.back[2], r = near + (far - near) * this.rnd(), a = this.sym() * spread, ca = Math.cos(a), sa = Math.sin(a), s = this.spot;
    s[0] = c.pos[0] + (fx * ca - fz * sa) * r; s[1] = c.pos[2] + (fz * ca + fx * sa) * r; return s;
  };
  private fall(scene: SceneFrame, dt: number, now: number) {
    const rain = this.air.rain, g = this.ground; if (!g) return;
    const c = scene.camera, fx = -c.back[0], fz = -c.back[2], water = this.pal.water, h = this.hit, pal = this.pal, place = this.place, wind = this.air.wind * 5, wx = 0.8 * wind, wz = 0.6 * wind;
    this.view = c; const at = this.at;
    // leaves let go by the birches, a few at a time
    if (place === 'jarvi' || place === 'glen') for (let n = this.due(42, place === 'jarvi' ? 5 : 2.5, dt, 3); n > 0; n--) {
      const q0 = at(3, 26, 1.3), x = q0[0], z = q0[1], y = g.height(x, z);
      this.specks.add(now, SPECK.Flake, x, y + 2.5 + 6 * this.rnd(), z, wx * 0.6 + this.sym() * 0.5, -0.3, wz * 0.6 + this.sym() * 0.5, y, 0.016 + 0.011 * this.rnd(), 9, 3, 0.3, 0, 1, pal.leaf[0] * (0.7 + 0.6 * this.rnd()), pal.leaf[1] * (0.7 + 0.5 * this.rnd()), pal.leaf[2], this.rnd());
    }
    // snow blown along the ground in low, quick veils, unless the night is still
    if (place === 'fjell' && this.air.wind > 0.2) for (let n = this.due(43, 6 + this.air.wind * 30, dt, 4); n > 0; n--) {
      const q0 = at(4, 45, 1.4), x = q0[0], z = q0[1], y = g.height(x, z);
      this.puff(now, x - wx * 2, y + 0.1, z - wz * 2, wx * 2.2 + this.sym(), 0.1, wz * 2.2 + this.sym(), y, pal.dust, 0.7 + 0.5 * this.rnd(), 2.2 + this.rnd(), 2.5 + 2 * this.rnd(), 0.10 + 0.12 * this.rnd(), 2, 0.6, 0);
    }
    // heat and wind lift thin veils of dust far off
    if (place === 'terra') for (let n = this.due(44, 0.7, dt, 1); n > 0; n--) {
      const q0 = at(35, 110, 1.2), x = q0[0], z = q0[1], y = g.height(x, z);
      for (let i = 0; i < 4; i++) this.puff(now, x + wx * i * 2.5 + this.sym() * 3, y + 0.4 + i * 0.5, z + wz * i * 2.5 + this.sym() * 3, wx * 0.8 + this.sym() * 0.4, 0.25, wz * 0.8 + this.sym() * 0.4, y, pal.dust, 3 + i * 0.8, 10 + 3 * this.rnd(), 11 + 4 * this.rnd(), 0.055 * this.veils, 1, 0.5, 0.3);
    }
    // grey curtains of rain drifting far away
    if (rain > 0.4) for (let n = this.due(45, rain * 1.2, dt, 1); n > 0; n--) {
      const q0 = at(45, 130, 1.3), x = q0[0], z = q0[1], y = g.height(x, z);
      this.puff(now, x, y + 6 + 5 * this.rnd(), z, 0, -0.6, 0, y, VEIL, 9 + 4 * this.rnd(), 15, 9 + 3 * this.rnd(), 0.13 * rain, 1, 0.5, -0.5);
    }
    // somebody is at home
    this.chimneys.forEach((q, i) => { if (Math.hypot(q[0] - c.pos[0], q[2] - c.pos[2]) < 280) for (let n = this.due(48 + i, 2.4, dt, 1); n > 0; n--)
      this.puff(now, q[0] + this.sym() * 0.08, q[1], q[2] + this.sym() * 0.08, wx * 0.3, 0.8 + 0.4 * this.rnd(), wz * 0.3, q[1] - 6, SMOKE, 0.17, 2.2 + 1.4 * this.rnd(), 9 + 5 * this.rnd(), 0.8, 1, 0.5, 0.5); });
    // standing in the cold, the exhaust steams
    const idle = scene.car, still = idle ? Math.min(1, Math.max(0, (5 - Math.abs(idle.speed)) / 4)) : 0; // gone by walking pace, or the last breath would be left standing alone
    if (idle && !this.noPipes && this.car.pipes.length && (place === 'fjell' || place === 'glen') && still > 0) for (let n = this.due(46, (9 + idle.throttle * 14) * still, dt, 2); n > 0; n--) {
      const q = idle.quat, { pipes, up } = this.car, ex = pipes[Math.floor(this.rnd() * pipes.length)], p = turn(q, ex[0], ex[1], ex[2] + (up ? 0 : 0.05)), x = idle.pos[0] + p[0], y = idle.pos[1] + p[1], z = idle.pos[2] + p[2], b = up ? turn(q, 0, 1, 0) : turn(q, 0, 0, 1), s = 0.8 + idle.throttle * 3;
      this.puff(now, x, y, z, b[0] * s + this.sym() * 0.15, b[1] * s + 0.25 + 0.2 * this.rnd(), b[2] * s + this.sym() * 0.15, idle.pos[1], STEAM, 0.08, 0.6 + 0.3 * this.rnd(), 1.6 + 1.2 * this.rnd(), (place === 'fjell' ? 0.6 : 0.13) * still, 1, 1.6, 0.5);
    }
    if (rain <= 0.01) return;
    // where drops meet the ground in front of the camera: a ring and a few drops that jump back up
    for (let n = this.due(40, rain * 520, dt, 30); n > 0; n--) {
      const r = 1 + 15 * this.rnd(), a = this.sym() * 1.1, ca = Math.cos(a), sa = Math.sin(a), x = c.pos[0] + (fx * ca - fz * sa) * r, z = c.pos[2] + (fz * ca + fx * sa) * r;
      g.sample(x, z, h); const wet = h.wet > 0.7 ? 1 : 0.45;
      this.specks.add(now, SPECK.Ring, x, h.y, z, 0, 0, 0, h.y, 0.03 + 0.05 * this.rnd() * wet, 0.18 + 0.12 * this.rnd(), 1, 0, 0, 0.5 * wet, water[0], water[1], water[2], this.rnd());
      this.specks.add(now, SPECK.Drop, x, h.y + 0.01, z, this.sym() * 0.5, 0.9 + this.rnd() * 0.9, this.sym() * 0.5, h.y, 0.0012, 0.22, 1, 1, 1, 1, water[0], water[1], water[2], this.rnd());
    }
    // and on the car: roof, bonnet, boot
    const car = scene.car;
    if (car && !((this.car.rear?.[0] ?? 0) > 0.5)) for (let n = this.due(41, rain * 260, dt, 12); n > 0; n--) {
      const u = this.rnd(), lz = -1.9 + 3.8 * u, ly = lz > -0.75 && lz < 1.15 ? 1.36 : lz <= -0.75 ? 0.93 : 1.0, p = turn(car.quat, this.sym() * 0.68, ly, lz);
      const x = car.pos[0] + p[0], y = car.pos[1] + p[1], z = car.pos[2] + p[2];
      this.specks.add(now, SPECK.Drop, x, y, z, car.vel[0] + this.sym() * 0.7, car.vel[1] + 0.6 + this.rnd() * 0.8, car.vel[2] + this.sym() * 0.7, y - 2, 0.0012, 0.16, 2.5, 1, 1, 1, water[0], water[1], water[2], this.rnd());
    }
  }
}

interface Boil { again: number; lasts: number; /** puffs a second in between, from the first of them */ steady?: number; spots: readonly Vec3[] }
/** What steams with the horn: seconds until it can again, for how long, where. */
const BOIL = new Map<CarSpec, Boil>([
  [CAR_SPEC.dafter, { again: AGAIN, lasts: 1.8, spots: [[.36, 5.8, 3.02], [-.36, 5.34, 3.02]] }], // the two irons on its roof
  [CAR_SPEC.fullenglish, { again: PAN, lasts: SPIT, spots: [[.24, .32, .5], [.25, .47, .6], [.24, .61, .4], [.26, .33, .8], [.27, .5, .85], [.26, .65, .75]] }],
  [CAR_SPEC.kettle, { again: FULL, lasts: WHISTLE, steady: 9, spots: [[.33, .69, -.34], [0, .74, -.05], [.33, .69, -.34]] }],
]);
/** two-strokes, and how much oil they burn */
const OILY = new Map<CarSpec, number>([[CAR_SPEC.margherita, 1], [CAR_SPEC.conker, 1.25], [CAR_SPEC.mousetrap, .8], [CAR_SPEC.teaspoon, .6], [CAR_SPEC.toaster, .55]]);
const OIL: RGB = [.32, .44, .68], GREY: RGB = [0.42, 0.41, 0.39], SOOT: RGB = [0.045, 0.042, 0.04], BARK: RGB = [0.16, 0.11, 0.07], HAY: RGB = [0.62, 0.50, 0.22], SNOW: RGB = [0.9, 0.92, 0.96], WHITE: RGB = [1, 1, 1], STRAW: RGB = [0.6, 0.52, 0.34], POST: RGB = [0.45, 0.36, 0.22], FRESH: RGB = [0.74, 0.58, 0.36], PAINT: RGB = [0.6, 0.16, 0.09], STEAM: RGB = [0.86, 0.87, 0.9], SMOKE: RGB = [0.60, 0.61, 0.64], VEIL: RGB = [0.62, 0.64, 0.66];
const T: [number, number, number] = [0, 0, 0];
/** a point or direction of the car in the world's axes (the result is reused) */
function turn(q: readonly number[], x: number, y: number, z: number) {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  T[0] = x + qw * tx + qy * tz - qz * ty; T[1] = y + qw * ty + qz * tx - qx * tz; T[2] = z + qw * tz + qx * ty - qy * tx; return T;
}

export function createEffects(r: Renderer): Effects { return new Fx(r); }
