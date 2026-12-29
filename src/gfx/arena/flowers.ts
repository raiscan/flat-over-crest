/** Use the flower that catches on the tyre. The car uses a material for each colour. Loose pieces carry the colour on the vertex. */
import type { VehicleState } from '../../contracts.ts';
import { EAST, FIRST, SOUTH } from '../../shared/bullring.ts';
import { hash01 } from '../../shared/rng.ts';
import { mergeParts } from '../glb.ts';
import type { Loose } from '../loose.ts';
import { Kit } from '../monsters/kit.ts';
import { rose } from '../monsters/rose.ts';

export function flower() {
  const kit = new Kit('pogo', 2);
  rose(kit);
  const parts = kit.finish().find(n => n.name === 'rose')!.parts;
  for (const part of parts) {
    const rgb = parseInt(part.material.slice(1), 16), c = part.color!;
    for (let j = 0; j < c.length; j += 4) {
      const light = c[j];
      for (let a = 0; a < 3; a++) c[j + a] = Math.round(light * (((rgb >> (16 - 8 * a)) & 255) / 255) ** 2.2);
      c[j + 3] = 0;
    }
  }
  const mesh = mergeParts(parts), p = mesh.position;
  for (let a = 0; a < 3; a++) {
    let min = Infinity, max = -Infinity;
    for (let j = a; j < p.length; j += 3) { min = Math.min(min, p[j]); max = Math.max(max, p[j]); }
    for (let j = a; j < p.length; j += 3) p[j] = (p[j] - (min + max) / 2) / 1.19;
  }
  return mesh;
}

/** From the front rows, leading a fast truck a little. The same air and ground as for the pots. */
export function throwRoses(w: Loose, c: VehicleState, count: number, seed: number) {
  const aimX = c.pos[0] + 1.36 * c.vel[0], aimZ = c.pos[2] + 1.36 * c.vel[2], a = EAST + FIRST + 3, b = SOUTH + FIRST + 3;
  const edge = Math.atan2(aimZ / b, aimX / a);
  for (let i = 0; i < count; i++) {
    const u = edge + .89 * (hash01(seed,i,18) - .5);
    const x = Math.cos(u) * a, z = Math.sin(u) * b, y = 6.1 + hash01(seed,i,36);
    const dx = aimX - x, dz = aimZ - z, distance = Math.hypot(dx, dz), flight = 1.24 + .016 * distance;
    const speed = (1 + .014 * distance) / flight;
    const p = w.fragment('rose', x, y, z, u, 1.39, 1.39, 1.39, hash01(seed,i,7));
    p.vx = dx * speed; p.vz = dz * speed; p.vy = 5.5 * flight + (2.9 - y) / flight + 1.8 * hash01(seed,i,381);
    p.wx = hash01(seed,i,74) * 5 - 2; p.wy = 2.4; p.wz = 6 + hash01(seed,i,71) * 4;
  }
}
