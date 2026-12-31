/** Optional work alongside the twelve works kits. A socket holds one part. The old part goes in the deal,
 * never in a second, invisible bill. Prices before the maker's multiplier. Weights in kg, net of what came off. */
import type { Parts } from './parts.ts';
import { CAR_SPEC, type Fit } from '../../contracts.ts';
import { lineOf, saddled, type PrivateCar } from './cars.ts';

export const SHELVES = {
  engine: 'Engine', charger: 'Forced induction', control: 'Boost control', charge: 'Charge cooling', air: 'Breathing', pipe: 'Exhaust & oil', fuel: 'Fuel & maps',
  gearbox: 'Gearbox', drive: 'Driven wheels', diffs: 'Differentials', suspension: 'Suspension', brakes: 'Brakes', body: 'Body & air', tyres: 'Tyres & wheels',
  guard: 'Safety & lamps', systems: 'Driver aids', setup: 'Set-up',
};
export type Rack = keyof typeof SHELVES;
export type Drawing = 'piston' | 'turbo' | 'pair' | 'blower' | 'impeller' | 'gate' | 'cooler' | 'cam' | 'pipe' | 'spark' | 'gears' | 'plates' | 'axle' | 'damper' | 'disc' | 'wing' | 'tyre' | 'cage' | 'lamp' | 'motor';
type Need = 'boost' | 'turbo' | 'map';
function part<K extends string>(rack: Rack, socket: K, name: string, price: number, kg: number, drawing: Drawing, line: string, needs?: Need) {
  return { rack, socket, name, price, kg, drawing, line, needs };
}

