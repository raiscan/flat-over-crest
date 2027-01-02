import type { CoDriverId } from '../../contracts.ts';
import { onesie, type Paints } from './onesie.ts';
import { ARCH } from '../shed/crew.ts';
import { Cloth } from './cloth.ts';
import { clothes } from './omit.ts';
import { bind, bones, Panel, Piece, Suit } from './cut.ts';

type RGB = [number, number, number];
type Finish = [...RGB, Cloth];
const kid: Finish = [.029, .018, .014, Cloth.Hide], sole: Finish = [.012, .011, .014, Cloth.Rubber], welt: Finish = [.12, .055, .019, Cloth.Hide];
const brass: Finish = [.74, .39, .083, Cloth.Metal], wool: Finish = [.77, .704, .56, Cloth.Towelling], ink: Finish = [.018, .026, .039, Cloth.Cotton];
const denim: Finish = [.031, .061, .119, Cloth.Denim], linen: Finish = [.78, .748, .629, Cloth.Cotton], serge: Finish = [.026, .039, .083, Cloth.Cotton];
const red: Finish = [.52, .022, .017, Cloth.Cotton], yellow: Finish = [.83, .407, .021, Cloth.Nylon], chrome: Finish = [.45, .46, .47, Cloth.Metal];
const yellowWool: RGB = [.86, .43, .03], ecru: RGB = [.76, .67, .48], green: RGB = [.016, .089, .056], navy: RGB = [.02, .042, .13];
const scarfDyes = { gold: [yellowWool, navy, ecru], cream: [ecru, green, yellowWool], green: [green, ecru, yellowWool],
  navy: [navy, ecru, yellowWool], sand: [ecru, [.05, .081, .034] as RGB, yellowWool] };

export interface Outfit {
  joints: Float32Array; dyes: Float32Array; chest: number; wrist: number;
  arch: number; build: number; ease: number; suit: Suit; passenger: boolean; full: number[]; seated: number[];
  width?: number; screened?: boolean; sprint?: number[]; shins?: number[]; glints?: boolean; shortScarf?: boolean;
  holder?: { page: number; pieces: number[] };
}

