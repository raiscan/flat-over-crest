import { Rng } from '../../shared/rng.ts';
import { landmarks } from './landmarks.ts';
import { village } from './village.ts';
import { ISLES, type Isle } from '../../shared/privateer/world.ts';
import { Kit, Material, tau } from './kit.ts';

const { sin, cos, abs, hypot, max, min } = Math;
const turf: Record<Isle, number> = {
  lava: 0x504946, glen: 0x78934b, fjell: 0xe7f6ff, noel: 0xeaf6ff, jarvi: 0xa6a642,
  coast: 0x86a453, mainland: 0xb6b677, village: 0x92ab50, col: 0x8ba262, sakura: 0x94b571,
  island: 0x87ad53, savanna: 0xe1b359, terra: 0xcd7542, outback: 0xbc5429,
};
export function height(id: Isle, x: number, z: number) {
  const [cx, cz, w, d] = ISLES[id], a = (x - cx) / w, b = (z - cz) / d, u = x * 2.4, v = z * 2.7;
  const chop = 0.064 * sin(u + v * 1.6) + 0.068 * cos(v - u * 1.4) + 0.027 * sin(u * 3 - v * 1.7) + 0.009 * cos(u * 4 + v * 4);
  let edge = 0.94 - hypot(a, b) + chop;
  if (id === 'village') edge = max(edge, 0.97 - hypot(a, b));
  if (id === 'glen' || id === 'jarvi') edge = min(edge, hypot((a - b * 0.46) * 2.7, (b - 0.09) * 1.18) - 0.51 + chop);
  if (id === 'jarvi') edge = min(edge, hypot(a + 0.5, b - 0.26) - 0.19 + chop);
  const flat = min(1, max(0, edge * 6)), back = max(0, 1 - hypot(a, b + 0.32)), ridge = max(0, 1 - hypot(a * 0.82, (b + 0.32) * 1.13) + chop);
  let peak = 0.34 * ridge;
  if (id === 'village' || id === 'mainland') peak = 0;
  if (id === 'col' || id === 'fjell') peak = (ridge + 0.11 * sin(u * 2 + v) * ridge) * 1.48;
  if (id === 'lava') peak = min(1.02, back * 1.32) - 0.26 * max(0, back * 7 - 5.9);
  if (id === 'coast') peak = 0.24 + ridge * 0.33;
  if (id === 'savanna' || id === 'outback') peak = max(0, min(0.45, 2.1 * ridge - 1));
  return edge < 0 ? max(-0.15, edge) : 0.035 + min(0.16, edge * 1.6) + flat * peak + (id === 'village' ? 0 : 0.05 * chop);
}

function plaster(k: Kit, id: Isle, small: boolean) {
  const [cx, cz, w, d] = ISLES[id], n = small ? 39 : 73, step = 2.4 / n, dx = w * step, dz = d * step, rng = new Rng(692, cx * 100);
  // Press the plaster smooth across triangle edges. A little wobble keeps the shore off the square grid.
  const profile = new Float32Array((n + 3) ** 2), stride = n + 3;
  for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) profile[(j + 1) * stride + i + 1] = height(id, cx + dx * (i - n / 2), cz + dz * (j - n / 2));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const index = (j + 1) * stride + i + 1, y = profile[index]!;
    const x = cx + dx * (i - n / 2 + rng.range(-0.17, 0.17)), z = cz + dz * (j - n / 2 + rng.range(-0.17, 0.17));
    const sx = (profile[index - 1]! - profile[index + 1]!) / (2 * dx), sz = (profile[index - stride]! - profile[index + stride]!) / (2 * dz);
    const snow = id === 'fjell' || id === 'noel' || id === 'col' && y > 1.06 + 0.06 * cos(9 * x);
    const colour = snow ? 0xe4f5ff : id === 'col' && y > 0.53 || id === 'coast' && y < 0.36 ? 0xa69c87 : turf[id];
    const q = k.vertex(x, y, z, colour, snow ? Material.Snow : Material.Plaster, rng.range(0.97, 1.03), sx, sz);
    if (i && j && (y >= 0 || profile[index - 1]! >= 0 || profile[index - stride]! >= 0 || profile[index - stride - 1]! >= 0)) k.face(q, q - 1, q - n - 2, q - n - 1);
  }
  for (let i = 0; i < (small ? 62 : 138); i++) {
    const x = cx + w * rng.range(-1, 1), z = cz + d * rng.range(-1, 1), y = height(id, x, z);
    if (y < 0.17 || y > 0.77 || id === 'village' && hypot(x / 2.57, z / 2.05) < 1 || id === 'lava' || id === 'island' && abs(hypot((x - cx) / w, (z - cz) / d) - 0.58) < 0.18) continue;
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
export function* model(small: boolean) {
  const k = new Kit();
  k.box(0, -0.92, 0, 80, 0.55, 80, 0x744136, 0, 1, Material.Wood);
  k.box(0, -0.34, 0, 18.6, 0.34, 13.8, 0x237b91, 0, 1, Material.Sea);
  for (const i of [-1, 1]) {
    k.box(i * 9.48, -0.36, 0, 0.36, 0.47, 14.52, 0x8b462b, 0, 1, Material.Wood);
    k.box(0, -0.36, i * 7.08, 18.6, 0.47, 0.36, 0x8b462b, 0, 1, Material.Wood);
    k.box(i * 9.35, 0.11, 0, 0.035, 0.014, 14, 0xeabc65, 0, 1, Material.Brass);
    k.box(0, 0.11, i * 6.95, 18.7, 0.014, 0.035, 0xeabc65, 0, 1, Material.Brass);
  }
  for (const id of Object.keys(ISLES) as Isle[]) { plaster(k, id, small); yield; }
  yield* landmarks(k, height, small);
  village(k, small);
  return k;
}
