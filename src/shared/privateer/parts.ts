/** From the dealer's car to the works machine: what can be bolted on, in groups, each step on top of the one before. What a step does to the car is reckoned by src/sim/workshop.ts from `share`. */
import { CAR_SPEC, isTruck } from '../../contracts.ts';
import { lineOf, saddled, type PrivateCar } from './cars.ts';
import type { FaultId } from './faults.ts';

export const GROUPS = ['engine', 'gearbox', 'diffs', 'suspension', 'brakes', 'body', 'tyres', 'lamps', 'guard', 'cage', 'harness', 'extinguisher'] as const;
export type GroupId = (typeof GROUPS)[number];
export type Parts = Partial<Record<GroupId, number>>;

export interface Step {
  name: string;
  /** what it is, for somebody who has never seen one */ line: string;
  /** pounds, for a car whose parts cost 1 */ price: number;
  /** how far this group is now from the dealer's car (0) to the works machine (1) */ share: number;
  /** hundredths of the way from the dealer's weight to that of the machine; what is heavy takes some back. All of them together make 100 */ light?: number;
}
export interface Group { name: string; steps: readonly Step[]; /** costs the same for every car */ flat?: true; /** the scrutineers may ask for it */ safety?: true }

export const GROUP: Record<GroupId, Group> = {
  engine: { name: 'Engine', steps: [
    { name: 'Filter, exhaust and a chip', line: 'A freer air filter and pipe let more air through. The chip adds fuel to match. A little more pull all the way up.', price: 850, share: 0.25 },
    { name: 'Hot cams and bigger injectors', line: 'The cams hold the valves open longer. Bigger injectors keep up. It comes alive higher up the dial.', price: 3100, share: 0.6 },
    { name: 'Works engine', line: 'Matched pistons, a balanced crank and a head cut to flow more air. More pull at high revs.', price: 7200, share: 1 },
  ] },
  gearbox: { name: 'Gearbox', steps: [
    { name: 'Close gears, short lever', line: 'The gears lie nearer together, and you may choose the final drive.', price: 1300, share: 0.5 },
    { name: 'Sequential dog box', line: 'Teeth on the sides of the gears lock them to the shaft in a moment. Pull for up, push for down.', price: 4200, share: 1 },
  ] },
  diffs: { name: 'Differentials', steps: [
    { name: 'One plated differential', line: 'Friction plates check the wheel that spins. More of the pull gets to the wheel still on the ground.', price: 850, share: 0.45 },
    { name: 'Works differentials', line: 'Tighter plates, wherever the car has any. It pulls out of a bend as if on a rope. Clonks in car parks.', price: 2100, share: 1 },
  ] },
  suspension: { name: 'Suspension', steps: [
    { name: 'Fast-road springs and dampers', line: 'Stiffer, and it stops nodding.', price: 580, share: 0.35 },
    { name: 'Coil-overs with knobs', line: 'Now springs can be chosen soft or hard for every road.', price: 1500, share: 0.7 },
    { name: 'Works dampers', line: 'A second valve opens on a hard landing. The wheels can climb a sharp bump without throwing the car in the air.', price: 3300, share: 1, light: 8 },
  ] },
  brakes: { name: 'Brakes', steps: [
    { name: 'Grooved discs, hard pads', line: 'They go on working when they are hot.', price: 340, share: 0.5 },
    { name: 'Big discs, hydraulic handbrake', line: 'Bigger discs give the pads more leverage. A lever works the back brakes by fluid pressure. A tug helps turn the car on a hairpin.', price: 1450, share: 1 },
  ] },
  body: { name: 'Body', steps: [
    { name: 'Take the seats out', line: 'Out with the carpet and the soundproofing. Tidy the wires and blank the holes. An afternoon on the ramp.', price: 150, share: 0, light: 40 },
    { name: 'Light panels and a paint job', line: 'Bonnet, doors and windows that weigh nothing. It comes back with stripes and a number, in colours of your own.', price: 1350, share: 0, light: 45 },
    { name: 'Wing', line: 'Air over it pushes the tail down at speed. The back tyres hold on longer. More angle means more drag.', price: 1500, share: 1, light: 12 },
  ] },
  tyres: { name: 'Tyres', steps: [
    { name: 'Gravel tyres on light wheels', line: 'Big blocks that bite. On snow and tarmac they do their best.', price: 560, share: 1, light: 10 },
    { name: 'A set for every road', line: 'Gravel, tarmac, studs for snow, and an all-rounder. Yours to choose.', price: 1100, share: 1 },
  ] },
  lamps: { name: 'Lamps', flat: true, steps: [{ name: 'Lamp pod', line: 'Four big ones in front. The owls have complained.', price: 320, share: 1, light: -1 }] },
  guard: { name: 'Sump guard', flat: true, safety: true, steps: [{ name: 'Sump guard and mud flaps', line: 'A thick plate under the engine. Stones hit that instead.', price: 145, share: 1, light: -4 }] },
  cage: { name: 'Roll cage', flat: true, safety: true, steps: [{ name: 'Roll cage', line: 'Steel tubes all round you. Heavy, and worth every gram.', price: 620, share: 1, light: -10 }] },
  harness: { name: 'Harness', flat: true, safety: true, steps: [{ name: 'Seat and harness', line: 'A deep shell to hold you in a bend. Five straps to keep you there.', price: 180, share: 1 }] },
  extinguisher: { name: 'Extinguisher', flat: true, safety: true, steps: [{ name: 'Extinguisher', line: 'Red. You will never need it. Buy it anyway.', price: 65, share: 1 }] },
};

