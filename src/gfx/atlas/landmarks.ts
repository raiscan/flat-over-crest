/** The club works from picture postcards. All the important things are much too big. */
import type { Vec3 } from '../../contracts.ts';
import { MAKERS } from '../../shared/privateer/makers.ts';
import { CIRCUIT_IN, LANDS, RUNWAY, clubAt, doorOf, offset, trackAt, works, type Isle } from '../../shared/privateer/world.ts';
import { Kit, Material, tau } from './kit.ts';
import { bend } from './village.ts';
const { sin, cos } = Math;
const white = 0xfff7df, red = 0xd5381d, black = 0x322a25, yellow = 0xffc33e;
type Profile = (id: Isle, x: number, z: number) => number;

function light(k: Kit, height: Profile) {
  const [x, z] = offset('coast', -0.39, -0.27), y = height('coast', x, z);
  k.lathe(x, y - 0.31, z, 0.375, 0.31, 0.33, 0x94877b);
  for (let i = 0; i < 5; i++) k.lathe(x, y + i * 0.184, z, 0.239 - i * 0.018, 0.185, 0.221 - i * 0.018, i % 2 ? red : white, Material.Paint, 16);
  k.lathe(x, y + 0.92, z, 0.231, 0.054, 0.23, black);
  k.lathe(x, y + 0.974, z, 0.142, 0.204, 0.14, 0xffcc5f, Material.Beacon);
  k.lathe(x, y + 1.178, z, 0.195, 0.149, 0.02, red);
  for (let i = 0; i < 6; i++) k.lathe(x + 0.14 * cos(i * tau / 6), y + 0.97, z + 0.14 * sin(i * tau / 6), 0.017, 0.21, 0.014, black);
  k.box(x - 0.04, y, z + 0.22, 0.098, 0.154, 0.039, black);
}

function volcano(k: Kit, height: Profile) {
  const [x, z] = offset('lava', 0, -0.41);
  k.lathe(x, 1, z, 0.205, 0.163, 0.224, 0xff6221, Material.Light);
  for (let j = 0; j < 2; j++) {
    const glow = (t: number): Vec3 => {
      const a = x + t * (j ? 0.43 : -0.84) + sin(t * 23) * 0.03, b = z + 1.02 * t, y = height('lava', a, b);
      return [a, y + 0.045, b];
    };
    for (let i = 0; i < 38; i++) k.rod(glow(i / 38), glow((i + 1) / 38), j ? 0.019 : 0.03, 0xff4213, Material.Light);
  }
  for (let i = 0; i < 10; i++) k.puff(x + i * 0.069 + 0.06 * sin(i * 4), 1.26 + i * 0.104, z - i * 0.014 + 0.071 * cos(i * 4), 0.108 + 0.018 * i, 0.148 + 0.008 * i, i < 5 ? 0xab9990 : 0xdbcac1, Material.Smoke);
}

function loch(k: Kit) {
  const [x, z] = offset('glen', 0, 0.09), green = 0x286331;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) {
    const hump = (t: number): Vec3 => [x + i * 0.167 + 0.095 * cos(t), -0.03 + 0.19 * sin(t), z + i * 0.36 + 0.179 * cos(t)];
    k.rod(hump(j * Math.PI / 9), hump((j + 1) * Math.PI / 9), 0.072, green);
  }
  k.rod([x - 0.19, 0, z - 0.28], [x - 0.22, 0.44, z - 0.26], 0.067, green);
  k.puff(x - 0.29, 0.448, z - 0.24, 0.136, 0.107, 0x4f9139);
  for (const i of [-1, 1]) {
    k.puff(x - 0.299, 0.51, z - 0.24 + i * 0.084, 0.046, 0.041, white);
    k.puff(x - 0.322, 0.532, z - 0.24 + i * 0.105, 0.022, 0.022, black);
  }
}

function tree(k: Kit, height: Profile) {
  const [x, z] = offset('noel', 0.32, -0.1), y = height('noel', x, z);
  k.lathe(x, y - 0.25, z, 0.083, 0.6, 0.066, 0x723e1f);
  for (let i = 0; i < 4; i++) {
    const r = 0.52 - 0.076 * i, bottom = y + 0.14 + i * 0.261;
    k.lathe(x, bottom, z, r, 0.57, 0, 0x13583d, Material.Felt, 12);
    k.lathe(x, bottom + 0.09, z, r * 0.877, 0.51, 0, white, Material.Felt, 12);
    for (let j = 0; j < 18; j++) {
      const a = j * tau / 18 + i;
      k.puff(x + r * cos(a), bottom + 0.02, z + r * sin(a), 0.038, 0.039, [red, yellow, 0x3ec7ff, 0xff65a0][j % 4]!, Material.Light);
    }
  }
  for (let j = 0; j < 5; j++) {
    const a = j * tau / 5, top = y + 1.54;
    k.rod([x, top, z], [x + sin(a) * 0.139, top + cos(a) * 0.139, z], 0.034, yellow, Material.Light);
  }
}

