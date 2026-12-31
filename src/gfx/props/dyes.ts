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

// The colours are linear. Keep the waterproofs as they are, but use
// vermilion, lemon and cherry in place of the three cotton dyes that
// turn peach or brown in the light at the end of the day.
export const waterproof = [
  [.035,.109,.281], [.045,.146,.100], [.474,.036,.021],
  [.761,.189,.023], [.078,.235,.337], [.287,.034,.087],
  [.081,.071,.149], [.037,.158,.165], [.712,.366,.044],
  [.302,.337,.342], [.411,.077,.049], [.035,.059,.099],
];
export const cotton = waterproof.slice();
cotton[3] = [.437,.047,.026]; cotton[8] = [.826,.630,.043]; cotton[10] = [.444,.035,.067];
export const skin = [[.63,.297,.178],[.120,.050,.027]];

// White, sand, sky, sage, brick, mustard, navy, rose, grey and teal.
// Some pairs look like bare arms when mixed. Take the first thread in
// the row if the usual one is missing. See the colour check in clothes.test.ts.
export const shirts = [
  [.80,.79,.75], [.55,.45,.31], [.30,.46,.66], [.34,.42,.29], [.47,.14,.09],
  [.62,.40,.10], [.07,.11,.20], [.62,.35,.33], [.36,.38,.40], [.08,.30,.31],
];
const cool = [2,0,1,3,6,8,9], deep = [2,0,3,6,8,9];
const pairs = [cool, cool, [2,4], [4], cool, [8,2,3,4,9], deep, cool, [...cool,5], [9,0,1,2,3,4,6,8], [6,4], deep];
export function thread(dye: number, wanted = Math.floor((dye+.5)*shirts.length/cotton.length)) {
  const choices = pairs[dye];
  return shirts[choices.includes(wanted) ? wanted : choices[0]];
}