export const EXTRA = {
  forged: part('engine', 'forged', 'Forged pistons & rods', 1650, 1, 'piston', 'A piston takes the blow. Its rod passes it to the crank. Stronger ones stand more boost. No quicker on the first mile, much the same on the hundredth.'),
  crank: part('engine', 'crank', 'Steel crankshaft', 1490, 3, 'piston', 'The shaft turns the thrust of the pistons into a twist. A stout one stands hard use. A little slower to pick up.'),
  bore: part('engine', 'bore', 'Bigger bore', 1950, -1, 'piston', 'Wider cylinders with pistons to match. A bigger gulp on every stroke pulls harder all the way up. Less metal between them to carry off the heat.'),
  balance: part('engine', 'balance', 'Balance & rev limit', 650, -1, 'piston', 'Match the weights and true the crank. Another few hundred turns before the cut, handy just short of a bend. Mind the valve springs.'),
  pack: part('engine', 'pack', 'High-current cells', 2200, 24, 'motor', 'Cells that give up more current when asked. More pull from rest, a heavier battery to take round the next corner.'),
  regen: part('engine', 'regen', 'Stronger recovery', 560, 2, 'motor', 'Let the wheels turn the motors to charge the cells. Lift off and it slows quite sharply. A light foot helps on ice.'),
  cold: part('engine', 'cold', 'Liquid-cooled inverters', 1100, 8, 'cooler', 'The boxes that feed the motors get a water jacket. It lets them carry more current at speed. There is a pump to carry too.'),
  small: part('charger', 'charger', 'Small turbo', 1250, 11, 'turbo', 'Exhaust gas spins a wheel. A second wheel on its shaft packs air into the engine. These small wheels pick up early but run out of breath at the top.'),
  big: part('charger', 'charger', 'Big turbo', 2380, 19, 'turbo', 'A big turbine needs a good rush of exhaust. Little happens down low. Then quite a lot happens, sometimes halfway round a bend.'),
  scroll: part('charger', 'charger', 'Twin-scroll turbo', 2240, 15, 'turbo', 'Two passages keep the exhaust pulses apart right up to one wheel. A clean shove in the middle. It needs its own divided manifold, included.'),
  parallel: part('charger', 'charger', 'Parallel twin turbos', 3980, 27, 'pair', 'The exhaust is shared between two turbines. Two smaller wheels come in together and pass plenty of air at speed. Twice the plumbing.'),
  sequential: part('charger', 'charger', 'Sequential turbos', 4950, 31, 'pair', 'One turbine gets the gas first. A valve brings the second in as the first fills up. Plenty of pull either side of a small pause.'),
  roots: part('charger', 'charger', 'Roots blower', 1740, 22, 'blower', 'The crank turns two lobed rotors. They carry air round the outside into the manifold. Pull at once, a whine and a fair bit of heat. The belt takes its share.'),
  screw: part('charger', 'charger', 'Twin-screw blower', 3350, 21, 'blower', 'Two screws trap air and squeeze it as it travels along them. Pull from low down with less heat than the Roots. Still costs power to turn.'),
  centrifugal: part('charger', 'charger', 'Centrifugal blower', 2080, 15, 'impeller', 'A belt spins a little wheel very fast. It flings air outwards. Very little boost at low speed, a rising scream as the needle comes round.'),
  compound: part('charger', 'charger', 'Blower & turbo', 5800, 38, 'blower', 'A belt drives a blower until the exhaust can turn a big turbo. Then a bypass opens and the belt gets a rest. Quick off the mark. Heavy and hot.'),
  electric: part('charger', 'charger', 'Electric compressor', 2170, 16, 'impeller', 'A small battery spins the wheel before the exhaust has done a thing. Smart away from a hairpin. The motor runs short of puff at high speed.'),
  gate: part('control', 'gate', 'External wastegate', 395, 2, 'gate', 'A valve sends spare exhaust round the turbine to limit boost. A larger one holds the pressure steadier up the straight. A little more pipe.', 'turbo'),
  valve: part('control', 'valve', 'Blow-off valve', 190, 1, 'gate', 'Lift off and the throttle shuts. This valve lets trapped air out with a sneeze. The wheel keeps spinning instead of beating the air back and forth.', 'turbo'),
  controller: part('control', 'controller', 'Boost controller', 480, 1, 'gate', 'Tells the wastegate when to open. Choose less for loose ground or more for a long climb in Set-up. High pressure is hard on the pistons.', 'turbo'),
  anti: part('control', 'anti', 'Anti-lag', 950, 3, 'turbo', 'Late sparks keep hot gas going through the turbine when you lift. Less waiting on the way out. Hard on the exhaust. The bangs are included.', 'turbo'),
  air: part('charge', 'cooler', 'Air intercooler', 350, 5, 'cooler', 'Squeezing air heats it. A little radiator in the breeze cools it so more fits in each cylinder. Adds a length of pipe to fill.', 'boost'),
  large: part('charge', 'cooler', 'Large intercooler', 850, 10, 'cooler', 'A broad cooler keeps the pull coming on long straights. More pipe to fill after a lift. Less air left to cool the engine.', 'boost'),
  water: part('charge', 'cooler', 'Water intercooler', 1750, 16, 'cooler', 'Water carries heat from a small cooler by the engine to a second one in the nose. Short pipes give a quick answer. Water is heavy.', 'boost'),
  mist: part('charge', 'mist', 'Water injection', 780, 7, 'cooler', 'A mist in the inlet takes heat out as it dries. The engine holds its power under boost. A pump and a tank come along for the ride.', 'boost'),
  intake: part('air', 'intake', 'Cold air intake', 180, 1, 'pipe', 'Draw air from outside, away from the hot block. Denser air gives a little more pull. A low intake dislikes a ford.'),
  throttles: part('air', 'throttles', 'Individual throttles', 1350, 2, 'cam', 'A butterfly valve at each inlet. Less air between your foot and the cylinders, so a dab of pedal counts. Easy to overdo on ice.'),
  ports: part('air', 'ports', 'Flowed head', 980, -1, 'cam', 'Open out the narrow turns behind the valves. More air gets through at speed. A little less hurry in it at low revs.'),
  cams: part('air', 'cams', 'Long-duration cams', 740, 0, 'cam', 'The lobes hold the valves open longer. At speed the air keeps coming in. At a crawl some goes back out. Keep it singing.'),
  springs: part('air', 'springs', 'Valves & springs', 660, 1, 'cam', 'Light valves and stout springs shut on time at high speed. The cams have to push harder. Worth having with a raised limit.'),
  header: part('pipe', 'header', 'Tuned manifold', 660, -2, 'pipe', 'The lengths of pipe are chosen so one puff of gas helps draw the next out. Best in the middle of the dial. More noise through the floor.'),
  box: part('pipe', 'tail', 'Straight-through box', 280, -3, 'pipe', 'Gas takes a straight path through a sleeve of muffling wool. A little freer at the top. Quiet enough for the club.'),
  open: part('pipe', 'tail', 'No silencer', 150, -7, 'pipe', 'Just a pipe from the collector. Light and loud for very little gain. Where the scrutineer asks for a quiet exhaust, it stays at home.'),
  radiator: part('pipe', 'radiator', 'Deep radiator', 440, 5, 'cooler', 'More tubes to shed heat on a long climb. Helps a hard-used engine keep pulling. The extra water sits over the nose.'),
  oil: part('pipe', 'oil', 'Baffled sump & cooler', 690, 4, 'cooler', 'Little walls keep the oil by the pump in a long bend. Cooler oil and less wear. It still needs a plate underneath.'),
  pump: part('fuel', 'pump', 'High-flow pump', 260, 1, 'spark', 'Keeps fuel coming when the injectors stay open longer. Gives the engine an easier time under boost. No extra pull by itself.'),
  jets: part('fuel', 'jets', 'Large injectors', 480, 1, 'spark', 'Each nozzle can put in more fuel before the next stroke. Less strain with a hot map, and a little more pull under load.'),
  blend: part('fuel', 'blend', 'Alcohol fuel kit', 990, 5, 'spark', 'New lines and a map for a rich alcohol blend. Cools the charge and lets the spark come earlier. It takes more fuel, so mind the pump.'),
  road: part('fuel', 'map', 'Road map', 240, 0, 'spark', 'The control box decides when to fire and how much to feed in. A gentle first inch of pedal, easier on slippery ground. Little gain flat out.'),
  club: part('fuel', 'map', 'Club map', 495, 0, 'spark', 'Set the fuel and spark on the rollers for a stronger middle. Less changing down. A little more heat to shift.'),
  works: part('fuel', 'map', 'Works map', 1450, 0, 'spark', 'Tune each part of the dial under load. Stronger at the top, where the injectors have least time to work. Bigger ones help.'),
  kev: part('fuel', 'map', 'Kev’s map', 350, 0, 'spark', 'Early sparks and a great deal of fuel. Goes very well for the price. Kev prefers to be paid in advance. Watch the temperature.'),
  switch: part('fuel', 'switch', 'Map switch', 160, 0, 'spark', 'Keep a softer setting beside the quick one. Choose in Set-up before a wet road. Less wheelspin costs some power.', 'map'),
  light: part('gearbox', 'light', 'Light flywheel', 450, -3, 'gears', 'Less weight spinning on the crank. The needle goes both ways quicker, but there is less stored up for the start.'),
  clutch: part('gearbox', 'clutch', 'Twin-plate clutch', 940, 2, 'plates', 'Two plates share the work of gripping the flywheel. They hold more twist and last longer. A worn one still needs mending.'),
  launch: part('gearbox', 'launch', 'Launch control', 580, 1, 'spark', 'Hold the pedal down before the start. The box holds the revs near the bite and feeds in drive as you leave. Hard on the clutch.'),
  flat: part('gearbox', 'flat', 'Flat shift', 630, 1, 'gears', 'A switch on the lever cuts the power just long enough for the next gear. Keep your foot in. A quick change wears the box.'),
  front: part('drive', 'drive', 'Front drive', 2650, -25, 'axle', 'Let the front wheels do the pulling. Point them where you want to go. Ask for too much and it runs wide.'),
  rear: part('drive', 'drive', 'Rear drive', 3100, -22, 'axle', 'Send the lot to the back wheels. The front ones are free to steer. More pedal can bring the tail round.'),
  four: part('drive', 'drive', 'Four-wheel drive', 6800, 72, 'axle', 'A centre differential feeds both axles. Four tyres to find a way out of the mud. More cogs to turn.'),
  shaft: part('drive', 'shaft', 'Light prop shaft', 950, -5, 'axle', 'A tube down the middle takes drive to the other end. A lighter one wastes less of the first shove spinning itself up.'),
  viscous: part('diffs', 'diff', 'Viscous coupling', 650, 3, 'plates', 'Oil between the discs drags the slow wheel along when the other spins. Gentle on the hands. Has to slip before it can help.'),
  plate: part('diffs', 'diff', 'Plated limited slip', 1190, 4, 'plates', 'A stack of plates grips harder as you feed in drive. Both tyres pull out of tight bends. Rather keen to go straight.'),
  helical: part('diffs', 'diff', 'Helical gears', 1550, 2, 'gears', 'Angled teeth push against the case under load. Smoothly favours the tyre with grip. Little help with one wheel in the air.'),
  active: part('diffs', 'diff', 'Active lock', 3400, 8, 'plates', 'A pump squeezes the plates as a wheel runs away. It lets go when you brake to let the car turn in. More weight over the axle.'),
  bars: part('suspension', 'bars', 'Adjustable bars', 360, 4, 'damper', 'A spring across each axle resists lean. Stiffen the rear in Set-up and the tail comes round more readily. On ruts it can lift a wheel.'),
  bush: part('suspension', 'bush', 'Firm bushes', 220, 0, 'damper', 'The little rubber joints in the arms give less. The nose answers sooner. More of each knock gets to the steering.'),
  camber: part('suspension', 'camber', 'Camber plates', 390, 1, 'tyre', 'Tip the tops of the front wheels in. More tread lies flat in a hard bend. The inside edges wear sooner.'),
  rack: part('suspension', 'rack', 'Quick rack', 780, 1, 'gears', 'Move the wheels further for the same turn of the hands. Easier to catch a slide. Small corrections need small hands.'),
  pads: part('brakes', 'pads', 'Competition pads', 180, 0, 'disc', 'The blocks that grip the disc. These bite harder and keep working when hot. They take more out of the discs.'),
  ducts: part('brakes', 'ducts', 'Cooling ducts', 140, 2, 'cooler', 'A scoop and a hose send clean air to the middle of each disc. More hard stops before the pedal goes soft. A little drag.'),
  bias: part('brakes', 'bias', 'Balance bar', 320, 1, 'disc', 'A threaded bar shares the pedal between two pumps. Move the bite to the back in Set-up to help it turn. Too far and the tail gets there first.'),
  seam: part('body', 'seam', 'Seam welding', 1600, 6, 'cage', 'Join the gaps between the factory spot welds. Less twist in the shell, less work for the body shop after a bump. Adds a few pounds.'),
  lip: part('body', 'lip', 'Front splitter', 380, 3, 'wing', 'A shelf under the nose keeps high pressure above it. The front tyres bite harder in fast turns. Costs a little down the straight.'),
  floor: part('body', 'floor', 'Shaped underfloor', 1490, 10, 'wing', 'A smooth throat under the car leads into a widening tunnel. Lower pressure underneath holds it down at speed. A low floor meets more stones.'),
  rims: part('tyres', 'rims', 'Forged rims', 1100, -8, 'tyre', 'Less metal to spin up or slow down. A little quicker off the line. Keep an eye on them near kerbs.'),
};
export type Extra = keyof typeof EXTRA;
export type Socket = typeof EXTRA[Extra]['socket'];
export type Kit = { [S in Socket]?: { [K in Extra]: typeof EXTRA[K]['socket'] extends S ? K : never }[Extra] };
export const EXTRAS = Object.keys(EXTRA) as Extra[];

