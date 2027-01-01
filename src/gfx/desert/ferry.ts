import { fittings, type Point } from './fittings.ts';
import type { Shell } from './masonry.ts';

/** The ferry in the pass, in the harbour and at the start of the gorge. */
export function ferry(m: Shell, origin: Point, shape: 'deck' | 'lifeboat', width: number, height: number, length: number) {
  if (shape === 'lifeboat') {
    const { box, finish, steel } = fittings(m, origin);
    // Narrow to a keel, lift the ends and put the cover over a ridge pole.
    const section = (end: number, waist: number) => {
      const x = width * waist, y = (1-waist) * .78, z = length * end;
      return [origin(0,y,z),origin(-x*.5,y+.91,z),origin(-x*.5,y+1.10,z),
        origin(0,height-.29+y*.64,z),origin(x*.5,y+1.10,z),origin(x*.5,y+.91,z)];
    };
    const ribs = [section(-.5,.12),section(-.35,.86),section(0,1),section(.31,.89),section(.5,.14)];
    for (let i = 1; i < ribs.length; i++) {
      const a = ribs[i-1]!, b = ribs[i]!;
      for (let j = 0; j < 6; j++) {
        const k = (j+1)%6;
        if (j === 0 || j === 5) finish('paint',.35);
        else if (j === 2 || j === 3) finish('canvas',.87);
        else finish('rubber', .6);
        m.face([a[j]!,a[k]!,b[k]!,b[j]!]);
      }
    }
    finish('paint', .35);
    for (const r of [ribs[0]!, ribs[4]!]) for (let j = 1; j < 5; j++) m.face([r[0]!,r[j]!,r[j+1]!]);
    for (const z of [-1.79,1.79]) {
      box('enamel', .97, -width/2-.032,.2,z, .19,3.92,.16);
      box('enamel', .97, 0,2.15,z, width+.07,.15,.16);
      for (const s of [-1,1]) steel(.37, s*.79,1.66,z, .046,1,.05);
    }
    return;
  }
  // Work from the mouth of the ship at road level. These ribs and rubbing strips
  // sit against the two long solid walls. Nothing hangs down into the driving line.
  const at: Point = (x,y,z) => origin(x,y+height,z-length/2);
  const { box, steel } = fittings(m, at), side = width/2, mid = length/2;
  box('steel',.35, 0,-height/2,mid, width,height,length);
  for (const s of [-1,1]) {
    const x = side*s;
    box('enamel',.1, x,1.38,mid,.06,.34,length);
    box('rubber',.33, x,.46,mid,.17,.46,length);
    box('paint', .93, x*.80,.009,mid,.14,.014,length);
    box('paint', .35, x*.85,.009,mid,.18,.014,length);
    steel(.29, x*.92,5.40,mid,.14,.18,length);
    for (let b = 2; b < length; b+=6) {
      steel(.43, x-.055*s,2.8,b,.144,5.56,.19);
      steel(.74, x-.137*s,2.85,b,.065,5.5,.35);
      box('paint',.35, x-.18*s,1.18,b,.036,.88,.36);
      if (b%18 === 2) {
        steel(.08, x,1.21,b+2,.111,2.42,1.37);
        box('paint',.78, x-.055*s,1.16,b+2,.06,2.27,1.17);
        box('glass',.8, x-.10*s,1.77,b+2,.063,.45,.68);
        steel(.41, x-.118*s,1.08,b+1.67,.076,.055,.24);
        box('lamp', .86, x-.068*s,2.62,b+2,.18,.13,.73);
      }
    }
    // Fender belt at the waterline, white rails around the promenade deck.
    box('rubber', .43, s*12.22,.69,mid+.6,.37,.51,length-1.2);
    box('paint',.12, s*12.2,5.80,mid+.6,.08,.42,length-1.2);
    for (const y of [7.97,8.56]) box('enamel', .94, s*11.94,y,mid,.088,.09,length);
    for (let b = 0; b <= length; b+=4) box('enamel', .94, s*11.94,8.04,b,.12,1.12,.12);
    for (let b = 6; b < length; b+=11) box('rubber',.42, s*12.32,1.2,b,.41,4.85,.95);
    // Reinforced cheeks at the open end of the hull.
    steel(.22, s*8.94,2.82,0,5.24,4.66,.11);
    for (const y of [.5,5.15]) steel(.72, s*8.94,y,-.08,5.42,.18,.21);
    for (const x of [6.5,7.93,9.52,11.3]) steel(.61, s*x,2.82,-.09,.173,4.65,.19);
    for (const y of [1.46,2.08,2.7]) box('paint', .35, s*8.95,y,-.12,1.09,.29,.14);
  }
  for (let b = 2; b < length; b+=6) steel(.53, 0,5.43,b,width,.31,.22);
  for (const y of [7.97,8.56]) box('enamel', .98, 0,y,0,23.95,.09,.10);
  for (let a = -8; a <= 8; a+=4) box('enamel', .98, a,8.04,0,.12,1.12,.12);
}
