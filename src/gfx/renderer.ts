import { smoothstep } from '../shared/mathx.ts';
import type { PlaceId, StageData, StageSpec } from '../contracts.ts';
import { AIR_BLUR_FRAGMENT, AIR_FRAGMENT, AIR_REACH, noise3D } from './air.ts';
import { BANKS } from './banks.ts';
import { FrameBlock, View } from './frame.ts';
import { prepare } from './folded.ts';
import { Device, type Program, type Target, type Tex } from './gl.ts';
import { FULL_VERTEX } from './glsl.ts';
import { loadLayers } from './ground.ts';
import { IdList } from './ids.ts';
import { LAMP_VIEW, LampShadow } from './lamps.ts';
import { AO_BLUR_FRAGMENT, AO_FRAGMENT, LIGHT_FRAGMENT } from './light.ts';
import { PRACTICE } from './place/practice.ts';
import { AIRS, GROUNDS, type AirLook } from './places.ts';
import { lateLook } from './place/index.ts';
import { ADAPT_FRAGMENT, DOWN_FRAGMENT, GRID_BLUR_FRAGMENT, GRID_FILL_FRAGMENT, finalFragment, METER_FRAGMENT, MOTION_FRAGMENT, NEIGHBOUR_FRAGMENT, TAA_FRAGMENT, TILE_FRAGMENT, DEFOCUS_FRAGMENT, UP_FRAGMENT } from './post.ts';
import { MIRROR_FRAGMENT, Rear, REAR_VIEW } from './rear.ts';
import { Probe, REFLECT_BLEND_FRAGMENT, REFLECT_FRAGMENT } from './reflect.ts';
import { SHADOW_RANGE, Shadows } from './shadows.ts';
import { Sky } from './sky.ts';
import type { V3 } from './mat.ts';
import { bindShadow, compileSurface } from './surface.ts';
import { flatProgram, Terrain, terrainSurface } from './terrain.ts';
import { bakePrograms, Flora, floraPrograms, Library } from './flora.ts';
import { mapPrograms, WorldMaps } from './maps.ts';
import { Pictures } from './pictures.ts';
import type { Veil, VeilContext } from './veil.ts';
import type { CloudShade } from './sea/clouds.ts';

/** something drawn as part of the world: terrain, trees, the car */
export interface Drawable {
  /** collect what is visible; called once per view before anything is drawn */
  collect?(kind: 'main' | 'shadow' | 'probe', index: number, view: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList): void;
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList): void;
}

/** between two heavy steps of loading: the page draws a picture and hears what is pressed */ const breathe = () => new Promise<void>(r => setTimeout(r, 0));
const NO_CLOUDS: CloudShade = [0, 0, 0, 0];
/** local exposure of looks that do not set their own: in clear sunlight shade may stay shade */ const SUNLIT: readonly [number, number] = [0.68, 0.72], DULL: readonly [number, number] = [0.6, 0.55];
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

/** the film rolls of photo mode, on top of the look of the place */
const FILMS = {
  none: { contrast: 1, saturation: 1, warmth: 0, lift: [0, 0, 0], gain: [1, 1, 1] }, slide: { contrast: 1.14, saturation: 1.3, warmth: 0.005, lift: [0, 0, 0], gain: [1.02, 1, 1.01] },
  evening: { contrast: 1.03, saturation: 1.08, warmth: 0.10, lift: [0.006, 0.002, 0], gain: [1.04, 1, 0.90] }, cold: { contrast: 1.05, saturation: 0.86, warmth: -0.09, lift: [0, 0.003, 0.010], gain: [0.95, 1, 1.06] },
  mono: { contrast: 1.16, saturation: 0, warmth: 0, lift: [0, 0, 0], gain: [1, 1, 1] }, faded: { contrast: 0.86, saturation: 0.70, warmth: 0.02, lift: [0.045, 0.038, 0.048], gain: [0.98, 0.95, 0.88] },
} as const;

/** the way the first two thirds of the road mostly lead (0 = -Z, positive = right) */
export function roadAhead(stage: StageData): number { const r = stage.road; let x = 0, z = 0; for (let i = 0; i < r.count * 0.66; i++) { x -= Math.sin(r.psi[i]); z += Math.cos(r.psi[i]); } return Math.atan2(x, z); }

