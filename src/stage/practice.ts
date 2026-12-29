/** Three short closed roads on the same shelf. They share the pits, the ground and one table of metres. */
import { Hit, LEVEL_CELL, Surface, TILE_N, TILE_CELLS, type PropPlacement, type RoadData, type StageData } from '../contracts.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';
import { Noise2 } from '../shared/noise.ts';
import { ARCH, CANNON, LINE, LOOPS, PITS, RAMP, SPARE_MILE, loopAt, type Loop } from '../shared/privateer/track.ts';
import { Rng } from '../shared/rng.ts';
import type { RawTile } from './carve.ts';
import { dcos, dsin } from './dmath.ts';
import { createGround } from './ground.ts';
import { EARLY } from './kinds.ts';
import { ring, type Point } from './lap.ts';
import { jumpShape } from './profile.ts';
import { traceRoute } from './route.ts';
import { Collector } from './scatter.ts';
import { assemble, listTiles, type TileId } from './tiles.ts';

const CORNERS: Record<Loop['name'], Point[]> = {
  Gravel: [[0,-417,21], [127,-168,120], [76,-46,70], [146,41,45], [82,122,41], [151,308,72], [0,308,66]],
  Tarmac: [[0,-510,23], [-116,-240,136], [-177,-55,85], [-88,25,46], [-165,124,45], [-171,310,72], [0,310,69]],
  Snow: [[0,-392,22], [142,-96,122], [135,10,79], [67,94,54], [153,295,74], [0,295,59]],
};
const YARD = LINE + PITS;
const lane = (x: number, z: number) => Math.max(-156 - x, x - 227, Math.abs(z - YARD) - 8 - 10 * smoothstep(36, 18, Math.abs(x + 32)));
const snow = (x: number, z: number) => smoothstep(150, 208, x + 17 * dsin(z / 29));

export function practiceRoad(): RoadData {
  const count = SPARE_MILE.length + 1, f = () => new Float32Array(count);
  const road: RoadData = { s0: 0, length: SPARE_MILE.length, count, x: f(), y: f(), z: f(), psi: f(), k: f(), grade: f(), bank: f(), halfL: f(), halfR: f(), surface: new Uint8Array(count), wide: [f().fill(96), f().fill(96)] };
  for (const l of LOOPS) {
    const { route, k } = ring(CORNERS[l.name], [0, LINE], l.length); route.x += l.x; route.z += LINE * (1 - k);
    const line = traceRoute(route);
    for (const a of ['x', 'z', 'psi', 'k'] as const) road[a].set(line[a].subarray(-line.s0, l.length - line.s0), l.base);
    for (const side of [road.halfL, road.halfR]) side.fill(l.half, l.base, l.base + l.length);
    road.surface.fill(l.surface, l.base, l.base + l.length);
  }
  // The profile includes the far end of its last lap.
  for (const a of [road.x, road.z, road.psi, road.k, road.halfL, road.halfR, road.surface]) a[road.length] = a[LOOPS[2].base];
  return road;
}

/** The nearest metre on a four-metre grid. Refine it on the ground, taking care to go round each ring's own join. */
function survey(road: RoadData) {
  const size = 321, mid = (size - 1) / 2, best = new Float32Array(size * size).fill(115 * 115), where = new Int16Array(best.length).fill(-1);
  const cos = road.psi.map(dcos), sin = road.psi.map(dsin);
  for (let i = 0; i < road.length; i += 3) {
    const a = road.x[i], b = road.z[i], u = Math.round(a / 4), v = Math.round(b / 4);
    for (let j = v - 29; j <= v + 29; j++) for (let k = u - 29; k <= u + 29; k++) {
      const q = mid + k + (mid + j) * size, r = (4 * k - a) ** 2 + (4 * j - b) ** 2;
      if (r < best[q]) { where[q] = i; best[q] = r; }
    }
  }
  const at = { s: 0, d: 100, i: 0 };
  return (x: number, z: number) => {
    const a = Math.abs(x) > 630 || Math.abs(z) > 630 ? -1 : where[mid + Math.round(x / 4) + size * (mid + Math.round(z / 4))];
    if (a < 0) { at.s = at.i = 0; at.d = 100; return at; }
    const { base, length } = loopAt(a);
    let r = Infinity, i = a;
    for (let j = a - 5; j <= a + 5; j++) {
      const k = j < base ? j + length : j >= base + length ? j - length : j;
      const dd = (x - road.x[k]) ** 2 + (z - road.z[k]) ** 2;
      if (dd < r) { i = k; r = dd; }
    }
    const dx = x - road.x[i], dz = z - road.z[i], d = dx * cos[i] - dz * sin[i], s = i - dx * sin[i] - dz * cos[i];
    at.i = i; at.s = s < base ? s + length : s >= base + length ? s - length : s;
    at.d = r < 225 ? d : Math.min(Math.sqrt(r), 100) * (d < 0 ? -1 : 1);
    return at;
  };
}

