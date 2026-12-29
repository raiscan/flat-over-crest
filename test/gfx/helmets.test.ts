import { expect, test } from 'bun:test';
import { crew } from '../../art/range/crew.ts';
import { Press } from '../../art/range/press.ts';
import { Surface, type SimEvent } from '../../src/contracts.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { QUADS, type Quad } from '../../src/shared/quads.ts';
import { FRAME } from '../../src/shared/bikes.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { add, length, rotate, sub } from '../../src/gfx/mat.ts';
import { KNOT } from '../../src/gfx/shed/bikes.ts';
import { LOWER } from '../../src/gfx/shed/crew.ts';
import { actOf, type Act, type Moment } from '../../src/gfx/shed/index.ts';
import { dt, fixture, gas } from '../sim/fixture.ts';

const picture = (): Moment => ({ car: vehicleState(), dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, inside: false, parked: false, pillion: true });

test('both scarves lift in the wind, stay tied to the coat in a fall and leave with their wearers', () => {
  const act = actOf('kettle')!, m = picture(), { car } = m;
  const at = (name: string) => structuredClone(act.pose(name, [0, 0, 0, 1], [0, 0, 0]));
  car.shed = [1, 0, 0, 0];
  for (const role of ['crew_rider_', 'crew_mate_']) {
    const end = () => at(role + 'scarf');
    const rise = () => {
      act.update(m);
      const scarf = end()!, coat = at(role + 'chest')!, knot = add(coat.at, rotate(coat.q, KNOT));
      expect(length(sub(knot, scarf.at))).toBeLessThan(1e-6);
      expect(Math.hypot(...scarf.q)).toBeCloseTo(1, 6);
      return rotate(scarf.q, [0, 0, 1])[1];
    };
    car.speed = 0; const still = rise();
    car.speed = 20; const flying = rise(); expect(flying).toBeGreaterThan(still + .3);
    m.time += .12; expect(rise()).not.toBeCloseTo(flying, 3);
    car.quat = [0, 0, Math.sin(.61), Math.cos(.61)]; car.shed[1] = .4; rise();
    car.quat = [0, 0, 0, 1]; car.shed[1] = 0;
    for (const off of [{ parked: true }, { inside: true }]) { act.update({ ...m, ...off }); expect(end()).toBeNull(); }
  }
  act.update({ ...m, pillion: false }); expect(at('crew_mate_scarf')).toBeNull(); expect(at('crew_rider_scarf')).toBeTruthy();
});

// If there is daylight along this line, no point of one part can touch the other.
function clearance(act: Act, nodes: Node[], front = 'crew_rider_head', back = 'crew_mate_head', rise = 0) {
  const extent = (name: string, sign: number) => {
    const node = nodes.find(n => n.name === name)!, { at, q } = act.pose(name, node.rotation, node.translation)!;
    let end = -Infinity;
    for (const { position: v } of node.parts) for (let i = 0; i < v.length; i += 3) {
      const [, y, z] = rotate(q, [v[i], v[i + 1], v[i + 2]]);
      end = Math.max(end, sign * (at[2] + z + rise * (at[1] + y)));
    }
    return end * sign;
  };
  return () => extent(back, -1) - extent(front, 1);
}

test('the short peak clears the rider when the reader looks down at the notes', async () => {
  const act = actOf('puddle')!, m = picture(), { car } = m;
  const nodes = parseGLB(await Bun.file('assets/car/puddle/car.glb').arrayBuffer());
  const gap = clearance(act, nodes);
  for (const [speed, brake, up] of [[0, 0, 0], [14, 0, 0], [14, 1, 0], [28, 0, 1]]) {
    car.speed = speed; car.brake = brake; car.shed = [1, 0, up, 0]; act.update(m);
    expect(gap()).toBeGreaterThan(.005);
  }
});

