import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, type SceneFrame, type Vec3 as V } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Car, qturn } from '../../src/gfx/car.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import type { Part } from '../../src/gfx/carmodel.ts';
import { Cabin } from '../../src/gfx/people/cabin.ts';
import { CUFF, Cut, Panel, bind, stride } from '../../src/gfx/people/cut.ts';
import { driving } from '../../src/gfx/people/steering.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import { prizeScale, prizeTravel, TRAVEL } from '../../src/shared/monsters.ts';
import { plugIn, unplug } from './fakecard.ts';

const trucks = ['sixpence','pogo','stilts','moonster'] as const;
test('the cab stays dry when the same steel and rubber outside pick up mud', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), car = new Car(r);
    car.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    for (const id of trucks) {
      const mesh = spyOn(r.g, 'mesh');
      await car.choose(id); await car.ready(true);
      const m = car.model!, dry = new Set<string>(), wet = new Set<string>();
      for (const [o] of mesh.mock.calls) {
        if (o.data[0].stride !== 36) continue;
        const b = o.data[0].bytes as Uint8Array;
        for (let i = 32; i < b.length; i += 36) {
          const part = m.parts[b[i]].name, material = m.names[b[i+1] & 127];
          (b[i+1] & 128 ? dry : wet).add(part + '/' + material);
        }
      }
      mesh.mockRestore();
      expect(dry.has('cab/trim')).toBeTrue();
      expect(dry.has('steering_wheel/rim')).toBeTrue();
      expect([...dry].some(k => k.startsWith('needle_speed/'))).toBeTrue();
      expect(wet.has('body/trim')).toBeTrue();
      expect([...wet].some(k => k.startsWith('wheel_FL/'))).toBeTrue();
      expect([...wet].some(k => /^(cab|needle_speed|steering_wheel)\//.test(k))).toBeFalse();
    }
    car.adopt(null);
  } finally { unplug(); }
}, 20000);

test('the kit keeps the helmets and book and leaves the suits to the wardrobe', () => {
  for (const id of trucks) for (const lod of [0, 1, 2]) {
    const { nodes } = assemble(id, lod);
    const pair = id === 'moonster', find = (name: string) => nodes.find(n => n.name === name);
    expect(nodes.some(n => /^crew_one_(body|L|R)$/.test(n.name))).toBeFalse();
    expect(find('cab')?.parts.length).toBeGreaterThan(0);
    expect(find(pair ? 'crew_driver' : 'crew_one_head')!.parts.some(p => p.material === 'helmet')).toBeTrue();
    expect(!!find('seat_codriver')).toBe(pair);
    const reader = find('crew_codriver');
    expect(!!reader).toBe(pair);
    if (reader) {
      expect(reader.parts.some(p => p.material === 'helmet')).toBeTrue();
      expect(reader.parts.some(p => p.material === 'dash')).toBe(lod < 2);
      expect(reader.parts.some(p => p.material === 'suit')).toBeFalse();
    }
  }
});

