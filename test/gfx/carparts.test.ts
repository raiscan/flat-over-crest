import { expect, spyOn, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_CARS, CAR_SPEC, DEALER_ONLY, isTruck } from '../../src/contracts.ts';
import { PRIVATE_CARS, lineOf, saddled } from '../../src/shared/privateer/cars.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import { undress } from '../../src/gfx/people/omit.ts';
import { hangs, qturn } from '../../src/gfx/car.ts';
import { CarModel, doorsOf, lampRows, lidsOf } from '../../src/gfx/carmodel.ts';
import { Device } from '../../src/gfx/gl.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { FULL, groupOf, lookOf } from '../../src/shared/privateer/parts.ts';
import { plugIn, unplug } from './fakecard.ts';

test('castings and fittings keep their authored finish on the bike and the truck', async () => {
  const g = new Device(plugIn());
  try {
    for (const id of ['conker', 'daft'] as const) {
      const model = await CarModel.load(g, id), table = await Bun.file(`assets/car/${id}/tex/materials.json`).json();
      await model.whole;
      const metal = (name: string) => model.materials[model.names.indexOf(name) * 8 + 4];
      const parts = model.names.filter(name => /^(alloy|alu|brass|soot|rust)$/.test(name));
      expect(parts.length).toBeGreaterThan(0);
      for (const name of parts) expect(metal(name)).toBeCloseTo(table[name].metallic, 5);
      expect(metal('paint')).toBe(0);
      model.dispose();
    }
  } finally { unplug(); }
});

test('plain paint loses the raised lettering but keeps rivets and the texture used for lights', async () => {
  const g = new Device(plugIn());
  try {
    for (const id of ['twostep', 'vesper'] as const) {
      const m = await CarModel.load(g, id), look = { ...CAR_SPEC[id].works, number: 27, wrap: 'none' as const };
      await m.whole;
      m.paint(look, 0);
      expect(m.paintRelief).toBe(true);
      const lights = m.paintBumps;
      m.paint({ ...look, plain: true }, 0);
      expect(m.paintRelief).toBe(id === 'vesper');
      expect(m.paintBumps).toBe(lights);
      m.paint(look, 0);
      expect(m.paintRelief).toBe(true);
      m.dispose();
    }
  } finally { unplug(); }
});

test('a bare car keeps its road rims when the works car beside it borrows its shape', async () => {
  const g = new Device(plugIn());
  try {
    for (const id of ['bousculade', 'treeline', 'dorata'] as const) {
      const m = await CarModel.load(g, id), look = { ...CAR_SPEC[id].works, number: 27, wrap: 'none' as const };
      const rim = (car: CarModel) => { const at = car.names.indexOf('rim') * 8; return [...car.materials.slice(at, at + 5)]; };
      m.paint({ ...look, plain: true }, 0);
      const road = rim(m);
      await m.whole;
      expect(rim(m)).toEqual(road);
      const other = m.twin();
      other.paint(look, 0);
      expect(rim(other)).not.toEqual(road);
      expect(rim(m)).toEqual(road);
      m.paint(look, 0);
      expect(rim(m)).toEqual(rim(other));
      other.dispose(); m.dispose();
    }
  } finally { unplug(); }
});

test('the coupe and truck light a stage with the built-in headlamps alone', async () => {
  for (const id of ['highc', 'soprabito'] as const) {
    expect((await Bun.file(`assets/car/${id}/car.json`).json()).lamps.drive).toEqual([]);
    expect(lineOf(id).pod).toBeUndefined();
    for (const file of ['car', 'car_lod1', 'car_lod2', 'car_proxy']) {
      const nodes = parseGLB(await Bun.file(`assets/car/${id}/${file}.glb`).arrayBuffer());
      expect(nodes.some(n => n.name === 'lamp_pod')).toBe(false);
      const parts = nodes.flatMap(n => n.parts);
      expect(parts.some(p => p.material === 'lamp_drive')).toBe(false);
      if (file !== 'car_proxy') expect(parts.some(p => p.material === 'lamp_head')).toBe(true);
    }
  }
});