const NO_PETAL: [number, number, number, number] = [0, 0, 0, 0], NO_MASTS: [number, number, number] = [0, 0, 0], NO_FIRE = new Float32Array(8);
/** what makes up a scene; see Renderer.visit */
export interface Guest {
  indoors: boolean; air: AirLook; sky: Sky; things: Drawable[]; veils: Veil[]; terrain: null; maps: WorldMaps; soil: { back: [number, number, number]; open: number }; snowLine: number; glass: null; marks: null; behind: null;
  probeAt: V3; lens: Renderer['lens']; stops: number; film: Renderer['film']; motionBlur: number; rayTracing: boolean; onReflect: Renderer['onReflect'];
}

export class Renderer {
  readonly g: Device; readonly ids: IdList; readonly view: View; readonly main: FrameBlock; readonly sky: Sky; readonly shadows: Shadows;
  air: AirLook = AIRS.glen_mist; terrain: Terrain | null = null; flora: Flora | null = null; readonly pictures: Pictures; readonly library: Library;
  readonly things: Drawable[] = []; /** see-through things, drawn over the lit picture */ readonly veils: Veil[] = [];
  outW = 0; outH = 0; w = 0; h = 0;
  debug = 0; frame = 0; time = 0; prevTime = 0; reset = true;
  /** photographs and replays: what is sharp, how open the lens is; null = everything sharp */ lens: { focus: number; fstop: number } | null = null; /** stops brighter */ stops = 0; film: keyof typeof FILMS = 'none'; private soft: Target[] = [];
  motionBlur = 0.5; grain = true; sharpen = 0.5; taa = true;
  /** what sits on the camera's glass, and the marks the tyres left in the ground: set by the world */
  glass: { readonly active: boolean; bind(p: Program): void } | null = null; marks: { bind(p: Program): void } | null = null;
  /** open fire that lights up smoke, dust and sparks: two places in the world, and how bright each of them is */ fire: Float32Array | null = null;
  private p: Record<string, Program> = {};
  private gb!: Target; hdr!: Target; private aoA!: Target; private aoB!: Target; private airA!: Target; private airB!: Target; private mist: Tex; readonly lamps: LampShadow; private hist: Target[] = []; private post!: Target; private tiles!: Target; private tiles2!: Target; private bloom: Target[] = []; private bloomUp: Target[] = [];
  private meter!: Tex; private meterT!: Target; private eye: Target[] = []; private grid: Target[] = []; /** local exposure: how much of a bright (first) or dark (second) surrounding's distance from middle grey stays in the picture; 1 = all of it, as on a film; null = what the look asks for */ local: [number, number] | null = null; private black: Tex; private white: Tex; maps: WorldMaps | null = null; readonly probe: Probe; private refl: Target[] = []; private reflRaw!: Target; reflScale = 1; rayTracing = true; /** where the surroundings are seen from; null = the camera */ probeAt: V3 | null = null;
  private clip: boolean;
  /** where the light pass gets extra things from */
  onFrame: ((b: FrameBlock) => void) | null = null; /** …and the reflections the car */ onReflect: ((p: Program) => void) | null = null; /** …and the ground: what has come down on it in this place */ underfoot: ((p: Program) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const g = this.g = new Device(canvas); this.clip = !!g.clip; this.ids = new IdList(g); this.view = new View(this.clip); this.main = new FrameBlock(g); this.sky = new Sky(g); this.shadows = new Shadows(g, this.clip); this.pictures = new Pictures(g); prepare(g); this.library = new Library(g, this.pictures); this.probe = new Probe(g, this.clip); this.rear = new Rear(g, this.clip); this.lamps = new LampShadow(g, this.clip); this.mist = noise3D(g);
    const add = (n: string, f: string) => { this.p[n] = g.program(n, FULL_VERTEX, f); };
    add('light', LIGHT_FRAGMENT); add('ao', AO_FRAGMENT); add('aoBlur', AO_BLUR_FRAGMENT); add('air', AIR_FRAGMENT); add('airBlur', AIR_BLUR_FRAGMENT); add('taa', TAA_FRAGMENT); add('meter', METER_FRAGMENT); add('adapt', ADAPT_FRAGMENT); add('gridFill', GRID_FILL_FRAGMENT); add('gridBlur', GRID_BLUR_FRAGMENT); add('down', DOWN_FRAGMENT); add('up', UP_FRAGMENT); add('final', finalFragment(false)); add('finalGlass', finalFragment(true)); add('tile', TILE_FRAGMENT); add('neighbour', NEIGHBOUR_FRAGMENT); add('motion', MOTION_FRAGMENT); add('defocus', DEFOCUS_FRAGMENT); add('reflect', REFLECT_FRAGMENT); add('mirror', MIRROR_FRAGMENT); add('reflectBlend', REFLECT_BLEND_FRAGMENT);
    this.black = g.texture({ width: 1, height: 1, format: 'rgba8' }); g.upload(this.black, new Uint8Array([0, 0, 0, 0])); this.white = g.texture({ width: 1, height: 1, format: 'rgba8' }); g.upload(this.white, new Uint8Array([255, 128, 255, 128]));
    this.meter = g.texture({ width: 256, height: 128, format: 'rg16f', levels: 0, filter: 'mip' }); this.meterT = g.target([this.meter], null); for (let i = 0; i < 2; i++) this.eye.push(g.target([g.texture({ width: 1, height: 1, format: 'r32f', filter: 'nearest' })], null)); for (let i = 0; i < 2; i++) this.grid.push(g.target([g.texture({ width: 768, height: 27, format: 'rg16f', filter: 'linear' })], null));
  }

