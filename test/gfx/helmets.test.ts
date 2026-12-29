import { expect, test } from 'bun:test';
import { FRAME } from '../../src/shared/bikes.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { add, length, rotate, sub } from '../../src/gfx/mat.ts';
import { KNOT } from '../../src/gfx/shed/bikes.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';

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

test('the short peak clears the rider when the reader looks down at the notes', async () => {
  const act = actOf('puddle')!, m = picture(), { car } = m;
  const nodes = parseGLB(await Bun.file('assets/car/puddle/car.glb').arrayBuffer());
  const extent = (name: string, sign: number) => {
    const node = nodes.find(n => n.name === name)!, { at, q } = act.pose(name, node.rotation, node.translation)!;
    let end = -Infinity;
    for (const { position: v } of node.parts) for (let i = 0; i < v.length; i += 3) {
      const z = rotate(q, [v[i], v[i + 1], v[i + 2]])[2];
      end = Math.max(end, sign * (at[2] + z));
    }
    return end * sign;
  };
  for (const [speed, brake, up] of [[0, 0, 0], [14, 0, 0], [14, 1, 0], [28, 0, 1]]) {
    car.speed = speed; car.brake = brake; car.shed = [1, 0, up, 0]; act.update(m);
    expect(extent('crew_mate_head', -1) - extent('crew_rider_head', 1)).toBeGreaterThan(.005);
  }
});

test('both helmets wear the paint of the bike and keep an opening at every distance', async () => {
  for (const id of [...Object.keys(FRAME), 'sidekick']) {
    const folder = 'assets/car/' + id + '/', materials = await Bun.file(folder + 'tex/materials.json').json();
    for (const suffix of ['', '_lod1', '_lod2']) {
      const nodes = parseGLB(await Bun.file(folder + 'car' + suffix + '.glb').arrayBuffer());
      const heads = nodes.filter(n => /^crew_(rider|mate|reader)_head$/.test(n.name));
      expect(heads).toHaveLength(2);
      for (const { name, parts } of heads) {
        const where = id + suffix + ' ' + name;
        expect(parts.some(p => p.material === 'visor' || p.material === 'iridium'), where).toBeTrue();
        const paint = parts.find(p => p.material === 'paint');
        expect(paint?.uv?.length, where).toBeGreaterThan(0);
        expect(paint!.uv!.every(n => n >= 0 && n < 1), where).toBeTrue();
        for (const part of parts) expect(materials[part.material], where + ' ' + part.material).toBeDefined();
      }
    }
  }
});