/** a flat box in y and z (or x and y), as eight corners would be: only its extent matters here */
const slab = (x: [number, number], y: [number, number], z: [number, number]) => ({ position: new Float32Array([x[0], y[0], z[0], x[1], y[0], z[1], x[1], y[1], z[1], x[0], y[1], z[0]]), index: new Uint32Array([0, 1, 2, 0, 2, 3]) });
const node = (name: string, ...parts: ReturnType<typeof slab>[]) => ({ name, translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts }) as never;

test('a door hangs by its front edge, the back doors of a van by their outer ones', () => {
  const doors = doorsOf([node('door_FL', slab([-.86, -.6], [.35, 1.3], [-.7, .22])), node('door_FR', slab([.6, .86], [.35, 1.3], [-.7, .22])), node('door_RL', slab([-.85, 0], [.4, 1.8], [2, 2.1])), node('door_RR', slab([0, .85], [.4, 1.8], [2, 2.1])), node('bonnet', slab([-.7, .7], [.8, .9], [-2, -1]))]);
  expect([...doors.keys()]).toEqual(['door_FL', 'door_FR', 'door_RL', 'door_RR']); const at = (n: string) => doors.get(n)!.pivot.map(v => Math.round(v * 100) / 100);
  expect(at('door_FL')).toEqual([-.86, 0, -.7]); expect(at('door_FR')).toEqual([.86, 0, -.7]); expect(at('door_RL')).toEqual([-.85, 0, 2.1]); expect(at('door_RR')).toEqual([.85, 0, 2.1]);
});

test('a bonnet turns at the windscreen, a boot lid at its lock, a tailgate under the roof', () => {
  const lids = lidsOf([node('bonnet', slab([-.7, .7], [.7, .95], [-2, -.8])), node('bootlid', slab([-.6, .6], [.7, 1], [1.5, 2.1]))]), gate = lidsOf([node('bootlid', slab([-.6, .6], [.5, 1.3], [1.5, 1.7]))]).get('bootlid')!, round = (v: number[]) => v.map(x => Math.round(x * 1000) / 1000);
  expect(round(lids.get('bonnet')!.pivot)).toEqual([0, .825, -.8]); expect(round(lids.get('bootlid')!.pivot)).toEqual([0, .85, 2.1]); expect(lids.get('bootlid')!.gate).toBe(false); expect(gate.gate).toBe(true); expect(round(gate.pivot)).toEqual([0, 1.3, 1.5]);
  const slope = lidsOf([node('bootlid', slab([-.6, .6], [.58, 1.21], [1, 2.1]))]).get('bootlid')!; expect(slope.gate).toBe(true); expect(round(slope.pivot)).toEqual([0, 1.21, 1]); // a sloping one hangs under the roof too
  const long = lidsOf([node('bootlid', slab([-.6, .6], [.7, 1.35], [1.2, 2.2]))]).get('bootlid')!; expect(long.gate).toBe(true); expect(round(long.pivot)).toEqual([0, 1.35, 1.2]);      // the whole back of a fastback
});

test('lamps on the roof and lamps in the bumper are two rows, a pair side by side is one', () => {
  const low = [slab([.3, .45], [.5, .65], [-2, -2]), slab([.5, .65], [.52, .67], [-1.95, -1.95])], high = slab([.2, .7], [2.1, 2.25], [-.6, -.6]), left = slab([-.6, -.4], [.5, .6], [-2, -2]);
  const all = [...low, high, left], position = all.flatMap(p => [...p.position]), index = all.flatMap((p, i) => [...p.index].map(v => v + i * 4)), round = (r: number[][]) => r.map(b => b.map(v => Math.round(v * 100) / 100));
  expect(round(lampRows({ position, index }, [0, 0, 0], 1))).toEqual([[.3, .5, -2, .65, .67, -1.95], [.2, 2.1, -.6, .7, 2.25, -.6]]); expect(round(lampRows({ position, index }, [0, 1, 0], -1))).toEqual([[-.6, 1.5, -2, -.4, 1.6, -2]]);
});

