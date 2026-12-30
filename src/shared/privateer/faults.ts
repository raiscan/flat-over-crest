/** What can be wrong with a car, bought like that or broken on the way: one list for both. How bad it is goes from 0 to 1; what that does to the driving is in src/sim/workshop.ts. */
import { CAR_SPEC, Hit, type HitKind } from '../../contracts.ts';
import { lineOf, saddled, type PrivateCar } from './cars.ts';

export const FAULTS = ['engine', 'clutch', 'synchros', 'dampers', 'steering', 'discs', 'handbrake', 'radiator', 'sump', 'wiring', 'tyres', 'exhaust', 'lamp', 'sills', 'body'] as const;
export type FaultId = (typeof FAULTS)[number];
/** What an electric car has not got cannot break, and damp wires stop no diesel */
const PETROL: ReadonlySet<FaultId> = new Set(['engine', 'clutch', 'synchros', 'radiator', 'sump', 'exhaust']);
/** nor has a motorbike any sills, or a lever between the seats */
const DOORS: ReadonlySet<FaultId> = new Set(['handbrake', 'sills']);
export const canHave = (id: PrivateCar, f: FaultId): boolean => !(saddled(id) && DOORS.has(f)) && !(CAR_SPEC[id].electric ? PETROL.has(f) : (lineOf(id).diesel && f === 'wiring') || (lineOf(id).airCooled && f === 'radiator'));
export type Ills = Partial<Record<FaultId, number>>;

export interface Fault {
  name: string; /** what it is that has the fault: as long as it is only worn, nobody says more */ thing: string;
  /** what one notices at the wheel */ feel: string;
  /** what it is */ why: string;
  /** pounds, at its worst, for a car whose parts cost 1 */ price: number;
  /** minutes in a service park, at its worst */ minutes: number;
  /** the quick way: so many minutes and pounds, and this share of the trouble is still there afterwards */ bodge?: { how: string; minutes: number; price: number; leaves: number };
  /** nobody notices it at the wheel */ quiet?: true;
  /** what a seller says about it: `L` and `R` for a car that pulls that way */ hints: readonly string[];
}

