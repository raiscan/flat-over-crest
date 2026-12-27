import { expect, spyOn, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_CARS, CAR_SPEC, DEALER_ONLY } from '../../src/contracts.ts';
import { giveArms } from '../../src/gfx/arms.ts';
import { hangs, qturn } from '../../src/gfx/car.ts';
import { CarModel, doorsOf, lampRows, lidsOf } from '../../src/gfx/carmodel.ts';
import { Device } from '../../src/gfx/gl.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { FULL, lookOf } from '../../src/shared/privateer/parts.ts';
import { plugIn, unplug } from './fakecard.ts';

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

test('every part and every window of every car stands where its finest model has it, also the windows that go with a door', async () => {
  const g = new Device(plugIn()), meshes: { bytes: Uint8Array }[] = [], real = g.mesh.bind(g), spy = spyOn(g, 'mesh').mockImplementation(((m: { data: { bytes: Uint8Array }[] }) => { const made = real(m as never); meshes.push(Object.assign(made, { bytes: m.data[0].bytes })); return made; }) as never);
  const mm = (x: number, y: number, z: number) => `${Math.round(x * 1000) + 0} ${Math.round(y * 1000) + 0} ${Math.round(z * 1000) + 0}`;
  try {
    for (const id of ALL_CARS) {
      if (!existsSync(`assets/car/${id}/car.glb`)) continue; const m = await CarModel.load(g, id); await m.whole; expect(m.fine).toBe(true);
      const raw = readFileSync(`assets/car/${id}/car.glb`), want = new Set<string>(), nodes = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer); giveArms(nodes, id);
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

test('rear doors have a continuous shoulder over both wheel arches', async () => {
  const cars = ['passe', 'curvy', 'treeline', 'boxroom', 'luggage', 'shortcrust', 'cattlegrid', 'feedbag'];
  for (const id of cars) for (const suffix of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file(`assets/car/${id}/car${suffix}.glb`).arrayBuffer());
    const body = nodes.find(n => n.name === 'body')!;
    // Back-facing triangles here leave dark slits in the flank beside the door.
    const seen = new Set<number>();
    for (const { material, position: p, index } of body.parts) if (material === 'paint') {
      for (let k = 0; k < index.length; k += 3) {
        const a = index[k] * 3, b = index[k + 1] * 3, c = index[k + 2] * 3;
        const x = p[a] + body.translation[0], y = p[a + 1] + body.translation[1], z = p[a + 2] + body.translation[2];
        if (Math.abs(x) < .7 || y < .7 || y > 1.1 || z < .7 || z > 1.24) continue;
        const area = (p[b + 1] - p[a + 1]) * (p[c + 2] - p[a + 2]) - (p[c + 1] - p[a + 1]) * (p[b + 2] - p[a + 2]);
        expect(area * Math.sign(x), id + suffix).toBeGreaterThan(-1e-7);
        if (area) seen.add(Math.sign(x));
      }
    }
    expect(seen.size, id + suffix).toBe(2);
  }
});

test('the road car keeps its own wheel finish beside an identical works car', async () => {
  const g = new Device(plugIn());
  try {
    const road = await CarModel.load(g, 'treeline'), livery = { ...CAR_SPEC.treeline.works, number: 27, wrap: 'none' } as const;
    road.paint({ ...livery, plain: true }, 0);
    await road.whole;
    const works = road.twin(), at = road.names.indexOf('rim') * 8;
    const colour = (m: CarModel) => m.materials.slice(at, at + 3);
    try {
      const steel = colour(road);
      works.paint(livery, 0);
      await works.dry();
      expect(Math.max(...steel) - Math.min(...steel)).toBeLessThan(.05);
      expect(colour(works)[0]).toBeGreaterThan(3 * colour(works)[2]);
      expect(colour(road)).toEqual(steel);
      road.paint(livery, 0);
      expect(colour(road)).toEqual(colour(works));
      road.paint({ ...livery, plain: true }, 0);
      expect(colour(road)).toEqual(steel);
    } finally { works.dispose(); road.dispose(); }
  } finally { unplug(); }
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
