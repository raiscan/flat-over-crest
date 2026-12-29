import type { ScatterGroup } from '../contracts.ts';
import { fetchJSON, Overtaken, sharing, together } from '../shared/files.ts';
import { boxVisible } from './frame.ts';
import type { Device, Mesh, Program, Target, Tex } from './gl.ts';
import { loadGLB, uploadPart } from './glb.ts';
import { COMMON, FULL_VERTEX, HEAD } from './glsl.ts';
import { IDS_GLSL, type IdList } from './ids.ts';
import type { Pictures } from './pictures.ts';
import type { Drawable } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

export interface PlantEntry { name: string; file: string; kind: string; places: string[]; materials: Record<string, { color: string; normal: string; material: string }>; height: number; crownRadius: number; trunkRadiusAt1m: number; scaleRange?: [number, number]; colorVariation?: { hueDegrees: number[]; brightness: number[] }; /** a tree in blossom: petals fall from it */ bloom?: number; /** a stone in another colour than its picture has: grey granite becomes red sandstone, and nothing has to be downloaded for it */ tint?: [number, number, number] }
interface Lod { bark: Mesh | null; leaf: Mesh | null }
export interface Kind {
  name: string; entry: PlantEntry; lods: Lod[]; tex: Record<string, { col: Tex; nrm: Tex; mat: Tex }>; height: number; radius: number;
  /** distances (for scale 1) where each detail level ends; the last is where the far picture takes over, or where it vanishes */
  ends: number[]; /** the same for slow computers where trees blossom */ brief: number[]; layer: number; vary: [number, number, number, number]; rock: boolean; /** the bark pictures are darker than bark is */ bark: number; /** colour of the earth a stone lies in, and how much of it clings to the stone */ earth: [number, number, number, number];
}
const CELL = 32;
/** uCrown for trees in blossom: petals hand the light on to each other, so neither the single flower nor the crown gets dark */
const BLOSSOM: [number, number, number, number] = [0.24, 0.10, 1.8, 1];
const SIDE = new Float64Array(16), SORTED = 700, BLOOMS = (k: Kind) => !!k.entry.bloom;
/** an upright cylinder against the planes: trees are tall and narrow, and a ball round one would reach far into places where the tree is not */
function upright(p: Float64Array, count: number, x: number, y: number, z: number, r: number, half: number): boolean {
  for (let i = 0, o = 0; i < count; i++, o += 4) if (p[o] * x + p[o + 1] * y + p[o + 2] * z + p[o + 3] < -(r * SIDE[i] + half * Math.abs(p[o + 1]))) return false;
  return true;
}

/** plants.json or rocks.json → meshes and pictures */
export class Library {
  private kinds = new Map<string, Promise<Kind | null>>(); private plants!: Promise<Map<string, PlantEntry>>; private rocks!: Promise<Map<string, PlantEntry>>; private listed = false;
  constructor(private g: Device, private pictures: Pictures) {}
  private lists() {
    if (this.listed) return; this.listed = true; this.plants = fetchJSON<{ variants: PlantEntry[] }>('plants/plants.json').then(d => new Map(d.variants.map(v => [v.name, v])));
    type R = { file: string; tint?: [number, number, number]; places: string[]; sizeMeters: number[]; textures: { col: string; nrm: string; mat: string } };
    this.rocks = fetchJSON<Record<string, R>>('rocks/rocks.json').then(d => new Map(Object.entries(d).filter(([, r]) => r.file).map(([name, r]) => [name, { name, file: r.file, kind: 'rock', tint: r.tint, places: r.places, materials: { bark: { color: r.textures.col, normal: r.textures.nrm, material: r.textures.mat } }, height: r.sizeMeters[1], crownRadius: Math.max(r.sizeMeters[0], r.sizeMeters[2]) / 2, trunkRadiusAt1m: 0 }])), e => { if (e instanceof Overtaken) throw e; return new Map(); });
    for (const l of [this.plants, this.rocks]) l.catch(() => { this.listed = false; });
  }
  get(name: string): Promise<Kind | null> {
    const known = this.kinds.get(name); if (known) return sharing(known, () => this.get(name));
    const k: Promise<Kind | null> = this.load(name).catch(e => { if (e instanceof Overtaken) { if (this.kinds.get(name) === k) this.kinds.delete(name); throw e; } console.error(name, e); return null; }); this.kinds.set(name, k); return k;
  }
  /** lets go of all plants and rocks but these; what is still on its way goes as soon as it has come */
  keep(names: string[]) {
    const stay = new Set(names); for (const [name, job] of this.kinds) if (!stay.has(name)) { this.kinds.delete(name); job.then(k => {
      if (!k) return; for (const l of k.lods) { this.g.freeMesh(l.bark); this.g.freeMesh(l.leaf); } for (const t of Object.values(k.tex)) for (const x of [t.col, t.nrm, t.mat]) this.pictures.drop(x);
    }, () => {}); }
  }
  /** the pictures of these plants and rocks */
  async files(names: string[]): Promise<string[]> {
    this.lists(); const plants = await this.plants, rocks = await this.rocks, out = new Set<string>();
    for (const n of names) { const e = plants.get(n) ?? rocks.get(n), folder = plants.has(n) ? 'plants/' : 'rocks/'; if (e) for (const t of Object.values(e.materials)) for (const f of [t.color, t.normal, t.material]) out.add(folder + f); } return [...out];
  }
  private async load(name: string): Promise<Kind | null> {
    this.lists(); const plants = await this.plants, rocks = await this.rocks, e = plants.get(name) ?? rocks.get(name); if (!e) { console.warn(`no model called ${name}`); return null; }
    const rock = !plants.has(name), folder = rock ? 'rocks/' : 'plants/', lods: Lod[] = [], tex: Kind['tex'] = {};
    const sorts = Object.entries(e.materials), drop = (x: unknown) => { if (!Array.isArray(x)) this.pictures.drop(x as Tex); };
    const [nodes, ...pictures] = await together([loadGLB(folder + e.file), ...sorts.flatMap(([, t]) => [this.pictures.get(folder + t.color, 'color', 'repeat', 4), this.pictures.get(folder + t.normal, 'data', 'repeat', 4), this.pictures.get(folder + t.material, 'data', 'repeat', 2)])], drop);
    sorts.forEach(([m], i) => { tex[m] = { col: pictures[i * 3], nrm: pictures[i * 3 + 1], mat: pictures[i * 3 + 2] }; });
    for (let i = 0; i < 3; i++) {
      const node = nodes.find(n => n.name === 'lod' + i); if (!node) continue; const l: Lod = { bark: null, leaf: null };
      for (const p of node.parts) l[p.material === 'leaf' ? 'leaf' : 'bark'] = uploadPart(this.g, p); lods.push(l);
    }
    const h = e.height, big = e.kind === 'tree', k = Math.max(0.35, Math.min(1.6, h / 15));
    const airy = /birch/.test(name) ? 1.7 : e.bloom ? 1.18 : 1, /* one sees the sky through a birch: its coarser shape is all rags, so the fine one stays longer */ ends = big ? [24 * k * airy, 58 * k * Math.sqrt(airy), 125 * k] : e.kind === 'sapling' ? [12, 30, 70] : rock ? [14 + h * 10, 45 + h * 30, 220 + h * 120] : e.kind === 'grass' || e.kind === 'cover' ? [7, 18, 55] : [11, 28, 95];
    const v = e.colorVariation, vary: Kind['vary'] = v ? [v.hueDegrees[0], v.hueDegrees[1], v.brightness[0], v.brightness[1]] : [0, 0, 0.88, 1.12];
    const skin = e.materials.bark?.color ?? '', bark = /birch_bark/.test(skin) ? 1.4 : /(pine|scots|spruce)_bark/.test(skin) ? 2.9 : /granite|termite/.test(skin) ? 1 : /sakura_bark/.test(skin) ? 0.95 : /boulder_05/.test(skin) ? 0.72 /* bleached stone: under a low sun it looked like a white plastic bag */ : 1.5;
    const earth: Kind['earth'] = !rock || !/^(boulder|cliff|kopje)/.test(name) ? [0, 0, 0, 0] : /granite|kopje/.test(name) ? [0.300, 0.190, 0.095, 0.30] : /alpine|cliff/.test(name) ? [0.200, 0.168, 0.120, 0.62] : /ochre/.test(name) ? [0.400, 0.205, 0.100, 0.55] : [0.098, 0.090, 0.042, 0.55];
    return { name, entry: e, lods, tex, height: h, radius: e.crownRadius, ends, brief: [ends[0] * 0.4, ends[1] * 0.55, ends[2] * 0.62], layer: -1, vary, rock, bark, earth };
  }
}