export const FAULT: Record<FaultId, Fault> = {
  engine: { name: 'Tired engine', thing: 'Engine', feel: 'Slow, and it leaves a blue cloud behind.', why: 'Worn piston rings. It drinks oil and has lost its breath.', price: 1300, minutes: 45,
    bodge: { how: 'Thick oil and new plugs', minutes: 8, price: 30, leaves: 0.75 },
    hints: ['Uses a little oil. Keeps the flies off.', 'Has given up smoking several times.', 'Engine has settled in nicely over the years.', 'Bring oil. Any oil.'] },
  clutch: { name: 'Slipping clutch', thing: 'Clutch', feel: 'The revs climb, the car does not.', why: 'The clutch plate is worn down to the rivets.', price: 330, minutes: 30,
    bodge: { how: 'Wind the cable tighter', minutes: 5, price: 5, leaves: 0.7 },
    hints: ['Clutch has years left in it, some of them good.', 'Pulls away when it is ready.', 'Clutch bites. Not hard, and not always.'] },
  synchros: { name: 'Worn synchros', thing: 'Gearbox', feel: 'Every change of gear takes a prayer.', why: 'The rings that match the gears are worn smooth.', price: 460, minutes: 40,
    hints: ['Second gear likes to be asked nicely.', 'All the gears are there. Allow time to find them.', 'Gearbox has character. So had my uncle.'] },
  dampers: { name: 'Worn dampers', thing: 'Dampers', feel: 'It goes on nodding long after the bump.', why: 'There is nothing left in the shock absorbers but air.', price: 290, minutes: 22,
    bodge: { how: 'Swap the worst one', minutes: 9, price: 45, leaves: 0.6 },
    hints: ['Floats along like a cloud.', 'Very comfortable. Nods at people.', 'Rides like a sofa on a lake.'] },
  steering: { name: 'Bent steering', thing: 'Steering', feel: 'It pulls to one side.', why: 'A track rod is bent. Somebody has met a kerb.', price: 150, minutes: 14,
    bodge: { how: 'Straighten it with a fence post', minutes: 4, price: 0, leaves: 0.45 },
    hints: ['Knows the way to the {side} by heart.', 'Has always been fond of the {side}.', 'Goes {side} by itself, which saves work.'] },
  discs: { name: 'Warped discs', thing: 'Brake discs', feel: 'The brake pedal shakes and the car takes longer to stop.', why: 'The brake discs got too hot and are no longer flat.', price: 230, minutes: 16,
    bodge: { how: 'New pads on the old discs', minutes: 7, price: 25, leaves: 0.65 },
    hints: ['Brakes massage the foot. Free of charge.', 'Brakes gently, given time.', 'Stops. Give it a moment.'] },
  handbrake: { name: 'Weak handbrake', thing: 'Handbrake', feel: 'You pull the lever, and nothing much happens.', why: 'The cable has stretched.', price: 60, minutes: 6,
    bodge: { how: 'A knot in the cable', minutes: 2, price: 0, leaves: 0.5 },
    hints: ['Best parked on the flat.', 'Comes with its own brick.', 'Handbrake is more of a suggestion.'] },
  radiator: { name: 'Leaking radiator', thing: 'Radiator', feel: 'After a long time flat out it boils, and the power goes.', why: 'There is a hole in the radiator, and the water has found it.', price: 170, minutes: 15,
    bodge: { how: 'An egg in the water', minutes: 4, price: 1, leaves: 0.55 },
    hints: ['Comes with a watering can.', 'Makes its own steam.', 'Likes a drink on long hills.'] },
  sump: { name: 'Leaking sump', thing: 'Sump', feel: 'A trail of oil. Every mile without it hurts the engine.', why: 'The oil pan has a crack.', price: 110, minutes: 12,
    bodge: { how: 'Chewing gum and a strip of tin', minutes: 4, price: 2, leaves: 0.5 },
    hints: ['Marks its territory.', 'You will always find where you parked it.', 'Leaves a small souvenir on your drive.'] },
  wiring: { name: 'Damp electrics', thing: 'Electrics', feel: 'Water makes it stutter.', why: 'The wiring was repaired at home, by candlelight.', price: 90, minutes: 10,
    bodge: { how: 'Half a can of water spray', minutes: 2, price: 4, leaves: 0.5 },
    hints: ['A fine-weather car.', 'Does not care for rain. Who does?', 'Wipers and radio work, though not together.'] },
  tyres: { name: 'Bald tyres', thing: 'Tyres', feel: 'It slides where others only drive.', why: 'The tread has stayed behind on many roads.', price: 330, minutes: 4,
    hints: ['Tyres are round, black and nearly free of tread.', 'Very quiet tyres. Nothing left to make a noise.', 'Tyres good for another summer, if dry.'] },
  exhaust: { name: 'Blowing exhaust', thing: 'Exhaust', feel: 'Loud. Very loud.', why: 'The silencer has rusted through.', price: 120, minutes: 12,
    bodge: { how: 'A baked-bean tin and two clips', minutes: 4, price: 1, leaves: 0.4 },
    hints: ['Sporty note.', 'You will hear it coming. So will next door.', 'Sounds twice as fast as it is.'] },
  lamp: { name: 'Dead headlamp', thing: 'Headlamp', feel: 'One lamp is dark.', why: 'Broken glass and a dead bulb.', price: 45, minutes: 5,
    hints: ['Winks at oncoming traffic.', 'Headlamp, one.', 'Saves electricity at night.'] },
  sills: { name: 'Rusty sills', thing: 'Sills', feel: 'Nothing, until somebody jacks it up.', why: 'Rust. The jack went up. The car stayed put.', price: 390, minutes: 60, quiet: true,
    hints: ['Some rust, mostly on the outside.', 'Please do not lean on it.', 'Lighter than when it was new.', 'Well ventilated.'] },
  body: { name: 'Bent bodywork', thing: 'Bodywork', feel: 'It looks sorry for itself.', why: 'Dents, scrapes and a panel held on by paint.', price: 820, minutes: 40,
    bodge: { how: 'Hammer and tank tape', minutes: 6, price: 6, leaves: 0.7 },
    hints: ['Small scrape. The gatepost is fine.', 'Sold as seen, from this side.', 'Has been parked by ear.'] },
};

/** said in the car at the moment it happens. 'boiling' and 'fading' go away again when the driver lets them */
export const BREAKS: Record<FaultId | 'boiling' | 'fading', string> = {
  engine: 'The engine sounds tired', clutch: 'The clutch is slipping', synchros: 'The gearbox protests', dampers: 'The dampers have given up', steering: 'The steering is bent', discs: 'The brake pedal shakes', handbrake: 'The handbrake cable is slack',
  radiator: 'Something is dripping in front', sump: 'Oil leak! Mind the engine', wiring: 'Something crackles behind the dashboard', tyres: 'The tyres are finished', exhaust: 'That was the exhaust', lamp: 'One lamp is dark', sills: 'Something creaks', body: 'It has looked better',
  boiling: 'It boils! Lift off for a while', fading: 'Hot brakes. Give them a rest',
};

