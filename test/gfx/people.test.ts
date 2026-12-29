import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, type SceneFrame } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Car } from '../../src/gfx/car.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { plugIn, unplug } from './fakecard.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { enlist, type Part } from '../../src/gfx/carmodel.ts';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { Cloth, width } from '../../src/gfx/people/cloth.ts';
import { bind, bones, grip, Panel, Piece, sole, stride } from '../../src/gfx/people/cut.ts';
import { roundHelmets } from '../../src/gfx/people/helmet.ts';
import { make } from '../../src/gfx/people/make.ts';
import { joint, undress } from '../../src/gfx/people/omit.ts';
import { dress } from '../../src/gfx/people/wardrobe.ts';
import { LOWER, SHIN, THIGH, UPPER } from '../../src/gfx/shed/crew.ts';

const { levels, tiles, relief } = make();

test('each sleeve starts on the armhole and ends on the same row as the cuff piece, at every distance', () => {
  for (const { vertices: bytes, starts, index } of levels) {
    const f = new Float32Array(bytes.buffer), n = new Int8Array(bytes.buffer), back = new Set<string>(), arm = new Set<string>(), holes: string[] = [], cuffs = new Set<string>();
    const forearm = new Set(index.subarray(starts[Piece.Arms], starts[Piece.Arms + 1]));
    const key = (j: number) => [f[j], f[j+1], f[j+2]].map(a => Math.round(a * 1e5)).join(',');
    let bad = 0;
    for (let i = 0; i < bytes.length; i += stride) {
      const j = i / 4, a = bytes[i + 28], b = bytes[i + 29], panel = bytes[i + 31], p = key(j);
      if (panel === Panel.Back) back.add(p);
      if (panel === Panel.Sleeve && a === 0 && !bytes[i + 30]) holes.push(p);
      if (panel === Panel.Sleeve && a > 0 && Math.abs(f[j+5] - .369) < 1e-5) {
        (forearm.has(i / stride) ? cuffs : arm).add(p);
      }
      if (Math.abs(Math.hypot(n[i + 12], n[i + 13], n[i + 14]) - 127) > 1 || a >= bones.length || b >= bones.length || panel >= Panel.Count ||
        !Number.isFinite(f[j] + f[j + 1] + f[j + 2] + f[j + 4] + f[j + 5])) bad++;
    }
    expect(bad).toBe(0); expect(holes.length).toBeGreaterThan(14);
    expect(holes.filter(p => !back.has(p))).toEqual([]);
    expect(arm.size).toBeGreaterThan(14);
    expect(cuffs).toEqual(arm);
    expect(starts.at(-1)).toBe(index.length);
    expect(index.some(v => v >= bytes.length / stride)).toBe(false);
  }
});

test('bar, elbow, pedal and knee have the same offsets as in the open-air pose', () => {
  for (const s of [-1, 1]) {
    const arm = s < 0 ? 1 : 6, leg = arm + 2;
    expect(bind[arm + 1]).toEqual([s * .19, .45 - UPPER, 0]); expect(bind[arm + 1][1] - LOWER).toBe(grip);
    expect(bind[leg + 1]).toEqual([s * .092, -THIGH, 0]); expect(bind[leg + 2][1]).toBe(sole); expect(sole).toBe(-THIGH - SHIN);
  }
});

test('four fingers of each driving glove close over the bar, with the thumb on the other side', () => {
  for (const { vertices, index, starts } of levels.slice(0, 2)) {
    const f = new Float32Array(vertices.buffer), link = Int32Array.from({ length: vertices.length / stride }, (_, i) => i);
    const root = (i: number) => { while (link[i] !== i) i = link[i]; return i; };
    const hands = index.subarray(starts[Piece.Hands], starts[Piece.Hands+1]);
    for (let i = 0; i < hands.length; i += 3) {
      const k = root(hands[i]); link[root(hands[i+1])] = k; link[root(hands[i+2])] = k;
    }
    const pieces = [...Map.groupBy(new Set(hands), root).values()];
    for (const wrist of [2, 7]) {
      let fingers = 0, thumb = 0;
      for (const part of pieces) {
        if (vertices[stride * part[0] + 28] !== wrist) continue;
        const x = part.map(i => f[8*i]), y = part.map(i => f[8*i+1] - grip), z = part.map(i => f[8*i+2]);
        if (Math.max(...x) - Math.min(...x) > .06 || Math.min(...y) > -.009) continue;
        if (Math.min(...z) < -.024 && Math.max(...z) > .018) fingers++;
        else if (Math.max(...z) > .039) thumb++;
      }
      expect([fingers, thumb]).toEqual([4, 1]);
    }
  }
});

test('the three shared cuts and all rolls of cloth fit together on the card', () => {
  expect(tiles.byteLength).toBe(4 * width * width * Cloth.Count);
  const total = levels.reduce((sum, l) => sum + l.vertices.byteLength + l.index.byteLength, (tiles.byteLength + relief.byteLength) * 4/3);
  expect(total).toBeLessThan(4e6);
  for (let i = 1; i < levels.length; i++) expect(levels[i].index.length).toBeLessThan(levels[i-1].index.length * .6);
});

