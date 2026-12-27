import { cord } from './cord.ts';
import { filament, shade, suspension } from './fixture.ts';
import { rings } from './rings.ts';
import { heat } from '../bulb.ts';
import { CORD, LAMP } from '../score.ts';
import type { Work } from '../work.ts';

export function lamp(): Work {
  let turn: ReturnType<typeof rings>, line: ReturnType<typeof cord>;
  let shell: number, light: number;
  return {
    land: 'lamp', length: 96,
    sounds: [
      { at: 1.5, kind: 'switch', weight: .74, pos: CORD },
      { at: 88.5, kind: 'clunk', weight: 1, pos: LAMP },
      { at: 91.5, kind: 'sheep', weight: .65, pos: CORD },
      { at: 94.5, kind: 'switch', weight: .81, pos: CORD },
    ],
    build(k) {
      k.at(...LAMP,'z',0,()=>{
        turn = rings(k);
        shell = k.piece('shade',()=>shade(k));
        light = k.piece('filament',()=>filament(k));
      });
      suspension(k);
      line = cord(k);
    },
    move(t,put) {
      const hub = turn(t,put);
      put(shell).follow(hub);
      put(light).follow(hub).light(.69*heat(t));
      line(t,put);
    },
  };
}