const SNOW_ON = `
/** how much snow lies on this spot of a twig: face = which way the twig's flat side that we see looks, outward = the way the whole bough looks, uv = place in the picture */
float snowOn(vec3 face, vec3 outward, vec2 uv, float phase, float ao) { return smoothstep(-0.02, 0.44, mix(face.y, outward.y, 0.3) + (vnoise(uv * 16.0 + phase * 91.0) - 0.5) * 0.74 + (ao - 0.62) * 0.5) * smoothstep(-0.22, 0.04, face.y); }
`;
const PLACE_GLSL = `${IDS_GLSL}${SNOW_ON}
uniform sampler2D uPlaces; uniform vec4 uKind; // height, sway, distance at which the far picture takes over, 1 = it blooms: flowers are neither green nor waxy, and keep their own colour
uniform vec4 uCrown; // how strongly leaves differ from their neighbours, how much darker a crown is than its leaves, by how many steps the leaf pictures are sharpened
struct Spot { vec3 at; float yaw; float scale; vec2 lean; float rnd; float layer; float fade; };
Spot spot(int instance) {
  uint raw = fetchId(instance); int id = int(raw >> 8u) * 2; vec4 a = texelFetch(uPlaces, ivec2(id & 4095, id >> 12), 0), b = texelFetch(uPlaces, ivec2((id + 1) & 4095, (id + 1) >> 12), 0);
  Spot s; s.at = a.xyz; s.yaw = a.w; s.scale = b.x; s.lean = b.yz; s.layer = floor(b.w); s.rnd = b.w - s.layer; s.fade = float(raw & 255u); return s;
}
vec3 turnBy(Spot s, vec3 v) { float c = cos(s.yaw), k = sin(s.yaw); v = vec3(c * v.x + k * v.z, v.y, -k * v.x + c * v.z); v.yz += vec2(-v.z, v.y) * s.lean.x; v.xy += vec2(-v.y, v.x) * s.lean.y; return v; }
/** which pixels to leave out while one detail level hands over to the next */
bool gone(float fade, vec2 px) { if (fade < 0.5) return false; float n = ign(px); return fade < 128.0 ? n < fade / 127.0 : n >= (fade - 128.0) / 127.0; }
/**
 * A crown is never evenly lit: some leaves catch the light, their neighbours lie in the shade. Shadow pictures and small copies of the leaf pictures
 * lose that with distance, and trees turn into smooth, pale blobs. So: light and dark in leaf-sized cells that grow as soon as they get smaller than
 * two pixels (p = place in cells, w = width of a pixel in cells)
 */
float fleck(vec2 p, float w) { float l = max(log2(w * 2.2), 0.0), i = floor(l); p *= exp2(-i); return smoothstep(0.24, 0.72, mix(vnoise(p + 3.1), vnoise(p * 0.5 + 7.7), l - i)); }
/** wind: slow lean of the whole plant, slower waves along branches, quick flutter of leaves */
vec3 swayAt(vec3 at, float high, vec4 c, float t, float rnd) {
  float gust = 0.55 + 0.45 * sin(t * 0.37 + dot(at.xz, vec2(0.021, 0.034))) * sin(t * 0.23 + at.x * 0.013), w = uWind.z * gust; vec3 dir = vec3(uWind.x, 0.0, uWind.y);
  float ph = rnd * 6.283 + dot(at.xz, vec2(0.13, 0.17)); vec3 o = dir * high * high * uKind.x * 0.018 * w * (0.7 + 0.5 * sin(t * 1.1 + ph) + 0.2 * sin(t * 2.3 + ph * 1.7));
  float b = c.a * 6.283 + ph; o += (dir * sin(t * 2.1 + b) + vec3(0.0, 0.7, 0.0) * sin(t * 1.7 + b * 1.3)) * c.g * w * uKind.y; o += vec3(sin(t * 9.0 + b * 7.0), cos(t * 7.7 + b * 5.0), sin(t * 8.3 + b * 3.0)) * c.b * w * uKind.y * 0.22; return o;
}
`;