const delta = (a: V, b: V): V => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
test('the hands start high, stay on the rim and let the spokes pass without stretching a sleeve', () => {
  const cut = new Cut(0); driving(cut);
  const { vertices: bytes } = cut.finish(), f = new Float32Array(bytes.buffer);
  for (const id of trucks) {
    const { nodes } = assemble(id, 0), { pilot } = new Cabin(id, nodes, []);
    const hub = nodes.find(n => n.name === 'steering_wheel')!.translation;
    const small = id === 'moonster', scale = small ? prizeScale : 1, lock = 11.5 * (small ? prizeTravel : TRAVEL[id]).lock;
    let gap = Infinity;
    for (let j = -64; j <= 64; j++) {
      const angle = j * lock / 64;
      pilot.steer(angle);
      const spokes = [1.63,Math.PI,-1.63].map(a => [Math.sin(a-angle),Math.cos(a-angle)]);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, h = pilot.pins[12+i], arm = pilot.pins[i ? 7 : 2];
        const [x,y,z] = delta(h.at,hub), elbow = delta(arm.at,hub);
        expect(Math.hypot(x,y)).toBeCloseTo(.166 * scale, 7); expect(z).toBeCloseTo(0, 7);
        expect(elbow[0]).toBeCloseTo(s * .238 * scale, 7); expect(elbow[1]).toBeCloseTo(-.077 * scale, 7);
        expect(elbow[2]).toBeCloseTo(.278 * scale, 7);
        expect(arm.stretch * CUFF).toBeCloseTo(.232 * scale, 7);
        const fore = qturn(arm.q, [0,-CUFF * arm.stretch,0]), hand = delta(delta(h.at,arm.at), fore);
        const knee = delta(pilot.pins[i ? 9 : 4].at,hub);
        expect(Math.hypot(Math.hypot(knee[0],knee[1]) - .166*scale, knee[2])).toBeGreaterThan(.11*scale);
        expect(elbow[1] + fore[1] - knee[1]).toBeGreaterThan(.14*scale);
        const cuff = qturn(h.q,[s*.104*scale,.114*scale,-.012*scale]);
        expect(Math.hypot(...hand)).toBeCloseTo(Math.hypot(.012,.104,.114) * scale, 7);
        if (!j) { expect(Math.atan2(y,s*x)).toBeCloseTo(Math.PI / (small ? 4 : 6), 7); expect(h.stretch).toBe(1); }
        // The same hinges as the vertex shader. Test the finger surfaces outside the rubber of the rim.
        for (let b = 0; b < bytes.length; b += stride) {
          const panel = bytes[b+31], bone = bytes[b+29];
          if (bone !== 12+i || panel !== Panel.Thumb && panel !== Panel.Finger) continue;
          const k = b / 4, p = delta([f[k],f[k+1],f[k+2]],bind[bone]), opening = h.stretch-1;
          if (panel === Panel.Thumb) {
            const pad = Math.min(1,Math.max(0,p[2]/.02));
            p[1] += .004 * pad*pad*(3-2*pad) * opening;
          } else {
            const turn = 1.16 * bytes[b+27] / 255 * opening, u = p[1]+.032, v = p[2]-.001;
            p[1] = -.032 + Math.cos(turn)*u - Math.sin(turn)*v;
            p[2] = .001 + Math.sin(turn)*u + Math.cos(turn)*v;
          }
          const r = qturn(h.q,p);
          for (let j = 0; j < 3; j++) r[j] -= (hand[j]+cuff[j]) * bytes[b+30] / (255*scale);
          const a = x/scale+r[0], d = y/scale+r[1];
          if (Math.hypot(Math.hypot(a,d)-.166,r[2]) < .019) continue;
          for (const [u,v] of spokes) {
            const t = Math.max(0, Math.min(.166, a*u+d*v));
            gap = Math.min(gap, Math.hypot(a-t*u,d-t*v,r[2])-.016);
          }
        }
      }
    }
    expect(gap).toBeGreaterThan(.001);
  }
});

test('the driver sees both gloves and the ghost holds its own wheel', async () => {
  const r = new Renderer(plugIn()), car = new Car(r);
  try {
    car.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    for (const id of trucks) {
      await car.choose(id); await car.ready(true);
      const m = car.model!, rig = car['rig'], ghost = car['ghostRig'], v = vehicleState();
      const scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: v, ghost: { pos: [2,0,0], quat: v.quat, wheels: v.wheels, shed: [1,0,0,0] },
        lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
      const [pilot, reader] = m.crew, head = m.index.get(reader ? 'crew_driver' : 'crew_one_head')!, wheel = m.index.get('steering_wheel')!;
      scene.camera.mode = 'cockpit'; v.handwheel = .82; v.wheels[0].steer = -.27; v.vel[0] = 11;
      car.update(scene);
      expect(rig.table.height).toBeGreaterThanOrEqual(m.cabin!.parts.length);
      expect(rig.visible(head)).toBe(false); expect(rig.visible(pilot.chest)).toBe(false);
      expect(ghost.visible(head)).toBe(true); expect(ghost.visible(pilot.chest)).toBe(true);
      expect(rig.still(wheel)!.rotation[2]).toBeCloseTo(Math.sin(.82/2),6);
      expect(ghost.still(wheel)!.rotation[2]).toBeCloseTo(Math.sin(-.27*3.2/2),6);
      for (const i of [12,13]) {
        const row = pilot.joints[i*4+3];
        expect(rig.visible(row)).toBe(true); expect(ghost.visible(row)).toBe(true);
        expect(rig.still(row)!.translation).not.toEqual(ghost.still(row)!.translation);
      }
      scene.ghost = null; scene.camera.mode = 'chase';
      if (reader) {
        const book = m.index.get('crew_codriver')!, page = rig.still(book)!, glove = rig.still(reader.joints[12*4+3])!;
        expect(page.rotation[2]).not.toBe(0);
        const held = qturn(page.rotation, [-.14*prizeScale,-.435*prizeScale,-.263*prizeScale]);
        expect(Math.hypot(...delta(delta(glove.translation,page.translation),held))).toBeLessThan(.00001);
        scene.alone = true; car.update(scene);
        for (const i of [book, m.index.get('seat_codriver')!, reader.chest, reader.wrist]) expect(rig.visible(i)).toBe(false);
      }
      scene.alone = false; car.update(scene);
      expect(rig.visible(head)).toBe(true); expect(rig.visible(pilot.chest)).toBe(true);
      car.asNew(() => {
        car.update(scene);
        expect(rig.visible(head)).toBe(false);
        for (const seat of m.crew) { expect(rig.visible(seat.chest)).toBe(false); expect(rig.visible(seat.wrist)).toBe(false); }
      });
    }
  } finally { car.adopt(null); unplug(); }
}, 20000);