/** what there is room for beside an engine with a saddle over it. The rest is made for something with a bonnet */
const PILLION: ReadonlySet<Extra> = new Set<Extra>(['small', 'centrifugal', 'electric', 'air', 'forged', 'pump', 'jets']);

export function offered(id: PrivateCar, x: Extra): boolean {
  const { rack } = EXTRA[x], electric = CAR_SPEC[id].electric;
  if (saddled(id)) return PILLION.has(x) && !lineOf(id).twoStroke && !(rack === 'fuel' && lineOf(id).mill === 'carbs'); // no injectors, and the fuel runs down by itself
  if (['pack', 'regen', 'cold'].includes(x)) return !!electric;
  if (electric) return !['engine', 'charger', 'control', 'charge', 'air', 'pipe', 'fuel', 'gearbox', 'drive'].includes(rack);
  if (lineOf(id).airCooled && x === 'radiator') return false;
  if ((id === 'ladybird' || id === 'biscuit' || id === 'brolly' || id === 'turnip') && ['parallel','sequential','compound'].includes(x)) return false;
  if ((id === 'knucklebone' || id === 'hedgefund') && x === 'seam') return false; // panels riveted to a frame
  if (id === 'cricket' && (x === 'seam' || x === 'light')) return false; // tube frame and a motorcycle crank
  if (id === 'moonster' && (rack === 'charger' && !['big','parallel','roots','screw'].includes(x) ||
    ['front','four','lip','floor','camber','seam','light','intake','throttles'].includes(x))) return false;
  if (lineOf(id).diesel && (rack === 'fuel' && !['pump', 'jets'].includes(x) || ['anti', 'valve', 'throttles', 'flat', 'launch', 'roots', 'screw', 'compound', 'centrifugal', 'parallel', 'sequential', 'balance'].includes(x))) return false;
  if (id === 'bull' && (rack === 'drive' || rack === 'fuel' || rack === 'body' || ['anti', 'flat', 'launch', 'throttles', 'cams', 'balance', 'valve'].includes(x) || rack === 'charger' && x !== 'small' && x !== 'scroll')) return false;
  if (lineOf(id).kg < 750 && (rack === 'drive' || rack === 'charger' && !['small', 'centrifugal'].includes(x))) return false;
  return true;
}
/** Nobody has a compressor for a bike on the shelf: every bracket and pipe is made for it. The belt-driven one costs half as much as a new Tabby, as real kits do */
const MADE = 2.5;
export const extraPrice = (id: PrivateCar, x: Extra): number => Math.max(10, 5 * Math.round(EXTRA[x].price * (saddled(id) && EXTRA[x].rack === 'charger' ? MADE : 1) * Math.sqrt(lineOf(id).dear) / 5));
export const trade = (id: PrivateCar, x: Extra): number => Math.round(extraPrice(id, x) * 0.4);
export const extraWorth = (id: PrivateCar, kit?: Kit): number => kit ? Object.values(kit).reduce((a, x) => a + trade(id, x), 0) : 0;