/** Pieces next to one another share a draw call. From the saddle the torso and upper arms stay behind the camera. */
function ranges(...pieces: (Piece | false | undefined)[]) {
  const list: number[] = [];
  for (const p of pieces.filter((n): n is Piece => n !== false && n !== undefined).sort((a,b) => a-b)) {
    if (p === list.at(-1)) list[list.length-1]++;
    else list.push(p, p+1);
  }
  return list;
}
function outfit(index: Map<string, number>, who: string, suit: Suit, passenger: boolean, check?: keyof typeof scarfDyes): Outfit {
  const joints = new Float32Array(bones.length * 4);
  const long = index.get(passenger ? 'woolly' : 'silk');
  for (let i = 0; i < bones.length; i++) {
    let row = index.get(who + bones[i]);
    // A rider's hands turn with the forearms. In a car they roll separately round the wheel.
    if (row === undefined && (i === 12 || i === 13)) {
      joints.copyWithin(4 * i, i === 12 ? 8 : 28, i === 12 ? 12 : 32);
      continue;
    }
    // Some boots turn on their own. The others turn about the end of the shin.
    if (row === undefined && bones[i] === 'scarf') row = long ?? joints[3];
    if (row === undefined && bones[i].startsWith('boot_')) row = -1 - joints[4 * i - 1];
    if (row === undefined) throw Error('Missing ' + who + bones[i]);
    joints.set(bind[i], 4 * i); joints[4 * i + 3] = row;
  }
  const gown = suit === Suit.Gown, wax = suit === Suit.Wax, tweed = suit === Suit.Tweed, cook = suit === Suit.Chef;
  const cross = suit === Suit.Jersey, racing = suit === Suit.Leather, track = racing || cross, high = wax || cross;
  const dyes = new Float32Array(Panel.Count * 4);
  const robe: Finish = passenger ? [.407, .025, .021, Cloth.Towelling] : [.026, .154, .279, Cloth.Towelling];
  const oilskin: Finish = passenger ? [.52, .254, .022, Cloth.Wax] : [.053, .075, .039, Cloth.Wax];
  const checkCoat: Finish = passenger ? [.124, .137, .09, Cloth.Tweed] : [.179, .096, .041, Cloth.Tweed];
  const leather: Finish = [.024, .028, .037, Cloth.Hide], jersey: Finish = [.048, .201, .364, Cloth.Nylon];
  const cloth = gown ? robe : wax ? oilskin : tweed ? checkCoat : cook ? linen : racing ? leather : cross ? jersey : serge;
  const put = (panel: Panel, finish: Finish) => dyes.set(finish, 4 * panel);
  for (let panel = 0; panel < Panel.Count; panel++) put(panel, cloth);
  const pyjamas: Finish = [.734, .694, .61, Cloth.Silk];
  const trousers = gown ? pyjamas : wax ? denim : cook || tweed ? ink : cross ? serge : cloth;
  put(Panel.Trouser, trousers); put(Panel.Seat, gown ? robe : trousers);
  put(Panel.Collar, gown ? wool : cook ? red : linen); put(Panel.Bib, gown ? pyjamas : linen);
  put(Panel.ShirtEdge, pyjamas); put(Panel.Button, [.93, .91, .83, Cloth.Silk]);
  put(Panel.Neck, gown ? wool : ink); put(Panel.Facing, gown ? wool : wax || racing ? kid : tweed ? checkCoat : suit === Suit.Rally ? serge : linen);
  put(Panel.Belt, gown ? [robe[0] * .7, robe[1] * .7, robe[2] * .7, Cloth.Silk] : wax || tweed ? [.153, .064, .021, Cloth.Hide] : cook ? linen : kid);
  put(Panel.Buckle, cook ? kid : track ? chrome : brass); put(Panel.Tape, wax ? [.034, .051, .025, Cloth.Wax] : kid);
  put(Panel.Glove, kid); put(Panel.Palm, gown ? ink : welt);
  put(Panel.Boot, gown ? passenger ? [.92, .493, .033, Cloth.Towelling] : wool : tweed ? welt : kid);
  put(Panel.Sole, sole); put(Panel.Heel, gown ? sole : welt); put(Panel.Sock, gown ? wool : denim);
  put(Panel.Eye, sole); put(Panel.Beak, passenger ? [.85, .17, .019, Cloth.Rubber] : [.7, .211, .16, Cloth.Towelling]);
  put(Panel.Holder, kid);
  put(Panel.Tie, [.355, .014, .02, Cloth.Silk]); put(Panel.Pad, cross ? sole : leather); put(Panel.Armour, sole);
  put(Panel.Team, cross ? yellow : red); put(Panel.Piping, linen);
  if (check) {
    const [base, band, thread] = scarfDyes[check], knit: Finish = [...base, Cloth.Knit];
    put(Panel.Scarf, knit); put(Panel.Tail, knit); put(Panel.Knot, knit);
    put(Panel.Stripe, [...band, Cloth.Knit]); put(Panel.Thread, [...thread, Cloth.Knit]);
  }
  if (suit === Suit.Hide) {
    const coat: Finish = passenger ? [.17, .039, .064, Cloth.HidePile] : [.015, .207, .219, Cloth.HidePile];
    const skin: Finish = passenger ? [.926, .521, .365, Cloth.Skin] : [.986, .524, .247, Cloth.Skin];
    const shorts = passenger ? coat : ink;
    put(Panel.Trouser, shorts); put(Panel.Seat, shorts); put(Panel.Back, coat); put(Panel.Sleeve, coat); put(Panel.Edge, coat);
    put(Panel.Skin, skin); put(Panel.Glove, skin); put(Panel.Palm, skin); put(Panel.Neck, skin);
    put(Panel.Piping, [.76, .467, .191, Cloth.Knit]); put(Panel.Team, passenger ? [.755, .081, .095, Cloth.Hide] : [.046, .532, .462, Cloth.Hide]);
    put(Panel.Tape, [.122, .052, .019, Cloth.Hide]); put(Panel.Heel, welt);
    const run = [Piece.Coat, Piece.Hands, Piece.Runner];
    return { joints, dyes, chest: joints[3], wrist: joints[11], suit, passenger, build: passenger ? -.052 : .045, arch: 0, ease: .004,
      full: ranges(...run, Piece.Calf), seated: [], sprint: ranges(...run) };
  }
  if (suit === Suit.Animal) {
    const legs = [Piece.ShinL, Piece.ShinR];
    return { joints, dyes, chest: joints[3], wrist: joints[11], suit, passenger, build: .006, arch: 0, ease: .014,
      full: ranges(Piece.Coat, Piece.Upper, Piece.Arms, Piece.Legs, ...legs, Piece.Belly),
      seated: ranges(Piece.Arms, ...legs), shins: ranges(...legs) };
  }
  const trim = gown ? Piece.Gown : wax ? Piece.Wax : tweed ? Piece.Tweed : cook ? Piece.Chef : Piece.Rally;
  const feet = gown ? passenger ? Piece.Duck : Piece.Rabbit : high ? Piece.Riding : undefined;
  const legs = [Piece.Arms, Piece.Hands, Piece.Legs, Piece.ShinL, Piece.ShinR, Piece.Shoes, feet];
  return { joints, dyes, chest: joints[3], wrist: joints[11], suit, passenger, build: passenger ? -.075 : gown || cook ? .063 : racing ? -.038 : 0,
    arch: cross || wax && !passenger ? ARCH : 0, ease: gown ? .021 : racing ? .002 : cook || cross ? .014 : .009,
    full: ranges(...legs, Piece.Upper, Piece.Coat, trim, check && Piece.Scarf, long !== undefined ? Piece.LongTails : index.has(who + 'scarf') && Piece.Tails,
      track && Piece.Pads, racing && Piece.Hump, cross && Piece.Armour), seated: ranges(...legs) };
}
/** Two straps go over the shoulders, including over the jumper in an old car. The driver's upper
 * arms are beside the eye. Leave them in the picture even when the chest and head are out of sight. */
