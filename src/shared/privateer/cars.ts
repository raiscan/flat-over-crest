/** The cars of the privateer: one line for each. Nothing else in the rules, the workshop or the paper knows a car by its name. */
import { ALL_CARS, CAR_SPEC, isTruck, type DEALER_ONLY, type CrossCar, type FanCar, type GarageBike, type RallyCar, type Truck } from '../../contracts.ts';
import type { SystemId } from './tech.ts';

/** Both sides of the club use this garage. The ordinary game keeps separate lists for its cups. */
export type PrivateCar = RallyCar | CrossCar | FanCar | GarageBike | Truck | (typeof DEALER_ONLY)[number];
/** a motorbike, a quad or a truck */
export const odd = (id: PrivateCar): boolean => apart(id) && !CAR_SPEC[id].fan;
export const PRIVATE_CARS = ALL_CARS.filter((id): id is PrivateCar => !CAR_SPEC[id].shed);
/** two wheels, or a saddle on four or six: no doors, no cage and nobody strapped in */
export const saddled = (id: PrivateCar): boolean => !!CAR_SPEC[id].bike;
/** kilograms of whoever sits on it, the same rider on every one of them. A bike is sold and weighed without; a car always has its two people in it */
export const rider = (id: PrivateCar): number => (saddled(id) ? 75 : 0);
/** on a market of their own: they are priced by hand, stay out of the columns meant for cars, and no rival drives one */
export const apart = (id: PrivateCar): boolean => saddled(id) || isTruck(id) || !!CAR_SPEC[id].fan;

const FLOOR = ['Flat floor', 'Sheet metal from nose to tail, and the air under it pulls the car down. Nobody will ever see it.'] as const;
/** ice-cream vans are this from the waist down */
export const PINK = '#ee8fab';
export interface Line {
  /** first and last year it was built */ years: readonly [number, number];
  /** pounds for a tidy one */ price: number;
  /** what its parts cost: 1 is the price list in parts.ts */ dear: number;
  /** as the dealer sold it: weight with two people in it (a bike: with nobody on it), power, seconds for a change of gear */ kg: number; kw: number; shift: number;
  /** a bike or a truck: its power with each of the three engine parts, kW. It is sold with all it has in the normal game; how much is left to find depends on what it is */ tuned?: readonly [number, number, number];
  /** a bike or a truck: what can be fitted to its engine, where that is not the usual */ mill?: 'carbs' | 'racer';
  /** a bike: its exhaust sends the fresh fuel back in, so nothing else may stand in the pipe or push from the other side */ twoStroke?: true;
  /** 0 a small car, 1 a good one, 2 the best its maker had. New technology comes to the dear ones first */ grade: 0 | 1 | 2;
  /** it had this from the first day, long before the others */ also?: readonly SystemId[];
  /** the works never made a rally car of it. Its parts go on where the works stopped, further than is sensible; there is always one of these in the paper */ humble?: true;
  /** made for the track, with none of the help that came as standard on the road */ unassisted?: true;
  /** no water jacket or radiator */ airCooled?: true;
  /** an open side, even where the race number hangs on a panel */ doorless?: true;
  /** fraction of the factory torque due to a belt-driven blower */ blower?: number;
  /** a diesel has no spark plugs to get wet */ diesel?: true;
  /** the engine and final drive are together behind the seats */ rearEngine?: true;
  /** the works reduction gives the motor more road speed for the same revs */ longer?: true;
  /** the road car came on high-grip summer tyres */ sportsTyres?: true;
  /** how often it turns up in the paper: 1 is usual */ often?: number;
  /** never second-hand, neither at its maker's nor in the paper: nobody who has one lets it go */ newOnly?: true;
  /** what everybody writes who sells one */ said?: string;
  /** its maker's second and third colour; most have only the one */ trim?: readonly [string, string];
  /** it left the works with writing all over it, and never looks plain */ lettered?: true;
  /** what the last step of the bodywork is, where there is no place for a wing: name and line */ last?: readonly [string, string];
  /** extra lamps the shop fits, if not the usual four: none at all means a longer beam from the headlamps, a third sits on the pillar or up top (beacon), roof is four in a row */ spots?: 0 | 2 | 3 | 'beacon' | 'roof';
  /** where the lamp pod sits, when it is a piece of its own in the model. In the others the big lamps are always there, and dark until somebody has paid for them */ pod?: string;
}

