import { GREEN, type Point } from '../../../shared/privateer/world.ts';
import { catchAt } from '../motion.ts';
import { BAR, score } from '../score.ts';
import type { Land, Work } from '../work.ts';
import { GOLD, wood } from './bench.ts';

export function block(land: Land): Work {
  const { centre: [x, y, z], bars } = score[land], h = land === 'mainland' ? 1.5 : 1.08, length = Math.min(2.25, bars * BAR);
  let id: number;
  return {
    land, length, sounds: [],
    build(k) {
      id = k.piece('block', () => {
        k.board(x, y - .93, z, .94, h + .43, .68, wood(0xc88646), .045);
        k.board(x, y + h - .59, z, .95, .033, .69, GOLD);
        k.bolt(x, y + h - .72, z + .345, .036);
      });
    },
    move(t, put) { put(id).shift(0, (h + .62) * (catchAt(t, 0, length) - 1), 0); },
  };
}

/** Separate marks for the long visit to the green. Take these away as the village goes up. */
export function greenBlocks(): Work {
  const sites: [string, Point, number, number, number, number][] = [
    ['club', GREEN.club, .76, 1.18, .53, 3.75], ['bank', GREEN.bank, .66, .52, .37, 4.5],
    ['garage', GREEN.garage, .75, .56, .43, 6], ['tuner', GREEN.tuner, .78, .57, .45, 6.75],
    ['cups', GREEN.cups, .61, .54, .35, 7.5], ['van', GREEN.frost, .44, .46, .19, 8.25],
  ];
  for (let i = 0; i < 9; i++) {
    const a = 2.55 + i*.148, west = -Math.cos(a);
    sites.push(['arch ' + i, [-2.32*west-1.06*west**5, 1.91*Math.sin(a)], .23, .22+.462*west**4, .21, 9.75+i*.25]);
  }
  const ids: number[] = [];
  return {
    land: 'village', length: 11.75, sounds: [],
    build(k) {
      sites.forEach(([name, [x,z], w,h,d], i) => {
        ids[i] = k.piece(name, () => {
          k.board(x,.04,z,w,h+.15,d,wood(i<6 ? 0xc88954 : 0xa86639),.023);
          k.board(x,h+.14,z,w+.006,.018,d+.006,GOLD);
        });
      });
    },
    move(t,put) {
      for (let i = 0; i < ids.length; i++) {
        const end = sites[i][5];
        put(ids[i]).shift(0, (sites[i][3]+.26)*(catchAt(t, end-(i<6 ? 1.35 : .49), end)-1), 0);
      }
    },
  };
}
