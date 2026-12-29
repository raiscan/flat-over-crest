import { CAR_SPEC, type CarId, type Settings } from '../../contracts.ts';
import { LINES, known, type PrivateCar } from '../../shared/privateer/cars.ts';

export const FACES = {
  car: 'As in the car', chrome: 'Chrome and cream', twins: 'Twin clocks', square: 'Square eighties',
  digital: 'Digital eighties', sport: 'Nineties sport', tubes: 'Deep tubes', screen: 'Wide screen',
  works: 'Works car', farm: 'On the farm', plain: 'Plain',
} as const satisfies Record<Settings['instruments'], string>;
export type Choice = keyof typeof FACES;
export type Face = Exclude<Choice, 'car'>;
export const SATNAV = { car: 'As in the car', always: 'Always', never: 'Never' } as const satisfies Record<Settings['satnav'], string>;
export type Satnav = keyof typeof SATNAV;

// The year of the design, even if this particular one was still being made a decade later.
const special: Record<Exclude<CarId, PrivateCar>, number> = { midge: 2022, gale: 2020, peregrine: 2010, runnerbean: 1976, royal: 1970, potato: 1985, fishtank: 1973, puddle: 2019, margherita: 1984, billycan: 1977, conker: 1971, mousetrap: 1983, lighthouse: 1988, elbows: 1981, carryon: 2022, organetto: 1975, teaspoon: 1967, toaster: 1997, settee: 2018, longweekend: 1972, fullenglish: 2004, boilwash: 1990, kettle: 1912, sidekick: 1959, piggyback: 2025, daft: 1988, leek: 1986, grandad: 1954, millepiedi: 1987, tembo: 2021, tabby: 2022, carousel: 1979, kitchensink: 1985, dafter: 1988, marketday: 1986, greatgrandad: 1954, centopiedi: 1987, soupkitchen: 1985, secondwind: 1948,
  soletrader: -5000, candles: 2003, six: 1998, bog: 2004, collie: 1992, buspass: 1996, stilts: 1982, pogo: 2019, sixpence: 1993 };
export const yearOf = (id: CarId) => known(id) ? LINES[id]?.years[0] ?? 1995 : special[id] ?? 1995;
// A particular car has a date on its papers. Elsewhere take the middle year of the production run.
export function navigation(id: CarId, choice: Satnav = 'car', year?: number) {
  if ((id === 'puddle' || id === 'tembo' || id === 'tabby') && choice === 'car') return 'off'; // recent enough, but the maker left it to the owner
  const dates = known(id) ? LINES[id]?.years : undefined;
  const built = year ?? (dates ? (dates[0] + dates[1]) / 2 : yearOf(id));
  if (choice === 'never' || choice === 'car' && built < 2005) return 'off';
  return built < 2013 ? 'portable' : 'built-in';
}

export function asBuilt(id: CarId): Face {
  if (CAR_SPEC[id]?.shed) return 'plain';
  if (CAR_SPEC[id]?.fan || id === 'cricket' || id === 'moonster') return 'works';
  if (id === 'bull') return 'farm';
  if (id === 'ladybird') return 'chrome';
  if (id === 'dado' || id === 'dorata') return 'digital';
  const y = yearOf(id);
  return y < 1970 ? 'chrome' : y < 1980 ? 'twins' : y < 1990 ? 'square' : y < 2000 ? 'sport' : y < 2013 ? 'tubes' : 'screen';
}

export const chosen = (id: CarId, choice: Choice = 'car'): Face => choice === 'car' || CAR_SPEC[id]?.shed ? asBuilt(id) : choice;

export interface Scale {
  /** Real units, including negative kW on the charge side. All graduations are evenly spaced. */
  low: number; high: number; step: number; red: number;
}
/** where the red begins, for an engine that stops at `limit`: a diesel has little room below it */
export const redOf = (limit: number) => limit - (limit < 4000 ? 150 : 600);
export const topOf = (limit: number, id?: CarId) => id === 'six' ? 16000 : (Math.floor(limit / 1000) + 1) * 1000;
export const revScale = (high: number, red: number): Scale => ({ low: 0, high, red, step: 1000 });
export const speedScale = (top: number, mph: boolean): Scale => {
  const v = top * (mph ? 1 / 1.609344 : 1), step = v > 320 ? 60 : v > 180 ? 40 : 20;
  return { low: 0, high: Math.ceil(v / step) * step, step, red: Infinity };
};
export const powerScale = (out: number, back: number): Scale => {
  const step = out > 800 ? 200 : out > 350 ? 100 : 50;
  return { low: -Math.ceil(back / step) * step, high: Math.ceil(out / step) * step, step, red: Infinity };
};
export const fraction = (scale: Scale, v: number) => Math.min(1, Math.max(0, (v - scale.low) / (scale.high - scale.low)));
export const mark = (scale: Scale, v: number) => String(scale.red === Infinity ? v : v / 1000);
