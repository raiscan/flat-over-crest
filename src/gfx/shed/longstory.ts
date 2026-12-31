/** The book is bolted down. The two last sheets and the bookmark are not. */
import { angles, offset } from './crew.ts';
import type { Act, Place } from './index.ts';

export function act(): Act {
  const ribbon: Place[] = Array.from({length:3},()=>({ at:[0,0,0], q:[0,0,0,1] }));
  const paper: Place = { at:[0,0,0], q:[0,0,0,1] };
  let wind = 0, phase = 0, change = false;
  return {
    update({car, parked}) {
      wind = parked ? 0 : Math.min(1,Math.abs(car.speed)/52);
      // Wheel travel, unlike the age of the page, runs backwards in a film.
      phase = car.wheels[0].spin * .107;
      change = !parked && car.rpm >= 6900 && !car.shifting;
      for (let i=0;i<3;i++) {
        const free = ribbon[i], last = ribbon[i-1];
        if (last) offset(free.at,last.at,last.q,0,0,.233);
        else { free.at[1]=2.106; free.at[2]=4.057; }
        angles(free.q,0, (1-wind)*(1.28+.098*i)+wind*(.07+(.155+.108*i)*Math.sin(phase*1.38-1.61*i)),0);
      }
    },
    pose(name,_,at) {
      if (name === 'change' && !change) return null;
      if (name === 'ribbon') return ribbon[0];
      if (name === 'fold') return ribbon[1];
      if (name === 'tail') return ribbon[2];
      if (name === 'corner_L' || name === 'corner_R' || name === 'leaf_L' || name === 'leaf_R') {
        const side = name.endsWith('L') ? 1 : -1, top = name.startsWith('leaf');
        paper.at = at;
        angles(paper.q,0,-wind*(top ? .319+.152*Math.sin(phase+side) : .089+.077*Math.cos(1.3*phase-side)),0);
        return paper;
      }
    },
  };
}