const plantSurface = (leaf: boolean) => ({
  name: leaf ? 'leaf' : 'bark', varyings: ['vec2 vUV', 'vec4 vCol', 'flat vec2 vPick', 'float vHigh'], twoSided: leaf,
  common: PLACE_GLSL, vertexHead: `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 4) in vec4 aColor;`,
  vertex: `
    Spot s = spot(gl_InstanceID); vec3 p = turnBy(s, aPosition * s.scale); float high = saturate(aPosition.y / uKind.x);
    vec3 base = s.at - uCam.xyz; rel = base + p + swayAt(s.at, high, aColor, uTime.x, s.rnd); prevRel = base + p + swayAt(s.at, high, aColor, uTime.w, s.rnd) + uCamDelta.xyz;
    normal = turnBy(s, aNormal); vUV = aUv; vCol = aColor; vPick = vec2(s.fade, s.rnd); vHigh = aPosition.y;`,
  surfaceHead: `uniform sampler2D uCol, uNrm, uMat; uniform vec4 uVary, uEarth; uniform vec3 uKindBark;
vec3 vary(vec3 c, float r) { float h = mix(uVary.x, uVary.y, r) * 0.01745, b = mix(uVary.z, uVary.w, fract(r * 7.31)); vec3 k = vec3(0.57735); c = c * cos(h) + cross(k, c) * sin(h) + k * dot(k, c) * (1.0 - cos(h)); return max(c, 0.0) * b; }
/** A load of snow closes the gaps between the needles and has a round edge: under it the twig's picture is read as if from far away. How many steps to add to do that */
float pillow(float size, vec2 uv, float now, float up) { vec2 a = dFdx(uv) * size, b = dFdy(uv) * size; return mix(now, max(now, 5.6 - 0.5 * log2(max(max(dot(a, a), dot(b, b)), 1e-6))), smoothstep(0.30, 0.72, up)); }
/** 0 where a needle or leaf is, dithered: close up a clean edge, far away the share of the pixel that is covered */
bool hole(float alpha, vec2 uv, vec2 px) { vec2 d = vec2(textureSize(uCol, 0)); vec2 a = dFdx(uv) * d, b = dFdy(uv) * d; float lod = saturate((0.5 * log2(max(dot(a, a), dot(b, b))) - uCrown.z) * 0.4), n = ign(px); return alpha * (1.0 + lod * 0.35) < mix(0.42 + 0.16 * n, 0.10 + 0.80 * n, lod); }`,
  surface: `
    if (gone(vPick.x, gl_FragCoord.xy)) discard;
    vec3 dx = dFdx(s.rel), dy = dFdy(s.rel);
    ${leaf ? `
    #ifdef SNOWY
    vec3 face = normalize(cross(dx, dy)); if (dot(face, s.rel) > 0.0) face = -face; float flat_ = abs(dot(face, normalize(s.rel))), up = snowOn(face, normalize(vNormal), vUV, vCol.a, vCol.r) * smoothstep(0.08, 0.38, flat_); /* white where one looks at the upper side of a bough, dark needles below */
    vec4 c = texture(uCol, vUV, pillow(float(textureSize(uCol, 0).x), vUV, -uCrown.z, up)); c.a *= smoothstep(0.07, 0.36, flat_); /* a twig seen along its edge is a splinter, white or green */ vec2 rim = 0.5 - abs(fract(vUV * 2.0) - 0.5); if (c.a < 0.99) c.a -= up * 0.7 * (1.0 - smoothstep(0.03, 0.20, min(rim.x, rim.y))); /* no load ends along the straight edge of its card */
    #else
    vec4 c = texture(uCol, vUV, -uCrown.z);
    #endif
    ` : 'vec4 c = texture(uCol, vUV, -0.9);'}
    ${leaf ? `if (hole(c.a, vUV, gl_FragCoord.xy)) discard;` : ''}
    vec3 m = texture(uMat, vUV, -0.5).rgb, t = texture(uNrm, vUV, -0.7).xyz * 2.0 - 1.0, n = normalize(vNormal);
    vec2 ux = dFdx(vUV), uy = dFdy(vUV); vec3 a = cross(dy, n), b = cross(n, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
    s.normal = normalize(T * k * t.x - B * k * t.y + n * max(t.z, 0.2)); s.geo = n;
    ${leaf ? `float reach = length(s.rel), fl = fleck(vUV * 40.0 + floor(vCol.a * 255.0 + 0.5) + floor(vPick.y * 97.0), max(length(ux), length(uy)) * 40.0); c.rgb *= mix(1.0, mix(0.46, 1.20, fl), uCrown.x * smoothstep(4.0, 20.0, reach)) * mix(1.0, 0.72, uCrown.y * smoothstep(0.2, 1.0, reach / uKind.z));` : ''}
    s.albedo = vary(c.rgb, vPick.y); s.rough = m.r; s.ao = vCol.r * mix(1.0, ${leaf ? 'm.b' : 'm.g'}, 0.8);
    float wet = uWeather.x; ${leaf
      ? 's.model = MODEL_LEAF; s.param = m.g * 0.8; s.albedo *= mix(1.0, 0.80, wet) * mix(vec3(0.80, 0.74, 0.86), vec3(0.97, 1.14, 1.08), uKind.w); s.albedo = min(s.albedo, vec3(0.93)); s.rough = mix(mix(max(s.rough, 0.45), 0.34, wet * 0.7), 0.85, uCrown.w * smoothstep(5.0, 30.0, reach));' /* far away a twig is many small mirrors that point every which way */
      : 's.albedo = min(mix(s.albedo * uKindBark, uEarth.rgb * (0.7 + 0.6 * m.g), uEarth.a * mix(0.40, 1.0, smoothstep(0.75, 0.15, vHigh / uKind.x + (vnoise(vUV * 23.0) - 0.5) * 0.5))) * mix(1.0, 0.70, wet), vec3(0.62)); /* a stone is stained by the bank it lies in, most of all at its foot */ s.rough = mix(max(s.rough, 0.5), 0.42, wet * 0.8);'}
    #ifdef MOOR
    if (uEarth.a > 0.0 && uKind.y == 0.0) {
      vec3 at = s.rel + uCam.xyz;
      float spore = .58 * vnoise(at.xz * 1.93 + at.y) + .42 * vnoise(at.xz * 12.6 - at.y * 7.6);
      float moss = smoothstep(.42, .68, spore + .21 * n.y - .15);
      vec3 stone = vec3(.85,.94,1.04) * (.005 + .31 * dot(s.albedo, vec3(.33)));
      s.albedo = mix(stone, vec3(.048,.061,.018) * (.39 + .95 * spore), moss);
      s.rough = mix(.33, .78, moss);
    }
    #endif
    #ifdef SNOWY
    ${leaf ? `float deep = smoothstep(0.42, 0.80, c.a) * 0.07, side = dot(dx, a); vec3 bulge = normalize(abs(side) * n - sign(side) * (dFdx(deep) * a + dFdy(deep) * b)); /* the load is thick in the middle and falls off towards its edge */
      s.normal = normalize(mix(s.normal, bulge, up)); s.ao = mix(s.ao, mix(0.55, 1.0, saturate(bulge.y * 0.7 + 0.45)), up * 0.7); up = smoothstep(0.18, 0.66, up); /* white or needles, seldom the grey between */`
      : 'float up = smoothstep(0.15, 0.65, n.y + (vnoise((s.rel + uCam.xyz).xz * 9.0 + vHigh * 3.0) - 0.5) * 0.7);'} s.albedo = mix(s.albedo, vec3(0.82, 0.85, 0.90), up); s.rough = mix(s.rough, 0.75, up); if (up > 0.5) { s.model = MODEL_SNOW; s.param = 0.3; }
    #endif`,
  shadow: leaf ? `if (texture(uCol, vUV, -uCrown.z * (1.0 - uKind.w)).a < 0.35 + 0.3 * ignStill(gl_FragCoord.xy)) discard;` : undefined,
});