test('the two helmets on a quad clear each other over a crest, on landing and reading the notes', async () => {
  const ramp = (s: number) => Math.max(0, Math.min((s - 18) * .23, (37 - s) * 1.61 / 12));
  for (const id of Object.keys(QUADS) as Quad[]) {
    const act = actOf(id)!, m = picture(), events: SimEvent[] = [], v = fixture(Surface.Gravel, ramp).vehicle(id);
    const gaps = await Promise.all(['', '_lod1', '_lod2'].map(async suffix =>
      clearance(act, parseGLB(await Bun.file('assets/car/' + id + '/car' + suffix + '.glb').arrayBuffer()))));
    v.setAids(LEVELS.strong); v.place(0, 0, true, 22);
    m.car = v.state;
    let jumped = false, landed = false, least = Infinity;
    for (let i = 0; i < 180; i++) {
      v.step(dt, gas(1), events); m.time += dt; act.update(m);
      if (v.state.airTime > .05) jumped = true;
      if (jumped && !v.state.airTime) landed = true;
      for (const gap of gaps) least = Math.min(least, gap());
    }
    expect(landed, id).toBeTrue();
    // Furthest back on the saddle with the reader looking down.
    m.car = vehicleState();
    for (const side of [-1, 0, 1]) {
      m.car.shed = [1, 0, side, -1]; act.update(m);
      for (const gap of gaps) least = Math.min(least, gap());
    }
    expect(least, id).toBeGreaterThan(.005);
  }
});

test('the passenger keeps clear for the whole hands-off jump on either pair of helmets', async () => {
  const heads = parseGLB(await Bun.file('assets/car/puddle/car.glb').arrayBuffer());
  const old = new Press(0);
  crew(old, 'rider', 'cross', { headOnly: true });
  crew(old, 'mate', 'rally', { headOnly: true, passenger: true });

  // The crest from the riding test, a shallow landing with both hands still up, and a fast jump in a bend.
  for (const [speed, rise, steer] of [[21, 1, 0], [24, .4, 0], [48, .9, 1]]) {
    const act = actOf('puddle')!, m = picture(), events: SimEvent[] = [];
    const gap = clearance(act, heads), oldGap = clearance(act, [...old.nodes.values()]);
    const ramp = (s: number) => rise * Math.max(0, Math.min((s - 18) * .23, (37 - s) * 1.61 / 12));
    const v = fixture(Surface.Gravel, ramp).vehicle('puddle');
    v.setAids(LEVELS.strong); v.place(0, 0, true, speed);
    m.time = .6 * steer; m.push = [-5 * steer, 0, 4 * steer];
    let wave = 0, overlaps = 0, oldOverlaps = 0;
    for (let tick = 0; tick < 180; tick++) {
      const { s, airTime } = v.state;
      const aero = rise === 1 ? tick >= 80 && tick < 105 : airTime > .065 && airTime < .65;
      v.step(dt, { ...gas(1, s > 12 && s < 31 ? steer : 0), aero }, events);
      m.car = v.state; m.time += dt; act.update(m);
      wave = Math.max(wave, m.car.shed![3]);
      if (m.car.shed![3] > .99) {
        const coat = act.pose('crew_rider_chest', [0, 0, 0, 1], [0, 0, 0])!;
        for (const side of [-1, 1]) {
          const sleeve = act.pose('crew_mate_sleeve_' + (side < 0 ? 'L' : 'R'), [0, 0, 0, 1], [0, 0, 0])!;
          const glove = add(sleeve.at, rotate(sleeve.q, [0, -LOWER, 0])), belt = add(coat.at, rotate(coat.q, [side * .165, .115, -.045]));
          expect(length(sub(glove, belt))).toBeLessThan(.01);
        }
      }
      if (gap() <= 0) overlaps++;
      if (oldGap() <= 0) oldOverlaps++;
    }
    expect(wave).toBeGreaterThan(.99);
    expect({ overlaps, oldOverlaps }, speed + ' m/s').toEqual({ overlaps: 0, oldOverlaps: 0 });
  }
});

