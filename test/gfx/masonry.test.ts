import { expect, test } from 'bun:test';
import type { PropPlacement, RoadData } from '../../src/contracts.ts';
import { Shell } from '../../src/gfx/desert/masonry.ts';
import { Rng } from '../../src/shared/rng.ts';
import { Collector } from '../../src/stage/scatter.ts';
import type { Kit } from '../../src/stage/props.ts';
import { pump, ship } from '../../src/stage/place/links.ts';
import { lorry, stall, tent } from '../../src/stage/place/decor.ts';
import { lorryPart, shipPart } from '../../src/gfx/outback/wrecks.ts';
import { Mason, PIECE, SHAPES, STUFFS, WINDOWS, type Windows } from '../../src/stage/place/masonry.ts';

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

test('a reflection shares the whole block except for the recesses, with the same bays on a flat wall', () => {
  for (const kind of ['tall', 'small', 'doors'] as const) {
    const [mesh, tags, nearCount, farFirst] = wall(kind, 0);
    const near = mesh.index.subarray(0, nearCount), far = mesh.index.subarray(farFirst);
    expect(near.length).toBeGreaterThan(far.length);
    expect(farFirst).toBeLessThan(nearCount);
    expect(nearCount % 3 + farFirst % 3).toBe(0);
    const bays = (indices: Uint32Array) => [...new Set(indices)].filter(i =>
      tags[4 * i + 1] === WINDOWS.indexOf(kind) && mesh.normal[3 * i + 2]! > .99);
    const detail = bays(near), flat = bays(far);
    expect(detail.length).toBeGreaterThan(4);
    expect(flat.length).toBe(4);
    expect(flat.every(i => mesh.position[3 * i + 2] === 34 && !near.includes(i))).toBe(true);
    for (const axis of [0, 1]) {
      const span = (vertices: number[]) => {
        const uv = vertices.map(i => mesh.uv![2 * i + axis]!);
        return [Math.min(...uv), Math.max(...uv)];
      };
      expect(span(detail)).toEqual(span(flat));
    }
    const [plain, , count, first] = wall(kind, 200);
    expect([count, first]).toEqual([plain.index.length, 0]);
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

test('one truck and tent share one scenery batch, with six tyres but only the four solid outlines', () => {
  const props: PropPlacement[] = [], out = new Collector(), zones: Kit['zones'] = [];
  const m = new Mason({ props, ground: { height: (x: number, z: number) => x * .015 + z * .024 }, rng: new Rng(42), out, zones } as unknown as Kit);
  lorry(m, 20, 20, .4, .24); tent(m, 33, 20, -.4, 6.5, 5.5); m.done();
  expect(props.length).toBe(1); expect(zones.length).toBe(4);
  // Four edges of the cab and of the load bay. The back and counter each have one segment.
  expect(out.segments.length).toBe(10 * 7); expect(out.circles.length).toBe(0);
  const shell = new Shell(), group = props[0]!, path = group.path!;
  let wheels = 0;
  for (let i = 0; i < path.length; i += PIECE) {
    shell.piece(path, i);
    if (SHAPES[path[i]!] === 'wheel') {
      wheels++;
      const x = group.x + path[i + 4]!, y = group.y + path[i + 5]!, z = group.z + path[i + 6]!;
      expect(y).toBeCloseTo(x * .015 + z * .024, 6);
    }
  }
  expect(wheels).toBe(6);
  const [mesh, tags] = shell.done();
  for (const mat of ['rubber', 'glass', 'lamp', 'canvas'] as const) expect(tags.some((n, i) => !(i % 4) && n === STUFFS.indexOf(mat))).toBe(true);
  expect(mesh.index.length / 3).toBeLessThan(4200);
});

test('the wrecks on the dunes and the salt stay inside the spheres used to draw them', () => {
  for (const [part, max] of [[lorryPart(), 4.6], [shipPart(), 12]] as const) {
    expect(part.index.length / 3).toBeLessThan(3600);
    expect(part.index.every(i => i < part.position.length / 3)).toBe(true);
    let extent = 0, error = 0;
    for (let i = 0; i < part.position.length; i += 3) {
      extent = Math.max(extent, Math.hypot(...part.position.subarray(i, i + 3)));
      error = Math.max(error, Math.abs(1 - Math.hypot(...part.normal.subarray(i, i + 3))));
    }
    expect(extent).toBeLessThan(max);
    expect(error).toBeLessThan(1e-5);
  }
});

test('the forecourt and ferry keep their solid outlines and share one batch each', () => {
  for (const [build, lines, circles, budget] of [[pump, 15, 3, 3600], [ship, 7, 0, 7000]] as const) {
    const props: PropPlacement[] = [], out = new Collector(), zones: Kit['zones'] = [];
    const m = new Mason({ props, ground: { height: () => 7 }, rng: new Rng(7), out, zones } as unknown as Kit);
    build(m, { x: 55, n: 46, yaw: -.7, up: 7 });
    m.done();
    expect(out.segments.length).toBe(lines * 7);
    expect(out.circles.length).toBe(circles * 5);
    const shell = new Shell();
    expect(props.length).toBe(1);
    const path = props[0]!.path!, kinds: string[] = [];
    for (let i = 0; i < path.length; i += PIECE) {
      shell.piece(path, i);
      kinds.push(SHAPES[path[i]!]!);
    }
    const [mesh, tags] = shell.done();
    expect(kinds.filter(k => k === (build === ship ? 'lifeboat' : 'pump'))).toHaveLength(build === ship ? 12 : 2);
    expect(mesh.index.length / 3).toBeLessThan(budget);
    expect(mesh.position.every(Number.isFinite)).toBe(true);
    expect(mesh.index.every(i => i < mesh.position.length / 3)).toBe(true);
    expect(tags.length).toBe(4 * mesh.position.length / 3);
    let worst = 0;
    for (let i = 0; i < mesh.normal.length; i += 3) {
      worst = Math.max(worst, Math.abs(1-Math.hypot(mesh.normal[i]!,mesh.normal[i+1]!,mesh.normal[i+2]!)));
    }
    expect(worst).toBeLessThan(1e-5);
  }
});

test('a turned market stall keeps the stripes on the fabric and just the table solid', () => {
  const props: PropPlacement[] = [], out = new Collector(), zones: Kit['zones'] = [];
  const rng = new Rng(42);
  const m = new Mason({ props, ground: { height: () => 0 }, rng, out, zones } as unknown as Kit);
  stall(m, 10, 20, -.72, rng);
  m.done();
  expect(zones).toHaveLength(1);
  expect(out.segments).toHaveLength(7);
  expect(out.circles).toHaveLength(0);
  const path = props[0]!.path!, shell = new Shell();
  let baskets = 0;
  for (let i = 0; i < path.length; i += PIECE) {
    if (SHAPES[path[i]!] === 'basket') baskets++;
    shell.piece(path, i);
  }
  expect(baskets).toBe(3);
  const [mesh, tags] = shell.done();
  let stripes = 0, hem = 0;
  for (let i = 0; i < tags.length; i += 4) if (tags[i] === STUFFS.indexOf('cloth')) {
    stripes = Math.max(stripes, mesh.uv![i/2]!);
    hem = Math.max(hem, mesh.uv![i/2+1]!);
  }
  expect(stripes).toBeGreaterThan(2);
  expect(hem).toBeGreaterThan(1);
  expect(mesh.index.length / 3).toBeLessThan(1500);
});