/** All large plants and rocks: near ones as models, far ones as pictures baked from the models when the place loads. */
export class Flora implements Drawable {
  kinds: Kind[] = []; groups: { kind: Kind; data: Float32Array; count: number }[] = []; private places: Tex | null = null; private cells: { x: number; z: number; lo: number; hi: number; runs: { kind: number; first: number; count: number }[] }[] = [];
  private data = new Float32Array(0); private bark: SurfacePrograms; private leaf: SurfacePrograms; private far: SurfacePrograms;
  private lists: { kind: number; lod: number; base: number; count: number }[][] = []; private temp: Uint32Array[] = []; private tempN: number[] = [];
  private atlasA: Tex | null = null; private atlasB: Tex | null = null; private quad: Mesh; private info = new Float32Array(32 * 4);
  /** multiplies all distances where detail drops */
  reach = 1; /** metres outside a near shadow square from which a flat picture of a tree is enough */ flat = 10; crown: [number, number, number, number] = [1, 1, 1.8, 1];

  /** the colour of the stone field walls are made of here, and how much it covers the common one */ walls: readonly [number, number, number, number] | null = null;
  private snowy: boolean;
  constructor(private g: Device, defines: Record<string, string | number>, private shadow: () => Tex | null) {
    this.snowy = 'SNOWY' in defines;
    ({ bark: this.bark, leaf: this.leaf, far: this.far } = floraPrograms(g, defines));
    this.quad = g.mesh({ data: [{ bytes: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), stride: 8, attributes: [{ name: 'position', loc: 0, size: 2, type: 'f32', offset: 0 }] }], index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
  }

  /** `sight`: how much farther than usual bushes, grass and stones are seen here, by the beginning of their name; trees never vanish, they turn into pictures */
  async load(groups: ScatterGroup[], library: Library, atlasSize: number, step?: (d: number) => void, sight?: Record<string, number>) {
    const g = this.g; let done = 0;
    const got = await Promise.all(groups.map(async q => { const k = await library.get(q.kind); step?.(++done / groups.length); return { q, k }; })), good = got.filter((x): x is { q: ScatterGroup; k: Kind } => !!x.k && x.q.count > 0);
    if (sight) for (const x of good) { const far = Object.keys(sight).find(n => x.k.name.startsWith(n)); if (far) x.k = { ...x.k, ends: [x.k.ends[0], x.k.ends[1] * Math.sqrt(sight[far]), x.k.ends[2] * sight[far]] }; }
    this.kinds = good.map(x => x.k); this.groups = good.map(x => ({ kind: x.k, data: x.q.data, count: x.q.count })); const total = good.reduce((a, x) => a + x.q.count, 0), rows = Math.max(1, Math.ceil(total * 2 / 4096)), data = this.data = new Float32Array(4096 * rows * 4);
    // sort by square of ground, so that whole squares can be skipped at once
    const cells = new Map<number, { kind: number; i: number }[]>();
    good.forEach(({ q }, kind) => { for (let i = 0; i < q.count; i++) { const key = Math.floor(q.data[i * 8] / CELL) * 65536 + Math.floor(q.data[i * 8 + 2] / CELL); let c = cells.get(key); if (!c) cells.set(key, c = []); c.push({ kind, i }); } });
    let n = 0; this.cells = [];
    let layer = 0; for (const k of this.kinds) { k.layer = -1; if (k.entry.kind === 'tree' || k.entry.kind === 'sapling') k.layer = layer++; }
    for (const list of cells.values()) {
      list.sort((a, b) => a.kind - b.kind); const c = { x: 0, z: 0, lo: 1e9, hi: -1e9, runs: [] as { kind: number; first: number; count: number }[] };
      for (const { kind, i } of list) {
        const d = good[kind].q.data, o = i * 8, k = this.kinds[kind], w = n * 8; c.x = (Math.floor(d[o] / CELL) + 0.5) * CELL; c.z = (Math.floor(d[o + 2] / CELL) + 0.5) * CELL;
        data[w] = d[o]; data[w + 1] = d[o + 1]; data[w + 2] = d[o + 2]; data[w + 3] = d[o + 3]; data[w + 4] = d[o + 4]; data[w + 5] = d[o + 5]; data[w + 6] = d[o + 6]; data[w + 7] = Math.max(0, k.layer) + Math.min(0.999, d[o + 7]);
        c.lo = Math.min(c.lo, d[o + 1] - 0.5); c.hi = Math.max(c.hi, d[o + 1] + k.height * d[o + 4] * 1.05); const r = c.runs[c.runs.length - 1]; if (r && r.kind === kind) r.count++; else c.runs.push({ kind, first: n, count: 1 }); n++;
      }
      this.cells.push(c);
    }
    g.freeTexture(this.places); this.places = g.texture({ width: 4096, height: rows, format: 'rgba32f', filter: 'nearest', name: 'plant places' }); g.upload(this.places, data);
    this.temp = Array.from({ length: this.kinds.length * 4 }, () => new Uint32Array(1024)); this.tempN = new Array(this.kinds.length * 4).fill(0);
    this.bake(layer, atlasSize);
  }

  // ---- far pictures: each tree seen from 64 directions over the upper half of a ball
  private bake(layers: number, size: number) {
    const g = this.g; g.freeTexture(this.atlasA); g.freeTexture(this.atlasB); if (!layers) return;
    this.atlasA = g.texture({ kind: 'array', width: size, height: size, depth: layers, format: 'srgb8a', levels: 6, filter: 'mip', name: 'far trees colour' }); this.atlasB = g.texture({ kind: 'array', width: size, height: size, depth: layers, format: 'rgba8', levels: 6, filter: 'mip', name: 'far trees bumps' });
    const S = size * 2, a = g.texture({ width: S, height: S, format: 'srgb8a' }), b = g.texture({ width: S, height: S, format: 'rgba8' }), z = g.texture({ width: S, height: S, format: 'd24', filter: 'nearest' }), big = g.target([a, b], z);
    bakePrograms(g); const p = BAKE.program!.use(), F = 8, f = S / F;
    for (const k of this.kinds) {
      if (k.layer < 0) continue; g.setTarget(big); g.blend('none'); g.clearColor(0, 0.05, 0.06, 0.03, 0); g.clearColor(1, 0.5, 0.5, 1, 1); g.clearDepth(); g.depth(true, true); g.cull('none'); p.use();
      const R = Math.hypot(k.radius, k.height / 2) * 1.02; this.info.set([R, k.height / 2, k.radius / R, k.height * 0.42 / R], k.layer * 4);
      for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) {
        g.viewport(i * f, j * f, f, f); p.f('uDir', (i + 0.5) / F * 2 - 1, (j + 0.5) / F * 2 - 1).f('uSize', R, k.height / 2);
        for (const m of ['bark', 'leaf'] as const) { const mesh = k.lods[0][m]; if (!mesh) continue; const t = k.tex[m] ?? Object.values(k.tex)[0]; p.t('uCol', t.col).t('uNrm', t.nrm).t('uMat', t.mat).f('uLeaf', m === 'leaf' ? 1 : 0).f('uSnowy', this.snowy ? 1 : 0).f('uMost', k.entry.bloom ? 0.93 : 0.62).f('uGain', ...(m === 'leaf' ? k.entry.bloom ? [0.97, 1.14, 1.08] : [0.80, 0.74, 0.86] : [k.bark, k.bark, k.bark]) as [number, number, number]); g.draw(mesh); }
      }
      const out = g.target([this.atlasA, this.atlasB], null, { layer: k.layer }); g.setTarget(out); BAKE.shrink!.use().t('uA', a).t('uB', b).f('uFrame', size / F); g.full(BAKE.shrink!); g.freeTarget(out, false);
    }
    g.mips(this.atlasA); g.mips(this.atlasB); g.freeTarget(big);
  }