  private reflMade = 0; private moves: Target | null = null;
  resize(outW: number, outH: number, scale: number) {
    outW = Math.max(64, Math.round(outW)); outH = Math.max(64, Math.round(outH)); const w = Math.max(64, Math.round(outW * scale)), h = Math.max(64, Math.round(outH * scale)), g = this.g;
    if (outW === this.outW && outH === this.outH && w === this.w && h === this.h && this.reflScale === this.reflMade) return;
    const t = (w: number, h: number, format: Parameters<Device['texture']>[0]['format'], filter: 'nearest' | 'linear' = 'linear') => g.texture({ width: w, height: h, format, filter });
    if (w !== this.w || h !== this.h || this.reflScale !== this.reflMade) {
      for (const x of [this.gb, this.hdr, this.aoA, this.aoB, this.airA, this.airB, this.tiles, this.tiles2]) { if (x === this.hdr && x) { g.freeTarget(x); continue; } g.freeTarget(x); }
      this.gb = g.target([t(w, h, 'srgb8a', 'nearest'), t(w, h, 'rgba16f', 'nearest'), t(w, h, 'rg16f', 'nearest')], t(w, h, 'd32f', 'nearest')); this.hdr = g.target([t(w, h, 'rgba16f')], null); if (this.moves) g.freeTarget(this.moves, false); this.moves = g.target([this.gb.color[2]], null);
      const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); this.aoA = g.target([t(hw, hh, 'r16f')], null); this.aoB = g.target([t(hw, hh, 'r16f')], null); this.airA = g.target([t(hw, hh, 'rgba16f', 'nearest')], null); this.airB = g.target([t(hw, hh, 'rgba16f', 'nearest')], null);
      this.reflMade = this.reflScale; const rw = Math.ceil(w * this.reflScale), rh = Math.ceil(h * this.reflScale); this.refl.forEach(x => g.freeTarget(x)); g.freeTarget(this.reflRaw); this.refl = [0, 1].map(() => g.target([t(rw, rh, 'rgba16f')], null)); this.reflRaw = g.target([t(rw, rh, 'rgba16f', 'nearest')], null);
      const tw = Math.ceil(w / 20), th = Math.ceil(h / 20); this.tiles = g.target([t(tw, th, 'rg16f', 'nearest')], null); this.tiles2 = g.target([t(tw, th, 'rg16f', 'nearest')], null);
    }
    if (outW !== this.outW || outH !== this.outH) {
      this.hist.forEach(x => g.freeTarget(x)); this.hist = [0, 1].map(() => g.target([t(outW, outH, 'rgba16f')], null)); g.freeTarget(this.post); this.post = g.target([t(outW, outH, 'rgba16f')], null);
      this.bloom.forEach(x => g.freeTarget(x)); this.bloomUp.forEach(x => g.freeTarget(x)); this.bloom = []; this.bloomUp = [];
      let bw = outW, bh = outH; for (let i = 0; i < 7 && Math.min(bw, bh) > 12; i++) { bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1); this.bloom.push(g.target([t(bw, bh, 'r11g11b10f')], null)); this.bloomUp.push(g.target([t(bw, bh, 'r11g11b10f')], null)); }
      this.reset = true;
    }
    this.outW = outW; this.outH = outH; this.w = w; this.h = h;
  }

  private layers: { color: Tex; normal: Tex } | null = null; private layersOf: unknown = null;
  private soil: { back: [number, number, number]; open: number } = GROUNDS.glen;
  /** the car somebody sits in and whose mirrors show what is behind it */ behind: { pos: ArrayLike<number>; quat: ArrayLike<number> } | null = null; readonly rear: Rear; dustBehind: ((rear: Rear) => void) | null = null;
  /** which way the wind blows. A place by the sea sets its own once its stage is there */ readonly wind: [number, number] = [0.8, 0.6];
  /** height above which mountains are white */
  private snowLine = 0;

  /** The compiler gets what draws the land of a place while its road is still being made. The ground alone can take it a second. Returns those that `load` uses at once */
  foresee(place: PlaceId, hill?: StageSpec['hill']): Program[] {
    const { g } = this, look = hill ? BANKS[hill] : GROUNDS[place]; g.freeTarget(g.target([g.texture({ width: 1, height: 1, format: 'rg8' })], null)); // `target` asks about a kind of picture once, and in the middle of loading the answer takes a fifth of a second (maps.ts)
    compileSurface(g, terrainSurface(look)); floraPrograms(g, look.defines); return [flatProgram(g), ...mapPrograms(g), ...bakePrograms(g)];
  }

  async load(stage: StageData, layerSize: number, step: (done: number) => void) {
    this.air = AIRS[stage.spec.look];
    if (stage.spec.hill === 'grass') this.air = { ...this.air, rain: .46, wet: .82, lampPower: 2.4, fog: { ...this.air.fog, banks: .036, density: .00061, haze: .0003 } };
    else if (stage.spec.hill) this.air = { ...this.air, sunSide: stage.spec.hill === 'sand' ? -1.88 : 1.94 };
    if (stage.spec.practice) this.air = { ...this.air, sunSide: -1.25, sunElevation: .32, wet: 0, fog: { ...this.air.fog, banks: 0 } };
    const look = this.soil = stage.spec.practice ? PRACTICE : stage.spec.hill ? BANKS[stage.spec.hill] : GROUNDS[stage.spec.place]; this.wind[0] = 0.8; this.wind[1] = 0.6;
    // the soil of a place weighs 90 MB: two stages of one place share it, and it goes when another place comes
    const old = this.layers, drop = (l: { color: Tex; normal: Tex }) => { this.g.freeTexture(l.color); this.g.freeTexture(l.normal); }, fresh = old && this.layersOf === look ? null : loadLayers(this.g, look, layerSize, d => step(d * 0.6));
    const [layers] = await Promise.all([fresh ?? old!, this.sky.load(this.air, roadAhead(stage)), this.g.linked(this.foresee(stage.spec.place, stage.spec.hill))]).catch(problem => { fresh?.then(drop, () => {}); throw problem; }); this.layers = layers; this.layersOf = look;
    this.snowLine = stage.road.y.reduce((a, b) => Math.max(a, b), -1e9) + (look.snow ?? 120);
    this.terrain?.dispose(); this.terrain = null; if (old && old !== layers) drop(old); this.terrain = new Terrain(this.g, stage, look, layers); await breathe();
    this.things.length = 0; const t = this.terrain, slots: { base: number; count: number }[] = [];
    const slot = (kind: string, i: number) => (kind === 'main' ? 0 : kind === 'shadow' ? 1 + i : 6 + i);
    this.things.push({
      collect: (kind, i, v, ids) => { const base = ids.mark, count = t.list(ids, v.planes, v.planeCount, v.pos, kind === 'main' ? 1e9 : kind === 'shadow' ? (i === LAMP_VIEW ? 160 : 1200) : 900); slots[slot(kind, i)] = { base, count }; },
      draw: (pass, i, ids) => { const s = slots[slot(pass === 'g' ? 'main' : pass, i)]; t.draw(pass, ids, s.base, s.count, p => { this.underfoot?.(p); if (pass === 'probe') bindShadow(this.g, p, this.shadows.target.depth); else if (pass === 'g') { if (this.marks) this.marks.bind(p); else p.t('uTrackMap', this.black); } }); },
    });
    this.flora?.dispose(); this.flora = new Flora(this.g, look.defines, () => this.shadows.target.depth); this.flora.walls = look.walls ?? null; await this.flora.load(stage.scatter, this.library, layerSize, d => step(0.6 + d * 0.4), lateLook(stage.spec.place)?.sight);
    // All three woods are in view from the pits. Let the distant trees turn into pictures sooner here.
    if (stage.spec.practice) this.flora.kinds = this.flora.kinds.map(k => ({ ...k, ends: k.ends.map(d => d * .58) }));
    if (stage.spec.hill === 'rock') {
      // The whole wall is in view at once. Keep its outline, but reserve the fine stone for the few metres by the wheels.
      this.flora.kinds = this.flora.kinds.map(k => {
        const detail = k.name.startsWith('cliff_') ? .26 : .45, [near, middle, far] = k.ends;
        return { ...k, ends: [near * detail, middle * detail, far] };
      });
    }
    this.things.push(this.flora); await breathe();
    this.maps?.dispose(); this.maps = new WorldMaps(this.g, stage, (l, b) => t.drawFlat(l, b), this.flora.groups, this.air.sunGain > 0 ? this.sky.sunDir : null);
    this.shadows.fresh = true; this.reset = true; this.probe.restart();
  }

  /** a room of its own instead of the stage: the garage */ indoors = false; private seenLast: Drawable[] | null = null;
  /** Shows another scene for the length of `work`. What belongs to the stage is put aside and comes back untouched, so a stage may be loading meanwhile. */
  visit(guest: Partial<Guest>, work: () => void) {
    const mine = this as unknown as Record<string, unknown>, keep: Record<string, unknown> = {}; for (const k of Object.keys(guest)) keep[k] = mine[k];
    Object.assign(this, guest); try { work(); } finally { Object.assign(this, keep); }
  }

  render(dt: number) {
    const { g, view, main, ids, air, p } = this; if (!this.terrain && !this.indoors) return;
    if (this.things !== this.seenLast) { this.seenLast = this.things; this.reset = true; this.probe.restart(); } // another scene than in the last picture
    this.prevTime = this.time; this.time += dt; this.frame++; g.stats.draws = 0; g.stats.triangles = 0;
    const n = (this.frame % 32) + 1, jx = this.taa ? (halton(n, 2) - 0.5) * 2 / this.w : 0, jy = this.taa ? (halton(n, 3) - 0.5) * 2 / this.h : 0;
    view.aspect = this.outW / this.outH; view.update(jx, jy); if (this.reset) view.keep(); view.write(main, this.w, this.h);
    // A clear run-up between the gate and the hill. Once up there, the mist in the valley stretches away behind.
    const light = air.inversion ? .075 + .925 * smoothstep(air.inversion[1] - 13, air.inversion[1] + 5, view.pos[1]) : 1;
    const sunny = air.sunGain > 0, s = this.sky, f = air.fog, soil = this.soil, mist = soil === BANKS.grass ? 1 + 3.7 * Math.min(1, Math.max(0, view.pos[1] / 58)) : 1, warm = sunny ? Math.max(0.16, s.sunDir[1]) * soil.open * light / Math.PI : 0, lum = (c: ArrayLike<number>) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; // ground in the light lights the shade; w: the same between trees
    main.set4('Time', this.time, dt, this.frame, this.prevTime).set4('Sun', s.sunDir[0], s.sunDir[1], s.sunDir[2], sunny ? SHADOW_RANGE : 0).set4('SunCol', s.sunColor[0] * light, s.sunColor[1] * light, s.sunColor[2] * light, Math.tan(air.sunSize * Math.PI / 180));
    main.set('SH', s.sh).set4('Bounce', soil.back[0] * (s.ambient[0] + s.sunColor[0] * warm), soil.back[1] * (s.ambient[1] + s.sunColor[1] * warm), soil.back[2] * (s.ambient[2] + s.sunColor[2] * warm), lum(s.ambient) + (sunny ? lum(s.sunColor) * light * Math.max(0.16, s.sunDir[1]) * 0.3 : 0)).set4('Fog0', f.density * mist, f.falloff, 0, f.haze * mist).set4('Fog1', f.extinction[0], f.extinction[1], f.extinction[2], f.g).set4('Fog2', f.tint[0], f.tint[1], f.tint[2], sunny ? f.sun / s.lift /* the haze was set by eye and stays as it is */ : 0);
    main.set4('Fog3', ...(air.clouds ?? NO_CLOUDS)).set4('Wind', this.wind[0], this.wind[1], air.wind, this.time).set4('Weather', air.wet, air.rain, air.snow, air.aurora ?? 0).set4('Map', ...(this.maps?.bounds ?? [0, 0, 0, 0] as const));
    main.set4('Misc3', this.debug, this.snowLine, air.auroraTurn ?? 0, air.stars ?? 0);
    this.onFrame?.(main);
    // ---- decide what is visible from where
    this.terrain?.select(view.pos[0], view.pos[2]); ids.begin();
    if (this.reset) this.shadows.fresh = true; if (sunny) this.shadows.update(view, s.sunDir, main);
    for (const t of this.things) t.collect?.('main', 0, view, ids);
    if (sunny) this.shadows.cascades.forEach((c, i) => { if (c.due) for (const t of this.things) t.collect?.('shadow', i, c, ids); });
    const lit = this.lamps.on; if (lit) for (const t of this.things) t.collect?.('shadow', LAMP_VIEW, this.lamps.view, ids);
    const at = this.probeAt ?? view.pos, sides = this.probe.plan(at, main, view.pos, main.data.subarray(64, 128)); for (const f of sides) for (const t of this.things) t.collect?.('probe', f, this.probe.views[f], ids);
    const mirrors = this.rear.plan(this.behind, main, view.pos, main.data.subarray(64, 128)); if (mirrors) for (const t of this.things) t.collect?.('probe', REAR_VIEW, this.rear.view, ids);
    ids.send();
    // ---- draw
    if (sunny) g.time('shadows', () => this.shadows.render((_, i) => { for (const t of this.things) t.draw('shadow', i, ids); }));
    if (lit) g.time('lamps', () => this.lamps.render(main, () => { for (const t of this.things) t.draw('shadow', LAMP_VIEW, ids); }));
    g.time('probe', () => this.probe.render(sides, s, f => { for (const t of this.things) t.draw('probe', f, ids); }));
    if (mirrors) g.time('rear', () => this.rear.render(s, this.probe.skyP, () => { for (const t of this.things) t.draw('probe', REAR_VIEW, ids); }, () => this.dustBehind?.(this.rear)));
    main.use();
    g.time('things', () => { g.setTarget(this.gb); g.blend('none'); g.clearDepth(); g.depth(true, true); for (const t of this.things) t.draw('g', 0, ids); });
    const [G0, G1, VEL] = this.gb.color, Z = this.gb.depth!, half = [this.aoA.width, this.aoA.height, 1 / this.aoA.width, 1 / this.aoA.height] as const;
    g.time('ao', () => { g.setTarget(this.aoA); p.ao.use().t('uDepth', Z).t('uG1', G1).f('uHalf', ...half); g.full(p.ao); g.setTarget(this.aoB); p.aoBlur.use().t('uT', this.aoA.color[0]).t('uDepth', Z).f('uHalf', ...half); g.full(p.aoBlur); });
    const past = this.hist[(this.frame + 1) & 1], rNow = this.refl[this.frame & 1], rOld = this.refl[(this.frame + 1) & 1], k = 1 / this.reflScale;
    g.time('reflect', () => {
      g.setTarget(this.reflRaw); const q = p.reflect.use().t('uG0', G0).t('uG1', G1).t('uDepth', Z).t('uVel', VEL).t('uPrev', past.color[0]).t('uSky', s.tex).f('uSkyTurn', s.turn).f('uTrace', k, this.rayTracing ? 1 : 0, 0.6, 0); this.maps?.bind(q); this.probe.bind(q, view.pos); this.onReflect?.(q); g.full(q);
      g.setTarget(rNow); p.reflectBlend.use().t('uG0', G0).t('uG1', G1).t('uDepth', Z).t('uVel', VEL).t('uNow', this.reflRaw.color[0]).t('uHist', rOld.color[0]).f('uTrace', k, 0, 0, 0).f('uReset', this.reset ? 1 : 0); g.full(p.reflectBlend);
    });
    g.time('air', () => {
      const q = p.air.use().t('uDepth', Z).t('uNoise', this.mist).f('uLayer', ...(air.inversion ?? NO_CLOUDS)).f('uAir', f.banks * mist * 0.05, AIR_REACH, 0.5, 0); bindShadow(g, q, this.shadows.target.depth, this.lamps.target.depth); this.maps?.bind(q); g.setTarget(this.airA); g.full(q); g.setTarget(this.airB); p.airBlur.use().t('uT', this.airA.color[0]).t('uDepth', Z); g.full(p.airBlur);
    });
    g.time('light', () => {
      g.setTarget(this.hdr); const l = p.light.use().t('uG0', G0).t('uG1', G1).t('uDepth', Z).t('uAO', this.aoB.color[0]).t('uSky', s.tex).f('uSkyTurn', s.turn).t('uRefl', rNow.color[0]).f('uPetal', ...air.petal ?? NO_PETAL); this.probe.bind(l, view.pos);
      l.t('uAirT', this.airB.color[0]).f('uAir', f.banks * mist * 0.05, AIR_REACH, 1, 0); bindShadow(g, l, this.shadows.target.depth, this.lamps.target.depth); if (this.maps) { this.maps.bind(l); l.t('uFarSun', this.maps.far).f('uWide', ...this.maps.wide); } g.full(l);
    });
    if (mirrors) g.time('mirror', () => { g.setTarget(this.hdr); g.full(this.rear.bind(p.mirror.use().t('uG0', G0).t('uG1', G1).t('uDepth', Z), view.pos)); });
    if (this.veils.length) g.time('veils', () => {
      const c: VeilContext = { g, main, w: this.w, h: this.h, dt, time: this.time, depth: Z, shadow: this.shadows.target.depth!, lamps: this.lamps.target.depth!, solid: [G0, G1], maps: this.maps, bind: q => { q.t('uDepth', Z).f('uMasts', ...air.masts ?? NO_MASTS).v('uBlaze', this.fire ?? NO_FIRE); bindShadow(g, q, this.shadows.target.depth, this.lamps.target.depth); this.maps?.bind(q); } };
      for (const v of this.veils) { g.setTarget(this.hdr); g.depth(false, false); g.cull('none'); g.blend('premultiplied'); v.draw(c); } g.blend('none'); for (const v of this.veils) if (v.motion) { g.setTarget(this.moves!); v.motion(c); }
    });
    // ---- join with the past
    const now = this.hist[this.frame & 1], old = this.hist[(this.frame + 1) & 1], out = [this.outW, this.outH, 1 / this.outW, 1 / this.outH] as const;
    g.time('taa', () => { g.setTarget(now); p.taa.use().t('uNow', this.hdr.color[0]).t('uVel', VEL).t('uDepth', Z).t('uHist', old.color[0]).f('uOut', ...out).f('uReset', this.reset || !this.taa ? 1 : 0); g.full(p.taa); });
    let picture = now.color[0];
    if (this.motionBlur > 0) g.time('motion', () => {
      const k = Math.min(2, this.motionBlur / 60 / Math.max(dt, 1 / 240)); g.setTarget(this.tiles); p.tile.use().t('uVel', VEL).t('uDepth', Z).f('uK', 20, k, 0, 0); g.full(p.tile); g.setTarget(this.tiles2); p.neighbour.use().t('uT', this.tiles.color[0]); g.full(p.neighbour);
      g.setTarget(this.post); p.motion.use().t('uT', picture).t('uVel', VEL).t('uDepth', Z).t('uNow', this.hdr.color[0]).t('uTiles', this.tiles2.color[0]).f('uK', 20, k, 0.055, 0).f('uOut', ...out); g.full(p.motion); picture = this.post.color[0];
    });
    if (this.lens) g.time('defocus', () => {
      const f = 12 / Math.tan(view.fov / 2), F = Math.max(0.3, this.lens!.focus), far = Math.min(200, 1.5 * f / this.lens!.fstop * f / Math.max(1, F * 1000 - f) / 24 * this.outH / 2), most = Math.min(this.outH * 0.026, Math.max(far, far * 2.5));
      if (this.soft[0]?.width !== this.outW || this.soft[0].height !== this.outH) { this.soft.forEach(x => g.freeTarget(x)); this.soft = [0, 1].map(() => g.target([g.texture({ width: this.outW, height: this.outH, format: 'rgba16f' })], null)); }
      for (let i = 0; i < 2; i++) { g.setTarget(this.soft[i]); p.defocus.use().t('uT', picture).t('uDepth', Z).f('uK', F, far, most, i).f('uOut', ...out); g.full(p.defocus); picture = this.soft[i].color[0]; }
    }); else if (this.soft.length) { this.soft.forEach(x => g.freeTarget(x)); this.soft = []; }
    g.time('bloom', () => {
      g.setTarget(this.meterT); p.meter.use().t('uT', picture); g.full(p.meter); g.mips(this.meter); const e = this.eye[this.frame & 1], eo = this.eye[(this.frame + 1) & 1]; g.setTarget(e); p.adapt.use().t('uT', this.meter).t('uOld', eo.color[0]).f('uK', 8, air.adapt, air.exposure, this.reset ? 1 : 0); g.full(p.adapt);
      g.setTarget(this.grid[0]); p.gridFill.use().t('uT', this.meter).t('uExposure', e.color[0]); g.full(p.gridFill); g.setTarget(this.grid[1]); p.gridBlur.use().t('uT', this.grid[0].color[0]).f('uWay', 1, 0, 0, 0); g.full(p.gridBlur); g.setTarget(this.grid[0]); p.gridBlur.t('uT', this.grid[1].color[0]).f('uWay', 0, 1, 0, 0); g.full(p.gridBlur);
      let from = picture; this.bloom.forEach((b, i) => { g.setTarget(b); p.down.use().t('uT', from).f('uTexel', from.width, from.height, 1 / from.width, 1 / from.height).f('uFirst', i === 0 ? 1 : 0); g.full(p.down); from = b.color[0]; });
      for (let i = this.bloom.length - 2; i >= 0; i--) { const src = i === this.bloom.length - 2 ? this.bloom[i + 1].color[0] : this.bloomUp[i + 1].color[0]; g.setTarget(this.bloomUp[i]); p.up.use().t('uT', src).t('uBase', this.bloom[i].color[0]).f('uTexel', src.width, src.height, 1 / src.width, 1 / src.height).f('uMix', 0.6); g.full(p.up); }
    });
    g.time('final', () => {
      const a = air.grade, m = FILMS[this.film] ?? FILMS.none, wet = !!this.glass?.active, last = wet ? p.finalGlass : p.final; g.setTarget(null); last.use().t('uT', picture).t('uBloom', this.bloomUp[0].color[0]).t('uExposure', this.eye[this.frame & 1].color[0]).t('uGrid', this.grid[0].color[0]).f('uLocal', ...(this.local ?? air.local ?? (this.sky.lift > 1 ? SUNLIT : DULL)), 0, 0).f('uOut', ...out).f('uGradeA', a.contrast * m.contrast, a.saturation * m.saturation, a.warmth + m.warmth, this.grain ? 0.022 : 0).f('uLift', a.lift[0] + m.lift[0], a.lift[1] + m.lift[1], a.lift[2] + m.lift[2], this.stops).f('uGain', a.gain[0] * m.gain[0], a.gain[1] * m.gain[1], a.gain[2] * m.gain[2], 0).f('uLens', 0.04, 0.35, 0.0016, this.sharpen); if (wet) this.glass!.bind(last); g.full(last);
    });
    view.keep(); this.reset = false; g.collectTimes();
  }
}
