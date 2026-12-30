import { expect, spyOn, test } from 'bun:test';
import type { StageData } from '../../src/contracts.ts';
import { Car } from '../../src/gfx/car.ts';
import { createProps } from '../../src/gfx/props/index.ts';
import { REAR_VIEW } from '../../src/gfx/rear.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { card, plugIn, unplug } from '../gfx/fakecard.ts';

test('the lens, shadow and mirror each see the right rows of a full stand, once', async () => {
  try {
    const r = new Renderer(plugIn()), cloth = new Car(r).people, props = createProps(r, cloth);
    const rows = Array.from({ length: 100 }, (_,i) => {
      const z = 5+i*1.35;
      return { type: 'crowd', n: 30, x: 0, y: 0, z, yaw: 0, s: -z, d: 0, floor: 0, seed: i+55, path: [-15,0,z, 15,0,z] };
    });
    const stage = { spec: { place: 'glen', look: 'glen_mist' }, props: rows } as StageData;
    await Promise.all([cloth.ready,props.load(stage,{ height: () => 0, sample: (_x,_z,hit) => hit }, () => {})]);
    const people = props.site!.people;
    expect(people).toHaveLength(3000);
    const draw = spyOn(r.g,'draw'), ids = r.ids, view = { pos: r.view.pos, planeCount: 0, planes: new Float64Array() };
    const count = (pass: 'g' | 'shadow' | 'probe', index: number) => {
      draw.mockClear(); props.draw(pass,index,ids);
      let n = 0, tris = 0, sewn = 0;
      for (const [mesh, copies = 1] of draw.mock.calls) { n += copies; tris += copies*mesh.triangles; if (mesh.triangles > 320) sewn += copies*mesh.triangles; }
      return { n, tris, sewn };
    };
    for (const z of [0,115,482]) {
      view.pos[2] = z;
      props.update(1/60, z, null);
      const pick = (kind: 'main' | 'shadow' | 'probe', index: number, range: number) => {
        const at = ids.mark;
        props.collect!(kind,index,view,ids);
        const seen = ids.data.slice(at,ids.mark).sort();
        const expected = people.flatMap((p,i) => p.x*p.x + p.y*p.y + (p.z-z)**2 <= range*range ? [i] : []);
        expect(seen).toEqual(new Uint32Array(expected));
        return seen.length;
      };
      ids.begin();
      const main = pick('main',0,160), shade = pick('shadow',0,115);
      pick('probe',0,0);
      const rear = pick('probe',REAR_VIEW,84);
      ids.send();
      expect(count('probe',0).n).toBe(0);
      expect(count('shadow',0).n).toBe(shade);
      const mirror = count('probe',REAR_VIEW), full = count('g',0);
      expect(mirror.n).toBe(rear);
      expect(mirror.tris).toBeLessThanOrEqual(320*rear);
      expect(full.n).toBe(main);
      expect(full.sewn).toBeLessThanOrEqual(385000);
      expect(full.sewn).toBeGreaterThanOrEqual(main && 383000);
      expect(full.tris-full.sewn).toBeLessThanOrEqual(320*main);
    }
    // The edge of a shadow sees the same raised hand in any jacket, and a flag above it.
    // Changing the distant hat mustn't move the culling sphere.
    view.pos[2] = 70;
    view.planes = new Float64Array([0,1,0,-2.3]); view.planeCount = 1;
    ids.begin(); props.collect!('main',0,view,ids);
    const edge = ids.mark;
    props.collect!('shadow',0,view,ids);
    const raised = new Uint32Array(people.flatMap((p,i) => p.y + (p.style === 3 || p.style === 12 ? 3.3 : 2.45)*p.scale >= 2.3 ? [i] : []));
    expect(ids.data.slice(0,edge).sort()).toEqual(raised);
    expect(ids.data.slice(edge,ids.mark).sort()).toEqual(raised);
    draw.mockRestore();

    // Round a circuit the far bank keeps its people for as long as its place says.
    const bank = { spec: { place: 'moose', look: 'moose_sun' }, props: [{ ...rows[0], z: 210, path: [-15,0,210, 15,0,210] }] } as StageData;
    await props.load(bank,{ height: () => 0, sample: (_x,_z,hit) => hit }, () => {});
    view.pos[2] = view.planeCount = 0;
    ids.begin(); props.collect!('main',0,view,ids);
    expect(ids.mark).toBe(30);
    expect(card.wrong).toEqual([]);
  } finally { unplug(); }
});
