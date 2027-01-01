/** For look.ts: the people on an open machine in the clothes the game gives them (src/gfx/people/), bent at the joints the way its shader bends them. Wind, threads and creases stay with the game. */
import type { CoDriverId, Quat, Vec3 as V } from '../../src/contracts.ts';
import type { Node } from '../../src/gfx/glb.ts';
import { Panel, stride } from '../../src/gfx/people/cut.ts';
import { make } from '../../src/gfx/people/make.ts';
import { undress } from '../../src/gfx/people/omit.ts';
import type { Paints } from '../../src/gfx/people/onesie.ts';
import { colours, dress } from '../../src/gfx/people/wardrobe.ts';
import { SHIN } from '../../src/gfx/shed/crew.ts';

export interface Cloth { dye: V; pos: Float32Array; nrm: Float32Array; col: Uint8Array; index: Uint32Array }
type Pose = { at: V; q: Quat };
const turn = (q: Quat, x: number, y: number, z: number): V => { const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x); return [x + q[3] * a + q[1] * c - q[2] * b, y + q[3] * b + q[2] * a - q[0] * c, z + q[3] * c + q[0] * b - q[1] * a]; };

/** Takes the stored coats and trousers off the nodes. What comes back sews the new ones for a pose: a list of panels, ready to draw. */
export function clothed(id: string, nodes: Node[], mate: CoDriverId, paints: Paints, level: number, [main, stripe, accent]: V[]) {
  const crew = dress(id, new Map(nodes.map((n, i) => [n.name, i])), mate, paints); colours(crew, main!, stripe!, accent!); undress(nodes, id);
  const { vertices: v, index, starts } = make().levels[level]!, f = new Float32Array(v.buffer), s = new Int8Array(v.buffer), many = v.length / stride;
  return (pose: (name: string) => Pose | null, riders = crew.length): Cloth[] => crew.slice(0, riders).flatMap(({ joints, full, dyes, arch, build }) => {
    const at = (bone: number) => { const row = joints[4 * bone + 3]!; return pose(nodes[row < 0 ? -1 - row : row]!.name); }, all = Array.from({ length: joints.length / 4 }, (_, i) => at(i));
    const pos = new Float32Array(many * 3), nrm = new Float32Array(many * 3), col = new Uint8Array(many * 4).fill(255), panels = new Map<number, number[]>();
    for (let k = 0; k < many; k++) {
      const o = k * stride, e = o / 4, a = v[o + 28]!, b = v[o + 29]!, w = v[o + 30]! / 255, high = all[a], low = all[b]; if (!high || !low) continue;
      const near = high.q.reduce((sum, x, i) => sum + x * low.q[i]!, 0) < 0 ? -1 : 1, mix = high.q.map((x, i) => x * near * (1 - w) + low.q[i]! * w), l = Math.hypot(...mix), q = mix.map(x => x / l) as Quat;
      let x = f[e]! - joints[4 * b]!, y = f[e + 1]! - joints[4 * b + 1]!, z = f[e + 2]! - joints[4 * b + 2]!, [i, j, m] = [s[o + 12]!, s[o + 13]!, s[o + 14]!];
      if (joints[4 * b + 3]! < 0) { const c = Math.cos(arch), d = Math.sin(arch); [y, z] = [c * y - d * z - SHIN, d * y + c * z]; [j, m] = [c * j - d * m, d * j + c * m]; }
      else { const wide = build * (a === 0 ? 1 - w : a === b ? 0 : 0.47); x += (a === 0 ? f[e]! : x) * wide; z += z * wide; }
      const p = turn(q, x, y, z), n = turn(q, i, j, m); for (let t = 0; t < 3; t++) { pos[k * 3 + t] = p[t]! + low.at[t]!; nrm[k * 3 + t] = n[t]!; } col[k * 4] = v[o + 24]!;
    }
    for (let j = 0; j < full.length; j += 2) for (let k = starts[full[j]!]!; k < starts[full[j + 1]!]!; k += 3) { const panel = v[index[k]! * stride + 31]!; let list = panels.get(panel); if (!list) panels.set(panel, list = []); list.push(index[k]!, index[k + 1]!, index[k + 2]!); }
    return [...panels].map(([panel, list]) => ({ dye: [...dyes.subarray(panel * 4, panel * 4 + 3)] as V, pos, nrm, col, index: Uint32Array.from(list) }));
  });
}