test('the peg clears the book and the scarf clears the rider when Second Wind lets go', async () => {
  const act = actOf('secondwind')!, m = picture(), { car } = m;
  car.speed = 36; car.throttle = 1;
  for (const suffix of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/secondwind/car' + suffix + '.glb').arrayBuffer());
    const book = clearance(act, nodes, 'notes', 'crew_mate_head'), heads = clearance(act, nodes, 'crew_mate_head', 'crew_rider_head');
    // The rider looks over the basket. The short ends fly back below the goggles.
    const scarf = suffix === '_lod2' ? null : clearance(act, nodes, 'crew_mate_scarf', 'crew_rider_head', .5);
    for (let i = 0; i < 48; i++) {
      const turn = i * Math.PI / 24, bank = .375 * Math.sin(turn);
      car.quat = [0, 0, Math.sin(bank), Math.cos(bank)]; car.wheels[0].steer = .42 * Math.cos(turn);
      car.shed = [.7, 0, i / 12, .5]; m.time += m.dt; act.update(m);
      expect(book()).toBeGreaterThan(0); expect(heads()).toBeGreaterThan(0);
      if (scarf) expect(scarf()).toBeGreaterThan(0);
    }
  }
});

test('both helmets wear the paint of the bike and keep an opening at every distance', async () => {
  for (const id of [...Object.keys(FRAME), ...Object.keys(QUADS), 'sidekick']) {
    const folder = 'assets/car/' + id + '/', materials = await Bun.file(folder + 'tex/materials.json').json();
    for (const suffix of ['', '_lod1', '_lod2']) {
      const nodes = parseGLB(await Bun.file(folder + 'car' + suffix + '.glb').arrayBuffer());
      const heads = nodes.filter(n => /^crew_(rider|mate|reader)_head$/.test(n.name));
      expect(heads).toHaveLength(2);
      for (const { name, parts } of heads) {
        const where = id + suffix + ' ' + name;
        expect(parts.some(p => p.material === 'visor' || p.material === 'iridium'), where).toBeTrue();
        if (id === 'six') expect(parts.some(p => p.material === 'iridium'), where).toBeTrue();
        const paint = parts.find(p => p.material === 'paint');
        expect(paint?.uv?.length, where).toBeGreaterThan(0);
        expect(paint!.uv!.every(n => n >= 0 && n < 1), where).toBeTrue();
        for (const { material, normal: n } of parts) {
          expect(materials[material], where + ' ' + material).toBeDefined();
          let error = 0;
          for (let k = 0; k < n.length; k += 3) error = Math.max(error, Math.abs(Math.hypot(n[k], n[k + 1], n[k + 2]) - 1));
          expect(error, where + ' ' + material).toBeLessThan(.001);
        }
      }
    }
  }
});

test('the three colours in a checked scarf run from under the goggles into the collar', async () => {
  for (const [id, who, thread] of [
    ['kettle', 'rider', 'worsted'], ['sidekick', 'rider', 'worsted'], ['longweekend', 'rider', 'serge'],
    ['secondwind', 'rider', 'worsted'], ['secondwind', 'mate', 'serge'],
  ]) {
    const nodes = parseGLB(await Bun.file('assets/car/' + id + '/car.glb').arrayBuffer());
    const colours = (piece: string, low: number, high: number) => {
      const result = new Set<string>();
      for (const { material, position: p } of nodes.find(n => n.name === 'crew_' + who + '_' + piece)!.parts) {
        let from = Infinity, to = -Infinity;
        for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < .09 && p[i + 2] < -.08) {
          from = Math.min(from, p[i + 1]); to = Math.max(to, p[i + 1]);
        }
        if (from < low && to > high) result.add(material);
      }
      return result;
    };
    const chin = colours('head', -.08, -.03), coat = colours('chest', .50, .56);
    for (const dye of [thread, 'wool', 'mustard']) expect(chin.has(dye) && coat.has(dye), id + ' ' + who + ' ' + dye).toBeTrue();
  }
});