function boat(k: Kit, x: number, z: number, colour = red) {
  k.box(x, -0.027, z, 0.62, 0.119, 0.184, colour, 0, 1.4);
  k.box(x, 0.092, z, 0.42, 0.103, 0.178, white);
  k.box(x, 0.142, z + 0.09, 0.35, 0.036, 0.011, 0x364355);
  k.lathe(x + 0.12, 0.196, z, 0.05, 0.104, 0.05, black);
  k.lathe(x - 0.088, 0.196, z, 0.015, 0.22, 0.012, black);
  k.box(x - 0.021, 0.34, z, 0.118, 0.076, 0.018, colour);
}

/** Nobody has landed here for sixty years. The grass has been told. */
function airfield(k: Kit, height: Profile) {
  const [x, z] = RUNWAY, y = height('mainland', x, z);
  k.box(x, y - 0.09, z, 0.86, 0.115, 0.158, 0x8f8b80);
  k.box(x, y + 0.012, z, 0.84, 0.019, 0.137, 0x5f5e5b);
  for (let i = -3; i <= 3; i++) k.box(x + 0.108 * i, y + 0.031, z, 0.054, 0.005, 0.013, white);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) k.box(x + 0.386 * side, y + 0.031, z - 0.041 + 0.041 * i, 0.044, 0.005, 0.018, white);
  k.box(x - 0.236, y - 0.02, z - 0.206, 0.231, 0.104, 0.164, 0x55705c); k.box(x - 0.236, y + 0.084, z - 0.206, 0.231, 0.056, 0.164, 0x55705c, 0, 0.45);
  k.box(x - 0.236, y - 0.01, z - 0.121, 0.161, 0.098, 0.011, 0x2b2f2c);
  k.box(x + 0.166, y - 0.02, z - 0.182, 0.077, 0.223, 0.077, white); k.box(x + 0.166, y + 0.203, z - 0.182, 0.112, 0.066, 0.112, 0x3d6f86); k.box(x + 0.166, y + 0.269, z - 0.182, 0.13, 0.019, 0.13, red);
  k.lathe(x + 0.316, y - 0.02, z - 0.149, 0.007, 0.226, 0.006, black); k.rod([x + 0.316, y + 0.193, z - 0.149], [x + 0.426, y + 0.17, z - 0.141], 0.024, 0xf36320);
}

function plains(k: Kit) {
  const [x, z] = offset('savanna', 0.21, -0.45), grey = 0x86756a;
  for (const a of [-0.191, 0.191]) for (const b of [-0.12, 0.12]) k.lathe(x + a, 0.31, z + b, 0.064, 0.61, 0.081, grey);
  k.puff(x, 1, z, 0.316, 0.265, 0x90847b);
  k.puff(x + 0.318, 1.02, z, 0.201, 0.196, grey);
  for (const side of [-1, 1]) {
    k.puff(x + 0.231, 1.068, z + side * 0.179, 0.137, 0.199, 0xa08e7a);
    k.puff(x + 0.438, 1.078, z + side * 0.145, 0.025, 0.025, black);
    k.rod([x + 0.439, 0.932, z + side * 0.112], [x + 0.62, 1.007, z + side * 0.119], 0.026, white);
  }
  k.rod([x + 0.458, 1.02, z], [x + 0.618, 0.84, z], 0.056, grey);
  k.rod([x + 0.618, 0.84, z], [x + 0.7, 0.97, z], 0.05, grey);
}