export const DIALS = {
  steps: ['Eight steps', 'Early', 'Off', 'Late', 'Seven brief lifts on the way up the dial. Switch it off for one long pull. The motors keep the same reduction.'],
  split: ['Motor split', 'Front', 'Normal', 'Rear', 'More at the back will turn it on the way out of a bend. More in front will pull it straight.'],
  boost: ['Boost', 'Low', 'Normal', 'High', 'A lower target gives the tyres a chance. High gives the pistons a harder time.'],
  map: ['Map switch', 'Wet', 'Full', 'Sharp', 'Wet softens the pull. Sharp gives more for the first part of the pedal.'],
  damping: ['Dampers', 'Soft', 'Middle', 'Firm', 'How quickly the springs settle. Too firm and a wheel skips over the next bump.'],
  bars: ['Roll balance', 'Front', 'Even', 'Rear', 'The stiffer end carries more of the lean. Its inside tyre lets go first.'],
  height: ['Ride height', 'Low', 'Normal', 'High', 'Lower for a quick change of direction. Higher to keep the floor off the rocks.'],
  bias: ['Brake balance', 'Rear', 'Middle', 'Front', 'Move the bite to the front for a steady stop. Rearward helps turn into a bend.'],
  wing: ['Downforce', 'Low', 'Middle', 'High', 'A steeper angle holds the tail down at speed. A shallow one lets it run.'],
} as const;
export type Dial = keyof typeof DIALS;
export type Knobs = Partial<Record<Dial, -1 | 1>>;
export interface Setting { fit: Fit; knobs: Knobs }
export interface Extras { kit?: Kit; knobs?: Knobs; notes?: Partial<Record<'A' | 'B', Setting>> }