/** What comes off when a step goes on, group by group and step by step: whoever fits it has put that right as well, for as long as it stays on. A chip mends no piston rings, but there is a new exhaust in the same box */
const CURES: Partial<Record<GroupId, readonly (readonly FaultId[])[]>> = {
  engine: [['exhaust'], ['engine'], ['engine', 'exhaust']], gearbox: [['synchros', 'clutch'], ['synchros', 'clutch']], suspension: [['dampers'], ['dampers'], ['dampers']], brakes: [['discs'], ['discs', 'handbrake']], body: [[], ['body'], []], tyres: [['tyres'], ['tyres']],
};
export const cures = (g: GroupId, step: number): readonly FaultId[] => CURES[g]?.[step - 1] ?? [];

/** The same groups for a car without an engine: other words, the same prices, shares and weights */
const MAINS: Partial<Record<GroupId, { name: string; steps: readonly Pick<Step, 'name' | 'line'>[] }>> = {
  engine: { name: 'Motors', steps: [
    { name: 'New software and a cooler battery', line: 'A cooler pack can spare a little more current. The new software lets it. A stronger push from rest.' },
    { name: 'Bigger inverters', line: 'They let more through at once. When it leaves, the village lights go dim.' },
    { name: 'Works motors', line: 'New windings carry more current. Stronger magnets turn it into a harder shove, even at speed.' },
  ] },
  gearbox: { name: 'Reduction gear', steps: [
    { name: 'Shorter reduction', line: 'Two cog wheels, and the smaller one is smaller now. You may choose the final drive.' },
    { name: 'Straight-cut reduction', line: 'Straight teeth on the two wheels. They sing as they go round.' },
  ] },
  guard: { name: 'Battery guard', steps: [{ name: 'Battery guard and mud flaps', line: 'A thick plate under the battery. Stones hit that instead of the dearest thing on the car.' }] },
};
const LONG = { name: 'Reduction gear', steps: [
  { name: 'Longer reduction', line: 'Further with each turn of the motor, with less pull from a standing start. You may choose the final drive.' },
  { name: 'Straight-cut reduction', line: 'Longer again. Less pull off the line, more room before the motor reaches its limit.' },
] };
/** and for the old diesels */
const OIL: typeof MAINS = {
  engine: { name: 'Engine', steps: [
    { name: 'Bigger injectors, free exhaust', line: 'Bigger nozzles give it more fuel. A wider pipe lets the gas out. The big turbo at stage two will want both.' },
    { name: 'Turbocharger', line: 'A big one off a lorry. The new injectors have the fuel for it. A wastegate lets spare exhaust go round it.' },
    { name: 'Works diesel', line: 'A rebuilt pump, reshaped inlets and a matched turbo. It keeps pulling where the old one ran out of breath.' },
  ] },
};
/** The Daft is a removal van until somebody builds it up. Its engine parts cost what a truck costs, so the van itself does not */
const VAN: Partial<Record<GroupId, { name: string; steps: readonly (Pick<Step, 'name' | 'line'> & Partial<Step>)[] }>> = {
  engine: { name: 'Engine', steps: [
    { name: 'Two bigger turbochargers', line: 'It came with one small one. These pack in far more air, and the new injectors have the fuel for it.', price: 1800 },
    { name: 'Race engine', line: 'Built to cross a desert, with three turbochargers on top and longer gears behind it.', price: 8900 },
    { name: 'A second engine', line: 'The same again, for the front wheels. It weighs almost a ton and brings a chimney of its own.', price: 22700 },
  ] },
  body: { name: 'Body', steps: [
    { name: 'Tail lift out', line: 'Out with the lift, the ramps and a hundred blankets. The piano will have to walk.', light: 19 },
    { name: 'Light box and a paint job', line: 'Thin panels on a thin frame. It comes back with stripes and a number, in colours of your own.', light: 30.15 },
    { name: 'Everything out but the sofa', line: 'The sofa stays, half out of the door. So does the ironing.', light: 47.85 },
  ] },
};
/** a truck came with a turbo */
const BIGGER = { name: 'Bigger turbocharger', line: 'It packs in far more air than the old one. The new injectors have the fuel for it.' };
/** the road car has drive in front only */
const FRONT: typeof MAINS = {
  diffs: { name: 'Drive', steps: [
    { name: 'A driven back axle', line: 'The factory left it out. Now the wheels behind lend a hand.' },
    { name: 'Works differentials', line: 'All four push alike, and the plates are tight. It pulls out of a bend as if on a rope.' },
  ] },
};
/** by the number of lamps the shop adds. Without any the brighter beam comes from the headlamps */
const SPOTS = {
  0: { name: 'Long-range headlamps', line: 'New reflectors and brighter bulbs in the old bowls. The owls have complained.' },
  2: { name: 'Driving lamps', line: 'A pair of spots in front. The owls have complained.' },
  3: { name: 'Driving lamps', line: 'Two spots in front and a searchlight on the windscreen pillar. The owls have complained.' },
  beacon: { name: 'Driving lamps', line: 'Two spots in front and a third on the roof. The owls have complained.' },
  roof: { name: 'Roof lamps', line: 'Four in a row over your head. The owls have complained.' },
};
const MODULES = { name: 'Long-range headlamps', line: 'Brighter modules behind the old glass. The owls have complained.' };
const STRIP = { name: 'Strip it down', line: 'A lighter seat, fewer brackets and a box of bits to take home.' };
/** and for whatever has a saddle */
const SADDLE: typeof MAINS = {
  gearbox: { name: 'Gearbox', steps: [
    { name: 'Close gears, short pedal', line: 'The gears lie nearer together, and you may choose the final drive.' },
    { name: 'Quick-shifter', line: 'It holds the spark back for a blink, and the next gear is in. Your left hand can have a rest.' },
  ] },
  suspension: { name: 'Suspension', steps: [
    { name: 'Fresh oil and firmer springs', line: 'Stiffer, and it stops nodding.' },
    { name: 'Forks with knobs', line: 'Now springs can be chosen soft or hard for every road.' },
    { name: 'Works forks', line: 'A second valve opens on a hard landing. It can climb a sharp bump without throwing you over the bars.' },
  ] },
  brakes: { name: 'Brakes', steps: [
    { name: 'Grooved discs, hard pads', line: 'They go on working when they are hot.' },
    { name: 'Big discs, steel hoses', line: 'Bigger discs give the pads more leverage. Steel hoses do not swell when you pull hard.' },
  ] },
  body: { name: 'Body', steps: [
    { name: 'Mirrors and mudguards off', line: 'Off with the rack, the stand and the bell. An afternoon with one spanner.' },
    { name: 'Light panels and a paint job', line: 'Side panels and a seat that weigh nothing. It comes back in colours of your own.' },
    { name: 'Screen and hand guards', line: 'The wind goes round you now, and so do the brambles.' },
  ] },
  lamps: { name: 'Lamps', steps: [{ name: 'Brighter headlamp', line: 'A new bulb and a clean bowl. The owls have complained.' }] },
  guard: { name: 'Bash plate', steps: [{ name: 'Bash plate', line: 'A thick plate under the engine. Stones hit that instead.' }] },
};
/** An engine with a saddle over it, by what it is: a two-stroke has no cams, an old one has no chip, and a race engine has little left to find */
const MILL: Record<'twostroke' | NonNullable<ReturnType<typeof lineOf>['mill']>, NonNullable<(typeof MAINS)['engine']>> = {
  twostroke: { name: 'Engine', steps: [
    { name: 'Fat pipe and new jets', line: 'The pipe is shaped to push fresh fuel back into the cylinder before it gets away. New jets give it more.' },
    { name: 'Ported cylinder, big carburettor', line: 'The holes in the cylinder wall are cut higher and wider, with a new piston to match. It wakes up late, and all at once.' },
    { name: 'Works cylinder and head', line: 'A cylinder from the race shop and a head that squeezes harder. More pull at the very top.' },
  ] },
  carbs: { name: 'Engine', steps: [
    { name: 'Pipe, filter and jets', line: 'A freer air filter and pipe let more air through. Bigger jets add the fuel to match.' },
    { name: 'Hot cams, more carburettor', line: 'The cams hold the valves open longer, and a wider carburettor keeps up. It comes alive higher up the dial.' },
    { name: 'Big pistons and a flowed head', line: 'Wider cylinders, bigger pistons and a head cut to flow more air. More pull, most of it at high revs.' },
  ] },
  racer: { name: 'Race engine', steps: [
    { name: 'Fresh pipe, set up on the rollers', line: 'It was built to race, so there is little left to find. A new pipe and a day of small changes find some of it.' },
    { name: 'New rings, smoothed inlets', line: 'A week of evenings with a very small file. The air goes in a little more easily.' },
    { name: 'Factory rebuild', line: 'Every part is measured, and only the best go back in. That was the last of it.' },
  ] },
};
/** nobody bolts a cage or an axle with plates in it onto a motorbike */
const INDOORS: ReadonlySet<GroupId> = new Set(['diffs', 'cage', 'harness', 'extinguisher']);
export const fits = (id: PrivateCar, g: GroupId): boolean => !(saddled(id) && INDOORS.has(g));
/** a group of parts, in the words that fit this car */
export function groupOf(id: PrivateCar, g: GroupId): Group {
  const all = GROUP[g], { mill, twoStroke } = lineOf(id), seat = id === 'daft' && VAN[g] || (g === 'engine' ? mill ? MILL[mill] : twoStroke && MILL.twostroke : saddled(id) && SADDLE[g]);
  if (seat) return { ...all, name: seat.name, steps: all.steps.map((s, i) => ({ ...s, ...seat.steps[i] })) };
  if (g === 'lamps') {
    if (isTruck(id)) return { ...all, steps: [{ ...all.steps[0]!, name: 'Work lamps', line: 'For loading in the dark, and for the long way home.' }] };
    const spots = CAR_SPEC[id].cross ? 0 : lineOf(id).spots;
    return spots === undefined ? all : { ...all, steps: [{ ...all.steps[0]!, ...(!spots && lineOf(id).years[0] >= 2010 ? MODULES : SPOTS[spots]) }] };
  }
  const car = lineOf(id), body = g === 'body', last = body && car.last;
  const own = g === 'gearbox' && car.longer ? LONG : (CAR_SPEC[id].electric ? MAINS : car.diesel ? OIL : id === 'baram' ? FRONT : null)?.[g];
  if (!own && !last && !(body && car.doorless)) return all;
  return { ...all, name: own?.name ?? all.name, steps: all.steps.map((s, i) => {
    if (body && !i && (car.doorless || id === 'moonster' || id === 'turnip')) return { ...s, ...STRIP };
    if (body && car.doorless && i === 1) return { ...s, line: 'Light panels in place of the old ones. Stripes and a number, in colours of your own.' };
    if (last && i === all.steps.length - 1) return { ...s, name: last[0], line: last[1] };
    return { ...s, ...own?.steps[i], ...(isTruck(id) && g === 'engine' && i === 1 && BIGGER) };
  }) };
}

