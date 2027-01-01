/** Cars from the garage, shut and empty. Fold the roof into the doors and put creases into both sills.
 * Work out where the metal ends up once, when the place is set out. Only a moving roof needs sending again. */
import { CAR_SPEC } from '../../contracts.ts';
import { saturate } from '../../shared/mathx.ts';
import type { Parked } from '../../stage/arena-ground.ts';
import { ATTR, type Device } from '../gl.ts';
import { loadGLB, mergeParts, type Node, type Part } from '../glb.ts';

const dark = [38, 36, 39], bright = [185, 180, 164];
const enamel: Record<string, number[]> = {
  trim: dark, flap: dark, tyre: [34, 32, 34], rim: bright, plate: [246, 192, 67], metal_bright: bright,
  glass: [38, 66, 81], mirror: [122, 156, 163], lamp_head: [242, 231, 183], lamp_brake: [204, 30, 16],
  lamp_glass: [213, 219, 198], lamp_reverse: [227, 224, 205], lamp_indicator: [245, 151, 33], lamp_tail: [192, 30, 19],
};
export function parkedShape(nodes: Node[], p: Parked) {
  const parts: Part[] = [];
  for (const n of nodes) {
    if (/^(crew|hands|needle|steering|interior|caliper|wiper|lplate)/.test(n.name)) continue;
    let x = 0, y = 0, z = 0;
    for (let q = n; q; q = nodes[q.parent]) { x += q.translation[0]; y += q.translation[1]; z += q.translation[2]; }
    for (const a of n.parts) {
      const name = a.material.replace(/\.\d+$/, '');
      if (/^(suit|helmet|harness|visor|interior|dash|cage|lamp_reflector|disc|caliper|lplate)$/.test(name)) continue;
      const tint = name === 'paint' ? p.paint : enamel[name] ?? dark;
      const position = a.position.slice(), color = new Uint8Array(position.length / 3 * 4);
      for (let k = 0, j = 0; k < position.length; k += 3, j += 4) {
        position[k] += x; position[k + 1] += y; position[k + 2] += z;
        const light = name === 'glass' ? .77 + .47 * position[k + 1] / p.high : 1;
        for (let a = 0; a < 3; a++) color[j + a] = Math.round(255 * (tint[a] * light / 255) ** 2.2);
      }
      parts.push({ ...a, color, position });
    }
  }
  const body = mergeParts(parts), v = body.position, change = new Float32Array(v.length);
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i], y = v[i + 1], z = v[i + 2], w = saturate(y / p.high), phase = p.x + 1.3 * z;
    const dent = Math.sin(8 * y + phase) * .065 + Math.sin(11 * z + 5 * x + p.x) * .033;
    change[i] = (Math.sign(x) * (.12 + dent) + .086 * Math.cos(phase)) * Math.min(1, w * 2);
    change[i + 1] = p.fold * Math.sqrt(w) + dent * w + .1 * Math.sin(4.6 * x + phase) * w - y;
    change[i + 2] = Math.sign(z) * (.072 - dent) * Math.min(1, w * 3);
  }
  return { body, change };
}

export async function parked(g: Device, p: Parked) {
  const { body, change } = parkedShape(await loadGLB(`car/${CAR_SPEC[p.model].like ?? p.model}/car_lod2.glb`), p);
  const v = body.position, moving = v.slice(), n = v.length / 3, coat = new Uint8Array(n * 12), normal = new Int8Array(coat.buffer);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
    normal[12 * i + j] = Math.round(127 * body.normal[3 * i + j]);
    coat[12 * i + 4 + j] = body.color![4 * i + j];
  }
  const mesh = g.mesh({ data: [
    { bytes: v, stride: 12, attributes: [{ name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }] },
    { bytes: coat, stride: 12, attributes: [
      { name: 'normal', loc: ATTR.normal, size: 3, type: 's8n', offset: 0 }, { name: 'color', loc: ATTR.color, size: 4, type: 'u8n', offset: 4 },
      { name: 'uv', loc: ATTR.uv, size: 2, type: 'u8n', offset: 8 }, { name: 'extra', loc: ATTR.extra, size: 4, type: 'u8', offset: 8 }] },
  ], index: n < 65536 ? new Uint16Array(body.index) : body.index });
  let flat = 0;
  function update() {
    if (p.flat === flat) return;
    flat = p.flat;
    for (let i = 0; i < v.length; i++) moving[i] = v[i] + flat * change[i];
    const gl = g.gl; gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, moving);
  }
  return { mesh, update };
}