/** from here on somebody would call it a fault; below that it is only wear */
export const TROUBLE = 0.25;
export const WEAR_WORD = (sev: number): string => (sev >= 0.8 ? 'dreadful' : sev >= 0.55 ? 'bad' : sev >= TROUBLE ? 'poor' : sev >= 0.1 ? 'worn' : 'good');
const tidy = (x: number) => (x < 20 ? Math.round(x) : x < 500 ? Math.round(x / 5) * 5 : Math.round(x / 10) * 10);
/** a dear car's parts cost more, but its mechanic does not */
const rate = (id: PrivateCar) => lineOf(id).dear ** 0.8;
/** what it costs to put it right for good, and how long that takes in a service park */
export const repairPrice = (id: PrivateCar, f: FaultId, sev: number): number => (sev > 0 ? Math.max(3, tidy(FAULT[f].price * rate(id) * (f === 'body' ? sev : 0.35 + 0.65 * sev))) : 0);
export const repairMinutes = (f: FaultId, sev: number): number => f === 'tyres' ? FAULT.tyres.minutes : Math.max(2, Math.round(FAULT[f].minutes * (0.5 + 0.5 * sev)));
/** everything that somebody would call a fault */
export const allRepairs = (id: PrivateCar, ills: Ills): number => FAULTS.reduce((sum, f) => sum + ((ills[f] ?? 0) >= TROUBLE ? repairPrice(id, f, ills[f]!) : 0), 0);

// ------------------------------------------------------------------------------------------------ what a drive does to a car

/** what makes a car tougher: the plate under the engine, better dampers (0..1), a cage */
export interface Tough { guard: boolean; suspension: number; cage: boolean }
export type Hurt = (fault: FaultId, much: number) => void;

/** so fast, m/s, one may meet it and nothing happens */
const SOFT: Record<HitKind, number> = { [Hit.Tree]: 2.5, [Hit.Rock]: 2.5, [Hit.Kerb]: 9, [Hit.Wall]: 3, [Hit.Building]: 3, [Hit.Barrier]: 4, [Hit.SnowBank]: 9, [Hit.Post]: 9, [Hit.Fence]: 10, [Hit.Bale]: 11, [Hit.Bush]: 40, [Hit.Pole]: 40, [Hit.Block]: 14 };
const over = (x: number) => (x > 0 ? x : 0);
/** what the bill says it was */
export const MET: Record<HitKind, string> = { [Hit.Tree]: 'a tree', [Hit.Rock]: 'a rock', [Hit.Kerb]: 'a kerb', [Hit.Wall]: 'a wall', [Hit.Building]: 'a house', [Hit.Barrier]: 'the barrier', [Hit.SnowBank]: 'a snow bank', [Hit.Post]: 'a post', [Hit.Fence]: 'a fence', [Hit.Bale]: 'a bale of straw', [Hit.Bush]: 'a bush', [Hit.Pole]: 'a snow pole', [Hit.Block]: 'the barrier across the joker' };
export interface Blame { by: string; /** metres into the road */ at: number; /** how much of it that was */ much: number }

/** Something was hit at `speed` m/s. `front`: 1 straight ahead, -1 from behind; `right`: 1 with the right-hand side */
export function knock(kind: HitKind, speed: number, front: number, right: number, tough: Tough, hurt: Hurt): void {
  const x = over(speed - SOFT[kind]) / 10; if (!x) return; const gentle = 1 - 0.3 * tough.suspension;
  hurt('body', (0.15 * x + 0.1 * x * x) * (tough.cage ? 0.8 : 1));
  if (front > 0.45) { hurt('radiator', over(x - 0.25) * 0.6); if (x > 0.3) hurt('lamp', 1); }
  if (front < -0.45) hurt('exhaust', over(x - 0.2) * 0.7);
  if (front > -0.45) hurt('steering', over(x - 0.15) * (0.35 + 0.45 * Math.abs(right)) * gentle);
}
/** the wheels come down at `speed` m/s; `belly`: the floor does */
export function thump(speed: number, belly: boolean, tough: Tough, hurt: Hurt): void {
  const x = over(speed - (belly ? 2.5 : 4.8)) / 5; if (!x) return; const bare = tough.guard ? 0.12 : 1;
  hurt('sump', x * (belly ? 0.4 : 0.12) * bare); hurt('exhaust', x * (belly ? 0.22 : 0.06) * (tough.guard ? 0.5 : 1));
  hurt('dampers', x * (belly ? 0.04 : 0.09) * (1 - 0.6 * tough.suspension)); hurt('steering', over(x - 0.6) * 0.12);
}
/** what a kilometre takes out of it, by itself */
export const PER_KM = { tyres: 0.0028, dampers: 0.003, discs: 0.002, clutch: 0.003, engine: 0.00012, synchros: 0.0015 } as const;

/** A seep that nobody could have seen costs no engine. */
export const oilWear = (leak: number): number => leak < TROUBLE ? 1 : 1 + 2*leak;
/** The first half minute of boiling on each road costs power alone. */
export const HOT_GRACE = 30, HOT_WEAR = .000045;