/** Every car has a line: the career is typed for those it knows, so that nobody asks it for another. */
export const LINES: Record<PrivateCar, Line> = {
  pip: { spots: 2, years: [1979, 1988], price: 420, dear: 0.3, kg: 960, kw: 54, shift: 0.38, grade: 0, humble: true, last: FLOOR },
  bull: { spots: 'roof', doorless: true, years: [1968, 1979], price: 1400, dear: 0.75, kg: 1720, kw: 96, shift: 0.7, grade: 0, often: 0.35, pod: 'wing', last: FLOOR },
  cattlegrid: { years: [2012, 2018], price: 1200, dear: 0.48, kg: 1200, kw: 63, shift: 0.34, grade: 0, pod: 'lamp_pod', spots: 2, said: 'There is a gate key on the ring.' },
  bogey: { years: [1984, 1991], price: 1900, dear: 0.5, kg: 1150, kw: 102, shift: 0.4, grade: 1, often: 1.3, pod: 'lamp_pod' },
  citizen: { years: [1997, 2001], price: 2600, dear: 0.55, kg: 1190, kw: 136, shift: 0.34, grade: 1, also: ['abs'], pod: 'pods' },
  highc: { years: [1999, 2003], price: 1700, dear: 0.51, kg: 1390, kw: 184, shift: 0.279, grade: 1, often: 0.79, also: ['abs'], spots: 0, said: 'One owner. Never used the top gear.' },
  curvy: { years: [1999, 2001], price: 900, dear: 0.4, kg: 1640, kw: 108, shift: 0.39, grade: 1, pod: 'lamp_pod', spots: 2, said: 'All four wheels work. Two of them like to be asked.' },
  errand: { years: [1971, 1978], price: 900, dear: 0.4, kg: 1500, kw: 45, shift: 0.5, grade: 0, diesel: true, often: 0.8, said: 'Old diesel. Never late. Only ever full.', last: ['Roof rack with a ladder', 'From about sixty the ladder works as a wing. Before that it works as a ladder.'] },
  dripper: { spots: 'beacon', years: [1974, 1985], price: 2200, dear: 0.45, kg: 1900, kw: 45, shift: 0.52, grade: 0, diesel: true, often: 0.35, said: 'Diesel, and the chimes work. They cannot be switched off.', trim: [PINK, '#78cbbb'], lettered: true, last: FLOOR },
  teatime: { years: [2003, 2010], price: 6600, dear: 1, kg: 1560, kw: 184, shift: 0.2, grade: 1, pod: 'pods', last: FLOOR },
  twostep: { years: [2021, 2024], price: 10500, dear: 1.05, kg: 2260, kw: 300, shift: 0.1, grade: 1, often: 0.6, pod: 'pods', last: FLOOR, said: 'Comes with a very long cable.' },
  halfstep: { doorless: true, longer: true, years: [2012, 2020], price: 600, dear: 0.3, kg: 625, kw: 13, shift: 0, grade: 0, often: .71, pod: 'lamp_pod', last: FLOOR, spots: 2, said: '6.1 kWh. Charges by the kitchen window.' },
  dado: { spots: 2, years: [1987, 1993], price: 5600, dear: 1.15, kg: 1400, kw: 147, shift: 0.44, grade: 1 },
  quickmarch: { years: [2020, 2023], price: 14500, dear: 1.31, kg: 2445, kw: 560, shift: .085, grade: 2, often: .33, spots: 0, said: '93.4 kWh. Needs the whole length of the drive.' },
  vesper: { years: [1993, 1997], price: 4800, dear: 1, kg: 1425, kw: 167, shift: 0.42, grade: 1, often: 1.3 },
  tarn: { years: [1995, 1999], price: 6400, dear: 1.05, kg: 1425, kw: 162, shift: 0.4, grade: 1 },
  rattlebag: { rearEngine: true, years: [1985, 1986], price: 14500, dear: 1.38, kg: 1190, kw: 186, shift: 0.36, grade: 2, often: 0.5, unassisted: true, pod: 'lamp_pod', said: 'There is a spare set of ear defenders in the door.' },
  fubuki: { spots: 2, years: [1994, 2000], price: 6200, dear: 1.05, kg: 1385, kw: 155, shift: 0.42, grade: 1 },
  treeline: { years: [1998, 2002], price: 5600, dear: 1.05, kg: 1595, kw: 125, shift: 0.36, grade: 1, pod: 'lamp_pod', said: 'The low branches polished the rails.' },
  oni: { spots: 2, years: [1996, 2001], price: 8500, dear: 1.05, kg: 1510, kw: 206, shift: 0.4, grade: 1, also: ['vector'] },
  foldaway: { years: [1987, 1990], price: 700, dear: 0.35, kg: 1530, kw: 114, shift: 0.39, grade: 2, spots: 0, said: 'The catch for the back window takes two hands.' },
  tentpeg: { years: [1997, 1999], price: 4400, dear: 0.95, kg: 2120, kw: 206, shift: 0.255, grade: 2, pod: 'lamp_pod', spots: 'roof', said: 'The compass still points north.' },
  bock: { spots: 2, years: [1984, 1986], price: 11500, dear: 1.15, kg: 1450, kw: 225, shift: 0.44, grade: 2, also: ['abs'], often: 0.6 },
  luggage: { years: [1994, 1995], price: 8900, dear: 1.13, kg: 1745, kw: 232, shift: 0.31, grade: 2, spots: 0, said: 'Two keys and a set of roof bars.' },
  lama: { spots: 2, rearEngine: true, years: [1973, 1978], price: 4400, dear: 0.95, kg: 1130, kw: 139, shift: 0.42, grade: 2, often: 0.6 },
  sbuffo: { rearEngine: true, blower: .39, years: [1982, 1983], price: 3500, dear: 0.77, kg: 1320, kw: 153, shift: 0.39, grade: 2, often: 0.61, pod: 'lamp_pod', said: 'The engine cover takes two of us.' },
  baram: { spots: 2, years: [2020, 2024], price: 12500, dear: 1.3, kg: 1340, kw: 150, shift: 0.3, grade: 1 },
  dressrehearsal: { years: [2024, 2025], price: 13500, dear: 1.29, kg: 2350, kw: 478, shift: 0, grade: 2, often: .48, spots: 0, said: '84 kWh. The second set of tyres went on in April.' },
  dorata: { rearEngine: true, years: [1990, 1996], price: 44000, dear: 1.6, kg: 1620, kw: 358, shift: 0.36, grade: 2, sportsTyres: true, often: 0.4 },
  pietrisco: { rearEngine: true, years: [2023, 2024], price: 12900, dear: 1.23, kg: 1700, kw: 449, shift: 0.075, grade: 2, often: 0.32, also: ['abs', 'vector'], pod: 'lamp_pod', spots: 2, said: 'Roof bag included. It takes both shoes.' },
  soprabito: { years: [1986, 1992], price: 5600, dear: 0.99, kg: 2850, kw: 331, shift: 0.493, grade: 2, often: 0.293, last: FLOOR, spots: 0, said: 'The spare takes two to lift.' },
  trophee: { rearEngine: true, years: [1992, 1995], price: 38000, dear: 1.6, kg: 2090, kw: 405, shift: 0.36, grade: 2, sportsTyres: true, often: 0.4 },
  givre: { rearEngine: true, years: [1969, 1972], price: 2700, dear: 0.66, kg: 785, kw: 92, shift: 0.42, grade: 2, often: 0.65, pod: 'lamp_pod', said: 'The jack goes in the front. So does the luggage.' },
  bousculade: { rearEngine: true, years: [1980, 1982], price: 3300, dear: 0.76, kg: 1120, kw: 118, shift: 0.409, grade: 2, often: 0.68, pod: 'lamp_pod', said: 'Only two seats. More than enough in a hurry.' },
  blur: { years: [2002, 2003], price: 2600, dear: 0.66, kg: 1428, kw: 158, shift: 0.34, grade: 1, pod: 'lamp_pod', said: 'The chap who did the tracking took it round the block twice.' },
  passe: { years: [1999, 2000], price: 1400, dear: 0.51, kg: 1595, kw: 96, shift: 0.37, grade: 1, diesel: true, spots: 2, said: 'Diesel. The miles were all in top gear.' },
  chaperone: { years: [1976, 1980], price: 1600, dear: 0.56, kg: 1073, kw: 81, shift: 0.4, grade: 0, pod: 'lamp_pod', said: 'The spare pair of back tyres will go in if you put the seat forward.' },
  biscuit: { years: [1964, 1971], price: 2200, dear: 0.66, kg: 810, kw: 56, shift: 0.39, grade: 0, last: FLOOR, said: 'The back seat is in the loft. It went up through the hatch.' },
  shortcrust: { years: [2011, 2014], price: 2900, dear: 0.72, kg: 1530, kw: 135, shift: 0.332, grade: 1, pod: 'lamp_pod', said: 'Mind the edge of the tin.' },
  brolly: { doorless: true, years: [1986, 1989], price: 600, dear: 0.31, kg: 780, kw: 29, shift: .41, grade: 0, unassisted: true, last: FLOOR, often: .62, pod: 'lamp_pod', spots: 2 },
  flatpack: { years: [1981, 1985], price: 1800, dear: 0.6, kg: 1530, kw: 114, shift: 0.44, grade: 1, last: FLOOR, said: 'Bring a friend. There is a wardrobe to go with it.' },
  boxroom: { years: [1985, 1990], price: 800, dear: 0.36, kg: 1480, kw: 134, shift: 0.385, grade: 1, pod: 'lamp_pod', spots: 2, said: 'The boot key is the small one.' },
  cricket: { rearEngine: true, doorless: true, years: [2015, 2024], price: 3500, dear: 0.74, kg: 485, kw: 74, shift: 0.09, grade: 0, unassisted: true, often: 0.55, last: FLOOR, said: 'One seat. The directions are on my sleeve.' },
  knucklebone: { doorless: true, years: [2021, 2025], price: 1500, dear: 0.49, kg: 615, kw: 63, shift: 0.31, grade: 0, unassisted: true, often: 0.6, last: FLOOR, pod: 'lamp_pod', spots: 2 },
  hedgefund: { rearEngine: true, doorless: true, years: [2015, 2023], price: 3900, dear: 0.78, kg: 820, kw: 175, shift: .235, grade: 1, unassisted: true, often: .44, last: FLOOR, pod: 'lamp_pod', spots: 2 },
  turnip: { years: [1990, 1998], price: 1400, dear: 0.7, kg: 880, kw: 40, shift: 0.42, grade: 0, last: FLOOR, said: 'One owner. One field.' },
  ladybird: { rearEngine: true, years: [1970, 1979], price: 2600, dear: 1.05, kg: 985, kw: 37, shift: 0.45, grade: 0, airCooled: true, last: FLOOR, said: 'Starts by ear. You have to stand round the back.' },
  cabbage: { years: [1989, 1997], price: 600, dear: 0.5, kg: 1880, kw: 60, shift: 0.48, grade: 0, diesel: true, last: FLOOR, said: 'Diesel. Has done the same mile many times.' },
  moonster: { blower: .43, years: [1998, 2002], price: 14700, dear: 1.45, kg: 4920, kw: 690, shift: 0.24, grade: 0, often: 0.25, last: ['Belly pan', 'Keeps the mud out of the works. There is room for a great deal of it.'], said: 'We have the log book. We are still looking for the gate.' },
  snowbun: { years: [1962, 1965], price: 600, dear: 0.3, kg: 1130, kw: 67, shift: 0.464, grade: 1, often: 0.96, pod: 'lamp_pod', last: FLOOR, spots: 3, said: 'Two dents. One on each side.' },
  // The three with the fans. In the ordinary game they are prizes; here they are for whoever has saved up for a very long time.
  gale: { rearEngine: true, years: [2020, 2025], price: 70000, dear: 1.7, kg: 1080, kw: 488, shift: .1, grade: 2, sportsTyres: true, often: .2, spots: 2, said: 'Three seats. You get the good one.' },
  midge: { newOnly: true, years: [2022, 2025], price: 140000, dear: 2.2, kg: 1530, kw: 620, shift: .14, grade: 2, sportsTyres: true, often: .2, said: 'It will pick up the drive if you let it.' },
  peregrine: { newOnly: true, rearEngine: true, years: [2010, 2014], price: 125000, dear: 2, kg: 740, kw: 880, shift: .07, grade: 2, sportsTyres: true, often: .15, unassisted: true, last: FLOOR, spots: 2, said: 'Only flown at weekends.' },
  // Bikes, quads and trucks from the garage of the ordinary game. They weigh what they do there, a bike without its `rider`, and are as strong; all but the Daft, which is nine hundredths heavier and a fifth weaker.
  billycan: { unassisted: true, airCooled: true, years: [1977, 1984], price: 2400, dear: 0.5, kg: 155, kw: 23.2, tuned: [24.7, 28.3, 31.3], mill: 'carbs', shift: 0.24, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Has seen the desert. Some of it is still inside.' },
  conker: { unassisted: true, airCooled: true, years: [1971, 1977], price: 650, dear: 0.3, kg: 108, kw: 11.3, tuned: [12.4, 13.5, 14.7], twoStroke: true, shift: 0.2, grade: 0, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Little blue cloud included.' },
  mousetrap: { unassisted: true, years: [1983, 1992], price: 1500, dear: 0.45, kg: 90, kw: 22.7, tuned: [23.4, 24.5, 25.2], twoStroke: true, shift: 0.1, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Starts on the third kick, or bites.' },
  lighthouse: { unassisted: true, years: [1988, 1996], price: 4200, dear: 0.7, kg: 240, kw: 55, tuned: [57.5, 61.9, 66.2], mill: 'carbs', shift: 0.2, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Two owners, both tall.' },
  elbows: { unassisted: true, airCooled: true, years: [1981, 1987], price: 3000, dear: 0.6, kg: 205, kw: 35.1, tuned: [36.5, 40.3, 44.9], mill: 'carbs', shift: 0.26, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'One small scrape on each side, at the same height.' },
  carryon: { unassisted: true, years: [2022, 2025], price: 16000, dear: 1.4, kg: 281, kw: 121.3, tuned: [123, 124.6, 126.1], mill: 'racer', shift: 0.12, grade: 2, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Suitcases come with it. They are empty. I looked.' },
  organetto: { unassisted: true, airCooled: true, years: [1975, 1978], price: 7500, dear: 1.1, kg: 285, kw: 88.8, tuned: [94, 104.4, 117.8], mill: 'carbs', shift: 0.2, grade: 2, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'The neighbours have asked me to sell it.' },
  teaspoon: { unassisted: true, airCooled: true, years: [1967, 1969], price: 1100, dear: 0.35, kg: 64, kw: 12.8, tuned: [13, 13.2, 13.3], mill: 'racer', twoStroke: true, shift: 0.09, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Suits a small rider who can count to fourteen.' },
  toaster: { unassisted: true, years: [1997, 2001], price: 38000, dear: 1.6, kg: 140, kw: 135.7, tuned: [137.2, 138.7, 139.6], mill: 'racer', twoStroke: true, shift: 0.08, grade: 2, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Only used on dry days, by somebody braver.' },
  settee: { unassisted: true, years: [2018, 2025], price: 9500, dear: 1.1, kg: 380, kw: 93, tuned: [100.7, 103.7, 107.3], shift: 0.15, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'My husband fell asleep on it. On the back, luckily.' },
  tembo: { unassisted: true, years: [2021, 2025], price: 8800, dear: 1, kg: 230, kw: 74.8, tuned: [81.3, 84.3, 88], shift: 0.15, grade: 2, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Went to the end of the map, and came home again.' },
  tabby: { unassisted: true, years: [2022, 2025], price: 10500, dear: 1.1, kg: 214, kw: 84.1, tuned: [87.2, 91, 95.2], shift: 0.1, grade: 2, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Kept indoors. Fed on the best.' },
  carousel: { unassisted: true, airCooled: true, years: [1979, 1983], price: 5200, dear: 0.8, kg: 140, kw: 66.3, tuned: [68.6, 71.6, 74.3], mill: 'carbs', shift: 0.17, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Turns left beautifully.' },
  candles: { unassisted: true, years: [2003, 2006], price: 2600, dear: 0.5, kg: 173, kw: 44.3, tuned: [47, 50, 53.1], mill: 'carbs', shift: 0.15, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Four wheels, one thumb.' },
  bog: { unassisted: true, years: [2004, 2005], price: 7000, dear: 0.8, kg: 390, kw: 64.51, tuned: [70.1, 73.1, 77.6], shift: 0.22, grade: 1, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'The winch works. Ask me how I know.' },
  six: { unassisted: true, years: [1998, 2002], price: 32000, dear: 1.5, kg: 457, kw: 201.5, tuned: [203.6, 206.6, 209.6], mill: 'racer', shift: 0.11, grade: 2, often: .2, last: ['Screen and hand guards', 'The wind goes round you now, and so do the brambles.'], said: 'Six new tyres. You will hear about it.' },
  daft: { diesel: true, years: [1988, 1989], price: 64000, dear: 2.2, kg: 11450, kw: 1166, shift: 0.31, grade: 2, often: .2, last: ['Side boards', 'They keep the wind out from under it, and the sheep.'], said: 'No longer needed for furniture.' },
  leek: { diesel: true, years: [1986, 1993], price: 9000, dear: 1.2, kg: 6400, kw: 226, tuned: [244, 275.7, 305.1], shift: 0.41, grade: 0, often: .2, last: ['Side boards', 'They keep the wind out from under it, and the sheep.'], said: 'Mud is original.' },
  grandad: { diesel: true, years: [1954, 1964], price: 7000, dear: 1.1, kg: 7600, kw: 270.2, tuned: [302.6, 372.9, 432.3], shift: 0.61, grade: 0, often: .2, last: ['Side boards', 'They keep the wind out from under it, and the sheep.'], said: 'He starts when he is ready.' },
  millepiedi: { diesel: true, years: [1987, 1995], price: 17000, dear: 1.5, kg: 9600, kw: 329.9, tuned: [369.5, 455.3, 527.8], shift: 0.37, grade: 1, often: .2, last: ['Side boards', 'They keep the wind out from under it, and the sheep.'], said: 'All six wheels go round.' },
  kitchensink: { diesel: true, years: [1985, 1995], price: 19000, dear: 1.6, kg: 10000, kw: 353.4, tuned: [395.8, 487.7, 565.4], shift: 0.51, grade: 1, often: .2, last: ['Side boards', 'They keep the wind out from under it, and the sheep.'], said: 'Everything you see is included.' },
  feedbag: { years: [1982, 1985], price: 600, dear: 0.3, kg: 1070, kw: 50, shift: 0.466, grade: 0, pod: 'lamp_pod', spots: 2, said: 'Two coats of paint. The other one is blue.' },
};
export const lineOf = (id: PrivateCar): Line => LINES[id];
/** is it a car that this career knows? Nothing out of the shed */
export const known = (id: unknown): id is PrivateCar => (PRIVATE_CARS as readonly unknown[]).includes(id);

/** what can be in the paper: every car players can see, and always the humble ones, or nobody could begin */
export const forSale = (): PrivateCar[] => PRIVATE_CARS.filter(id => !CAR_SPEC[id].soon || LINES[id].humble);
/** what is seen on the road: a car whose model does not exist yet borrows the body of the smallest that does */
export const bodyOf = (id: PrivateCar): PrivateCar => (CAR_SPEC[id].soon ? (['dado', 'lama', 'vesper'] as const).find(b => !CAR_SPEC[b].soon) ?? id : id);

/** the garage is full with this many */
export const ROOM = 6;