  private put(slot: number, id: number) { let t = this.temp[slot]; const n = this.tempN[slot]; if (n === t.length) { const b = new Uint32Array(n * 2); b.set(t); this.temp[slot] = t = b; } t[n] = id; this.tempN[slot] = n + 1; }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number>; zoom?: number }, ids: IdList) {
    const list = this.lists[kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index] ??= []; list.length = 0; this.tempN.fill(0);
    const [cx, cy, cz] = [v.pos[0], v.pos[1], v.pos[2]], H = CELL / 2, d = this.data, main = kind === 'main', [ex, ez] = main ? [cx, cz] : [this.eye[0], this.eye[1]]; if (main) { this.eye[0] = cx; this.eye[1] = cz; } const reach = this.reach * (main ? v.zoom ?? 1 : 1); if (main) this.seen = reach;
    // in the two near squares a tree far off towards the sun throws a soft shadow: one flat picture of it does, instead of layer upon layer of leaves
    const close = kind === 'shadow' && index < 2, [sx, sy, sz, away] = close ? [v.planes[16], v.planes[17], v.planes[18], v.planes[19] + this.flat] : [0, 0, 0, 0];
    const flat = this.reach < 0.7 && this.kinds.some(BLOOMS); // where trees blossom there are so many layers of leaves that slow computers get simpler trees, and flat pictures for their shadows
    const extra = kind === 'shadow' ? 1 : kind === 'probe' ? 2 : 0, limit = kind === 'shadow' ? [16, 48, 150, 520, 95][index] + 30 : kind === 'probe' ? 420 : 1e9;
    for (let i = 0; i < v.planeCount; i++) SIDE[i] = Math.hypot(v.planes[i * 4], v.planes[i * 4 + 2]);
    for (const c of this.cells) {
      const x = c.x - cx, z = c.z - cz; if (!boxVisible(v.planes, v.planeCount, x - H - 4, c.lo - cy, z - H - 4, x + H + 4, c.hi - cy, z + H + 4)) continue;
      const qx = Math.max(0, Math.abs(c.x - ex) - H), qz = Math.max(0, Math.abs(c.z - ez) - H), near = Math.hypot(qx, qz); if (near > limit) continue; const farD = near + CELL * 1.5;
      for (const r of c.runs) {
        const k = this.kinds[r.kind], impostor = k.layer >= 0, e = flat && impostor ? k.brief : k.ends, slot = r.kind * 4, last = e[2] * reach;
        if (near > last * 1.3) { if (impostor && !(kind === 'shadow' && index < 2)) for (let i = r.first, end = r.first + r.count; i < end; i++) this.put(slot + 3, i << 8); continue; }
        if (!impostor && near > last) continue;
        for (let i = r.first, end = r.first + r.count; i < end; i++) {
          const o = i * 8, s = d[o + 4], q = Math.hypot(d[o] - ex, d[o + 2] - ez) / (Math.min(s, 1.5) * reach);
          // whole trees and close plants are worth a closer look: squares of ground are coarse, and a tree just outside costs as much as one inside
          if (q < (impostor || kind === 'shadow' ? e[2] : e[1]) && !upright(v.planes, v.planeCount, d[o] - cx, d[o + 1] - cy + k.height * s * 0.5, d[o + 2] - cz, (k.radius + k.height * (Math.abs(d[o + 5]) + Math.abs(d[o + 6]))) * s + 0.6, k.height * s * 0.5 + 0.4)) continue;
          if (extra) {
            let l = q < e[0] ? extra - 1 : q < e[1] ? extra : q < e[2] ? 2 : 3; if (l > 3) l = 3;
            if (kind === 'shadow') { if (impostor && l < 3) l = q < e[0] * 0.8 ? 1 : 2; if ((index === 2 || index === 3) && l < 2) l = 2; if (close && impostor && (flat || (d[o] - cx) * sx + (d[o + 1] - cy + k.height * s * 0.5) * sy + (d[o + 2] - cz) * sz > away)) l = 3; } else if (impostor && l < 2) l = 2; // a shadow blurs with distance and a mirrored tree is small: neither needs the detail of the tree itself
            if (l < 3) this.put(slot + l, i << 8); else if (impostor) this.put(slot + 3, i << 8); continue;
          }
          let l = q < e[0] ? 0 : q < e[1] ? 1 : q < e[2] ? 2 : 3; if (l === 3 && !impostor) continue;
          const edge = l < 3 ? e[l] : 1e9, f = (q - edge * 0.88) / (edge * 0.12);
          if (f > 0) { const n = Math.min(127, Math.max(1, Math.round(f * 127))); this.put(slot + l, (i << 8) | n); if (l < 2 || impostor) this.put(slot + l + 1, (i << 8) | (128 + n)); } else this.put(slot + l, i << 8);
        }
      }
      void farD;
    }
    // nearest first, seen from the sun: leaves behind leaves then cost next to nothing
    if (close) { const far = (id: number) => { const o = (id >> 8) * 8; return d[o] * sx + d[o + 1] * sy + d[o + 2] * sz; }; for (let s = 0; s < this.temp.length; s++) { const n = this.tempN[s]; if (n > 1 && n < SORTED) this.temp[s].subarray(0, n).sort((a, b) => far(b) - far(a)); } }
    for (let s = 0; s < this.temp.length; s++) { const n = this.tempN[s]; if (!n || !ids.room(n)) continue; const base = ids.mark, t = this.temp[s]; for (let i = 0; i < n; i++) ids.push(t[i]); list.push({ kind: s >> 2, lod: s & 3, base, count: n }); }
  }
  private eye: [number, number] = [0, 0]; private seen = 1;

  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    const list = this.lists[pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 6 + index], g = this.g; if (!list || !this.places) return;
    if (pass === 'shadow') this.drawFar(pass, list, ids); // they are nearest the sun, and hide much of the rest
    for (const m of ['bark', 'leaf'] as const) {
      const p = this[m][pass].use(); p.t('uPlaces', this.places); if (pass === 'probe') bindShadow(g, p, this.shadow()); g.cull(m === 'leaf' ? 'none' : 'back');
      for (const l of list) { if (l.lod > 2) continue; const k = this.kinds[l.kind], mesh = k.lods[Math.min(l.lod, k.lods.length - 1)][m]; if (!mesh) continue; const t = k.tex[m] ?? Object.values(k.tex)[0];
        ids.bind(p, l.base); p.f('uKind', k.height, k.rock ? 0 : Math.min(0.12, k.height * 0.05), k.layer < 0 ? 1e6 : k.ends[2] * (pass === 'g' ? this.seen : this.reach), k.entry.bloom ? 1 : 0).f('uCrown', ...(k.entry.bloom ? BLOSSOM : this.crown)).t('uCol', t.col).t('uNrm', t.nrm).t('uMat', t.mat).v('uVary', k.vary).f('uKindBark', k.bark * (k.entry.tint?.[0] ?? 1), k.bark * (k.entry.tint?.[1] ?? 1), k.bark * (k.entry.tint?.[2] ?? 1)); const e = this.walls && k.name.startsWith('wall_') ? this.walls : k.earth; p.f('uEarth', e[0], e[1], e[2], this.snowy ? 0 : e[3]); g.draw(mesh, l.count); }
    }
    if (pass !== 'shadow') this.drawFar(pass, list, ids);
  }
  private drawFar(pass: 'g' | 'shadow' | 'probe', list: { kind: number; lod: number; base: number; count: number }[], ids: IdList) {
    const g = this.g; if (this.places && this.atlasA && this.atlasB && list.some(l => l.lod === 3)) { const p = this.far[pass].use(); p.t('uPlaces', this.places).t('uFarA', this.atlasA).t('uFarB', this.atlasB).v('uFar', this.info); if (pass === 'probe') bindShadow(g, p, this.shadow()); g.cull('none');
      for (const l of list) if (l.lod === 3) { ids.bind(p, l.base); p.v('uVary', this.kinds[l.kind].vary).f('uCrown', ...(this.kinds[l.kind].entry.bloom ? BLOSSOM : this.crown)).f('uBloom', this.kinds[l.kind].entry.bloom ? 1 : 0); g.draw(this.quad, l.count); } }
  }
  dispose() { this.g.freeTexture(this.places); this.g.freeTexture(this.atlasA); this.g.freeTexture(this.atlasB); this.g.freeMesh(this.quad); }
}
export const floraPrograms = (g: Device, defines: Record<string, string | number>) => ({ bark: compileSurface(g, { ...plantSurface(false), defines }), leaf: compileSurface(g, { ...plantSurface(true), defines }), far: compileSurface(g, { ...FAR_SURFACE, defines }) });
const BAKE: { program: Program | null; shrink: Program | null } = { program: null, shrink: null };
export const bakePrograms = (g: Device): Program[] => [BAKE.program ??= g.program('far:bake', BAKE_VERTEX, BAKE_FRAGMENT), BAKE.shrink ??= g.program('far:shrink', FULL_VERTEX, SHRINK_FRAGMENT)];
export type { Target };

