import { expect, test } from 'bun:test';
import type { RoadData } from '../../src/contracts.ts';
import { Shell } from '../../src/gfx/desert/masonry.ts';
import { SHAPES, STUFFS, WINDOWS, type Windows } from '../../src/stage/place/masonry.ts';

function wall(windows: Windows, distance: number, turn = 0, street = 343) {
  // Co-ordinates of pieces are relative to the first house in a block.
  const road = { count: 1, x: new Float32Array([410]), z: new Float32Array([street]) } as RoadData;
  const shell = new Shell(road, 400, 300);
  const piece = [SHAPES.indexOf('box'), STUFFS.indexOf(windows === 'small' ? 'mud' : 'plaster'), WINDOWS.indexOf(windows), .65, 10, 0, 30 + distance, turn, 9, 6.4, 8];
  shell.piece(piece, 0);
  return shell.done();
}

test('windows, shop fronts and shed doors are set into the near wall, and use one face across the valley', () => {
  for (const [kind, depth] of [['tall', .145], ['small', .24], ['doors', .22]] as const) {
    const [near, tags] = wall(kind, 0), [far] = wall(kind, 200);
    expect(far.index.length).toBe(36);
    expect(near.index.length).toBeGreaterThan(far.index.length);
    expect(near.index.length / 3).toBeLessThan(1100);
    const z = [];
    for (let i = 0; i < near.position.length / 3; i++) {
      if (tags[4 * i + 1] === WINDOWS.indexOf(kind) && near.normal[3 * i + 2]! > .99)
        z.push(near.position[3 * i + 2]!);
    }
    expect(Math.max(...z)).toBeCloseTo(34, 4);
    expect(Math.min(...z)).toBeCloseTo(34 - depth, 4);
  }
});

test('only the side facing the street needs recesses, including on the other side of the road', () => {
  for (const sign of [1, -1]) {
    const [mesh, tags] = wall('tall', 0, 0, 330 + sign * 13);
    const panes = (side: number) => Array.from(tags).filter((tag, i) =>
      i % 4 === 1 && tag === WINDOWS.indexOf('tall') && mesh.normal[(i >> 2) * 3 + 2] * side > .99).length;
    expect(panes(sign)).toBeGreaterThan(4);
    expect(panes(-sign)).toBe(4);
    expect(mesh.index.length / 3).toBeLessThan(400);
  }
});

test('a road along the side does not also open the end wall between two samples', () => {
  // The nearest point lies halfway between the two 12 m samples, beyond the gable.
  const road = { count: 13, x: new Float32Array(13).fill(113), z: Float32Array.from({ length: 13 }, (_, i) => 44 + i) } as RoadData;
  const shell = new Shell(road, 100, 50);
  shell.piece([SHAPES.indexOf('box'), STUFFS.indexOf('stone'), WINDOWS.indexOf('tall'), .6, 0, 0, 0, 0, 8, 6, 8], 0);
  const [mesh, tags] = shell.done();
  let end = 0, street = 0;
  for (let i = 0; i < tags.length / 4; i++) {
    if (tags[4 * i + 1] !== WINDOWS.indexOf('tall')) continue;
    if (Math.abs(mesh.normal[3 * i + 2]) > .99) end++;
    if (mesh.normal[3 * i] > .99) street++;
  }
  expect(end).toBe(8);
  expect(street).toBeGreaterThan(4);
});

test('gables and hips have pitched sides, a timber soffit and no collapsed triangles at the ridge', () => {
  const road = { count: 1, x: new Float32Array(1), z: new Float32Array(1) } as RoadData;
  for (const shape of ['gable', 'hip'] as const) for (const length of [6, 8, 13]) {
    const shell = new Shell(road);
    shell.piece([SHAPES.indexOf(shape), STUFFS.indexOf('slate'), 0, .54, 2, 4, 10, .45, 8, 4, length], 0);
    const [mesh, tags] = shell.done();
    expect(tags.some((tag, i) => i % 4 === 0 && tag === STUFFS.indexOf('wood'))).toBe(true);
    for (let i = 0; i < mesh.index.length; i += 3) {
      const edge = (j: number, axis: number) => mesh.position[3 * mesh.index[i + j]! + axis]! - mesh.position[3 * mesh.index[i]! + axis]!;
      const cross = (a: number, b: number) => edge(1, a) * edge(2, b) - edge(1, b) * edge(2, a);
      expect(Math.hypot(cross(0, 1), cross(1, 2), cross(2, 0))).toBeGreaterThan(1e-4);
    }
  }
});

test('a turned façade has complete quads, consistent attributes and finite unit normals', () => {
  for (const kind of WINDOWS) {
    const [mesh, tags] = wall(kind, 0, .68), count = mesh.position.length / 3;
    expect(tags.length).toBe(count * 4);
    expect(mesh.uv!.length).toBe(count * 2);
    expect(mesh.index.every(i => i < count)).toBe(true);
    expect(mesh.position.every(Number.isFinite)).toBe(true);
    expect(mesh.uv!.every(Number.isFinite)).toBe(true);
    let worst = 0;
    for (let i = 0; i < mesh.normal.length; i += 3) worst = Math.max(worst, Math.abs(Math.hypot(...mesh.normal.subarray(i, i+3)) - 1));
    expect(worst).toBeLessThan(1e-5);
    if (kind === 'none' || kind === 'round') expect(mesh.index.length).toBe(36);
  }
});
