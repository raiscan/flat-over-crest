import type { Vec3 } from '../../contracts.ts';
import { GREEN, type Point } from '../../shared/privateer/world.ts';
import { Kit, Material, tau } from './kit.ts';
const { sin, cos } = Math;
const floor = 0.195, red = 0xb43524, slate = 0x3e515d, cream = 0xffe6b3, sill = 0xf8f5da, glass = 0x304751;

/** A hedgerow, country lane or broad ribbon following the land. */
export function bend(k: Kit, n: number, way: (t: number) => Vec3, width: number, colour: number) {
  let last = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y, z] = way(t), [a, , b] = way(t + 0.001), dir = Math.atan2(b - z, a - x), s = width / 2 * sin(dir), c = width / 2 * cos(dir);
    const q = k.vertex(x + s, y, z - c, colour); k.vertex(x - s, y, z + c, colour);
    if (i) k.face(last, last + 1, q + 1, q);
    last = q;
  }
}

function cottage(k: Kit, [x, z]: Point, turn: number, w: number, roof: number, colour: number, y = 0.194) {
  const d = w * 0.6, h = w * 0.51;
  const piece = (a: number, b: number, level: number, width: number, high: number, thick: number, paint: number) =>
    k.box(x + a * cos(turn) - b * sin(turn), y + level, z + a * sin(turn) + b * cos(turn), width, high, thick, paint, turn);
  piece(0, 0, 0, w, h, d, colour);
  k.box(x, y + h, z, w * 1.12, w * 0.31, d * 1.2, roof, turn, 0.04);
  piece(w * 0.29, 0, h, w * 0.1, w * 0.39, w * 0.1, red);
  for (let i = -1; i <= 1; i++) {
    const u = w * 0.29 * i, v = d / 2;
    piece(u, v, i ? h * 0.3 : 0, w * 0.21, h * (i ? 0.52 : 0.81), 0.024, sill);
    piece(u, v + 0.013, i ? h * 0.35 : 0, w * 0.16, h * (i ? 0.41 : 0.76), 0.012, i ? glass : red);
    if (i) piece(u, v + 0.021, h * 0.35, w * 0.016, h * 0.41, 0.008, cream);
  }
  return y + h;
}

function club(k: Kit) {
  const [x, z] = GREEN.club;
  cottage(k, [x, z], 0, 0.85, red, 0xdc9c59);
  k.box(x, floor, z + 0.18, 0.32, 0.85, 0.32, cream);
  k.box(x, 1.04, z + 0.18, 0.38, 0.07, 0.38, 0x8b5937);
  k.lathe(x, 1.11, z + 0.18, 0.28, 0.33, 0.02, 0x377574, Material.Paint, 8);
  k.lathe(x, 1.42, z + 0.18, 0.032, 0.12, 0.01, 0xf1bd4b, Material.Brass);
  k.box(x, floor, z + 0.35, 0.14, 0.24, 0.025, 0x624135);
  const clock: Vec3 = [x, 0.862, z + 0.36];
  for (let i = 0; i < 24; i++) {
    const a = tau * i / 24, b = a + tau / 24;
    k.face(k.vertex(...clock, sill), k.vertex(x + sin(a) * 0.13, 0.862 + cos(a) * 0.13, clock[2], sill), k.vertex(x + sin(b) * 0.13, 0.862 + cos(b) * 0.13, clock[2], sill));
    k.rod([x + sin(a) * 0.128, 0.862 + cos(a) * 0.128, clock[2]], [x + sin(b) * 0.128, 0.862 + cos(b) * 0.128, clock[2]], 0.012, slate);
  }
  k.rod(clock, [x - 0.055, 0.902, z + 0.371], 0.013, slate);
  k.rod(clock, [x + 0.076, 0.927, z + 0.371], 0.01, slate);
}

function shop(k: Kit, [x, z]: Point, colour: number) {
  k.box(x, floor, z - 0.21, 0.74, 0.33, 0.04, cream);
  for (const side of [-1, 1]) {
    k.box(x + 0.34 * side, floor, z, 0.056, 0.33, 0.45, cream);
    k.box(x + 0.26 * side, floor, z + 0.34, 0.027, 0.3, 0.28, colour, side * 0.37);
    k.box(x + 0.24 * side, floor + 0.18, z + 0.38, 0.034, 0.092, 0.17, glass, side * 0.37);
  }
  k.box(x, floor, z, 0.61, 0.025, 0.45, slate);
  k.box(x, floor + 0.32, z, 0.82, 0.21, 0.55, colour, 0, 0.02);
  k.box(x, floor + 0.3, z + 0.26, 0.62, 0.083, 0.052, cream);
  for (let j = 0; j < 3; j++) k.lathe(x - 0.19, floor + 0.026 + j * 0.058, z + 0.122, 0.08, 0.052, 0.08, 0x211f21);
}

/** Six inches of tin. */
export function car(k: Kit, x: number, y: number, z: number, paint: number, van = false) {
  const w = van ? 0.45 : 0.35;
  k.box(x, y + 0.047, z, w, 0.093, 0.18, paint);
  k.box(x - 0.016, y + 0.14, z, w * 0.74, 0.074, 0.155, glass);
  k.box(x - 0.016, y + 0.214, z, w * 0.73, 0.022, 0.16, van ? sill : paint);
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    k.box(x + side * w * 0.3, y + 0.007, z + end * 0.085, 0.082, 0.082, 0.044, 0x222128);
    k.box(x + side * w * 0.3, y + 0.028, z + end * 0.11, 0.04, 0.04, 0.009, 0xc9bfaf);
  }
  if (!van) return;
  k.box(x - 0.08, y + 0.1, z, 0.3, 0.22, 0.207, sill);
  k.box(x - 0.08, y + 0.16, z + 0.106, 0.23, 0.115, 0.022, 0x613429);
  for (let i = 0; i < 7; i++) k.box(x - 0.209 + i * 0.043, y + 0.267, z + 0.143, 0.043, 0.035, 0.132, i % 2 ? sill : red);
  k.lathe(x - 0.083, y + 0.32, z, 0.02, 0.11, 0.059, 0xe8ad5d);
  k.puff(x - 0.083, y + 0.46, z, 0.072, 0.073, 0xffafbb);
}

