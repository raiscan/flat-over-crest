/** The same pots on the shelves and in flight. All loose pieces fit a box one metre on each side. */
import type { Vec3 } from '../../contracts.ts';
import { along, type Island } from '../../shared/arena-set.ts';
import { mergeParts, type Part } from '../glb.ts';
import { Clay } from '../loosemesh.ts';

export type Colour = readonly number[];
export const white = [250, 245, 224], black = [36, 32, 32], red = [215, 49, 32], gold = [236, 170, 50];
export const glaze = [[33, 79, 178], [233, 139, 145], [60, 153, 130], white];

export function box(m: Clay, x: number, y: number, z: number, w: number, h: number, d: number, colour: Colour, tile = 0) {
  const a = x - w / 2, b = x + w / 2, u = y - h / 2, v = y + h / 2, l = z - d / 2, r = z + d / 2;
  m.face([[a,u,r],[b,u,r],[b,v,r],[a,v,r]], tile, colour); m.face([[a,v,l],[b,v,l],[b,u,l],[a,u,l]], tile, colour);
  m.face([[b,u,r],[b,u,l],[b,v,l],[b,v,r]], tile, colour); m.face([[a,u,l],[a,u,r],[a,v,r],[a,v,l]], tile, colour);
  m.face([[a,v,r],[b,v,r],[b,v,l],[a,v,l]], tile, colour); m.face([[a,u,l],[b,u,l],[b,u,r],[a,u,r]], tile, colour);
}

/** Radius, height, colour up to the next ring. Come down again on the inside of a hollow thing. */
export function turn(m: Clay, x: number, z: number, shape: [number, number, Colour][], sides = 12) {
  const p = (r: number, h: number, a: number): Vec3 => [x + r * Math.cos(a), h, z + r * Math.sin(a)];
  for (let i = 1; i < shape.length; i++) {
    const [r, y, c] = shape[i - 1], [s, h] = shape[i];
    for (let j = 0; j < sides; j++) {
      const a = j * Math.PI * 2 / sides, b = (j + 1) * Math.PI * 2 / sides;
      if (!s) m.face([p(r, y, a), p(0, h, a), p(r, y, b)], 0, c);
      else if (!r) m.face([p(0, y, a), p(s, h, a), p(s, h, b)], 0, c);
      else m.face([p(r, y, a), p(s, h, a), p(s, h, b), p(r, y, b)], 0, c);
    }
  }
}

export function partAt(part: Part, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0): Part {
  const p = part.position.slice(), n = part.normal.slice(), s = Math.sin(yaw), c = Math.cos(yaw);
  for (let i = 0; i < p.length; i += 3) {
    const u = p[i] * w, v = p[i + 2] * d;
    p[i] = x + u * c + v * s; p[i + 1] = y + p[i + 1] * h; p[i + 2] = z - u * s + v * c;
    const a = n[i] / w, b = n[i + 1] / h, f = n[i + 2] / d, k = 1 / (Math.hypot(a, b, f) || 1);
    n[i] = (a * c + f * s) * k; n[i + 1] = b * k; n[i + 2] = (f * c - a * s) * k;
  }
  return { ...part, position: p, normal: n };
}

export function china(name: string, shade: number) {
  const m = new Clay(), c = glaze[shade];
  if (name === 'wood') box(m, 0, 0, 0, 1, 1, 1, shade ? [173, 103, 52] : [115, 55, 29], 2);
  if (name === 'vase') turn(m, 0, 0, [
    [0,-.5,white],[.32,-.5,c],[.38,-.46,white],[.4,-.4,c],[.495,-.23,c],[.5,.035,c],[.39,.19,white],
    [.34,.235,c],[.2,.32,c],[.275,.452,gold],[.29,.5,white],[.22,.5,c],[.167,.33,black],[0,.28,black],
  ]);
  if (name === 'plate') turn(m, 0, 0, [[0,-.5,white],[.28,-.5,c],[.35,-.26,white],[.5,.23,c],[.5,.5,c],[.436,.5,white],[.31,-.045,white],[0,-.045,c]], 10);
  if (name === 'bowl') turn(m, 0, 0, [[0,-.5,white],[.26,-.5,c],[.44,-.075,c],[.5,.34,white],[.5,.5,white],[.445,.5,c],[.384,-.02,white],[.185,-.327,white],[0,-.327,c]], 10);
  if (name === 'chip') {
    const a: Vec3 = [-.46,-.29,-.39], b: Vec3 = [.47,-.22,-.4], f: Vec3 = [.2,.34,.499], j: Vec3 = [-.22,.17,.4];
    m.face([a,j,f,b],0,c); m.face([b,f,j,a],0,white);
  }
  return m.part();
}

function tyre(colour: Colour) {
  const m = new Clay();
  const profile = [[.417,-.202],[.422,-.255],[.681,-.255],[.772,-.19],[.772,.19],[.681,.255],[.422,.255],[.417,.202],[.417,-.202]];
  function point(j: number, k: number): Vec3 {
    const a = Math.PI * j / 12, [r,z] = profile[k]; return [Math.cos(a) * r, Math.sin(a) * r, z];
  }
  for (let i = 0; i < 12; i++) for (let k = 0; k < profile.length - 1; k++)
    m.face([point(i,k), point(i + 1,k), point(i + 1,k + 1), point(i,k + 1)], 0, colour);
  return m.part();
}

/** Bury each tyre halfway into the sand, following the lip all the way round the hill. */
export function kerbs(islands: Island[]) {
  const tyres = [tyre(red), tyre(white), tyre(black)], parts: Part[] = [];
  for (const p of islands) {
    const count = 3 * Math.round(7 * ((p.a + p.b) / 2 + .72) / (3 * 1.55));
    const root = (x: number) => Math.sign(x) * Math.sqrt(Math.abs(x));
    const path = along({ kind: 'row', count: count + 1, path: t => {
      const u = (p.a + .8) * root(Math.cos(t * 2 * Math.PI)), v = (p.b + .72) * root(Math.sin(t * 2 * Math.PI));
      return [p.x + u * p.cos + v * p.sin, p.z + v * p.cos - u * p.sin];
    } });
    for (let i = 0; i < count; i++) {
      const q = path[i], end = path[i + 1], dx = end.x - q.x, dz = end.z - q.z;
      parts.push(partAt(tyres[i % 3], q.x + dx / 2, .066, q.z + dz / 2, Math.hypot(dx, dz) / 1.54, 1.1, 1, -Math.atan2(dz, dx)));
    }
  }
  return mergeParts(parts);
}