const HEMI = `
vec3 hemiDir(vec2 e) { vec2 t = vec2(e.x + e.y, e.x - e.y) * 0.5; return normalize(vec3(t.x, 1.0 - abs(t.x) - abs(t.y), t.y)); }
vec2 hemiCoord(vec3 d) { d.y = max(d.y, 0.0); d /= abs(d.x) + abs(d.y) + abs(d.z); return vec2(d.x + d.z, d.x - d.z); }
void frameAxes(vec3 d, out vec3 r, out vec3 u) { r = normalize(cross(abs(d.y) > 0.999 ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0), d)); u = cross(d, r); }
`;
const BAKE_VERTEX = `${HEAD}${HEMI}
layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 4) in vec4 aColor; uniform vec2 uDir, uSize; out vec2 vUV; out vec3 vN, vP; out vec4 vC; flat out vec3 vD;
void main() { vec3 d = hemiDir(uDir), r, u; frameAxes(d, r, u); vec3 p = aPosition - vec3(0.0, uSize.y, 0.0); vUV = aUv; vN = aNormal; vC = aColor; vP = p; vD = d; gl_Position = vec4(dot(p, r) / uSize.x, dot(p, u) / uSize.x, 0.5 + 0.5 * dot(p, d) / uSize.x, 1.0); }`;
const BAKE_FRAGMENT = `${HEAD}
in vec2 vUV; in vec3 vN, vP; in vec4 vC; flat in vec3 vD; uniform sampler2D uCol, uNrm, uMat; uniform float uLeaf, uSnowy, uMost; uniform vec3 uGain;
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
${SNOW_ON} layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
void main() { vec4 c = textureLod(uCol, vUV, max(0.0, textureQueryLodLike())); if (uLeaf > 0.5 && c.a < 0.5) discard; vec3 m = texture(uMat, vUV).rgb; float ao = vC.r * mix(1.0, uLeaf > 0.5 ? m.b : m.g, 0.8); vec3 n = normalize(vN); a = vec4(min(c.rgb * uGain, vec3(uMost)), 1.0); /* as the near model colours them, or trees would change colour on the way */ if (uSnowy > 0.5 && uLeaf > 0.5) { vec3 face = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(face, vD) < 0.0) face = -face; a.rgb = mix(a.rgb, vec3(0.80, 0.83, 0.88), snowOn(face, n, vUV, vC.a, vC.r) * smoothstep(0.08, 0.38, abs(dot(face, vD)))); } b = vec4(n.x * 0.5 + 0.5, n.z * 0.5 + 0.5, ao, uLeaf > 0.5 ? 0.25 + m.g * 0.75 : 0.0); }`.replace('textureLod(uCol, vUV, max(0.0, textureQueryLodLike()))', 'texture(uCol, vUV, -0.5)');
/** half size, colour spread outwards into the empty part so edges stay clean */
const SHRINK_FRAGMENT = `${HEAD}in vec2 vUV; uniform sampler2D uA, uB; uniform float uFrame; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2, lo = (p / int(uFrame * 2.0)) * int(uFrame * 2.0), hi = lo + int(uFrame * 2.0) - 1; vec4 ca = vec4(0.0), cb = vec4(0.0); float cover = 0.0, ws = 0.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) cover += texelFetch(uA, p + ivec2(i, j), 0).a * 0.25;
  for (int r = 0; r <= 12 && ws < 0.5; r += r < 2 ? 1 : 2) for (int j = -r; j <= r + 1; j += max(1, r)) for (int i = -r; i <= r + 1; i += max(1, r)) { ivec2 q = clamp(p + ivec2(i, j), lo, hi); vec4 t = texelFetch(uA, q, 0); if (t.a > 0.5) { ca += t; cb += texelFetch(uB, q, 0); ws += 1.0; } }
  a = ws > 0.0 ? vec4(ca.rgb / ws, cover) : vec4(texelFetch(uA, p, 0).rgb, 0.0); b = ws > 0.0 ? cb / ws : vec4(0.5, 0.5, 0.6, 0.5); }`;