test('every car carries as many extra lamps as the shop promises, in the right place', async () => {
  for (const id of PRIVATE_CARS) {
    const lenses: number[][] = [];
    const nodes = id === 'moonster' ? assemble(id, 0).nodes : parseGLB(await Bun.file(`assets/car/${id}/car.glb`).arrayBuffer());
    for (const n of nodes) for (const p of n.parts) {
      if (p.material !== 'lamp_drive') continue;
      // triangles with a corner in one place belong to one lamp
      const at = (i: number) => [0, 1, 2].map(k => p.position[i * 3 + k]!), up = new Map<string, string>();
      const root = (k: string): string => { while (up.get(k) !== k) k = up.get(k)!; return k; };
      const corner = Array.from(p.index, i => at(i).map(v => Math.round(v * 2000)).join());
      for (const k of corner) if (!up.has(k)) up.set(k, k);
      corner.forEach((k, i) => { if (i % 3) up.set(root(k), root(corner[i - i % 3]!)); });
      const groups = new Map<string, number[][]>();
      corner.forEach((k, i) => groups.set(root(k), [...(groups.get(root(k)) ?? []), at(p.index[i]!)]));
      for (const points of groups.values()) {
        const mid = [0, 1].map(k => (Math.min(...points.map(q => q[k]!)) + Math.max(...points.map(q => q[k]!))) / 2 + n.translation[k]!);
        lenses.push(mid);
      }
    }
    // Count each row of close LEDs as one lamp, even when it has more than two diodes.
    lenses.sort((a, b) => a[0]! - b[0]!);
    const lamps = lenses.filter((mid, i) => !lenses.slice(0, i).some(l => Math.hypot(l[0]! - mid[0]!, l[1]! - mid[1]!) < .05));
    const { name, line } = groupOf(id, 'lamps').steps[0]!;
    const count = name === 'Long-range headlamps' || saddled(id) /* a better bulb */ ? 0 : /pair/.test(line) ? 2 : /Two/.test(line) ? 3 : /Four/.test(line) ? 4 : -1;
    if (isTruck(id)) { expect(lamps.length, id).toBeGreaterThan(0); continue; } // one, four or six: the words fit them all
    expect(lamps.length, id).toBe(count);
    expect(lamps.filter(l => l[1]! > 1.5).length, id).toBe(name === 'Roof lamps' ? 4 : /on the roof/.test(line) ? 1 : 0);
  }
});

test('the fitter adds two spots on the open cars and keeps the tourers on their own headlamps', async () => {
  for (const id of ['knucklebone', 'brolly', 'hedgefund', 'halfstep', 'dressrehearsal', 'quickmarch'] as const) {
    const dir = 'assets/car/' + id + '/', { lamps } = await Bun.file(dir + 'car.json').json();
    const { bare } = lookOf(id, {}), pair = id !== 'dressrehearsal' && id !== 'quickmarch';
    expect(groupOf(id, 'lamps').steps[0]!.name).toBe(pair ? 'Driving lamps' : 'Long-range headlamps');
    expect(lamps.head).toHaveLength(2);
    expect(lamps.drive).toHaveLength(pair ? 2 : 0);
    for (const suffix of ['', '_lod1', '_lod2']) {
      const nodes = parseGLB(await Bun.file(dir + 'car' + suffix + '.glb').arrayBuffer());
      const rows = (material: string, hide: string[]) => nodes.filter(n => !hide.some(b => n.name.startsWith(b))).flatMap(n =>
        n.parts.filter(p => p.material === material).flatMap(p => [-1, 1].flatMap(s => lampRows(p, n.translation, s))));
      expect(rows('lamp_head', bare), id + suffix).toHaveLength(lamps.head.length);
      expect(rows('lamp_drive', bare), id + suffix).toHaveLength(0);
      expect(rows('lamp_drive', []), id + suffix).toHaveLength(lamps.drive.length);
      expect(nodes.filter(n => n.name.startsWith('wheel_') && n.parts.some(p => p.material === 'rim')), id + suffix).toHaveLength(4);
    }
  }
});

