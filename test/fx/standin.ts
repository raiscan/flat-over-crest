/** A plain box of a car, only so that test pictures of dust and spray have something solid in them. Never part of the game. */
import type { VehicleState } from '../../src/contracts.ts';
import type { Mesh } from '../../src/gfx/gl.ts';
import type { Drawable, Renderer } from '../../src/gfx/renderer.ts';
import { bindShadow, compileSurface } from '../../src/gfx/surface.ts';

export function createStandin(r: Renderer): Drawable & { place(car: VehicleState): void } {
  const g = r.g, v: number[] = [], box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number) => {
    const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], F: [number[], number[]][] = [[[1, 0, 3, 2], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]], [[0, 4, 7, 3], [-1, 0, 0]], [[5, 1, 2, 6], [1, 0, 0]], [[3, 7, 6, 2], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]]];
    for (const [q, n] of F) for (const k of [0, 1, 2, 0, 2, 3]) v.push(...P[q[k]], ...n, c);
  };
  box(-0.88, 0.22, -2.05, 0.88, 0.92, 2.05, 0); box(-0.72, 0.92, -0.6, 0.72, 1.36, 1.25, 1); box(-0.8, 1.2, 1.9, 0.8, 1.26, 2.12, 0);
  for (const sx of [-1, 1]) for (const sz of [-1.275, 1.275]) box(sx * 0.765 - 0.12, 0, sz - 0.33, sx * 0.765 + 0.12, 0.66, sz + 0.33, 2);
  const mesh: Mesh = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 28, attributes: [{ name: 'position', loc: 0, size: 3, type: 'f32', offset: 0 }, { name: 'normal', loc: 1, size: 3, type: 'f32', offset: 12 }, { name: 'extra', loc: 5, size: 1, type: 'f32', offset: 24 }] }] });
  const p = compileSurface(g, { name: 'standin', varyings: ['float vPart'], common: 'uniform vec4 uAt, uQ, uAt0, uQ0;', vertexHead: 'layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 5) in float aExtra;',
    vertex: 'rel = uAt.xyz - uCam.xyz + qrot(uQ, aPosition); prevRel = uAt0.xyz - uCam.xyz + qrot(uQ0, aPosition) + uCamDelta.xyz; normal = qrot(uQ, aNormal); vPart = aExtra;',
    surface: 's.albedo = vPart > 1.5 ? vec3(0.02) : vPart > 0.5 ? vec3(0.03, 0.04, 0.05) : vec3(0.05, 0.16, 0.55); s.rough = vPart > 1.5 ? 0.8 : vPart > 0.5 ? 0.12 : 0.3; s.model = vPart > 1.5 ? MODEL_PLAIN : MODEL_COAT; s.param = 0.0;' });
  let at = [0, -1000, 0], q = [0, 0, 0, 1], at0 = at, q0 = q;
  return {
    place(car) { at0 = at; q0 = q; at = [...car.pos]; q = [...car.quat]; },
    draw(pass) { const s = p[pass].use(); s.f('uAt', at[0], at[1], at[2], 0).f('uQ', q[0], q[1], q[2], q[3]).f('uAt0', at0[0], at0[1], at0[2], 0).f('uQ0', q0[0], q0[1], q0[2], q0[3]); if (pass === 'probe') bindShadow(g, s, r.shadows.target.depth); g.cull('back'); g.draw(mesh); },
  };
}
