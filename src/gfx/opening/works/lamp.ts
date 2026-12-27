import { cord } from './cord.ts';
import { CORD, LAMP } from '../score.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, glow, NICKEL } from './bench.ts';

/** Positions for the lamp maker, also the marks for the pull and the lock. */
export function lamp(): Work {
  const [x, y, z] = LAMP;
  let rings: number[], line: ReturnType<typeof cord>, light: number;
  return {
    land: 'lamp', length: 96,
    sounds: [
      { at: 1.5, kind: 'switch', weight: .74, pos: CORD },
      { at: 88.5, kind: 'clunk', weight: 1, pos: LAMP },
      { at: 91.5, kind: 'sheep', weight: .65, pos: CORD },
      { at: 94.5, kind: 'switch', weight: .81, pos: CORD },
    ],
    build(k) {
      rings = [GOLD, NICKEL, BLUE].map((c, i) => k.piece('ring ' + i, () => {
        const r = 1 + i * .21; k.ring(x, y, z, r, r + .12, .097, c, 84);
      }));
      light = k.piece('bulb', () => k.puff(x, y, z, .4, .59, glow(0xffde94)));
      line = cord(k);
      k.cylinder(x,y+.54,z,.68,.38,BLUE,42,.21);
    },
    move(t, put) {
      const spin = Math.min(1, Math.max(0, 88.5 - t));
      for (let i = 0; i < 3; i++) put(rings[i]).turn(i % 2 ? 'x' : 'y', spin * Math.sin(t * (i+2) * .32 + i) * 1.25, x, y, z);
      put(light).light(t >= 1.5 && t < 94.5 ? .53 : 0);
      line(t,put);
    },
  };
}