test('a ghost whose own machine arrives does not inherit the movement of the one it borrowed', async () => {
  const r = new Renderer(plugIn()), car = new Car(r);
  try {
    car.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    await car.choose('sixpence'); await car.ready(true);
    const v = vehicleState(), rig = car['ghostRig'];
    const scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: v, ghost: { pos: [2,0,0], quat: v.quat, wheels: v.wheels, car: 'stilts' },
      lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    car.update(scene); expect(car['ghostOn']).toBe(car.model); scene.camera.cut = false;
    for (let i = 0; i < 400 && car['ghostOn'] === car.model; i++) { await Bun.sleep(10); car.update(scene); }
    const m = car['ghostOn']!; expect(m.id).toBe('stilts');
    const rows = m.cabin!.parts.map((_, i) => rig['data'].slice(20 * i, 20 * i + 16)).filter(row => row[7]);
    expect(rows.length).toBeGreaterThan(20);
    for (const row of rows) expect(row.slice(8)).toEqual(row.slice(0, 8));
  } finally { car.adopt(null); unplug(); }
}, 20000);

test('whoever comes back after a gap in the network does not fly in from where they were last seen', async () => {
  const r = new Renderer(plugIn()), car = new Car(r);
  try {
    car.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    await car.choose('stilts'); await car.ready(true);
    const v = vehicleState(), rig = car['rig'], rows = () => car.model!.cabin!.parts.map((_, i) => rig['data'].slice(20 * i, 20 * i + 16)).filter(row => row[7]);
    const scene: SceneFrame = { dt: 1/60, camera: newCamera(), car: v, ghost: null,
      lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    car.update(scene); scene.camera.cut = false; car.update(scene);
    scene.car = null; car.update(scene); v.pos[0] += 40; v.quat = [0, 1, 0, 0]; scene.car = v; car.update(scene);
    expect(rig.was).toEqual(rig.pos); expect(rows().length).toBeGreaterThan(20); for (const row of rows()) expect(row.slice(8)).toEqual(row.slice(0, 8));
    v.pos[0] += 1; car.update(scene); expect(rig.pos[0] - rig.was[0]).toBeCloseTo(1, 6);
  } finally { car.adopt(null); unplug(); }
}, 20000);

test('the table of the parts grows with whatever it has to hold', () => {
  const r = new Renderer(plugIn()), car = new Car(r);
  try {
    const rig = car['rig'], parts = Array.from({ length: 141 }, (_, i): Part => ({ name: 'part' + i, at: [i,0,0], turn: [0,0,0,1], axis: [0,0,1] }));
    for (const n of [60, 100, 141]) {
      rig.set(parts.slice(0, n), [n,0,0], [0,0,0,1], p => ({ q: p.turn, at: p.at })); rig.send();
      expect(rig.table.height).toBeGreaterThanOrEqual(n); expect(rig['data'].length).toBe(20 * rig.table.height);
      for (const i of [0, 59, n - 1]) expect(rig.still(i)!.translation).toEqual([i,0,0]);
    }
  } finally { unplug(); }
});
