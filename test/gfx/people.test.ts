import { MeshoptEncoder } from 'meshoptimizer';
import { expect, spyOn, test } from 'bun:test';
import { ALL_CARS, CAR_SPEC, CO_DRIVERS, type SceneFrame } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Car } from '../../src/gfx/car.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { line, plugIn, unplug } from './fakecard.ts';
import { complexion } from '../../src/gfx/shed/soletrader.ts';
import { dressed } from '../../src/gfx/shed/onesies/index.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { enlist, type Part } from '../../src/gfx/carmodel.ts';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { Cloth, width } from '../../src/gfx/people/cloth.ts';
import { bind, bones, grip, Panel, Piece, sole, stride } from '../../src/gfx/people/cut.ts';
import { roundHelmets } from '../../src/gfx/people/helmet.ts';
import { Cabin } from '../../src/gfx/people/cabin.ts';
import { giveArms, hold } from '../../src/gfx/arms.ts';
import { monsterFrame } from '../../src/shared/monsters.ts';
import { make } from '../../src/gfx/people/make.ts';
import { clothes, joint, undress } from '../../src/gfx/people/omit.ts';
import { colours, dress } from '../../src/gfx/people/wardrobe.ts';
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

test('the seat of the trousers is whole underneath and behind, at every distance: nobody looks in when a rider lies flat', () => {
  for (const [level, { vertices: bytes, starts, index }] of levels.entries()) {
    const f = new Float32Array(bytes.buffer), faces: number[][][] = [];
    for (let k = starts[Piece.Coat]; k < starts[Piece.Coat + 1]; k += 3) if (bytes[index[k] * stride + 31] === Panel.Seat) faces.push([0, 1, 2].map(j => [...f.subarray(index[k + j] * 8, index[k + j] * 8 + 3)]));
    const less = (a: number[], b: number[]) => a.map((v, i) => v - b[i]), dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0), cross = ([a, b, c]: number[], [x, y, z]: number[]) => [b * z - c * y, c * x - a * z, a * y - b * x];
    const from = [0, -.009, .018], holes: string[] = []; // the middle of the hips
    for (let aft = -74; aft < 90; aft += 10.7) for (let out = -74; out < 80; out += 10.7) {
      const a = out * Math.PI / 180, t = aft * Math.PI / 180, way = [Math.sin(a), -Math.cos(a) * Math.cos(t), Math.cos(a) * Math.sin(t)];
      if (!faces.some(([p, q, r]) => {
        const u = less(q, p), v = less(r, p), h = cross(way, v), det = dot(u, h), o = less(from, p), s = dot(o, h) / det, w = cross(o, u), c = dot(way, w) / det;
        return s >= 0 && c >= 0 && s + c <= 1 && dot(v, w) / det > 0;
      })) holes.push(`${out.toFixed()} to the side, ${aft.toFixed()} aft of straight down`);
    }
    expect(holes, `level ${level}`).toEqual([]);
  }
});

