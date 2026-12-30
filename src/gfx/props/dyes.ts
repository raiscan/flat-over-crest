import type { Spectator } from './crowd.ts';
import type { PropInstance } from './layout.ts';

// Two blues, two greens, two reds and so on. Prefer the original dye unless
// somebody standing close by is already wearing it. Never draw another random
// number here. The seed also times the flag and colours the face and hat.
const cousin = [4,7,10,8,0,6,5,1,3,11,2,9];
export function dyes(people: Spectator[], props: PropInstance[], coats: number[]) {
  const choices = new Uint8Array(people.length), next = new Int32Array(people.length);
  const bins = new Map<number, number>(), cost = new Float32Array(cousin.length);
  for (const p of props) {
    const i = p.person;
    if (i < 0) continue;
    cost.fill(0);
    const cell = Math.floor(p.x/4) + 65536*Math.floor(p.z/4);
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) {
      for (let j = bins.get(cell+65536*z+x) ?? -1; j >= 0; j = next[j]) {
        const other = people[j], d = (other.homeX-p.x)**2 + (other.homeZ-p.z)**2;
        if (d >= 16) continue;
        const c = choices[j], same = coats[other.style] === coats[people[i].style];
        cost[c] += (same ? 12 : 1)*(16-d);
        if (d < 7) cost[cousin[c]] += (same ? 1 : .12)*(7-d);
      }
    }
    const first = Math.floor((p.seed%1)*12);
    let pick = first;
    for (let k = 1; cost[pick] && k < 12; k++) {
      const candidate = (first + 5*k)%12;
      if (cost[candidate] < cost[pick]) pick = candidate;
    }
    choices[i] = pick;
    next[i] = bins.get(cell) ?? -1;
    bins.set(cell,i);
  }
  return choices;
}