test('every part and every window of every car stands where its finest model has it, also the windows that go with a door', async () => {
  const g = new Device(plugIn()), meshes: { bytes: Uint8Array }[] = [], real = g.mesh.bind(g), spy = spyOn(g, 'mesh').mockImplementation(((m: { data: { bytes: Uint8Array }[] }) => { const made = real(m as never); meshes.push(Object.assign(made, { bytes: m.data[0].bytes })); return made; }) as never);
  const mm = (x: number, y: number, z: number) => `${Math.round(x * 1000) + 0} ${Math.round(y * 1000) + 0} ${Math.round(z * 1000) + 0}`;
  try {
    for (const id of ALL_CARS) {
      if (id !== 'moonster' && !existsSync(`assets/car/${id}/car.glb`)) continue; const m = await CarModel.load(g, id); await m.whole; expect(m.fine).toBe(true);
      const want = new Set<string>(), nodes = id === 'moonster' ? assemble(id, 0).nodes : parseGLB(await Bun.file(`assets/car/${id}/car.glb`).arrayBuffer());
      if (id !== 'moonster') undress(nodes, id);
      for (const n of nodes) if (n.parts.length) { const p = m.parts[m.index.get(n.name)!]; expect([id, n.name, ...p.at, ...p.turn]).toEqual([id, n.name, ...n.translation, ...n.rotation]); } // the simpler model comes first, and in two cars its steering wheel sits elsewhere
      for (const n of nodes) if (n.name.startsWith('glass')) for (const p of n.parts) for (let i = 0; i < p.position.length; i += 3) want.add(mm(p.position[i], p.position[i + 1], p.position[i + 2]));
      const { bytes } = m.lods[0].glass as unknown as { bytes: Uint8Array }, v = new DataView(bytes.buffer, bytes.byteOffset), got = new Set<string>(), doors = new Set<string>();
      for (let o = 0; o + 36 <= bytes.length; o += 36) { const part = m.parts[bytes[o + 32]]; if (/^door_/.test(part.name)) doors.add(part.name); got.add(mm(v.getFloat32(o, true) + part.at[0], v.getFloat32(o + 4, true) + part.at[1], v.getFloat32(o + 8, true) + part.at[2])); }
      expect([id, [...want].filter(p => !got.has(p)).length]).toEqual([id, 0]); expect([id, doors.size > 0]).toEqual([id, nodes.some(n => /^door_/.test(n.name)) && nodes.some(n => n.name.startsWith('glass'))]); /* a tractor has no doors, a buggy no windows */ m.dispose();
    }
  } finally { spy.mockRestore(); unplug(); }
}, 60_000);

test('a bonnet or a lid that springs open rises on every car: it neither sinks into the bumper nor flies off', () => {
  for (const id of ALL_CARS) {
    if (!existsSync(`assets/car/${id}/car.glb`)) continue; const raw = readFileSync(`assets/car/${id}/car.glb`), nodes = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), m = { doors: doorsOf(nodes), lids: lidsOf(nodes) };
    expect([id, [...m.lids.keys()].sort()]).toEqual([id, nodes.map(n => n.name).filter(n => n === 'bonnet' || n === 'bootlid').sort()]);
    for (const n of nodes) { if (!m.lids.has(n.name)) continue; const { q, at } = hangs(n.name, n.rotation, [...n.translation] as [number, number, number], 1, m); let least = 9, most = -9, away = 0; for (const p of n.parts) for (let i = 0; i < p.position.length; i += 3) { const v = [p.position[i], p.position[i + 1], p.position[i + 2]], w = qturn(q, v), move = [0, 1, 2].map(k => w[k] + at[k] - v[k] - n.translation[k]); least = Math.min(least, move[1]); most = Math.max(most, move[1]); away = Math.max(away, Math.hypot(...move)); }
      expect([id, n.name, least > -0.03, away > 0.03, away < 0.16]).toEqual([id, n.name, true, true, true]); }
  }
});