function display(k: Kit, id: Isle, height: Profile) {
  const [x, z] = offset(id, 0, -0.35), y = height(id, x, z);
  if (id === 'mainland') {
    for (const side of [-1, 1]) {
      const a = x + 0.63 * side;
      k.box(a, 0.094, z + 1.61, 0.154, 0.117, 0.938, 0xb18b62, 0, 1, Material.Wood);
      for (let j = 0; j < 3; j++) k.lathe(a + 0.068 * side, 0, z + 1.598 + 0.235 * j, 0.027, 0.292, 0.027, black);
    }
    k.lathe(x + 0.61, 0.166, z - 0.043, 0.028, 0.751, 0.029, 0xd8aa62, Material.Brass);
    k.box(x + 0.78, 0.67, z - 0.043, 0.362, 0.219, 0.029, 0xf2d36b);
    k.box(x + 0.78, 0.75, z - 0.043, 0.37, 0.068, 0.032, 0x2567a8);
  }
  if (id === 'mainland') airfield(k, height);
  if (id === 'coast') light(k, height);
  if (id === 'lava') volcano(k, height);
  if (id === 'glen') loch(k);
  if (id === 'savanna') plains(k);
  if (id === 'noel') tree(k, height);
  if (id === 'sakura') {
    for (const side of [-1, 1]) k.lathe(x + 0.33 * side, 0.175, z, 0.058, 0.99, 0.052, red);
    k.box(x, 1.151, z, 1.11, 0.083, 0.109, black);
    k.box(x, 1.035, z, 1.01, 0.081, 0.087, red);
    k.box(x, 0.886, z, 0.878, 0.048, 0.064, red);
  }
  if (id === 'terra') {
    k.lathe(x, y - 0.14, z, 0.22, 0.656, 0.149, white);
    k.lathe(x, y + 0.515, z, 0.21, 0.22, 0, red);
    for (let i = 0; i < 4; i++) {
      const a = tau * (i + 0.5) / 4;
      k.rod([x, y + 0.454, z + 0.227], [x + cos(a) * 0.496, y + 0.454 + sin(a) * 0.496, z + 0.227], 0.044, 0x6a3c29);
    }
  }
  if (id === 'outback') {
    k.lathe(x - 0.08, y - 0.275, z, 0.6, 0.635, 0.39, 0x9d381a, Material.Felt, 7);
    k.lathe(x - 0.08, y + 0.36, z, 0.39, 0.074, 0.37, 0xdd6a34, Material.Felt, 7);
    k.lathe(x + 0.46, 0.35, z - 0.12, 0.34, 0.5, 0.164, 0xc1411f);
  }
  if (id === 'jarvi') boat(k, x + 0.09, z + 0.53, yellow);
  if (id === 'fjell') {
    for (let i = 0; i < 3; i++) k.puff(x + 0.85 + i * 0.172, 0.915 + i * 0.132, z + 0.38, 0.19, 0.143, white);
    k.rod([x - 0.15, y, z], [x - 0.15, y + 0.48, z], 0.014, black);
    k.box(x - 0.022, y + 0.3, z, 0.241, 0.162, 0.017, red);
  }
  if (id === 'island') {
    const road = (t: number): Vec3 => {
      const [a, b] = [x + .76 * sin(t * tau) - .105 * sin(t * tau * 3), z + .25 + .91 * cos(t * tau)];
      return [a, height(id, a, b) + 0.044, b];
    };
    bend(k, 223, road, 0.132, 0xd5ad72);
    bend(k, 223, t => { const [a, h, b] = road(t); return [a, h + 0.009, b]; }, 0.084, 0x54463a);
  }
}

export function* landmarks(k: Kit, height: Profile, small: boolean) {
  for (const id of LANDS) {
    display(k, id, height);
    if (id !== 'village' && id !== 'mainland') {
      const [x, z] = clubAt(id), y = height(id, x, z);
      k.box(x, y - 0.11, z, 0.294, 0.242, 0.203, white);
      k.box(x, y + 0.132, z, 0.333, 0.108, 0.23, 0x9e2921, 0, 0.047);
      k.box(x, y, z + 0.104, 0.071, 0.109, 0.025, 0x75492d);
    }
    if (id === 'col') { // the observatory at the top of the Nosebleed
      const [x, z] = doorOf('nose'), y = height(id, x, z);
      k.lathe(x, y - 0.1, z, 0.13, 0.26, 0.12, white); k.lathe(x, y + 0.16, z, 0.13, 0.11, 0.03, 0x9fb4bd);
    }
    const plants = MAKERS.filter(m => m.home === id);
    for (let i = 0; i < plants.length; i++) {
      const [x, z] = works(id, i), y = height(id, x, z);
      for (const side of [-1, 1]) {
        const u = x + side * 0.089;
        k.box(u, y - 0.214, z, 0.178, 0.394, 0.276, 0xe8a769);
        k.box(u, y + 0.18, z, 0.283, 0.093, 0.179, 0x416673, Math.PI / 2, 0.07);
        k.box(u, y + 0.02, z + 0.139, 0.114, 0.126, 0.023, 0x73422b);
      }
      k.lathe(x + 0.118, y + 0.16, z - 0.106, 0.05, 0.324, 0.036, 0x8d3620);
      k.lathe(x + 0.118, y + 0.437, z - 0.106, 0.048, 0.033, 0.048, white);
    }
    if (Object.values(CIRCUIT_IN).includes(id)) {
      const [x, z] = trackAt(id), y = height(id, x, z);
      k.lathe(x, y - 0.212, z, 0.29, 0.238, 0.26, 0xa77d46);
      bend(k, 28, t => [x + 0.191 * cos(tau * t), y + 0.029, z + 0.129 * sin(tau * t)], 0.079, 0x392e26);
      k.box(x, y + 0.03, z + 0.132, 0.046, 0.012, 0.08, white);
    }
    yield;
  }
  boat(k, -3.68, 1.61); boat(k, -4.71, 2.91); boat(k, -6.25, -2.8, 0x3866a7); boat(k, 7.81, 1.36);
  if (!small) for (const [x, z] of [[-5.44, -4.59], [.85, 3.91], [-7.74, 5.12], [8.36, -2.33]] as const) {
    k.lathe(x, 1.35, z, 0.006, 5.5, 0.006, 0xe5d7bd);
    for (let i = -2; i <= 2; i++) k.puff(x + 0.216 * i, 1.242 + 0.177 * cos(i * 1.477), z + 0.097 * sin(i), 0.315 - Math.abs(i) * 0.057, 0.186, white);
  }
}
