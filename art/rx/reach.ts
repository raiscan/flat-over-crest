// bun art/rx/reach.ts turnip    can the driver turn the wheel? The least margin of test/gfx/arms.test.ts in millimetres (negative: fails), with the wheel where it is and moved forward and up by some centimetres
import { readFileSync } from 'node:fs';
import { CAR_SPEC, type CarId } from '../../src/contracts.ts';
import { giveArms, hold } from '../../src/gfx/arms.ts';
import { measureCabin } from '../../src/gfx/people/seats.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
const id = process.argv[2] as CarId, b = readFileSync(`assets/car/${id}/car.glb`), far = (a: ArrayLike<number>, c: ArrayLike<number>) => Math.hypot(a[0]! - c[0]!, a[1]! - c[1]!, a[2]! - c[2]!);
const turned = (q: ArrayLike<number>, x: number) => { const [a, c, d, w] = [q[0]!, q[1]!, q[2]!, q[3]!]; return [x * (1 - 2 * (c * c + d * d)), x * 2 * (a * c + d * w), x * 2 * (a * d - c * w)]; };
function margin(forward: number, up: number) {
  const nodes = parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); for (const n of nodes) { n.name = n.name.replace(/\.\d+$/, ''); if (n.name === 'steering_wheel' || n.name === 'hands') n.translation = [n.translation[0], n.translation[1] + up, n.translation[2] - forward] as typeof n.translation; }
  const a = giveArms(measureCabin(nodes, id), id)!; let door = 9, belly = 9, shoulder = 9, eye = 9;
  for (let t = -372; t <= 372; t += 4) { const p = hold(a, t * Math.PI / 180, [0, 0, 0, 1]); for (const s of [0, 1]) { const u = p[s * 3]!, k = s ? -1 : 1, e = turned(u.q, a.upper).map((v, i) => v + u.at[i]!); const x = (e[0]! - a.hip[0]) * k; door = Math.min(door, a.door + .012 - x); belly = Math.min(belly, Math.max(x - .18, a.hip[2] - e[2]! - .18)); shoulder = Math.min(shoulder, .115 - far(u.at, a.sides[s]!.shoulder)); eye = Math.min(eye, far(e, CAR_SPEC[id].eye) - .2); } }
  return [door, belly, shoulder, eye].map(v => Math.round(v * 1000));
}
console.log(id, 'now: door, belly, shoulder, eye', margin(0, 0).join(' '));
for (const up of [-.06, -.04, -.02, 0, .02, .04, .06]) console.log('up', String(Math.round(up * 100)).padStart(3), 'cm; forward -6 .. 6 cm:', [-.06, -.04, -.02, 0, .02, .04, .06].map(f => String(Math.min(...margin(f, up))).padStart(5)).join(''));