function railway(k: Kit, small: boolean) {
  // The west end rises on arches over the river and runs out to the works.
  const at = (a: number, r: number): Vec3 => {
    const west = Math.max(0, -cos(a)), high = west ** 4;
    return [(2.32 + r) * cos(a) - 1.06 * high * west, .224 + .462 * high, (2.32 + r) * .8233 * sin(a)];
  };
  for (let i = 0; i < 14; i++) {
    const a = 2.19 + i * .136, [x, y, z] = at(a, 0);
    k.lathe(x, .045, z, .095, y - .072, .065, 0xb8946f, Material.Paint, 6);
    for (let j = 0; j < 7; j++) {
      const arch = (t: number): Vec3 => {
        const [u, h, v] = at(a + .136 * t, 0);
        return [u, h - .155 + .108 * sin(Math.PI * t), v];
      };
      k.rod(arch(j / 7), arch((j + 1) / 7), .061, 0xe3c192);
    }
  }
  bend(k, 96, t => at(t * tau, 0), 0.123, 0x5b5444);
  for (let i = 0; i < 128; i++) k.rod(at(i * tau / 128, -0.066), at(i * tau / 128, 0.066), 0.013, 0x8d694b);
  for (const r of [-0.043, 0.043]) for (let i = 0; i < 96; i++) k.rod(at(i * tau / 96, r), at((i + 1) * tau / 96, r), 0.015, 0xb5b0a1, Material.Brass);
  // The z coordinate is the angle along the line. The train takes the same curve in the vertex shader.
  const train = (z: number, y: number, w: number, h: number, d: number, paint: number) => k.box(0, 0.241 + y, z, w, h, d / 2.32, paint, 0, 1, Material.Train);
  for (let i = 0; i < (small ? 2 : 4); i++) {
    const t = i * -0.148;
    train(t, 0, 0.125, 0.05, 0.29, 0x241f19); train(t, 0.05, 0.137, 0.072, 0.28, i ? 0xad381d : 0x15624c);
    train(t - 0.029, 0.122, 0.133, 0.06, i ? 0.23 : 0.1, i ? cream : glass);
    train(t - 0.029, 0.182, 0.16, 0.029, i ? 0.27 : 0.13, 0x35312f);
    if (!i) train(0.045, 0.119, 0.048, 0.098, 0.043, 0x311d1a);
  }
}

export function village(k: Kit, small: boolean) {
  const road = (t: number): Vec3 => [t * 4.5 - 2.25, floor + 0.01, -0.185 * sin(tau * t + 1.25) + 0.018];
  bend(k, 44, road, 0.34, 0xccbfa6);
  bend(k, 44, t => { const [x, y, z] = road(t); return [x, y + 0.005, z]; }, 0.251, 0x736c5a);
  bend(k, 45, t => [-1.68 + 1.61 * t, 0.209, 1.25 + 0.279 * sin(t * 3.4)], 0.257, 0xb69e78);
  bend(k, 30, t => [-1.19 + 0.14 * sin(4 * t), 0.208, 1.52 * t], 0.244, 0xb69e78);
  cottage(k, GREEN.paper, 0.04, 0.63, slate, 0xffd891); club(k); cottage(k, GREEN.bank, 0.04, 0.68, slate, cream);
  shop(k, GREEN.garage, red); shop(k, GREEN.tuner, 0x277465); cottage(k, GREEN.cups, -0.19, 0.64, red, 0xf1be68);
  car(k, GREEN.frost[0], floor, GREEN.frost[1], 0x68bacc, true);
  for (const x of [-0.89, 0.39, 1.74]) cottage(k, [x, x > 1 ? -0.88 : -0.71], 0.12, 0.39, red, sill);
  for (const [x, z] of [[-1.89, -0.34], [-0.76, 0.46], [1.41, 1.05], [1.84, 0.89], [0.5, -0.33], [1.96, -0.23]] as const) {
    k.lathe(x, floor, z, 0.046, 0.31, 0.036, 0x68452a);
    for (let i = 0; i < 3; i++) k.puff(x + sin(i * 2) * 0.078, floor + 0.35 + 0.07 * i, z + cos(i * 2) * 0.068, 0.154, 0.167, [0x517f31, 0x689534, 0x8eb044][i]!);
  }
  for (const x of [-0.36, 0.28]) k.lathe(x, floor, 0.66, 0.013, 0.239, 0.012, slate);
  k.rod([-0.36, 0.43, 0.66], [0.28, 0.43, 0.66], 0.006, cream);
  for (let i = 0; i < 5; i++) k.box(-0.265 + i * 0.112, 0.29 + 0.031 * (i % 2), 0.66, 0.091, 0.14 - 0.031 * (i % 2), 0.011, [sill, 0x4899c6, sill, red, cream][i]!);
  if (!small) for (let i = 0; i < 28; i++) k.box(0.24 + i * 0.059, floor, 0.83 + 0.094 * sin(i * 0.12), 0.044, 0.129, 0.053, sill);
  railway(k, small);
}
