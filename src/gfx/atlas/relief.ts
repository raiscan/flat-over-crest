import { Rng } from '../../shared/rng.ts';
import { landmarks } from './landmarks.ts';
import { village } from './village.ts';
import { RUNWAY, SURVEY, type Isle } from '../../shared/privateer/world.ts';
import { ways } from './ways.ts';
import { rise, tint, trace } from './coast.ts';
import { Kit, Material } from './kit.ts';

const { abs, hypot, max } = Math;
let waterline: ReturnType<typeof trace>;
const profile = (x: number, z: number) => rise(x, z, (waterline ??= trace())(x, z));
export function height(_id: Isle, x: number, z: number) { return max(0, profile(x, z)); }

/** One continuous cast. The water is varnished flat in the vertex shader. Keep the depth below it to shade the shallows. */
function* plaster(k: Kit, small: boolean) {
  const nx = small ? 188 : 336, nz = small ? 140 : 250, dx = 18.6 / nx, dz = 13.8 / nz, rng = new Rng(692);
  const field = new Float32Array((nx + 3) * (nz + 3)), stride = nx + 3;
  for (let j = -1; j <= nz + 1; j++) {
    for (let i = -1; i <= nx + 1; i++) field[(j + 1) * stride + i + 1] = profile((i - nx / 2) * dx, (j - nz / 2) * dz);
    if (j % 7 === 6) yield;
  }
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const n = (j + 1) * stride + i + 1, y = field[n]!, x = dx * (i - nx / 2), z = dz * (j - nz / 2);
      const sx = (max(0, field[n - 1]!) - max(0, field[n + 1]!)) / (2 * dx), sz = (max(0, field[n - stride]!) - max(0, field[n + stride]!)) / (2 * dz);
      const q = k.vertex(x, y, z, tint(x, z, y), Material.Plaster, rng.range(.975, 1.025), sx, sz);
      if (i && j && max(y, field[n - 1]!, field[n - stride]!, field[n - stride - 1]!) > -.68) k.face(q, q - 1, q - nx - 2, q - nx - 1);
    }
    if (j % 9 === 8) yield;
  }
}

function trees(k: Kit, id: Isle, small: boolean) {
  const [cx, cz, w, d] = SURVEY[id], rng = new Rng(692, cx * 100);
  for (let i = 0; i < (small ? 62 : 138); i++) {
    const x = cx + w * rng.range(-1, 1), z = cz + d * rng.range(-1, 1), y = height(id, x, z);
    if (y < 0.17 || y > 0.77 || id === 'village' && hypot(x / 2.57, z / 2.05) < 1 || id === 'lava' || id === 'mainland' && abs(x - RUNWAY[0]) < 0.64 && abs(z - RUNWAY[1]) < 0.36 || id === 'island' && abs(hypot((x - cx) / w, (z - cz) / d) - 0.58) < 0.18) continue;
    const h = rng.range(0.15, 0.41), pink = id === 'sakura', dry = id === 'outback' || id === 'savanna' || id === 'terra';
    if (dry && rng.chance(0.76)) continue;
    k.lathe(x, y - 0.08, z, 0.023, h * 0.7 + 0.08, 0.016, 0x624432, Material.Paint, 5);
    const colour = pink ? rng.pick([0xff9eae, 0xffc0c5, 0xf889a2]) : rng.pick([0x306743, 0x135745, 0x366736, 0x578033]);
    if (pink || dry) {
      k.puff(x, y + h * 0.7, z, h * 0.47, h * (dry ? 0.17 : 0.39), colour);
      if (!small && pink) k.puff(x - 0.06, y + h * 0.84, z, h * 0.33, h * 0.27, 0xffc5cf);
    } else {
      k.lathe(x, y + h * 0.21, z, h * 0.31, h * 0.71, 0, colour, Material.Felt, 6);
      k.lathe(x, y + h * 0.48, z, h * 0.25, h * 0.59, 0, id === 'noel' || id === 'fjell' ? 0xf5ffff : colour, Material.Felt, 6);
    }
  }
}
export function* model(small: boolean, bare = false) {
  const k = new Kit();
  k.box(0, -0.92, 0, 80, 0.55, 80, 0x744136, 0, 1, Material.Wood);
  k.box(0, -0.34, 0, 18.6, 0.335, 13.8, 0x16546d, 0, 1, Material.Sea);
  for (const i of [-1, 1]) {
    k.box(i * 9.48, -0.36, 0, 0.36, 0.47, 14.52, 0x8b462b, 0, 1, Material.Wood);
    k.box(0, -0.36, i * 7.08, 18.6, 0.47, 0.36, 0x8b462b, 0, 1, Material.Wood);
    k.box(i * 9.35, 0.11, 0, 0.035, 0.014, 14, 0xeabc65, 0, 1, Material.Brass);
    k.box(0, 0.11, i * 6.95, 18.7, 0.014, 0.035, 0xeabc65, 0, 1, Material.Brass);
  }
  yield* plaster(k, small);
  yield* ways(k, profile, bare);
  if (bare) return k;
  for (const id of Object.keys(SURVEY) as Isle[]) { trees(k, id, small); yield; }
  yield* landmarks(k, height, small);
  village(k, small);
  return k;
}