const FAR_SURFACE = {
  name: 'far', varyings: ['vec3 vRay', 'vec3 vEye', 'flat vec4 vSpot', 'flat vec4 vCrown', 'flat vec3 vSunny'], common: `${PLACE_GLSL}${HEMI}uniform vec4 uFar[32]; uniform float uBloom;
#ifdef SNOWY
#define FLECKS 0.45 // the snow, baked into the pictures, already brings light and dark
#else
#define FLECKS 1.0
#endif
`, vertexHead: `layout(location = 0) in vec2 aPosition;`,
  vertex: `
    Spot s = spot(gl_InstanceID); vec4 q = uFar[int(s.layer)]; float R = q.x * s.scale; vec3 mid = s.at + vec3(0.0, q.y * s.scale, 0.0) - uCam.xyz;
    #ifdef PASS_SHADOW
    vec3 d = uSun.xyz; mid -= d * R * 0.5; // a flat picture through the middle of the crown would cut it in two, one half lit, one dark; how a crown shades itself is worked out below
    #else
    #ifdef SINK
    mid.y -= SINK * 2.0 * q.y * s.scale * smoothstep(420.0, 1000.0, length(mid));
    #endif
    float away = uBloom * smoothstep(150.0, 340.0, length(mid)), grove = away > 0.0 ? smoothstep(0.40, 0.52, vnoise(s.at.xz * 0.014 + 3.0) * 0.8 + s.rnd * 0.2) : 1.0; mid.y -= away * 0.55 * q.y * s.scale; /* its trunk is thinner than a dot and the crown would hover; wild cherries stand in groups */
    vec3 d = normalize(-mid);
    #endif
    vec3 r, u; frameAxes(d, r, u); float tall = q.y / q.x, wide = sqrt(max(0.0, 0.961 - tall * tall)); /* only as big as the tree looks from here: most of a square round a spruce would be empty */
    vec3 p = (r * aPosition.x * min(1.0, wide * 1.22) + u * aPosition.y * min(1.0, abs(u.y) * tall + wide * (0.22 + sqrt(max(0.0, 1.0 - u.y * u.y))))) * R;
    #ifndef PASS_SHADOW
    p *= mix(1.0, grove, away);
    #endif
    rel = mid + p; prevRel = rel + uCamDelta.xyz; normal = d;
    float c = cos(s.yaw), k = sin(s.yaw); mat3 back = mat3(c, 0.0, k, 0.0, 1.0, 0.0, -k, 0.0, c); // world to plant
    vRay = back * p / R; vEye = back * d; vSpot = vec4(s.yaw, s.layer, s.fade, s.rnd); vCrown = vec4(q.z, q.w, q.y / q.x - q.w, R); vSunny = back * uSun.xyz;`,
  surfaceHead: `uniform sampler2DArray uFarA, uFarB; uniform vec4 uVary;
vec3 vary(vec3 c, float r) { float h = mix(uVary.x, uVary.y, r) * 0.01745, b = mix(uVary.z, uVary.w, fract(r * 7.31)); vec3 k = vec3(0.57735); c = c * cos(h) + cross(k, c) * sin(h) + k * dot(k, c) * (1.0 - cos(h)); return max(c, 0.0) * b; }
/** how much sunlight gets through to the side of the crown we see: the crown is an egg full of leaves, and light fades on its way through */
float sunThrough() {
  vec3 k = 1.0 / vCrown.xyx, p = (vRay - vec3(0.0, vCrown.z, 0.0)) * k, e = vEye * k, l = vSunny * k; float a = dot(e, e), b = dot(p, e), c = dot(p, p) - 1.0; p += e * (-b + sqrt(max(b * b - a * c, 0.0))) / a;
  a = dot(l, l); b = dot(p, l); c = dot(p, p) - 1.0; return exp(-0.32 * vCrown.w * max(0.0, -b + sqrt(max(b * b - a * c, 0.0))) / a);
}
/** one of the three nearest pictures, chosen by dither: over a few frames they blend */
vec3 farUV(float noise) {
  vec2 g = (hemiCoord(vEye) * 0.5 + 0.5) * 8.0 - 0.5, f = fract(g), i = floor(g); vec2 o = noise < f.x ? vec2(1.0, 0.0) : vec2(0.0), e = fract(noise * 7.7) < f.y ? vec2(0.0, 1.0) : vec2(0.0); vec2 c = clamp(i + o + e, 0.0, 7.0);
  vec3 d = hemiDir((c + 0.5) / 8.0 * 2.0 - 1.0), r, u; frameAxes(d, r, u); vec3 p = vRay - vEye * (dot(vRay, d) / max(dot(vEye, d), 0.2)); // slide along the view ray to this picture's plane
  vec2 q = vec2(dot(p, r), dot(p, u)) * 0.5 + 0.5; if (any(lessThan(q, vec2(0.004))) || any(greaterThan(q, vec2(0.996)))) return vec3(-1.0); return vec3((c + q) / 8.0, vSpot.y);
}
`,
  surface: `
    if (gone(vSpot.z, gl_FragCoord.xy)) discard; float noise = ign(gl_FragCoord.xy + 11.0); vec3 uv = farUV(noise); if (uv.x < 0.0) discard;
    vec2 dx = dFdx(vRay.xy) , dy = dFdy(vRay.xy); float px = length(fwidth(vRay)) * 0.5 * float(textureSize(uFarA, 0).x) / 8.0, lod = clamp(log2(max(px, 1e-3)) - 0.6, 0.0, 5.0);
    vec4 c = textureLod(uFarA, uv, lod); if (c.a * (1.0 + lod * 0.18) < 0.30 + 0.35 * fract(noise * 3.3)) discard; vec4 b = textureLod(uFarB, uv, lod);
    vec2 xz = b.rg * 2.0 - 1.0; vec3 n = vec3(xz.x, sqrt(max(0.0, 1.0 - dot(xz, xz))), xz.y); float cy = cos(vSpot.x), sy = sin(vSpot.x); s.normal = normalize(vec3(cy * n.x + sy * n.z, n.y, -sy * n.x + cy * n.z)); s.geo = s.normal;
    float crown = smoothstep(0.04, 0.22, b.a); c.rgb *= mix(1.0, mix(0.46, 1.20, fleck(fract(uv.xy * 8.0) * 70.0 + floor(vSpot.w * 97.0), length(fwidth(vRay)) * 35.0)), uCrown.x * crown * FLECKS) * mix(1.0, 0.72, uCrown.y * crown);
    s.albedo = vary(c.rgb, vSpot.w) * mix(1.0, 0.80, uWeather.x); if (uBloom > 0.0) s.albedo *= mix(vec3(1.0), vec3(0.72, 0.58, 0.63) * smoothstep(-1.1, 0.5, vRay.y / vCrown.y), smoothstep(1.0, 2.8, lod)); /* across a valley a cherry is a pale smudge in the wood, with its foot in the dark */ s.ao = b.b; s.rough = 0.85; s.model = MODEL_LEAF; s.param = b.a * 0.55;
    if (uSun.w > 0.0) { float nl = dot(s.normal, uSun.xyz), want = (saturate(nl * 0.8 + 0.2) * mix(1.0, sunThrough(), crown) - 0.2) * 1.25; s.normal = uSun.xyz * want + normalize(s.normal - uSun.xyz * nl + 1e-4) * sqrt(max(0.0, 1.0 - want * want)); } // the light pass knows only the normal: turn it until the sun gives as much as gets through
`,
  shadow: `vec3 uv = farUV(0.5); float fine = clamp(log2(max(length(fwidth(vRay)) * 0.0625 * float(textureSize(uFarA, 0).x), 1e-3)), 0.0, 2.0); if (uv.x < 0.0 || textureLod(uFarA, uv, fine).a < 0.65 + 0.35 * ignStill(gl_FragCoord.xy)) discard; /* lets through as much sun as real layers of leaves (tools/sunlight.ts) */`,
};