const rangeCabins = [
  'snowbun', 'tentpeg', 'bousculade', 'quickmarch', 'chaperone', 'blur', 'passe', 'curvy',
  'treeline', 'boxroom', 'luggage', 'shortcrust', 'cattlegrid', 'foldaway', 'feedbag',
] as const;

test('rain stays on the outside of the screen, away from the shelf, pillar seals and wheel', async () => {
  for (const id of rangeCabins) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/car.glb`).arrayBuffer());
    const body = nodes.find(n => n.name === 'body')!, [, eye, z] = CAR_SPEC[id].eye;
    let shelf = false, left = false, right = false;
    // The shelf faces up below the screen. The two strips beside the glass face back at the driver.
    for (const p of body.parts) if (p.material === 'interior') {
      for (let i = 0; i < p.position.length; i += 3) {
        const x = p.position[i] + body.translation[0], y = p.position[i + 1] + body.translation[1] - eye;
        const ahead = z - p.position[i + 2] - body.translation[2];
        if (Math.abs(x) < .025 && y < 0 && y > -.34 && ahead > .55 && p.normal[i + 1] > .62) shelf = true;
        if (Math.abs(y) < .065 && ahead > .18 && p.normal[i + 2] > .28) {
          if (x < -.44) left = true;
          if (x > .44) right = true;
        }
      }
    }
    expect({ shelf, left, right }, id).toEqual({ shelf: true, left: true, right: true });
    for (const n of nodes) if (n.name === 'interior' || n.name === 'steering_wheel' || n.name.startsWith('wobble_'))
      expect(n.parts.filter(p => /^(trim|plate|metal_.*)$/.test(p.material)).map(p => p.material), id).toEqual([]);
  }
});

test('the whole mirror fits a 16:10 seat view and the new dash stays below the old brow', async () => {
  for (const id of [...rangeCabins, 'rattlebag', 'givre', 'sbuffo', 'highc', 'pietrisco', 'soprabito'] as const) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/car.glb`).arrayBuffer());
    const cabin = nodes.find(n => n.name === 'interior')!;
    const spec = CAR_SPEC[id], [x, y, z] = spec.eye, down = (spec.gaze ?? 1.15) / 20, half = Math.tan(Math.PI / 6);
    let edge = 0, brow = 1, mirrors = 0;
    for (const p of cabin.parts) for (let i = 0; i < p.position.length; i += 3) {
      const dx = p.position[i] + cabin.translation[0] - x, dy = p.position[i + 1] + cabin.translation[1] - (y + .05);
      const dz = z - p.position[i + 2] - cabin.translation[2], depth = dz - dy * down;
      if (depth < .075) continue;
      const u = dx * Math.hypot(1, down) / (1.6 * half * depth), v = (dy + dz * down) / (half * depth);
      if (p.material === 'mirror') { mirrors++; edge = Math.max(edge, Math.abs(u), Math.abs(v)); }
      else if (dy < 0 && Math.abs(u) <= 1) brow = Math.min(brow, .5 - .5 * v);
    }
    expect(mirrors, id).toBeGreaterThan(0);
    expect(edge, id).toBeLessThan(.96);
    expect(brow, id).toBeGreaterThan(.645); // the previous binnacle reached 64.6 per cent down the picture
  }
});