for (const id of ['conker', 'settee']) test(id + ' keeps its helmets, joints and loose pieces, with no second body on the page', async () => {
  for (const lod of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/' + id + '/car' + lod + '.glb').arrayBuffer());
    const old = nodes.filter(n => !joint(n.name)).map(n => n.parts);
    undress(nodes, id);
    expect(nodes.filter(n => !joint(n.name)).every((n, i) => n.parts === old[i])).toBe(true);
    const faces = () => nodes.filter(n => joint(n.name)).flatMap(n => n.parts).reduce((sum, p) => sum + p.index.length / 3, 0);
    expect(faces()).toBe(0);
    undress(nodes, id); expect(faces()).toBe(0);
    const packed = unpackNodes(packNodes(nodes.filter(n => n.name.startsWith('crew_'))));
    const parts: Part[] = [], index = new Map<string, number>(); enlist(parts, index, packed);
    const crew = dress(id, index); expect(crew.length).toBe(2);
    for (let i = 0; i < crew.length; i++) for (let j = 0; j < bones.length; j++) {
      const row = crew[i].joints[4*j+3];
      const who = i ? 'crew_mate_' : 'crew_rider_';
      const which = bones[j] === 'scarf' && !index.has(who + 'scarf') ? 'chest' : bones[j].replace('boot_', 'shin_');
      expect(parts[row < 0 ? -row-1 : row].name).toBe(who + which);
    }
  }
});

test('the rubber lip and the two colours above it have exactly the same curve close up', () => {
  const part = (material: string, s: number) => ({
    material, position: Float32Array.of(0, 0, .15, .09, 0, .12, 0, s * .03, .15),
    normal: Float32Array.of(0, s, 0, 0, s, 0, 0, s, 0), index: Uint32Array.of(0, 1, 2),
    uv: Float32Array.of(0, 0, 1, 0, 0, 1), color: Uint8Array.of(100,0,0,255, 200,0,0,255, 100,0,0,255),
  });
  const { near, far, fine, ordinary } = roundHelmets([{ name: 'crew_mate_head', parts: [part('kid', -1), part('paint', 1)],
    translation: [0,0,0], rotation: [0,0,0,1], parent: -1 }]);
  expect(ordinary).toBe(6); expect(fine).toBeGreaterThan(18);
  expect(far[0].parts[0].index.length).toBe(3);
  const edges = near[0].parts.map(p => {
    const rim = [];
    for (let i = 0; i < p.position.length; i += 3) if (!p.position[i+1]) {
      expect(Math.hypot(p.position[i], p.position[i+2])).toBeCloseTo(.15, 5);
      rim.push([p.position[i], p.position[i+2]]);
    }
    expect(p.index.some(i => 3*i >= p.position.length)).toBe(false);
    expect(p.normal.length).toBe(p.position.length);
    expect(p.color![12]).toBe(150); expect(p.uv![6]).toBe(.5);
    return rim;
  });
  expect(edges[0].length).toBeGreaterThan(3); expect(edges[0]).toEqual(edges[1]);
});

test('a pillion rides on the replay and in the mirror, takes a shadow, and gets off when parked', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), texture = spyOn(r.g, 'texture'), player = new Car(r), guest = new Car(r, player);
    player.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    await player.choose('settee'); await player.ready(true); guest.adopt(player.model!.twin());
    const v = vehicleState(), scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: v, ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    v.shed = [0, 0, 0, 0];
    const view = { pos: [0, 1.5, 4], planes: new Float64Array(), planeCount: 0 };
    const draw = spyOn(r.g, 'draw');
    const count = (car: Car, pass: 'g' | 'shadow' | 'probe') => {
      draw.mockClear();
      car.update(scene); car.collect(pass === 'g' ? 'main' : pass, 0, view); car.draw(pass, 0);
      return draw.mock.calls.filter(c => c[0].index === 2).reduce((s, c) => s + (c[3] ?? c[0].count) / 3, 0);
    };
    scene.camera.mode = 'chase'; scene.pillion = false;
    const solo = count(player, 'g'), one = count(guest, 'probe'), shadow = count(player, 'shadow');
    expect(solo).toBeGreaterThan(800); expect(one).toBeGreaterThan(500); expect(shadow).toBeGreaterThan(500);
    scene.pillion = true;
    const both = count(player, 'g'); expect(both).toBeGreaterThan(1.8 * solo);
    expect(count(guest, 'probe')).toBeGreaterThan(1.8 * one); expect(count(player, 'shadow')).toBeGreaterThan(1.8 * shadow);
    scene.ghost = { pos: [2, 0, 0], quat: v.quat, wheels: v.wheels, shed: v.shed };
    expect(count(player, 'g')).toBe(2 * both);
    scene.ghost = null;
    player.asNew(() => { expect(count(player, 'g')).toBe(0); expect(count(player, 'shadow')).toBe(0); });
    scene.camera.mode = 'cockpit'; const own = count(player, 'g');
    expect(own).toBeGreaterThan(0); scene.pillion = false; expect(count(player, 'g')).toBe(own);
    scene.camera.mode = 'chase'; view.pos[2] = 1; const close = count(player, 'g');
    view.pos[2] = 43; const far = count(player, 'g');
    expect(close).toBeGreaterThan(solo); expect(solo).toBeGreaterThan(far); expect(far).toBeGreaterThan(0);
    guest.adopt(null);
    await player.choose('conker'); await player.ready(true);
    view.pos[2] = 4; expect(count(player, 'g')).toBeGreaterThan(800);
    await player.choose('settee'); await player.ready(true);
    expect(count(player, 'g')).toBe(solo);
    for (const name of ['cloth', 'folds']) expect(texture.mock.calls.filter(([t]) => t.name === name).length).toBe(1);
    texture.mockRestore(); draw.mockRestore(); player.adopt(null);
  } finally { unplug(); }
});