const belts = { overalls: Suit.Overall, pullover: Suit.Knit, plain: Suit.Plain, bright: Suit.Bright, day: Suit.Day, rally: Suit.Rally };
export function inCar(id: string, index: Map<string, number>, root: string, reader: boolean, width: number) {
  const team = clothes[id];
  if (!team || team[0] !== 'belt') throw Error('No seat for ' + id);
  const suit = belts[team[reader ? 2 : 1]], c = outfit(index, root, suit, reader);
  const knit = suit === Suit.Knit, day = suit === Suit.Day, plain = suit === Suit.Plain, period = knit || day || plain || suit === Suit.Overall;
  const body: Finish = knit ? [.261,.122,.052,Cloth.Knit] : plain ? reader ? [.62,.558,.42,Cloth.Cotton] : [.172,.25,.376,Cloth.Cotton] :
    day ? [.043,.091,.156,Cloth.Nylon] : suit === Suit.Overall ? [.023,.067,.097,Cloth.Cotton] : serge;
  const put = (panel: Panel, finish: Finish) => c.dyes.set(finish, panel * 4);
  for (const n of [Panel.Back, Panel.Sleeve, Panel.Facing, Panel.Edge, Panel.Belt]) put(n, body);
  for (const n of [Panel.Seat, Panel.Trouser]) put(n, day || knit ? denim : body);
  put(Panel.Neck, knit ? body : ink); put(Panel.Buckle, chrome); put(Panel.Clasp, red);
  put(Panel.Webbing, period ? [.075,.041,.026,Cloth.Nylon] : [.452,.016,.01,Cloth.Nylon]);
  put(Panel.Glove, period ? [.218,.087,.028,Cloth.Hide] : [.034,.036,.047,Cloth.Hide]);
  put(Panel.Palm, period ? kid : [.149,.156,.179,Cloth.Hide]);
  put(Panel.Driving, period ? [.238,.096,.028,Cloth.Hide] : [.034,.036,.047,Cloth.Cotton]);
  put(Panel.Finger, period ? [.183,.072,.02,Cloth.Hide] : [.016,.018,.024,Cloth.Hide]);
  put(Panel.Thumb, period ? [.223,.081,.022,Cloth.Hide] : [.023,.031,.041,Cloth.Cotton]);
  put(Panel.Wristband, period ? kid : [.009,.012,.019,Cloth.Hide]);
  const legs = [Piece.Arms, reader ? Piece.Hands : Piece.Wheel, Piece.Legs, Piece.ShinL, Piece.ShinR, Piece.Shoes, Piece.Upper];
  c.full = ranges(...legs, Piece.Coat, !knit && Piece.Rally, Piece.Harness);
  // Behind these seats only the helmets and a rim of cloth show. The Cricket's reader faces the camera.
  c.screened = id !== 'bull' && id !== 'knucklebone' && !(reader && id === 'cricket');
  c.seated = ranges(...legs); c.build = 0; c.width = width; c.ease = knit || day ? .009 : .003;
  return c;
}