export const steps = (g: GroupId): number => GROUP[g].steps.length;
const tidy = (x: number) => (x < 200 ? Math.round(x / 5) * 5 : x < 2000 ? Math.round(x / 10) * 10 : Math.round(x / 50) * 50);
export const partPrice = (id: PrivateCar, g: GroupId, step: number): number => { const { flat, steps } = groupOf(id, g); return Math.max(5, tidy(steps[step - 1]!.price * (flat ? 1 : lineOf(id).dear))); };
/** what somebody gives for it, second-hand */
export const partWorth = (id: PrivateCar, g: GroupId, step: number): number => tidy(partPrice(id, g, step) * 0.5);
export const allParts = (id: PrivateCar, parts: Parts): number => GROUPS.reduce((sum, g) => { for (let s = 1; s <= (parts[g] ?? 0); s++) sum += partWorth(id, g, s); return sum; }, 0);
/** everything there is */
export const FULL: Parts = Object.fromEntries(GROUPS.map(g => [g, steps(g)]));
export const share = (parts: Parts, g: GroupId, id?: PrivateCar): number => {
  const n = parts[g] ?? 0, { kw = 0, tuned } = id && g === 'engine' ? lineOf(id) : {};
  return !n ? 0 : tuned ? (tuned[n - 1]! - kw) / (tuned[2] - kw) : GROUP[g].steps[n - 1]!.share;
};
/** how far the car is on its way from the dealer's weight (0) to that of the machine (1) */
export const lightness = (parts: Parts, id?: PrivateCar): number => Math.min(1, GROUPS.reduce((sum, g) => sum + (id ? groupOf(id, g) : GROUP[g]).steps.slice(0, parts[g] ?? 0).reduce((n, s) => n + (s.light ?? 0), 0), 0) / 100);

/** what can be seen of it from outside */
export interface Look { /** it has become another one: its shape, in the colours it has */ as?: 'dafter'; /** what it has not got, by the beginning of its name in the model */ bare: string[]; /** no number, no sponsors, one colour: a car like any other */ plain: boolean }
export function lookOf(id: PrivateCar, { engine = 0, body = 0, lamps, guard, cage }: Parts): Look {
  const { pod, lettered } = lineOf(id); // 'drive': its big lamps are dark. Every car has head lamps and tail lamps
  return { ...(id === 'daft' && body > 2 && { as: 'dafter' as const }), plain: body < 2 && !lettered, bare: [...(body > 2 || pod === 'wing' ? [] : ['wing']), ...(body > 1 ? [] : ['pins', 'roof_vent', 'vent']), ...(lamps ? [] : ['drive', ...(pod ? [pod] : [])]), ...(guard ? [] : ['flap', 'guard']), ...(cage ? [] : ['cage']), ...(id !== 'daft' ? [] : [...(engine > 2 ? [] : ['twin']), ...(body ? ['lift'] : [])])] };
}