function cut(road: RoadData, noise: Noise2, near: ReturnType<typeof survey>) {
  const jump = Float32Array.from({ length: 273 }, (_, i) => jumpShape(i / 2 - 53, 1.74));
  return ({ level, ix, iz }: TileId): RawTile => {
    const cell = LEVEL_CELL[level], n = TILE_N * TILE_N, height = new Float32Array(n), d = new Float32Array(n), s = new Float32Array(n), mask = new Uint8Array(n * 4);
    for (let j = 0, o = 0; j < TILE_N; j++) for (let k = 0; k < TILE_N; k++, o++) {
      const x = (ix * TILE_CELLS + k - 1) * cell, z = (iz * TILE_CELLS + j - 1) * cell;
      const p = near(x, z), a = Math.abs(p.d), edge = a - road.halfL[p.i], yard = lane(x, z), verge = Math.min(edge, yard);
      d[o] = p.d; s[o] = p.s;
      const loose = road.surface[p.i] === Surface.Gravel, winter = road.surface[p.i] === Surface.Snow;
      const patch = noise.at(x / 14, z / 14), grit = noise.at(x / 2.2, z / 2.2), away = smoothstep(0, 16, verge);
      const ridge = Math.max(0, Math.abs(x) - 395, -z - 422, z - 355), shoulders = smoothstep(0, 135, ridge);
      let y = (5 * noise.at(x / 260, z / 260) + .85 * noise.at(x / 94, z / 94)) * smoothstep(45, 185, Math.abs(z - YARD));
      if (ridge > 0) y += shoulders * (Math.min(2100, ridge) * (.024 + .159 * noise.ridged(x / 960, z / 960, 5) + .033 * noise.fbm(x / 535, z / 535, 3)) + 12 * noise.fbm(x / 87, z / 87, 4));
      y += away * (.66 + .7 * patch + .16 * grit + 3.8 * noise.at(x / 52, z / 52));
      const lip = (LINE - z - RAMP + 53) * 2;
      if (Math.abs(x) < 24 && lip >= 0 && lip < jump.length - 1) y += lerp(jump[lip | 0], jump[(lip | 0) + 1], lip % 1) * smoothstep(24, 8, Math.abs(x));
      y -= .055 * Math.min(1, (a / 5.9) ** 2);
      if (loose || winter) y += .011 * grit * smoothstep(1, 8, Math.abs(z - LINE));
      const drift = winter ? smoothstep(.15, 2.1, edge) * smoothstep(6, 2, edge) * smoothstep(0, 5, yard) : 0;
      y += drift * (.28 + .14 * patch + .07 * grit);
      height[o] = y;
      // Packed under the wheels, still white where the plough has tipped it out. The snow keeps on the far side of the ridge.
      const ice = Math.max(winter ? smoothstep(18, 9, edge) : 0, snow(x + 32 * noise.at(x / 53, z / 40) + 17 * patch + 4 * grit, z) * smoothstep(2, 9, edge)) * Math.max(smoothstep(188, 207, x + 4 * grit), smoothstep(-2, 4, yard));
      const pressed = winter ? smoothstep(1.2, -.55, edge + .32 * grit) : 0;
      const gravel = Math.max(loose ? smoothstep(1.1, -.2, edge + .3 * grit) : 0, smoothstep(1, -.4, yard + .6 * grit) * smoothstep(-1, .2, edge));
      mask[4 * o + 1] = 255 * ice;
      mask[4 * o + 2] = Math.max(83 * gravel, 255 * pressed);
      mask[4 * o + 3] = 230 * smoothstep(-.5, .24, verge) * (1 - ice) * (.69 + .26 * patch);
    }
    return { level, ix, iz, height, d, s, mask };
  };
}

function wood(out: Collector, h: (x: number, z: number) => number, noise: Noise2, near: ReturnType<typeof survey>) {
  const rng = new Rng(SPARE_MILE.seed, 401);
  for (let i = 0; i < 23500; i++) {
    const x = rng.range(-645, 645), z = rng.range(-680, 590), p = near(x, z), d = Math.abs(p.d), yard = lane(x, z);
    const cold = snow(x, z) > .64, trees = cold ? EARLY.fjell : EARLY.jarvi;
    if (d < 12 || yard < 8 || (x - CANNON.x) ** 2 + (z - CANNON.z) ** 2 < 230) continue;
    const grove = noise.at(x / 64, z / 64);
    if (grove < -.17 && rng.chance(.93) || d > 65 && rng.chance(.55)) continue;
    const stone = rng.chance(.06), small = !stone && (d < 20 || rng.chance(.22));
    if (!small && (d < 19 || yard < 15)) continue;
    const list = stone ? trees.rock : small ? trees.bush : cold ? trees.spruce : rng.chance(.50) ? trees.broad : rng.chance(.5) ? trees.pine : trees.spruce;
    const sp = rng.pick(list), scale = rng.range(...sp.scale) * (stone ? 1.8 : 1);
    const y = h(x, z) - ((sp.sink ?? .1) + (stone ? .12 : 0)) * scale;
    out.add(sp, x, y, z, rng.next() * 6.28, scale, rng.range(-sp.lean, sp.lean), rng.range(-sp.lean, sp.lean), rng.next());
    if (sp.radius && d < 95) out.circle(x, z, sp.radius * scale, y + sp.height * scale, stone ? Hit.Rock : Hit.Tree);
  }
}