const cut = { gown: Suit.Gown, wax: Suit.Wax, tweed: Suit.Tweed, chef: Suit.Chef, leather: Suit.Leather, jersey: Suit.Jersey, rally: Suit.Rally, hide: Suit.Hide, animal: Suit.Animal };
export function dress(id: string, index: Map<string, number>, mate: CoDriverId = 'rory', table: Paints = {}): Outfit[] {
  const team = clothes[id];
  if (!team || team[0] === 'belt') return [];
  if (team[0] === 'hatch') {
    // Only the neck and the tops of the shoulders show. Both duck with the head as the gun turns.
    const chest = index.get('crew_track')!;
    const joints = new Float32Array(bones.length * 4), dyes = new Float32Array(Panel.Count * 4);
    const [base, stripe, thread] = scarfDyes[team[2]];
    joints.set([0, .653, 0, chest]);
    dyes.set([...base, Cloth.Knit], Panel.Scarf*4); dyes.set([...stripe, Cloth.Knit], Panel.Stripe*4); dyes.set([...thread, Cloth.Knit], Panel.Thread*4);
    dyes.set([.076,.099,.093,Cloth.Wax], Panel.Facing*4);
    return [{ joints, dyes, chest, wrist: chest, suit: Suit.Wax, passenger: false, arch: 0, build: 0, ease: 0,
      full: ranges(Piece.Scarf, Piece.Hatch), seated: [] } satisfies Outfit];
  }
  const [a, b] = team[4] ?? ['rider', 'mate'];
  const pilot = outfit(index, 'crew_' + a + '_', cut[team[0]], false, team[2]);
  const reader = outfit(index, 'crew_' + b + '_', cut[team[1]], true, team[3]);
  if (id === 'piggyback') {
    onesie(reader.dyes, mate, table);
    reader.glints = mate === 'fabian';
    pilot.seated = ranges(Piece.Arms, Piece.Hands, Piece.ShinL, Piece.Shoes);
  }
  const page = index.get('notes');
  if (id === 'secondwind') pilot.shortScarf = reader.shortScarf = true;
  if (id === 'teaspoon') pilot.arch = ARCH; // pegs so far back that the toes would point at the road
  if (page !== undefined && a === 'rider' && id !== 'secondwind' && id !== 'longweekend' && id !== 'margherita')
    pilot.holder = { page, pieces: pilot.full.concat(Piece.Holder, Piece.Holder+1) };
  return [pilot, reader];
}

/** The carved feet and the new limbs must take the same colour, even if the replay has another reader. */
const exposed = [Panel.Neck, Panel.Skin, Panel.Glove, Panel.Palm];
export function skin(reader: Outfit, materials: Float32Array, slot: number) {
  if (slot < 0) return;
  for (const panel of exposed)
    for (let i = 0; i < 3; i++) reader.dyes[panel * 4 + i] = materials[slot * 8 + i];
}

/** Take the team colours from the same paint pots as the helmet. Each guest entering the start has their own. */
export function colours(crew: Outfit[], main: RGB, stripe: RGB, accent: RGB) {
  for (const c of crew) {
    const race = c.suit === Suit.Leather, jersey = c.suit === Suit.Jersey;
    if (!race && !jersey && !c.width && c.suit !== Suit.Rally) continue;
    const tint = (panel: Panel, rgb: RGB, amount: number, lift: number) => {
      for (let j = 0; j < 3; j++) c.dyes[4*panel+j] = rgb[j] * amount + lift;
    };
    const sleeve = c.passenger ? accent : main;
    tint(Panel.Team, sleeve, .78, .013); tint(Panel.Piping, stripe, .73, .075);
    if (c.width) {
      const vivid = c.suit === Suit.Bright, quilt = c.suit === Suit.Rally;
      if (vivid || quilt) {
        tint(Panel.Back, sleeve, vivid ? .51 : .085, .024);
        tint(Panel.Sleeve, sleeve, vivid ? .57 : .23, .041);
        tint(Panel.Facing, c.passenger ? stripe : accent, .68, .061); tint(Panel.Webbing, c.passenger ? main : accent, .79, .031);
        tint(Panel.Glove, sleeve, .45, .029); tint(Panel.Palm, stripe, .56, .126);
        const hide = vivid && stripe[0] + stripe[1] + stripe[2] > 1 ? accent : stripe;
        tint(Panel.Driving, hide, .43, .018); tint(Panel.Finger, hide, .28, .013); tint(Panel.Thumb, hide, .43, .018);
      } else if (c.suit === Suit.Day || c.suit === Suit.Knit) {
        for (const n of [Panel.Back, Panel.Sleeve, Panel.Edge, Panel.Facing, Panel.Belt]) tint(n, sleeve, .41, .044);
      }
    }
    if (race || jersey) {
      tint(Panel.Sleeve, sleeve, jersey ? .67 : .36, .023);
      tint(Panel.Back, sleeve, jersey ? .53 : .075, .021);
      tint(Panel.Edge, sleeve, jersey ? .53 : .075, .021);
      tint(Panel.Pad, main, .096, .022); tint(Panel.Palm, accent, .39, .024);
    }
  }
}