export function readKit(id: PrivateCar, value: Record<string, unknown>): Kit {
  const kit: Kit = {};
  for (const x of EXTRAS) { const s = EXTRA[x].socket; if (value[s] === x && offered(id, x)) Object.assign(kit, { [s]: x }); }
  return kit;
}
export function readKnobs(value: Record<string, unknown>): Knobs {
  const out: Knobs = {};
  for (const x of Object.keys(DIALS) as Dial[]) if (value[x] === -1 || value[x] === 1) out[x] = value[x];
  return out;
}

export type Equipment = Extras & { parts: Parts; id?: PrivateCar };
export function adjustable({ id, parts, kit: k }: Equipment, key: Dial): boolean {
  switch (key) {
    case 'steps': case 'split': return id === 'dressrehearsal';
    case 'boost': return !!k?.controller;
    case 'map': return !!k?.switch && !!k.map;
    case 'bars': return !!k?.bars || parts.suspension === 3;
    case 'height': case 'damping': return (parts.suspension ?? 0) >= 2;
    case 'bias': return !!k?.bias || parts.brakes === 2;
    case 'wing': return parts.body === 3;
  }
}
export const dial = (m: Equipment, key: Dial) => adjustable(m,key) ? m.knobs?.[key] ?? 0 : 0;
