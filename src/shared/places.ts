/** What menus, sound and garage have to know about the places that came after the first five. One block each. */
import { Surface, type FIRST, type LookId, type PlaceId, type SurfaceId, type TyreId } from '../contracts.ts';

export type LaterPlace = Exclude<PlaceId, (typeof FIRST)[number]>;
/** which weather symbol a look gets */
export type WeatherIcon = 'mist' | 'rain' | 'sun' | 'lowsun' | 'cloudsun' | 'snow' | 'night';
export interface PlaceFacts {
  /** short words, for somebody who is just learning to read */ name: string; country: string; line: string; cup: string;
  looks: Partial<Record<LookId, [name: string, icon: WeatherIcon]>>;
  surface: SurfaceId; /** the maps start at zero; the place lies this many metres above the sea */ above: number;
  /** what the team fits, stiff (1) or soft (-1) springs, long (1) or short (-1) gears; checked against the clock by test/sim/setup.test.ts */ tyres: TyreId; springs: -1 | 1; gears: -1 | 1;
  /** what the hills send back of a horn: seconds, strength, and how dull it has become on the way */ echo: [delay: number, strength: number, tone: number];
  /** how much wood there is to swallow the sound, 0..1 */ woods: number;
  /** how wide (to each side) the crowns of trees below 16 m are, as a share of their height: cameras keep out of them */ crowns?: number;
  /** one long lap at full speed: after a big crash one is back on the road at once and already rolling, and a rival has a head start of so many metres */ lap?: { roll: number; ahead: number; /** the share of its speed a car loses in every second it scrapes along a wall, besides what the knock has cost */ scrape: number; /** gold, silver, bronze: a round figure somebody has thought of, not one that the computer has driven */ medals: [number, number, number]; /** the hidden one, with real cars: a hundred miles an hour from the line to the line */ platinum: number; /** the same road under an evening sky, with the same times */ dusk?: LookId };
  /** the background of another place, as long as there is no assets/audio/<id>.mp3 */ bed?: string;
  /** a second sound, as loud as the place's Extra says from moment to moment (`loud`): assets/audio/<clip>.mp3 or one of the common ones ('rain' slowed down is steam); how fast it runs when faint and when loudest; how dull, as a low-pass in Hz */
  heard?: { clip: string; rate?: [number, number]; tone?: number };
}
export const FACTS: Record<LaterPlace, PlaceFacts> = {
  noel: {
    name: "Santa's Wood", country: 'Christmas night', line: 'Fairy lights in the trees, deep snow, and somebody with a red nose.', cup: 'Santa Cup',
    looks: { noel_eve: ['Christmas Eve', 'snow'], noel_night: ['Northern lights', 'night'] },
    surface: Surface.Snow, above: 240, tyres: 'snow', springs: -1, gears: -1, echo: [0.42, 0.14, 1100], woods: 0.6, heard: { clip: 'noel-bells', rate: [0.96, 1] },
  },
  sakura: {
    name: 'Hanamori', country: 'Japanese spring', line: 'A narrow mountain road under cherry trees. Hairpins and petals in the air.', cup: 'Cherry Cup',
    looks: { sakura_morning: ['Spring morning', 'cloudsun'], sakura_lantern: ['Lantern light', 'night'] },
    surface: Surface.Tarmac, above: 620, tyres: 'road', springs: 1, gears: -1, echo: [0.5, 0.2, 1700], woods: 0.6, crowns: 0.6, heard: { clip: 'sakura-bell' },
  },
  savanna: {
    name: 'Tembo Plains', country: 'African safari', line: 'Golden grass, big animals and bigger dust. Flat out over the plain.', cup: 'Lion Cup',
    looks: { savanna_gold: ['Golden morning', 'lowsun'], savanna_storm: ['Storm coming', 'cloudsun'] },
    surface: Surface.Dirt, above: 1520, tyres: 'gravel', springs: -1, gears: 1, echo: [0.9, 0.04, 1000], woods: 0.1,
  },
  coast: {
    name: 'Carrick Head', country: 'Atlantic coast', line: 'A bumpy lane high above the sea. Cliffs, sheep and a lighthouse.', cup: 'Sea Cup',
    looks: { coast_sun: ['Sun and wind', 'sun'], coast_gale: ['Gale', 'rain'] },
    surface: Surface.Tarmac, above: 40, tyres: 'road', springs: 1, gears: 1, echo: [0.6, 0.12, 1500], woods: 0.15, heard: { clip: 'coast-surf' },
  },
  lava: {
    name: 'Eldvik', country: 'Land of fire', line: 'Black sand, steam, and glowing lava beside the road.', cup: 'Lava Cup',
    looks: { lava_dusk: ['Fire at dusk', 'lowsun'], lava_ash: ['Ash and steam', 'mist'] },
    surface: Surface.Dirt, above: 90, tyres: 'gravel', springs: -1, gears: 1, echo: [0.7, 0.16, 1600], woods: 0.1, heard: { clip: 'rain', rate: [0.62, 0.92], tone: 5200 },
  },
  outback: {
    name: 'Thirsty Downs', country: 'Australian outback', line: 'Red dust, bouncing kangaroos, and crocodiles that yawn.', cup: 'Kangaroo Cup',
    looks: { outback_low: ['Last sun', 'lowsun'], outback_dust: ['Dust storm', 'mist'] },
    surface: Surface.Dirt, above: 310, tyres: 'gravel', springs: -1, gears: 1, echo: [1.1, 0.03, 900], woods: 0.05, heard: { clip: 'outback-boomerang', rate: [0.9, 1.12] },
  },
  island: {
    name: 'Tarrick Island', country: 'One big lap', line: 'Once round the island, flat out between stone walls.', cup: 'Island Cup',
    looks: { island_day: ['Clear day', 'sun'], island_gold: ['Golden evening', 'lowsun'] },
    surface: Surface.Tarmac, above: 0, tyres: 'road', springs: 1, gears: 1, echo: [0.8, 0.10, 1500], woods: 0.25, bed: 'coast', heard: { clip: 'coast-surf' }, lap: { roll: 25, ahead: 170, scrape: 0.14, medals: [610, 755, 1800], platinum: 540, dusk: 'island_gold' },
  },
  soggy: {
    name: 'Soggy Bottom', country: 'Rallycross', line: 'A muddy bowl with people all round. Mind the ducks.', cup: 'Soggy Cup',
    looks: { soggy_day: ['Sun and mud', 'cloudsun'] },
    surface: Surface.Tarmac, above: 40, tyres: 'gravel', springs: 1, gears: -1, echo: [0.3, 0.06, 1200], woods: 0.2, bed: 'glen',
  },
  moose: {
    name: 'Moose Loop', country: 'Rallycross', line: 'The fastest one. Big jump, long bend, and a moose who looks on.', cup: 'Moose Cup',
    looks: { moose_sun: ['Evening sun', 'lowsun'] },
    surface: Surface.Tarmac, above: 110, tyres: 'gravel', springs: 1, gears: 1, echo: [0.5, 0.08, 1100], woods: 0.6, bed: 'jarvi',
  },
  croc: {
    name: 'Croc Pit', country: 'Rallycross', line: 'Red dust and a wooden bridge. Who is yawning down there?', cup: 'Croc Cup',
    looks: { croc_noon: ['Hot and dusty', 'sun'] },
    surface: Surface.Tarmac, above: 290, tyres: 'gravel', springs: 1, gears: -1, echo: [0.35, 0.16, 1500], woods: 0.05, bed: 'outback',
  },
  turnip: {
    name: 'Turnip Market', country: 'Rallycross', line: 'Round and round the market. Petals, lanterns and one big turnip.', cup: 'Turnip Cup',
    looks: { turnip_spring: ['Cherry blossom', 'cloudsun'] },
    surface: Surface.Tarmac, above: 540, tyres: 'gravel', springs: 1, gears: -1, echo: [0.4, 0.14, 1700], woods: 0.4, crowns: 0.6, bed: 'sakura', heard: { clip: 'sakura-bell' },
  },
  globe: {
    name: 'Snow Globe', country: 'Rallycross', line: 'Round the biggest tree of all, and right through a workshop.', cup: 'Snow Cup',
    looks: { globe_night: ['Snowy night', 'snow'] },
    surface: Surface.Snow, above: 260, tyres: 'snow', springs: -1, gears: -1, echo: [0.4, 0.08, 1000], woods: 0.6, bed: 'noel', heard: { clip: 'noel-bells', rate: [0.96, 1] },
  },
  kettle: {
    name: 'The Kettle', country: 'Rallycross', line: 'Round a hole full of fire. The joker crosses the road, so look out!', cup: 'Kettle Cup',
    looks: { kettle_dusk: ['Nearly dark', 'lowsun'] },
    surface: Surface.Tarmac, above: 130, tyres: 'gravel', springs: 1, gears: -1, echo: [0.5, 0.18, 1600], woods: 0.05, bed: 'lava', heard: { clip: 'rain', rate: [0.62, 0.92], tone: 5200 },
  },
  // ---- the eight stages of Dust Run (src/shared/dust.ts)
  chateau: {
    name: 'The Château', country: 'Dust Run', line: 'Early morning, and thousands of people. Off we go!', cup: 'Dust Run',
    looks: { chateau_frost: ['Frosty morning', 'cloudsun'] },
    surface: Surface.Gravel, above: 90, tyres: 'gravel', springs: -1, gears: 1, echo: [0.35, 0.06, 1200], woods: 0.4, bed: 'glen',
  },
  pass: {
    name: 'The Pass', country: 'Dust Run', line: 'Up to the snow, and down the other side.', cup: 'Dust Run',
    looks: { pass_dusk: ['Last sun', 'lowsun'] },
    surface: Surface.Tarmac, above: 1200, tyres: 'road', springs: 1, gears: 1, echo: [0.8, 0.22, 1700], woods: 0.3, bed: 'col',
  },
  ferry: {
    name: 'The Night Ferry', country: 'Dust Run', line: 'Down to the harbour. The ship is waiting!', cup: 'Dust Run',
    looks: { ferry_night: ['Night', 'night'] },
    surface: Surface.Tarmac, above: 0, tyres: 'road', springs: 1, gears: 1, echo: [0.4, 0.16, 1500], woods: 0.2, bed: 'coast',
  },
  gorge: {
    name: 'The Gorge', country: 'Dust Run', line: 'Out of the ship, and into the red rock.', cup: 'Dust Run',
    looks: { gorge_morning: ['Morning', 'sun'] },
    surface: Surface.Dirt, above: 0, tyres: 'gravel', springs: -1, gears: 1, echo: [0.45, 0.30, 1600], woods: 0.05, bed: 'outback',
  },
  nose: {
    name: 'The Nosebleed', country: 'Hill climb', line: 'One road from the lake to the stars.', cup: 'Hill climb',
    looks: { nose_cloud: ['Above the cloud', 'cloudsun'] },
    surface: Surface.Gravel, above: 0, tyres: 'gravel', springs: 1, gears: -1, echo: [.84, .26, 1800], woods: .24, bed: 'col', heard: { clip: 'rain', rate: [.73, 1.09] },
  },
  strip: {
    name: 'Straight Face', country: 'Drag race', line: 'Two lanes, no bends, and somebody beside you.', cup: 'Drag race',
    looks: { strip_dusk: ['Lights on', 'lowsun'] },
    surface: Surface.Tarmac, above: 20, tyres: 'road', springs: 1, gears: 1, echo: [.62, .16, 1500], woods: .1, bed: 'glen',
  },
  medina: {
    name: 'The Mud City', country: 'Dust Run', line: 'Narrow streets, and then the great square.', cup: 'Dust Run',
    looks: { medina_gold: ['Golden evening', 'lowsun'] },
    surface: Surface.Dirt, above: 380, tyres: 'gravel', springs: -1, gears: -1, echo: [0.18, 0.18, 1700], woods: 0, bed: 'savanna',
  },
  dunes: {
    name: 'First Dunes', country: 'Dust Run', line: 'Follow the track, or find a better way.', cup: 'Dust Run',
    looks: { dunes_low: ['Afternoon', 'lowsun'] },
    surface: Surface.Dirt, above: 420, tyres: 'gravel', springs: -1, gears: 1, echo: [1.2, 0.02, 900], woods: 0, bed: 'outback',
  },
  salt: {
    name: 'The Big Nothing', country: 'Dust Run', line: 'White, flat, and nobody there. Or is there?', cup: 'Dust Run',
    looks: { salt_noon: ['White noon', 'sun'] },
    surface: Surface.Dirt, above: 380, tyres: 'gravel', springs: -1, gears: 1, echo: [1.4, 0.01, 800], woods: 0, bed: 'outback',
  },
  storm: {
    name: 'The Storm', country: 'Dust Run', line: 'You can hardly see. Follow the lamps!', cup: 'Dust Run',
    looks: { storm_dust: ['Sandstorm', 'mist'] },
    surface: Surface.Dirt, above: 400, tyres: 'gravel', springs: -1, gears: 1, echo: [0.6, 0.01, 700], woods: 0, bed: 'outback',
  },
};
export const factsOf = (p: PlaceId): PlaceFacts | undefined => FACTS[p as LaterPlace];
/** one entry for every place: the first five as given, the others from their facts */
export const everywhere = <T>(first: Record<(typeof FIRST)[number], T>, later: (f: PlaceFacts) => T): Record<PlaceId, T> =>
  ({ ...first, ...Object.fromEntries(Object.entries(FACTS).map(([id, f]) => [id, later(f)])) }) as Record<PlaceId, T>;