test('the two needles in a raised cabin still sit on their dial faces at all three distances', async () => {
  for (const id of DEALER_ONLY) for (const suffix of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/car${suffix}.glb`).arrayBuffer());
    const panel = nodes.find(n => n.name === 'interior')!, face = panel.parts.find(p => p.material === 'dash')!.position;
    for (const name of ['needle_speed', 'needle_rpm']) {
      const [x, y, z] = nodes.find(n => n.name === name)!.translation.map((v, k) => v - panel.translation[k]);
      let distance = Infinity;
      for (let i = 0; i < face.length; i += 3) distance = Math.min(distance, Math.hypot(x - face[i], y - face[i + 1], z - face[i + 2]));
      expect(distance, `${id}${suffix} ${name}`).toBeLessThan(.003);
    }
  }
});

// lowest and highest, front and back of the strip that is looked at
const SHOULDER = {
  passe: [.7, 1.1, .7, 1.24], curvy: [.7, 1.1, .7, 1.24], treeline: [.7, 1.1, .7, 1.24], boxroom: [.7, 1.1, .7, 1.24],
  luggage: [.7, 1.1, .7, 1.24], shortcrust: [.7, 1.1, .7, 1.24], cattlegrid: [.7, 1.1, .7, 1.24], feedbag: [.7, 1.1, .7, 1.24],
  dressrehearsal: [.8, 1.1, .85, 1.6], quickmarch: [.76, .96, .85, 1.6],
};
test('rear doors have a continuous shoulder over both wheel arches', async () => {
  for (const [id, [low, high, start, end]] of Object.entries(SHOULDER)) for (const suffix of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/car${suffix}.glb`).arrayBuffer());
    const body = nodes.find(n => n.name === 'body')!;
    // Back-facing triangles here leave dark slits in the flank beside the door.
    const seen = new Set<number>();
    for (const { material, position: p, index } of body.parts) if (material === 'paint') {
      for (let k = 0; k < index.length; k += 3) {
        const a = index[k] * 3, b = index[k + 1] * 3, c = index[k + 2] * 3;
        const x = p[a] + body.translation[0], y = p[a + 1] + body.translation[1], z = p[a + 2] + body.translation[2];
        if (Math.abs(x) < (id === 'dressrehearsal' || id === 'quickmarch' ? .73 : .7) || y < low! || y > high! || z < start! || z > end!) continue;
        const area = (p[b + 1] - p[a + 1]) * (p[c + 2] - p[a + 2]) - (p[c + 1] - p[a + 1]) * (p[b + 2] - p[a + 2]);
        expect(area * Math.sign(x), id + suffix).toBeGreaterThan(-1e-7);
        if (area) seen.add(Math.sign(x));
      }
    }
    expect(seen.size, id + suffix).toBe(2);
  }
});

test('the lights fitted in the workshop line up with real lenses at every distance', async () => {
  const counts = { passe: 2, curvy: 2, treeline: 4, boxroom: 2, luggage: 0, tentpeg: 4, shortcrust: 4, cattlegrid: 2, foldaway: 0, feedbag: 2 };
  for (const id of Object.keys(counts) as (keyof typeof counts)[]) {
    const { lamps } = await Bun.file(`assets/car/${id}/car.json`).json(), pod = counts[id] > 0 && id !== 'passe';
    expect(lamps.drive, id).toHaveLength(counts[id]);
    expect(lookOf(id, {}).bare.includes('lamp_pod'), id).toBe(pod);
    expect(lookOf(id, FULL).bare, id).not.toContain('lamp_pod');
    for (const suffix of ['', '_lod1', '_lod2']) {
      const nodes = parseGLB(await Bun.file(`assets/car/${id}/car${suffix}.glb`).arrayBuffer());
      expect(nodes.some(n => n.name === 'lamp_pod'), id + suffix).toBe(pod);
      const glass = nodes.flatMap(n => n.parts.filter(p => p.material === 'lamp_drive').map(p => ({ n, p })));
      expect(glass.length > 0, id + suffix).toBe(counts[id] > 0);
      expect(nodes.some(n => n.parts.some(p => p.material === 'lamp_head')), id + suffix).toBe(true);
      for (const [x, y, z] of lamps.drive) {
        let near = Infinity;
        for (const { n, p } of glass) {
          expect(n.name).toBe(pod ? 'lamp_pod' : 'bumper_F');
          const a = p.position, t = n.translation;
          for (let i = 0; i < a.length; i += 3) near = Math.min(near, Math.hypot(x - a[i] - t[0], y - a[i + 1] - t[1], z - a[i + 2] - t[2]));
        }
        expect(near, id + suffix).toBeLessThan(.04);
        if (id === 'tentpeg') expect(y).toBeGreaterThan(1.9);
      }
    }
  }
});
