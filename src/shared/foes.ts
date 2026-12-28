/** Who drives against somebody who plays alone: the seven from the rallies of the career, each with a car, colours and a character. */
import { CAR_SPEC, type CarId, type CrossCar, type HornKind, type Livery, type WrapId } from '../contracts.ts';
import { RIVALS } from './career.ts';

export interface Foe { name: (typeof RIVALS)[number] | (string & {}); car: CarId; /** so many metres in front when it begins: somebody one has to catch */ ahead?: number; livery: Livery; metal: 0 | 1 | 2; horn: HornKind; /** 0 well-mannered .. 1 cheeky: how late they make room, how soon they lean on the horn */ cheek: number }

const foe = (name: Foe['name'], car: CarId, colours: [string, string, string], number: number, wrap: WrapId, horn: HornKind, cheek: number): Foe => ({
  name, car: CAR_SPEC[car].soon ? 'vesper' : car, livery: { primary: colours[0], secondary: colours[1], accent: colours[2], number, wrap }, metal: 0, horn, cheek,
});
/** in the order in which one meets them: whoever is beaten makes way for the next. The first one is good company */
export const FOES: readonly Foe[] = [
  foe('Dusty Road', 'vesper', ['#c9a26a', '#5a3d22', '#f1efe6'], 8, 'stripes', 'cow', 0.2),
  foe('Lotta Speed', 'tarn', ['#f2b51d', '#23242a', '#d32a26'], 44, 'flames', 'train', 0.6),
  foe('Sid Ways', 'lama', ['#2f7d4a', '#f1efe6', '#f2b51d'], 17, 'zebra', 'duck', 0.9),
  foe('Mudwina', 'fubuki', ['#d85a93', '#5a3d22', '#f1efe6'], 23, 'poo', 'duck', 0.5),
  foe('Axel Grease', 'oni', ['#23242a', '#d35a1c', '#c9ccd0'], 66, 'shark', 'train', 0.8),
  foe('Hans Brake', 'bock', ['#f1efe6', '#1c2f66', '#d32a26'], 5, 'flag', 'own', 0.1),
  foe('Gran Torque', 'trophee', ['#c9983a', '#c9ccd0', '#a8683a'], 81, 'stars', 'cow', 1.0),
];
export const foeOf = (name: string | null | undefined): Foe | null => FOES.find(f => f.name === name) ?? null;

/** Six of them race on the circuits as well, each in a car of their own, and each has one where they are at home: there they set the pace */
const CROSS: readonly (readonly [name: Foe['name'], car: CrossCar, home: string])[] = [
  ['Dusty Road', 'biscuit', 'soggy'], ['Lotta Speed', 'flatpack', 'moose'], ['Axel Grease', 'cricket', 'croc'], ['Mudwina', 'turnip', 'turnip'], ['Sid Ways', 'ladybird', 'globe'], ['Hans Brake', 'cabbage', 'kettle'],
];
/** The four on this circuit, whoever is at home there first. Against a rally car they bring theirs; a car that is still being built stays in the shed */
export function circuitFoes(place: string, against: CarId): Foe[] {
  if (!CAR_SPEC[against].cross || CROSS.every(c => CAR_SPEC[c[1]].soon)) return FOES.slice(1, 5);
  const from = Math.max(0, CROSS.findIndex(c => c[2] === place)); return [0, 1, 2, 3].map(i => { const [name, car] = CROSS[(from + i) % CROSS.length]!, who = foeOf(name)!; return CAR_SPEC[car].soon ? who : { ...who, car }; });
}
