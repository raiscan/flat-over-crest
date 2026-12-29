import { Hit, type SceneFrame } from '../../contracts.ts';
import { HIGH, type ShopThing } from '../../shared/arena-set.ts';
import { hash01 } from '../../shared/rng.ts';
import type { ArenaGround } from '../../stage/arena-ground.ts';
import { mergeParts, type Part } from '../glb.ts';
import type { Loose } from '../loose.ts';
import { china, partAt } from './shapes.ts';

type Name = 'wood' | 'bowl' | 'vase' | 'plate' | 'chip';
type Piece = { name: Name; shade: number; x: number; y: number; z: number; w: number; h: number; d: number; yaw: number };
const key = (name: Name, shade: number) => name + shade;

function arrange(what: ShopThing) {
  const bits: Piece[] = [];
  function put(name: Name, shade: number, x: number, bottom: number, z: number, w: number, h: number, d = w, yaw = 0) {
    bits.push({ name, shade, x, y: bottom + h / 2, z, w, h, d, yaw });
  }
  switch (what) {
    case 'dresser':
      for (const s of [-1, 1]) put('wood', 0, s * 1.49, 0, 0, .115, 2.78, .76);
      for (let j = 0; j < 4; j++) {
        const y = .18 + j * .655;
        put('wood', 1, 0, y - .088, 0, 3, .088, .74);
        for (let i = 0; i < 5; i++) {
          const colour = (i + 3 * j) % 4, x = (i - 2) * .557;
          if ((i + 2 * j) % 3 === 0) put('vase', colour, x, y, 0, .408, .559);
          else if ((2 * i + 3 * j) % 5 === 0) for (let k = 0; k < 3; k++) put('plate', (colour + k) % 4, x, y + k * .065, 0, .51, .105);
          else put('bowl', colour, x, y, 0, .50, .333);
        }
      }
      break;
    case 'plates':
      for (let j = 0; j < 13; j++) put('plate', j % 4, .035 * Math.sin(1.3 * j), .091 * j, 0, 1.095, .155);
      break;
    case 'jar': put('vase', 0, 0, 0, 0, 1.13, 1.79); break;
    case 'cups':
      for (let i = -1; i <= 1; i++) put('bowl', i + 1, i * .811, 0, 0, .8, .554);
      for (const s of [-1, 1]) put('bowl', s + 1, s * .413, .55, 0, .78, .54);
      break;
  }
  return bits;
}

/** A shelf comes apart exactly where it was put together. Some of the crockery shatters as it goes. */
export class Wares {
  readonly parts = new Map<string, Part>();
  readonly whole = new Map<ShopThing, Part>();
  private contents = new Map<ShopThing, Piece[]>();
  constructor(private floor: ArenaGround) {
    for (const { what } of floor.stock) if (!this.whole.has(what)) {
      const pieces = arrange(what); this.contents.set(what, pieces);
      this.whole.set(what, mergeParts(pieces.map(p => {
        const name = key(p.name, p.shade);
        if (!this.parts.has(name)) this.parts.set(name, china(p.name, p.shade));
        return partAt(this.parts.get(name)!, p.x, p.y, p.z, p.w, p.h, p.d, p.yaw);
      })));
    }
    for (let i = 0; i < 4; i++) this.parts.set(key('chip', i), china('chip', i));
  }

  scatter(w: Loose, scene: Pick<SceneFrame, 'events' | 'car'>) {
    if (!scene.car) return;
    const v = scene.car.vel;
    for (const e of scene.events) if (e.type === 'smash' && e.kind === Hit.China) {
      const p = this.floor.stock[e.nth], bits = this.contents.get(p.what)!;
      let next = 0;
      const rand = () => hash01(e.target, ++next, 2190);
      for (const b of bits) {
        const stone = b.name !== 'wood', chips = b.w > 1 && stone ? b.name === 'vase' ? 14 : 3 : stone && rand() < .17 ? 3 : 0;
        const x = p.x + p.cos * b.x + p.sin * b.z, z = p.z + p.cos * b.z - p.sin * b.x;
        for (let j = 0; j <= chips; j++) {
          if (!j && chips && b.name !== 'plate') continue;
          const size = j ? (.14 + .29 * rand()) * Math.min(1, b.w * 1.42) : b.w;
          const q = w.fragment(j ? key('chip', b.shade) : key(b.name, b.shade), x, HIGH + b.y, z, p.yaw + b.yaw, size, j ? size * .26 : b.h, j ? size : b.d, rand());
          const speed = Math.min(1.1, .48 + e.speed / 26) * (stone ? 1 : .63), forward = (.12 + .32 * rand()) * speed;
          q.vx = forward * v[0] + (rand() - .5) * 11 * speed; q.vz = forward * v[2] + (rand() - .5) * 11 * speed;
          q.vy = speed * (3 + 7.3 * rand()); q.wx = (rand() - .5) * 17; q.wy = (rand() - .5) * 14; q.wz = (rand() - .5) * 17;
        }
      }
    }
  }
}