for (const pair of [Piece.Hands, Piece.Wheel]) test(`four fingers and an opposing thumb close round the ${pair === Piece.Hands ? 'bars' : 'rim'}`, () => {
  for (const { vertices, index, starts } of levels.slice(0, 2)) {
    const f = new Float32Array(vertices.buffer), link = Int32Array.from({ length: vertices.length / stride }, (_, i) => i);
    const root = (i: number) => { while (link[i] !== i) i = link[i]; return i; };
    const hands = index.subarray(starts[pair], starts[pair+1]);
    for (let i = 0; i < hands.length; i += 3) {
      const k = root(hands[i]); link[root(hands[i+1])] = k; link[root(hands[i+2])] = k;
    }
    const pieces = [...Map.groupBy(new Set(hands), root).values()];
    for (const wrist of [12, 13]) {
      let fingers = 0, thumb = 0;
      for (const part of pieces) {
        if (vertices[stride * part[0] + 28] !== wrist) continue;
        const x = part.map(i => f[8*i]), y = part.map(i => f[8*i+1] - grip), z = part.map(i => f[8*i+2]);
        if (pair === Piece.Wheel) {
          const panel = vertices[stride * part[0] + 31];
          if (panel === Panel.Finger && Math.min(...y) < -.025 && Math.min(...z) < -.024 && Math.max(...z) > .018) fingers++;
          if (panel === Panel.Thumb && Math.min(...y) > .008 && Math.max(...z) > .03) thumb++;
          continue;
        }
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

test('the helmets, joints and loose pieces survive packing, with no second body on the page', async () => {
  for (const id of Object.keys(clothes).filter(key => clothes[key]![0] !== 'belt')) for (const lod of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/' + id + '/car' + lod + '.glb').arrayBuffer());
    const old = nodes.filter(n => !joint(n.name)).map(n => n.parts);
    undress(nodes, id);
    expect(nodes.filter(n => !joint(n.name)).every((n, i) => n.parts === old[i])).toBe(true);
    const rest = () => nodes.filter(n => joint(n.name) && !n.name.startsWith('crew_pig_') && !(id === 'soletrader' && n.name.includes('_boot_'))).flatMap(n => n.parts.map(p => p.material));
    if (id === 'soletrader') expect(nodes.filter(n => n.name.includes('_boot_') && n.parts.length).length).toBe(4);
    const plate = id === 'carousel' && lod !== '_lod2';
    if (plate) expect(rest()).toContain('steel');
    expect(rest().some(m => id !== 'carousel' || (m !== 'steel' && m !== 'serge'))).toBe(false);
    const kept = rest(); undress(nodes, id); expect(rest()).toEqual(kept);
    // Runner Bean's reader appears only as a head at the far distance. The live rig comes from the middle model.
    if (id === 'runnerbean' && lod === '_lod2') continue;
    const packed = unpackNodes(packNodes(nodes.filter(n => n.name.startsWith('crew_') || joint(n.name))));
    const parts: Part[] = [], index = new Map<string, number>(); enlist(parts, index, packed);
    const crew = dress(id, index);
    if (id === 'fishtank') {
      expect(crew.length).toBe(1); expect(parts[crew[0].chest].name).toBe('crew_track'); continue;
    }
    expect(crew.length).toBe(2);
    for (const c of crew) {
      for (const ranges of [c.full, c.seated]) {
        expect(ranges.length % 2).toBe(0);
        expect(ranges.every((v,i) => v >= 0 && v <= Piece.Count && (!i || v > ranges[i-1]))).toBe(true);
      }
      expect(c.dyes.every(Number.isFinite)).toBe(true);
      for (let p = 3; p < c.dyes.length; p += 4) expect(c.dyes[p] >= 0 && c.dyes[p] < Cloth.Count).toBe(true);
    }
    for (let i = 0; i < crew.length; i++) for (let j = 0; j < bones.length; j++) {
      const row = crew[i].joints[4*j+3];
      const team = clothes[id]!;
      const who = 'crew_' + (team[0] !== 'belt' && team[0] !== 'hatch' && team[4] ? team[4][i] : i ? 'mate' : 'rider') + '_';
      if (id === 'sidekick' && bones[j] === 'scarf') {
        expect(parts[row].name).toBe(i ? 'woolly' : 'silk'); continue;
      }
      const which = index.has(who + bones[j]) ? bones[j] : bones[j] === 'scarf' ? 'chest' : bones[j].replace('boot_', 'shin_').replace('glove_', 'sleeve_');
      expect(parts[row < 0 ? -row-1 : row].name).toBe(who + which);
    }
  }
});

test('all fourteen animals lose just the common fabric, keeping their paws, trimmings and the plate on their back', async () => {
  const plain = await Bun.file('assets/car/piggyback/tex/materials.json').json();
  const load = async (file: string) => parseGLB(await Bun.file('assets/' + file + '.glb').arrayBuffer());
  const backs = new Set<string>();
  for (const [i, lod] of ['', '_lod1', '_lod2'].entries()) {
    const base = await load('car/piggyback/car' + lod);
    for (const who of CO_DRIVERS) {
      const file = 'onesies/' + who;
      const raw = who === 'rory' ? base : dressed(base, await load(file + lod));
      const crew = raw.filter(n => n.name.startsWith('crew_')), suit = crew.filter(n => n.name.startsWith('crew_pig_'));
      const count = () => suit.flatMap(n => n.parts).reduce((x,p) => x + p.index.length/3, 0);
      const before = count(), head = suit.find(n => n.name === 'crew_pig_head')!.parts;
      undress(crew, 'piggyback');
      expect(before - count()).toBe([3472, 932, 310][i]);
      expect(suit.find(n => n.name === 'crew_pig_head')!.parts).toBe(head);
      const plate = suit.find(n => n.name === 'crew_pig_chest')!.parts.find(p => p.material === 'paint')!;
      expect(plate.position[2]).toBeCloseTo(.159, 5);
      const packed = unpackNodes(packNodes(crew));
      const index = new Map(packed.map((n,j) => [n.name,j]));
      const paint = who === 'rory' ? plain : { ...await Bun.file('assets/' + file + '.json').json(), ...plain };
      expect(undress(packed, 'piggyback').filter(n => n.name.startsWith('crew_pig_')).flatMap(n => n.parts).reduce((s,p) => s + p.index.length/3, 0)).toBe(count());
      const [driver, animal] = dress('piggyback', index, who, paint);
      expect(animal.glints).toBe(who === 'fabian');
      expect(animal.shins).toEqual([Piece.ShinL, Piece.ShinR+1]);
      expect(driver.seated).toContain(Piece.ShinL);
      backs.add(animal.dyes.slice(4*Panel.Back, 4*Panel.Back+4).join(','));
    }
  }
  expect(backs.size).toBe(CO_DRIVERS.length);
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

test('the running pair change feet at speed and take their reader’s skin colour from the car', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), car = new Car(r), draw = spyOn(r.g, 'draw');
    car.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    await car.choose('soletrader'); await car.ready(true);
    const v = vehicleState(), scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: v, ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    v.shed = [0,0,1,0]; scene.camera.mode = 'chase';
    const count = (speed: number, mate: 'rory' | 'monty') => {
      v.speed = speed; draw.mockClear();
      car.update(scene, mate); car.collect('main', 0, { pos: [0, 1.5, 4], planes: new Float64Array(), planeCount: 0 });
      car.draw('g', 0);
      return draw.mock.calls.filter(c => c[0].index === 2).reduce((s, c) => s + (c[3] ?? c[0].count)/3, 0);
    };
    const run = count(14, 'monty');
    const [pilot, reader] = car.model!.crew, before = pilot.dyes.slice();
    for (const panel of [Panel.Glove, Panel.Skin, Panel.Palm, Panel.Neck])
      expect(reader.dyes.slice(4*panel, 4*panel+3)).toEqual(Float32Array.from(complexion.monty));
    expect(count(22, 'rory')).toBe(run);
    expect(reader.dyes.slice(4*Panel.Skin, 4*Panel.Skin+3)).toEqual(Float32Array.from(complexion.rory));
    expect(pilot.dyes).toEqual(before);
    const sprint = count(25, 'rory'), calf = levels[1].starts[Piece.Calf+1] - levels[1].starts[Piece.Calf];
    expect(sprint).toBeGreaterThan(500); expect(run - sprint).toBe(2*calf/3);
    draw.mockRestore(); car.adopt(null);
  } finally { unplug(); }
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
    await player.choose('puddle'); await player.ready(true);
    const owner = player.model!.crew[0].dyes.slice(), loan = player.model!.twin();
    colours(loan.crew, [.79,.04,.009], [.61,.59,.53], [.18,.51,.11]);
    expect(loan.crew[0].dyes).not.toEqual(owner);
    expect(player.model!.crew[0].dyes).toEqual(owner);
    expect(loan.crew[0].joints).toBe(player.model!.crew[0].joints);
    loan.dispose();
    await player.choose('conker'); await player.ready(true);
    view.pos[2] = 4; expect(count(player, 'g')).toBeGreaterThan(800);
    await player.choose('settee'); await player.ready(true);
    expect(count(player, 'g')).toBe(solo);
    for (const name of ['cloth', 'folds']) expect(texture.mock.calls.filter(([t]) => t.name === name).length).toBe(1);
    texture.mockRestore(); draw.mockRestore(); player.adopt(null);
  } finally { unplug(); }
});

test('a rival who took the simpler car borrows the close steering wheel too, keeping their own colours', async () => {
  const r = new Renderer(plugIn()), owner = new Car(r), rival = new Car(r, owner);
  const fine = Promise.withResolvers<void>();
  line.before = name => name === 'car/halfstep/car.glb' ? fine.promise : undefined;
  try {
    await owner.choose('halfstep');
    const own = owner.model!, loan = own.twin(), simple = loan.cabin!;
    rival.adopt(loan);
    expect(own.fine).toBe(false);
    colours(loan.crew, [.79,.04,.009], [.61,.59,.53], [.18,.51,.11]);
    const dyes = loan.crew[0].dyes.slice();
    const scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: vehicleState(), ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    owner.update(scene); rival.update(scene);
    scene.camera.cut = false;
    fine.resolve(); await own.whole;
    expect(own.fine).toBe(true); expect(own.cabin === simple).toBe(false);
    expect(own.cabin!.first).toBeGreaterThan(simple.first);
    // New vehicle parts have taken the first rows of the old crew. No joint should
    // be blurred from its neighbour for the first picture in the close drawing.
    for (const car of [owner, rival]) {
      car.update(scene);
      const data = car['rig']['data'], cabin = car.model!.cabin!;
      for (let i = cabin.first; i < cabin.parts.length; i++) {
        const row = 20 * i;
        expect(data.slice(row + 8, row + 16)).toEqual(data.slice(row, row + 8));
        expect(data[row + 16]).toBe(data[row + 19]);
      }
    }
    // From the next picture the new rows have their own motion again.
    const wrist = 20 * own.crew[0].wrist, before = owner['rig']['data'].slice(wrist, wrist + 8);
    scene.car!.handwheel = .57; owner.update(scene);
    const data = owner['rig']['data'];
    expect(data.slice(wrist + 8, wrist + 16)).toEqual(before);
    expect(data.slice(wrist, wrist + 8)).not.toEqual(before);
    expect(loan.cabin === own.cabin).toBe(true); expect(loan.arms === own.arms).toBe(true);
    expect(loan.crew[0].joints).toBe(own.crew[0].joints);
    expect(loan.crew[0].dyes).toEqual(dyes);
    expect(own.crew[0].dyes).not.toEqual(dyes);
  } finally { fine.resolve(); rival.adopt(null); owner.adopt(null); unplug(); }
});

test('High C needs a longer table for its close drawing, and the car goes on moving meanwhile', async () => {
  const r = new Renderer(plugIn()), owner = new Car(r), rival = new Car(r, owner);
  const fine = Promise.withResolvers<void>();
  line.before = name => name === 'car/highc/car.glb' ? fine.promise : undefined;
  try {
    await owner.choose('highc'); rival.adopt(owner.model!.twin());
    const scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: vehicleState(), ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    const both = [owner, rival].map(car => ({ car, rig: car['rig'] }));
    for (const { car } of both) car.update(scene);
    scene.camera.cut = false;
    const first = owner.model!.cabin!.first, rows = both.map(({ rig }) => rig.table.height), before = both.map(({ rig }) => rig['data'].slice(0, 20 * first));
    fine.resolve(); await owner.model!.whole;
    scene.car!.pos = [.4, 0, -.9]; scene.car!.quat = [0, Math.sin(.05), 0, Math.cos(.05)];
    both.forEach(({ car, rig }, k) => {
      car.update(scene);
      expect(rig.table.height).toBeGreaterThan(rows[k]);
      expect(rig.was).toEqual([0, 0, 0]); expect(rig.pos).toEqual([.4, 0, -.9]);
      for (const name of ['body', 'steering_wheel']) {
        const o = 20 * owner.model!.index.get(name)!;
        expect(rig['data'].slice(o + 8, o + 16)).toEqual(before[k].slice(o, o + 8));
        expect(rig['data'].slice(o, o + 8)).not.toEqual(before[k].slice(o, o + 8));
      }
    });
  } finally { fine.resolve(); rival.adopt(null); owner.adopt(null); unplug(); }
});

test('the seats carry the measured knees and wrists through packing, without a second suit', async () => {
  await MeshoptEncoder.ready;
  for (const id of ALL_CARS) {
    if (clothes[id]?.[0] !== 'belt' || monsterFrame(id)) continue;
    const raw = parseGLB(await Bun.file('assets/car/' + id + '/car.glb').arrayBuffer());
    const nodes = raw.filter(n => /^(crew_driver|crew_codriver|hands|steering_wheel|wobble_codriver)$/.test(n.name));
    const keep = () => nodes.flatMap(n => n.parts.filter(p => /^(helmet|visor|plate)$/.test(p.material)));
    const hats = keep(), fit = undress(nodes, id);
    expect(keep()).toEqual(hats);
    const tags = fit.filter(n => n.name.startsWith('fit_'));
    expect(tags.every(n => n.parts.length === 0 && n.translation.every(Number.isFinite))).toBe(true);
    expect(tags.filter(n => n.name.startsWith('fit_pilot_')).length).toBe(5);
    if (fit.some(n => n.name === 'crew_codriver')) expect(tags.filter(n => n.name.startsWith('fit_reader_')).length).toBe(9);
    const pack = unpackNodes(packNodes(fit, i => MeshoptEncoder.reorderMesh(i, true, true), 1e-4, 11, 95, true)), again = undress(pack, id);
    expect(again.map(n => [n.name, n.parts.length])).toEqual(fit.map(n => [n.name, n.parts.length]));
    const parts: Part[] = []; enlist(parts, new Map(), pack);
    const cabin = new Cabin(id, pack, parts), arms = giveArms(pack, id)!;
    // A coarse rim can lose a few sectors, especially near a flat spoke. The fingers must still go round the same wheel.
    expect(arms.rim, id).toEqual(giveArms(fit, id)!.rim);
    cabin.arrange(arms, hold(arms, -.41, [0,0,0,1]), [0,0,0,1]);
    expect(cabin.crew.length).toBe(fit.some(n => n.name === 'crew_codriver') ? 2 : 1);
    for (const { joints, chest, full } of cabin.crew) {
      expect(full).toHaveLength(2); // one draw each, including belts and gloves, in every shadow as well
      expect(!!cabin.pose(chest, false, false, false)).toBe(true);
      for (let i=3; i<joints.length; i+=4) {
        const p = cabin.pose(joints[i], false, false, false)!;
        expect([...p.at,...p.q,p.stretch].every(Number.isFinite)).toBe(true);
        expect(Math.hypot(...p.q)).toBeCloseTo(1, 6);
      }
    }
  }
}, 20000);

test('the driver keeps both hands in the cockpit, the reader leaves for rallycross and both leave when parked', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), player = new Car(r), guest = new Car(r, player);
    player.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    const v = vehicleState(), scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: v, ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    const view = { pos: [0,1.5,4], planes: new Float64Array(), planeCount: 0 }, draw = spyOn(r.g,'draw');
    const count = (pass: 'g' | 'shadow' | 'probe') => {
      const car = pass === 'probe' ? guest : player; // only another car can be in our mirrors
      draw.mockClear(); car.update(scene); car.collect(pass === 'g' ? 'main' : pass, 0, view); car.draw(pass, 0);
      return draw.mock.calls.filter(c => c[0].index === 2).reduce((s, c) => s + (c[3] ?? c[0].count) / 3, 0);
    };
    for (const id of ['baram','biscuit','tarn','cricket'] as const) {
      await player.choose(id); await player.ready(true);
      guest.adopt(player.model!.twin());
      const [driver, reader] = player.model!.crew;
      scene.camera.mode = 'chase'; scene.alone = false;
      const both = count('g'), pairShadow = count('shadow'), pairProbe = count('probe');
      view.pos = [0, 1.5, 6];
      const rear = count('g');
      view.pos = [6, 1.5, 0];
      const side = count('g');
      expect(rear).toBeLessThan(side);
      const faces = (range: number[], lod: number) => (levels[lod].starts[range[1]] - levels[lod].starts[range[0]]) / 3;
      expect(rear).toBe(faces(driver.full, 2) + faces(reader.full, id === 'cricket' ? 1 : 2));
      view.pos = [0, 1.5, 4];
      scene.alone = true;
      expect(count('g')).toBeLessThan(both); expect(count('shadow')).toBeLessThan(pairShadow); expect(count('probe')).toBeLessThan(pairProbe);
      guest.adopt(null);
      const rig = player['rig'];
      expect(rig.visible(driver.chest)).toBe(true); expect(rig.visible(reader.wrist)).toBe(false);
      scene.camera.mode = 'cockpit'; v.handwheel = -.53;
      expect(count('g')).toBeGreaterThan(0); expect(rig.visible(driver.chest)).toBe(false);
      for (const i of [12,13]) expect(rig.visible(driver.joints[4*i+3])).toBe(true);
      // The shoulder remains anchored to the hidden chest. Motion blur needs both lengths at every joint.
      count('g');
      for (let i = 3; i < driver.joints.length; i += 4) {
        const row = 20 * driver.joints[i];
        expect(rig['data'][row + 16]).toBeGreaterThan(0);
        expect(rig['data'][row + 19]).toBeGreaterThan(0);
      }
      scene.alone = false;
      const cabin = count('g'), shade = count('shadow');
      expect(rig.visible(reader.chest)).toBe(true);
      // Looking up past the dash leaves just the arms and gloves. Swing back and both seats are there.
      r.view.planes[1] = 1; r.view.planes[3] = -3;
      expect(count('g')).toBe(faces([Piece.Wheel, Piece.Wheel+1], 0) + faces([Piece.Upper, Piece.Arms+1], 0));
      expect(count('shadow')).toBe(shade);
      r.view.planes.fill(0);
      expect(count('g')).toBe(cabin);
      scene.camera.mode = 'chase'; scene.ghost = { pos: [2,0,0], quat: v.quat, wheels: v.wheels };
      expect(count('g')).toBeGreaterThan(both); scene.ghost = null;
      player.asNew(() => { expect(count('g')).toBe(0); expect(count('shadow')).toBe(0); });
    }
    draw.mockRestore(); player.adopt(null);
  } finally { unplug(); }
}, 20000);
