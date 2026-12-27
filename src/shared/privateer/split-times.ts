/** Hundredths of a second per mile, with one fitting on the dealer's car. tools/tuning.ts --all,
 * same three surfaces as GAINS. Blank means no such fitting on the car as delivered. */
import { lineOf } from './cars';
import { mile, type Motor } from './motor';
import { EXTRA, type Extra } from './specials';
import { GAINS } from './gains';

const sample = ['pip', 'vesper', 'citizen'] as const;
type Times = readonly number[] | null;
const CLOCK: Partial<Record<Extra, [Times,Times,Times]>> = {
  forged: [[1,1,0], [0,1,0], [0,0,0]],
  crank: [[3,2,0], [2,2,3], [1,2,0]],
  bore: [[-68,-81,-34], [-44,-45,-62], [-40,-30,-6]],
  balance: [[-84,-56,-11], [-28,-42,-13], [-35,-30,-12]],
  small: [[-290,-302,-106], [-61,-93,-104], [-122,-80,-10]],
  big: [[-391,-346,-124], [-114,-119,-63], [-135,-70,-4]],
  scroll: [[-336,-335,-118], [-94,-119,-120], [-131,-82,-10]],
  parallel: [[-389,-368,-124], [-132,-143,-77], [-140,-83,-10]],
  sequential: [[-382,-363,-124], [-125,-141,-70], [-140,-90,-12]],
  roots: [[-276,-298,-108], [-58,-99,-56], [-124,-86,-14]],
  screw: [[-320,-335,-119], [-90,-128,-121], [-134,-90,-14]],
  centrifugal: [[-272,-279,-112], [-47,-72,-51], [-117,-67,-5]],
  compound: [[-364,-355,-126], [-111,-135,-77], [-142,-90,-15]],
  electric: [[-164,-175,-63], [38,8,-12], [-78,-58,-10]],
  intake: [[-14,-21,-9], [-5,-13,-3], [-2,-8,-2]],
  throttles: [[-17,-30,-24], [-19,-29,-61], [-20,-30,-19]],
  ports: [[-24,-37,-17], [-21,-21,-7], [-20,-11,-1]],
  cams: [[-24,-37,-21], [-23,-19,-5], [-22,-10,1]],
  springs: [[-12,-11,-5], [-7,-5,-2], [-6,-3,0]],
  header: [[-31,-44,-17], [-24,-25,-16], [-22,-16,-4]],
  box: [[-9,-21,-9], [-12,-11,-3], [-11,-8,-1]],
  open: [[-17,-31,-12], [-16,-16,-7], [-15,-10,-1]],
  radiator: [[4,5,1], [2,2,3], [2,1,0]],
  oil: [[4,3,1], [1,2,5], [1,1,0]],
  pump: [[1,1,0], [0,1,0], [0,0,0]],
  jets: [[-16,-15,-6], [-9,-9,-3], [-8,-5,-1]],
  blend: [[-52,-64,-28], [-36,-37,-20], [-34,-25,-5]],
  road: [[1,11,18], [5,16,17], [9,26,24]],
  club: [[-61,-78,-37], [-41,-47,-44], [-40,-34,-12]],
  works: [[-79,-95,-48], [-52,-55,-32], [-51,-38,-12]],
  kev: [[-140,-158,-71], [-83,-89,-49], [-76,-58,-18]],
  light: [[-4,-7,-3], [3,4,10], [-2,12,-2]],
  clutch: [[2,2,0], [1,1,2], [1,1,0]],
  launch: [[-4,-21,5], [-10,-10,-68], [-4,-4,3]],
  flat: [[-21,-33,-11], [-27,-70,-17], [-17,-28,-13]],
  rear: [[176,783,683], [397,1003,898], [364,1511,849]],
  four: [[111,96,-191], null, [-78,-264,-440]],
  viscous: [[4,-62,-55], [-14,-49,-46], [-31,-83,-74]],
  plate: [[4,-58,-55], [-15,-50,-52], [-33,-89,-75]],
  helical: [[1,-63,-55], [-16,-51,-50], [-33,-87,-76]],
  active: [[-6,-52,-53], [-12,-44,-45], [-30,-83,-74]],
  bars: [[3,0,0], [1,3,3], [0,-1,-1]],
  bush: [[0,0,0], [0,0,0], [0,0,0]],
  camber: [[-14,-34,-35], [-6,-6,-4], [-25,-55,-52]],
  rack: [[1,2,0], [0,0,0], [0,0,0]],
  pads: [[5,10,3], [6,12,3], [6,10,3]],
  ducts: [[6,5,3], [2,2,4], [3,3,2]],
  bias: [[1,0,0], [0,0,0], [0,1,0]],
  seam: [[5,6,1], [2,3,5], [2,2,0]],
  lip: [[10,9,5], [2,3,4], [4,2,-1]],
  floor: [[7,8,0], [1,2,2], [1,-1,-7]],
  rims: [[-14,-13,-7], [-3,1,11], [-4,-2,1]],
  gate: [null, [2,3,0], null],
  valve: [null, [12,9,5], null],
  controller: [null, [7,8,2], null],
  anti: [null, [-4,-8,-8], null],
  air: [null, [6,9,4], null],
  large: [null, [8,11,9], null],
  water: [null, [-7,-7,1], null],
  mist: [null, [2,4,3], null],
  front: [null, [357,832,685], null],
  shaft: [null, [-3,-3,-1], null],
};

function change(m: Motor, index: number, times: number[]) {
  const sum = [0,0,0], power = [0,0,0]; let powered = 0;
  for (const x of Object.values(m.kit ?? {})) {
    const row = CLOCK[x], seconds = row?.[index] ?? row?.[1];
    if (!seconds) continue;
    const rack = EXTRA[x].rack, out = ['charger','fuel','air','pipe','engine','charge','control'].includes(rack) ? power : sum;
    if (out === power) powered++;
    for (let i=0; i<3; i++) out[i] += seconds[i];
  }
  // Quicker builds spend less time accelerating. Do not give them the full saving over and over.
  const base = GAINS[sample[index]]!.mile;
  return times.map((t,i) => t+(sum[i]+power[i]/(1+Math.max(0,powered-1)*.015))*.01*t/base[i]);
}

/** Positive means slower. For a new car without a measured mile, or a change with no sample, say nothing. */
export function seconds(a: Motor, b: Motor) {
  if (!GAINS[a.id]) return null;
  const { kg,kw } = lineOf(a.id), ref = sample.indexOf(a.id as typeof sample[number]);
  const index = ref >= 0 ? ref : kw/kg < .08 ? 0 : 1;
  const kits = [a,b].flatMap(m => Object.values(m.kit ?? {}));
  if (kits.some(x => !CLOCK[x]) || kits.includes('front') && ref !== 1 || kits.includes('four') && index === 1) return null;
  const time = (m:Motor) => change(m,index,mile(m.id,m.parts)), before = time(a), after = time(b);
  return { seconds: after.map((t,i) => t-before[i]), measured: ref >= 0 && kits.length === 1 && !!CLOCK[kits[0]]?.[index] && !Object.keys(a.parts).length && !Object.keys(b.parts).length && !Object.keys(a.ills).length && !Object.keys(a.knobs ?? {}).length };
}
