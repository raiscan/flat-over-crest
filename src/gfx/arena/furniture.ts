/** Everything fits in the same one metre box, ready for the loose pieces. */
import type { Vec3 } from '../../contracts.ts';
import { Clay } from '../loosemesh.ts';
import { black, box, china, gold, red, turn, white } from './shapes.ts';

export type PieceName = 'wood' | 'bowl' | 'vase' | 'plate' | 'chip' | 'cushion' | 'ebony' | 'keys' | 'door' | 'lamp' | 'shade' | 'quilt' | 'box'
  | 'pane' | 'roof' | 'gable' | 'gnome' | 'pot' | 'shrub' | 'parasol';

export function furniture(name: PieceName, shade: number) {
  const m = new Clay();
  switch (name) {
    case 'cushion':
      box(m, 0, 0, 0, 1, .96, .98, [[31, 107, 90], [74, 164, 133], white][shade]);
      box(m, 0, -.16, 0, 1, .08, 1, shade === 2 ? [196, 196, 192] : [16, 68, 61]);
      break;
    case 'quilt':
      box(m, 0, 0, 0, 1, .975, .99, red);
      for (const s of [-1,1]) box(m, s * .36, .14, 0, .04, .72, 1, white);
      break;
    case 'ebony':
      box(m, 0, 0, -.04, 1, 1, .92, black);
      box(m, 0, .25, .455, .94, .02, .09, gold);
      break;
    case 'keys':
      box(m, 0, -.21, 0, 1, .58, 1, black); box(m, 0, .205, 0, .96, .25, .94, white);
      for (let i = 1; i < 28; i++) if (i % 7 !== 3 && i % 7 !== 0) box(m, (i - 14) / 30, .395, -.14, .02, .21, .6, black);
      break;
    case 'door':
      box(m, 0, 0, -.22, 1, 1, .56, [162, 90, 40], 2);
      for (const s of [-1,1]) box(m, 0, s * .242, .175, .82, .39, .24, [187, 110, 51], 2);
      box(m, 0, 0, .255, .136, .046, .49, gold); break;
    case 'box':
      box(m, 0, 0, 0, .99, .985, .99, shade ? [183, 129, 68] : [211, 157, 90]);
      box(m, 0, 0, 0, .163, 1, 1, [254, 223, 153]);
      for (const s of [-1,1]) box(m, .489 * s, .208, 0, .022, .082, .32, [80, 44, 26]); break;
    case 'lamp':
      turn(m, 0, 0, [[0,-.5,black],[.5,-.5,gold],[.5,-.466,gold],[.074,-.451,gold],[.074,.5,gold],[0,.5,black]], 8); break;
    case 'shade':
      turn(m, 0, 0, [[0,-.5,white],[.5,-.5,red],[.494,-.409,[254, 192, 48]],[.31,.412,red],[.3,.5,gold],[0,.5,white]]); break;
    case 'pane': {
      const glass = [140, 195, 202];
      box(m, 0, 0, 0, .947, .985, .19, glass);
      for (const s of [-1,1]) {
        box(m, s * .466, 0, 0, .068, 1, .966, white);
        box(m, 0, s * .484, 0, .9, .032, 1, white);
        m.face([[-s*.43,-.13,s*.102],[-s*.43,.114,s*.102],[s*.43,.427,s*.102],[s*.43,.183,s*.102]].reverse() as Vec3[], 0, [183, 225, 227]);
      }
      box(m, 0, 0, 0, .92, .032, .85, white);
      break;
    }
    case 'gable':
      for (const s of [-1,1]) m.face([[-s*.5,-.5,s*.035],[s*.5,-.5,s*.035],[0,.5,s*.035]], 0, [144, 192, 200]);
      box(m, 0, 0, 0, .034, 1, .842, white); break;
    case 'roof': {
      const end = shade ? 1 : -1;
      for (const s of [-1,1]) {
        const strip = (a: number, b: number, c: number[]) => {
          const p = (x: number, z: number): Vec3 => [x * s * end, z * .915 + s * .042, -z * end];
          m.face([p(a,-.5),p(b,-.5),p(b,.5),p(a,.5)], 0, c);
        };
        strip(-.5, -.42, white); strip(-.42, .42, [168, 222, 224]); strip(.42, .5, white);
      }
      break;
    }
    case 'gnome': {
      const blue = [20, 85, 169], face = [242, 164, 110];
      turn(m, 0, 0, [[0,-.5,black],[.436,-.5,black],[.41,-.425,blue],[.414,-.343,black],[.396,-.297,blue],
        [.278,-.117,face],[.28,.047,red],[.35,.045,red],[.259,.146,red],[0,.5,red]], 9);
      turn(m, 0, .255, [[0,-.326,white],[.227,-.149,white],[.152,-.073,white],[0,-.042,white]], 9);
      turn(m, 0, .333, [[0,-.104,face],[.155,-.052,face],[0,.007,face]], 8);
      for (const s of [-1,1]) {
        box(m, s * .139, .003, .253, .047, .04, .056, black);
        box(m, s * .208, -.442, .19, .324, .108, .59, black);
      }
      break;
    }
    case 'pot':
      turn(m, 0, 0, [[0,-.5,black],[.311,-.5,[178,69,37]],[.436,.193,[188,83,47]],[.5,.193,[217,105,60]],[.5,.5,black],[0,.5,black]]); break;
    case 'shrub':
      turn(m, 0, 0, [[.09,-.5,[49,98,37]],[.5,-.23,[64,137,56]],[.399,.208,[113,163,48]],[0,.5,black]], 7); break;
    case 'parasol':
      for (let i = 0; i < 12; i++) {
        const p = (k: number, y: number): Vec3 => [.5 * Math.cos(k * Math.PI / 6), y, .5 * Math.sin(k * Math.PI / 6)];
        const c = i % 2 ? white : [255, 175, 17], panel: Vec3[] = [[0,.5,0], p(i+1,-.263), p(i,-.263)];
        m.face(panel, 0, c); m.face(panel.reverse(), 0, c);
        m.face([p(i,-.263),p(i+1,-.263),p(i+1,-.5),p(i,-.5)], 0, c);
      }
      break;
    default: return china(name, shade);
  }
  return m.part();
}
