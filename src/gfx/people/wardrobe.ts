import { ARCH } from '../shed/crew.ts';
import { Cloth } from './cloth.ts';
import { clothes } from './omit.ts';
import { bind, bones, Panel, Piece } from './cut.ts';

type Finish = [number, number, number, Cloth];
const kid: Finish = [.029, .018, .014, Cloth.Hide], sole: Finish = [.012, .011, .014, Cloth.Rubber], welt: Finish = [.12, .055, .019, Cloth.Hide];
const brass: Finish = [.74, .39, .083, Cloth.Metal], wool: Finish = [.77, .704, .56, Cloth.Towelling], ink: Finish = [.018, .026, .039, Cloth.Cotton];
const denim: Finish = [.031, .061, .119, Cloth.Denim];
export interface Outfit {
  joints: Float32Array; dyes: Float32Array; chest: number; wrist: number;
  arch: number; build: number; ease: number; full: number[]; seated: number[];
}

/** Contiguous pieces go in one call. From the saddle the torso and upper arms stay behind the camera. */
function ranges(end: Piece, ...pieces: (Piece | undefined)[]) {
  const list = [Piece.Arms, end];
  for (const p of pieces) if (p !== undefined) {
    if (p === list.at(-1)) list[list.length-1]++;
    else list.push(p, p+1);
  }
  return list;
}
function outfit(index: Map<string, number>, cut: NonNullable<typeof clothes[string]>[number], passenger: boolean): Outfit {
  const gown = cut === 'gown', riding = cut === 'wax';
  const who = passenger ? 'crew_mate_' : 'crew_rider_', joints = new Float32Array(bones.length * 4);
  for (let i = 0; i < bones.length; i++) {
    let row = index.get(who + bones[i]);
    // Some boots turn on their own. The others turn about the end of the shin.
    if (row === undefined && bones[i] === 'scarf') row = joints[3];
    if (row === undefined && bones[i].startsWith('boot_')) row = -1 - joints[4 * i - 1];
    if (row === undefined) throw Error('Missing ' + who + bones[i]);
    joints.set(bind[i], 4 * i); joints[4 * i + 3] = row;
  }
  const dyes = new Float32Array(Panel.Count * 4);
  const robe: Finish = passenger ? [.407, .025, .021, Cloth.Towelling] : [.026, .154, .279, Cloth.Towelling];
  const wax: Finish = riding ? [.053, .075, .039, Cloth.Wax] : [.026, .039, .083, Cloth.Cotton];
  const cloth = gown ? robe : wax;
  const put = (panel: Panel, finish: Finish) => dyes.set(finish, 4 * panel);
  for (let panel = 0; panel < Panel.Count; panel++) put(panel, cloth);
  const pyjamas: Finish = [.734, .694, .61, Cloth.Silk];
  const trousers = gown ? pyjamas : riding ? denim : cloth;
  put(Panel.Trouser, trousers); put(Panel.Seat, trousers);
  put(Panel.Collar, wool); put(Panel.Bib, gown ? pyjamas : ink); put(Panel.ShirtEdge, pyjamas); put(Panel.Button, [.93, .91, .83, Cloth.Silk]); put(Panel.Neck, gown ? wool : ink); put(Panel.Facing, riding ? kid : wool);
  put(Panel.Belt, gown ? [robe[0] * .7, robe[1] * .7, robe[2] * .7, Cloth.Silk] : riding ? [.153, .064, .021, Cloth.Hide] : kid);
  put(Panel.Buckle, brass); put(Panel.Tape, [.034, .051, .025, Cloth.Wax]);
  put(Panel.Glove, kid); put(Panel.Palm, gown ? ink : welt);
  put(Panel.Boot, gown ? passenger ? [.92, .493, .033, Cloth.Towelling] : wool : kid);
  put(Panel.Sole, sole); put(Panel.Heel, gown ? sole : welt); put(Panel.Sock, gown ? wool : denim);
  put(Panel.Eye, sole); put(Panel.Beak, passenger ? [.85, .17, .019, Cloth.Rubber] : [.7, .211, .16, Cloth.Towelling]);
  const scarf = index.has(who + 'scarf');
  const base: Finish = passenger ? [.76, .67, .48, Cloth.Knit] : [.86, .43, .03, Cloth.Knit];
  put(Panel.Scarf, base); put(Panel.Tail, base); put(Panel.Knot, base);
  put(Panel.Stripe, passenger ? [.016, .089, .056, Cloth.Knit] : [.02, .042, .13, Cloth.Knit]);
  put(Panel.Thread, passenger ? [.77, .38, .048, Cloth.Knit] : [.89, .82, .62, Cloth.Knit]);
  const trim = gown ? Piece.Gown : riding ? Piece.Wax : undefined, shoe = gown ? passenger ? Piece.Duck : Piece.Rabbit : riding ? Piece.Riding : undefined;
  return { joints, dyes, chest: joints[3], wrist: joints[11], build: passenger ? -.075 : gown ? .063 : 0,
    arch: riding ? ARCH : 0, ease: gown ? .021 : .009, full: ranges(Piece.Wax, trim, shoe, scarf ? Piece.Scarf : undefined, scarf ? Piece.Tails : undefined), seated: ranges(Piece.Coat, shoe) };
}
export function dress(id: string, index: Map<string, number>) {
  return clothes[id]?.map((cut, i) => outfit(index, cut, i > 0)) ?? [];
}
