import { expect, test } from 'bun:test';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';

for (const id of ['royal'] as const) test(id + ' seats its crew at every distance and leaves the seats empty when parked', async () => {
  const act = actOf(id)!, car = vehicleState(), m: Moment = { car, dt: 0, events: [], inside: false, parked: false, time: 0, push: [0, 0, 0] };
  for (const lod of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/' + id + '/car' + lod + '.glb').arrayBuffer()), crew = nodes.filter(n => n.name.startsWith('crew_'));
    expect(crew.length).toBeGreaterThanOrEqual(10);
    expect(nodes.length).toBeLessThanOrEqual(57);
    expect(new Set(nodes.flatMap(n => n.parts.map(p => p.material))).size).toBeLessThanOrEqual(40);
    for (const n of nodes) for (const p of n.parts) {
      expect(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite), n.name).toBe(true);
    }
    for (const lean of [-1, 0, 1]) {
      m.parked = false; car.shed = [.2, lean, .42 * lean, lean]; act.update(m);
      for (const n of crew) {
        const pose = act.pose(n.name, n.rotation, n.translation);
        expect(pose, n.name).toBeTruthy();
        expect(Math.hypot(...pose!.q), n.name).toBeCloseTo(1, 4);
        expect(pose!.at.every(Number.isFinite)).toBe(true);
      }
    }
    m.parked = true; act.update(m);
    for (const n of crew) expect(act.pose(n.name, n.rotation, n.translation)).toBeNull();
    if (id === 'royal') {
      m.parked = false; car.shed = undefined; act.update(m);
      for (const n of crew) expect(act.pose(n.name, n.rotation, n.translation)).toBeNull();
      expect(nodes.filter(n => n.name.startsWith('wheel_') && n.parts.some(p => p.material === 'tyre'))).toHaveLength(3);
    }
  }
});
