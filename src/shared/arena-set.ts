/** What is brought in for a game. The bank, jumps, crowd and mud stay when it is all taken away. */
import { Hit, type CarId, type StageSpec } from '../contracts.ts';
import { datan2, dcos, dsin } from '../stage/dmath.ts';
import { BULLRING } from './bullring.ts';
import { hash01 } from './rng.ts';

export type ArenaMode = NonNullable<StageSpec['arena']>;
export const POINTS: StageSpec = { ...BULLRING, id: 'bullring-points', arena: 'points' };
export const SURVIVE: StageSpec = { ...BULLRING, id: 'bullring-survive', arena: 'survive' };
export const HIGH = 1.15;
export type Pitch = { x: number; z: number; yaw: number; cos: number; sin: number };
const at = (x: number, z: number, yaw: number): Pitch => ({ x, z, yaw, cos: dcos(yaw), sin: dsin(yaw) });
type Path = (t: number) => [number, number];
export type Row = { kind: 'row'; count: number; path: Path; loo?: boolean; cover?: boolean };
export type Car = Pitch & { kind: 'car'; model: CarId; paint: number[] };
export type Island = Pitch & { kind: 'island'; a: number; b: number; shop: 'china' | 'house' | 'garden' };
export type ObjectPlan = Row | Car | Island;

const arc: Path = t => {
  const a = 2.45 - 2.05 * t, f = dsin(9 * t);
  return [2 + 26 * dcos(a) * (1 - .12 * f), 6 + 25 * dsin(a) * (1 + .1 * f)];
};
const line: Path = t => [-21 + t * 44, -29.5 - 4.5 * dsin(t * Math.PI * 2)];

function car(i: number, model: CarId, ...paint: number[]): Car {
  return { kind: 'car', model, paint, ...at((i - 4) * 2.12, .67 * (hash01(i, 4, 922) - .5), (i % 2 ? Math.PI : 0) + .084 * (hash01(i, 2, 922) - .5)) };
}
const cars = [
  car(0, 'pip', 183, 58, 35), car(1, 'baram', 59, 113, 149), car(2, 'boxroom', 232, 170, 37),
  car(3, 'citizen', 232, 222, 208), car(4, 'passe', 58, 111, 76), car(5, 'fubuki', 126, 73, 141),
  car(6, 'bogey', 200, 93, 41), car(7, 'errand', 236, 236, 229), car(8, 'chaperone', 184, 50, 42),
];
export const SETS: Record<ArenaMode, readonly ObjectPlan[]> = {
  survive: [
    { kind: 'row', count: 3, loo: true, cover: true, path: t => [-31 + 4 * t, 11] },
    { kind: 'row', count: 3, loo: true, cover: true, path: t => [9, -17 + 4 * t] },
    { kind: 'row', count: 3, loo: true, cover: true, path: t => [26 - 3 * t, 14 + 3 * t] },
  ],
  drive: [cars[1], cars[3], cars[4], cars[5], cars[7]],
  points: [
    ...cars, { kind: 'row', count: 38, path: arc }, { kind: 'row', count: 33, path: line },
    { kind: 'row', count: 9, loo: true, path: t => [-29.5 + 14.5 * t, 28.5 + 4.2 * dsin(2.4 * t)] },
    { kind: 'island', shop: 'china', ...at(-40, -13, .25), a: 7.2, b: 5.6 },
    { kind: 'island', shop: 'house', ...at(38, 15, -.45), a: 6.6, b: 5.4 },
    { kind: 'island', shop: 'garden', ...at(31, -20, .5), a: 6.2, b: 5 },
  ],
};

/** Signed metres from the edge of a rounded rectangle. */
export function fromEdge(p: Island, x: number, z: number): number {
  const u = ((x - p.x) * p.cos - (z - p.z) * p.sin) / p.a, v = ((z - p.z) * p.cos + (x - p.x) * p.sin) / p.b;
  return (Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v)) - 1) * p.b;
}

/** Lay them at even intervals along the curve so the quick end still reaches the next tile. */
export function along(row: Row) {
  const n = row.count * 8, lengths = new Float64Array(n + 1), atLength = (s: number) => {
    let i = 1;
    while (i < n && lengths[i] < s) i++;
    return row.path((i - 1 + (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1])) / n);
  };
  let [x, z] = row.path(0);
  for (let i = 1; i <= n; i++) {
    const [u, v] = row.path(i / n); lengths[i] = lengths[i - 1] + Math.sqrt((u - x) ** 2 + (v - z) ** 2);
    x = u; z = v;
  }
  return Array.from({ length: row.count }, (_, i) => {
    const s = lengths[n] * i / (row.count - 1), [x, z] = atLength(s), [u, v] = atLength(s - .4), [f, g] = atLength(s + .4);
    return at(x, z, datan2(u - f, v - g));
  });
}

export type ShopThing = 'dresser' | 'plates' | 'jar' | 'cups' | 'sofa' | 'piano' | 'wardrobe' | 'lamp' | 'bed' | 'boxes' | 'greenhouse' | 'gnome' | 'pot' | 'parasol';
export interface Goods extends Pitch { what: ShopThing; r: number; high: number; kind: typeof Hit.China | typeof Hit.House | typeof Hit.Garden }
export function shop(p: Island) {
  const kind = p.shop === 'china' ? Hit.China : p.shop === 'house' ? Hit.House : Hit.Garden;
  const list: Goods[] = [], put = (what: ShopThing, x: number, z: number, yaw: number, r: number, high: number) => {
    list.push({ ...at(p.x + x * p.cos + z * p.sin, p.z + z * p.cos - x * p.sin, p.yaw + yaw), what, r, high, kind });
  };
  if (p.shop === 'house') {
    put('sofa', -2.6, 2.4, .2, 1.72, 1.48); put('piano', 2.4, -2.3, -.3, 1.15, 1.68);
    put('wardrobe', -2, -2.7, .1, 1.1, 2.4); put('lamp', -4.7, -.1, 0, .44, 2.35);
    put('bed', 4.1, 2.14, -.48, 1.21, 1.3); put('boxes', .54, .2, -.075, 1.96, 3.32);
    return list;
  }
  if (p.shop === 'garden') {
    put('greenhouse', -2, -1.45, 0, 1.95, 2.78); put('parasol', 3.24, -.54, .48, 1.08, 2.65);
    for (const [x, z] of [[-3.75,1.5],[-2.7,2.44],[-1.3,2.17],[0,3.21],[1.14,2.65],[2.65,2.24],[3.69,1.64],[4.41,.32]])
      put('gnome', x, z, x * -.22, .41, 1.76);
    for (let i = 0; i < 5; i++) put('pot', .74 + i * .84, -2.88 + i % 2 * .58, 3.4 * i, .42, 1.51);
    return list;
  }
  const dresser = (x: number, z: number, yaw = 0) => put('dresser', x, z, yaw, 1.66, 2.8);
  dresser(-3.4, -3.1); dresser(.4, -3.3); dresser(-5.1, .6, 1.47); dresser(4.4, -2.7, -.25); dresser(.2, .2, 1.15);
  put('plates', -2.4, 1.1, 0, .58, 1.22); put('plates', -.7, 2.9, .4, .58, 1.22); put('cups', -2.8, 3.4, -.08, 1.1, .93);
  put('jar', -4.6, 3.46, 0, .56, 1.7); put('jar', 1.2, 3.55, .5, .56, 1.7); put('jar', 4.7, .8, -.6, .56, 1.7);
  return list;
}
