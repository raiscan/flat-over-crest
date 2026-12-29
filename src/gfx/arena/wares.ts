import { Hit, type SceneFrame } from '../../contracts.ts';
import { HIGH, type ShopThing } from '../../shared/arena-set.ts';
import { hash01 } from '../../shared/rng.ts';
import type { ArenaGround } from '../../stage/arena-ground.ts';
import { mergeParts, type Part } from '../glb.ts';
import type { Loose } from '../loose.ts';
import { flower, throwRoses } from './flowers.ts';
import { china, partAt } from './shapes.ts';
import { furniture, type PieceName as Name } from './furniture.ts';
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
    case 'sofa':
      put('cushion', 0, 0, 0, 0, 3, .5, 1.15);
      for (const s of [-1, 1]) {
        put('cushion', 0, 1.5 * s, .12, 0, .32, .85, 1.18);
        put('cushion', 1, .682 * s, .5, .145, 1.33, .25, .88);
        put('cushion', 0, .69 * s, .48, -.398, 1.36, .97, .345);
      }
      break;
    case 'piano':
      put('ebony', 0, 0, .04, 0, 2.35, 1.6, .76);
      put('ebony', 1, 0, 1.64, 0, 2.45, .07, .85);
      put('keys', 0, 0, .79, .59, 2.32, .22, .51);
      for (const s of [-1, 1]) put('ebony', 0, 1.06 * s, 0, .718, .123, .79, .145);
      break;
    case 'wardrobe':
      put('wood', 0, 0, .05, -.32, 1.84, 2.25, .16);
      for (const s of [-1, 1]) {
        put('wood', 1, s * .902, 0, 0, .16, 2.35, .93);
        put('door', 0, s * .433, .106, .44, .84, 2.12, .155);
      }
      put('wood', 0, 0, .02, 0, 1.93, .12, .9); put('wood', 1, 0, 2.31, 0, 2.1, .14, .985);
      break;
    case 'lamp':
      put('lamp', 0, 0, 0, 0, .55, 1.89); put('shade', 0, 0, 1.78, 0, .95, .61); break;
    case 'bed':
      for (const s of [-1, 1]) put('wood', 0, s * .788, 0, 1.105, .17, .265, .17);
      put('wood', 0, 0, .21, 0, 1.82, .29, 2.54);
      put('wood', 1, 0, 0, -1.24, 1.93, 1.31, .16);
      put('cushion', 2, 0, .5, 0, 1.84, .29, 2.31);
      put('quilt', 0, 0, .61, .343, 1.89, .28, 1.67);
      for (const s of [-1, 1]) put('cushion', 2, .457 * s, .794, -.807, .84, .282, .55, .05 * s);
      break;
    case 'boxes':
      for (let k = 0; k < 4; k++) for (let j = 0; j < 4 - k; j++)
        put('box', (j + k) % 2, (j + k / 2 - 1.5) * 1.042, k * .83, 0, .97, .83, .92, .13 * (hash01(j, k, 235) - .5));
      break;
    case 'greenhouse':
      for (const s of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          put('pane', 0, (j - 1.5) * .85, 0, s * 1.064, .85, 2.01, .113);
          put('roof', s === 1 ? 1 : 0, (j - 1.5) * .85, 1.967, s * .548, .86, .8, 1.14);
        }
        for (let i = 0; i < 2; i++) put('pane', 0, s * 1.652, 0, (i - .5) * 1.01, 1.01, 2.01, .11, Math.PI / 2);
        put('gable', 0, s * 1.646, 1.986, 0, 2.15, .74, .11, Math.PI / 2);
      }
      break;
    case 'gnome':
      put('gnome', 0, 0, 0, 0, .873, 1.745, .878); break;
    case 'pot':
      put('pot', 0, 0, 0, 0, .758, .625); put('shrub', 0, 0, .584, 0, .929, .981); break;
    case 'parasol':
      put('lamp', 0, 0, 0, 0, .72, 2.56); put('parasol', 0, 0, 2.087, 0, 3, .624); break;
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
        if (!this.parts.has(name)) this.parts.set(name, furniture(p.name, p.shade));
        return partAt(this.parts.get(name)!, p.x, p.y, p.z, p.w, p.h, p.d, p.yaw);
      })));
    }
    if (floor.stock.length) this.parts.set('rose', flower());
    for (let i = 0; i < 4; i++) this.parts.set(key('chip', i), china('chip', i));
  }

  scatter(w: Loose, scene: Pick<SceneFrame, 'events' | 'car'>) {
    if (!scene.car) return;
    const v = scene.car.vel;
    for (const e of scene.events) {
      if (e.type === 'cheer' && e.flowers) throwRoses(w, scene.car, e.flowers, e.roses);
      if (e.type !== 'smash' || (e.kind !== Hit.China && e.kind !== Hit.Garden && e.kind !== Hit.House)) continue;
      const p = this.floor.stock[e.nth], bits = this.contents.get(p.what)!;
      let next = 0;
      const rand = () => hash01(e.target, ++next, 2190);
      for (const b of bits) {
        const stone = e.kind === Hit.China && b.name !== 'wood', light = stone || b.name === 'gnome' || b.name === 'box' || b.name === 'shrub';
        const chips = b.w > 1 && stone ? b.name === 'vase' ? 14 : 3 : stone && rand() < .17 ? 3 : 0;
        const x = p.x + p.cos * b.x + p.sin * b.z, z = p.z + p.cos * b.z - p.sin * b.x;
        for (let j = 0; j <= chips; j++) {
          if (!j && chips && b.name !== 'plate') continue;
          const size = j ? (.14 + .29 * rand()) * Math.min(1, b.w * 1.42) : b.w;
          const q = w.fragment(j ? key('chip', b.shade) : key(b.name, b.shade), x, HIGH + b.y, z, p.yaw + b.yaw, size, j ? size * .26 : b.h, j ? size : b.d, rand());
          const speed = Math.min(1.1, .48 + e.speed / 26) * (light ? 1 : .63), forward = (.12 + .32 * rand()) * speed;
          q.vx = forward * v[0] + (rand() - .5) * 11 * speed; q.vz = forward * v[2] + (rand() - .5) * 11 * speed;
          q.vy = speed * (3 + 7.3 * rand()); q.wx = (rand() - .5) * 17; q.wy = (rand() - .5) * 14; q.wz = (rand() - .5) * 17;
        }
      }
    }
  }
}