function kit(road: RoadData, out: Collector, h: (x: number, z: number) => number) {
  const props: PropPlacement[] = [];
  function put(type: string, x: number, z: number, yaw = 0, n?: number, s = 0, d = 0) {
    const y = h(x, z); props.push({ type, x, y, z, yaw, n, s, d, seed: 1700 + props.length }); return y;
  }
  for (const l of LOOPS) {
    const mark = (type: string, along: number, d: number, n?: number) => {
      const i = l.base + (along + l.length) % l.length, psi = road.psi[i];
      put(type, road.x[i] + d * dcos(psi), road.z[i] - d * dsin(psi), type === 'finish' ? psi : psi + Math.PI, n, i, d);
    };
    mark('stripes0', 0, 0);
    for (const side of [-1, 1]) {
      mark('flags', 0, side * (l.half + .7), 1);
      for (let s = -40; s < 0; s += 10) mark('cone', s, side * (l.half + .2));
      if (l.trap) mark('speed', l.trap, side * (l.half + 1.2));
    }
    const sign = l.name.toLowerCase();
    mark(sign, -27, l.half + 2.4);
    mark('hundred', l.bend - 100, -l.half - 1);
    mark('fifty', l.bend - 50, -l.half - 1);
    for (let i = 0; i < 5; i++) mark(l.x < 0 ? 'arrow_L' : 'arrow_R', l.bend + 22 + i * 10, (l.x < 0 ? 1 : -1) * (l.half + 2));
    for (let i = 0; i < l.length; i += 7) {
      const k = road.k[l.base + i], dir = Math.sign(k);
      if (Math.abs(k) > .012) mark('cone', i, -dir * (l.half + .3));
      if (l.surface === Surface.Snow && i % 28 === 0 && Math.abs(l.length - i - PITS) > 14) for (const side of [-1, 1]) mark('snowpole', i, side * 8.4);
    }
    if (l.surface === Surface.Gravel) {
      mark('finish', ARCH, 0, 12);
      for (const side of [-1, 1]) { mark('flags', ARCH - 12, side * 6.1, 1); mark('jump', RAMP - 19, side * 7.6); }
    }
  }
  const hut = put('cabin', -34, 203), van = put('parked', -22, 196, .92, 2), gun = put('cannon', CANNON.x, CANNON.z);
  out.circle(-34, 203, 3.6, hut + 5, Hit.Building); out.circle(-22, 196, 1.4, van + 2, Hit.Building); out.circle(CANNON.x, CANNON.z, 1.4, gun + 3, Hit.Building);
  for (const x of [-50, -48, -46, -44, -16, -14]) put('tyres', x, 195);
  put('tea', -40, 198); put('west', -11, 170, Math.PI); put('east', 11, 170, Math.PI);
  return props;
}

export function makeTrack(): StageData {
  const road = practiceRoad(), noise = new Noise2(SPARE_MILE.seed), near = survey(road);
  const raw = listTiles({ spec: SPARE_MILE, track: { road }, branches: [] }).flat().map(cut(road, noise, near));
  const terrain = assemble(raw), out = new Collector();
  const stage: StageData = { spec: { ...SPARE_MILE }, road, terrain, scatter: [], props: [], colliders: { circles: new Float32Array(), segments: new Float32Array() },
    cameras: [], notes: [], splits: [], medals: { gold: 0, silver: 0, bronze: 0 } };
  const { height } = createGround(stage);
  for (let i = 0; i < road.count; i++) road.y[i] = height(road.x[i], road.z[i]);
  for (const { base, length } of LOOPS) for (let i = 0; i < length; i++) road.grade[base + i] = .5 * (road.y[base + (i + 1) % length] - road.y[base + (i + length - 1) % length]);
  road.grade[road.length] = road.grade[LOOPS[2].base];
  wood(out, height, noise, near);
  stage.scatter = out.groups(); stage.props = kit(road, out, height);
  stage.colliders = { circles: new Float32Array(out.circles), segments: new Float32Array(out.segments) };
  return stage;
}
