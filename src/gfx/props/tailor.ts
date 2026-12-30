import type { Node, Part } from '../glb.ts';
import { bind, hill, Panel, Piece, sole, stride, unit, type Pattern } from '../people/cut.ts';
import { UPPER, THIGH } from '../shed/crew.ts';
import { measurements } from './pose.ts';
import { outside, outline } from './trim.ts';

// Each top has two cutting directions, across the back and down the sleeve.
export enum Wear { Field = 81, Shell = 83, Down = 85, Wool = 87, Vest = 89,
  Jeans = 97, Cuff, Shoe, Sole, Scarf, Pocket, Placket, Collar, Boot, Pull, Welt, Bag, Strap, Distant, DistantSleeve }
const { Field, Shell, Down, Wool, Vest } = Wear;
const { min, max, abs, sign } = Math;
export const coats = [Field, Down, Field, Shell, Shell, Down, Field, Shell, Down, Wool,
  Shell, Field, Shell, Down, Down, Wool, Vest, Vest, Field, Shell];

// The hands stay on the original wrists. Carry the circles of cloth down each limb
// with the shortest turn from vertical, shortening the arm between them, never across it.
function fitting(style: number) {
  const b = measurements(style), top = coats[style], broad = style === 2 || style === 8 || style === 15;
  const slight = b[4] < .175, child = style === 4 || style === 10 || style === 14;
  const size = slight ? .89 : broad ? 1.12 : 1, width = b[4]/.19, height = (b[5]-b[0])/.45;
  const padding = top === Down ? .109 : top === Wool ? .012 : .053;
  const length = top === Field ? .109 : top === Shell ? style === 7 || style === 12 ? .126 : .095 : top === Wool ? .062 : .10;
  const bones = [0,2,3,6,7,8,4,5,9,10,11];
  const move = bind.slice(0,11).map(([x,y,z], joint) => {
    if (!joint) return null;
    const side = x < 0 ? -1 : 1, leg = (joint-1)%5 >= 2;
    const i = 4 + ((joint-1)%5)*3 + (leg ? 3 : 0);
    const X = b[i]*side, Y = b[i+1], Z = b[i+2];
    if (joint === 5 || joint === 10) return { X, Y: 0, Z, x, y: sole, z, sx: size, xx: 1, xy: 0, xz: 0, zy: 0, zz: 1, dx: 0, dy: Y/.091, dz: 0 };
    const dx = b[i+3]*side-X, dy = b[i+4]-Y, dz = b[i+5]-Z, l = Math.hypot(dx,dy,dz);
    const span = !leg ? i === 4 ? UPPER : .582-UPPER : i === 13 ? THIGH : .826-THIGH;
    const u = dx/l, w = dz/l, d = 1-dy/l;
    return { X, Y, Z, x, y, z, sx: size * (leg ? 1 : 1.07+padding), xx: 1-u*u/d, xy: u, xz: -u*w/d, zy: w, zz: 1-w*w/d, dx: -dx/span, dy: -dy/span, dz: -dz/span };
  });
  function fit(out: Float32Array, i: number, x: number, y: number, z: number, joint: number, weight: number, panel: Panel, normal: boolean) {
    const m = move[joint];
    if (!m) {
      if (panel === Panel.Neck || panel === Panel.Scarf) {
        out[i] += weight*(normal ? x : x*(.57+.43*size));
        out[i+1] += weight*(normal ? y : b[0] + y*(b[2]-b[0])/.584);
        out[i+2] += weight*(normal ? z : b[6] + z*(.54+.46*size));
        return;
      }
      const seat = panel === Panel.Seat, h = normal ? .31 : y;
      // The driver's jacket stops at his belt. Let these skirts fall over the two moving thighs.
      const hang = seat ? 0 : unit((.261-h)/.201), skirt = hang*hang*(3-2*hang);
      const big = (broad ? .18 : child ? .075 : 0) * hill((h-.196)*5);
      const ease = (slight ? .057 : .098)*hill((h-.178)*8);
      const full = (seat ? .86 : 1+padding+ease) + big;
      const X = width*full + skirt*(.054 + (slight ? .056 : 0)), Z = size*full + skirt*(.107 + .243*min(1,abs(x)*6));
      const long = length*hang;
      out[i] += normal ? weight*x/X : weight*x*X;
      out[i+1] += normal ? weight*y/height : weight*(b[0] + h*height*(seat ? .76 : 1) - long);
      out[i+2] += normal ? weight*z/Z : weight*(b[1] + (b[6]-b[1])*(h/.45) + z*Z);
      return;
    }
    let radius = m.sx, tuck = 0;
    if (!normal) {
      if (panel === Panel.Trouser) {
        const lap = unit((y+.21)*6.6);
        radius *= 1 - .193*lap - (boots ? .33*unit((-y-.443)*9) : 0);
        tuck = -.022*sign(m.x)*lap;
      } else if (panel === Panel.Boot && (joint === 4 || joint === 9)) radius *= 1.118;
      else if (panel === Panel.Sleeve || panel === Panel.Facing) {
        const cuff = unit((-y-.094)*23.5);
        radius *= 1-.145*cuff;
        y -= .008*cuff;
      }
    }
    const a = normal ? x : (x-m.x)*radius, c = normal ? z : (z-m.z)*radius;
    const d = normal ? y/Math.hypot(m.dx,m.dy,m.dz) : y-m.y;
    out[i] += weight*((normal ? 0 : m.X) + m.xx*a + m.dx*d + m.xz*c + tuck);
    out[i+1] += weight*((normal ? 0 : m.Y) + m.xy*a + m.dy*d + m.zy*c);
    out[i+2] += weight*((normal ? 0 : m.Z) + m.xz*a + m.dz*d + m.zz*c);
  }
  const pack = style === 6 || style === 7 || style === 11 || style === 13 || style === 18 || style === 19;
  const scarf = style === 1 || style === 5 || style === 9 || style === 10 || style === 15 || style === 19;
  const boots = style === 1 || style === 2 || style === 4 || style === 5 || style === 10 || style === 12 || style === 17;
  return (cut: Pattern, extra = false, far = false): Part => {
    const { vertices: v, starts, index } = cut, bytes = new Int8Array(v.buffer, v.byteOffset, v.byteLength), f = new Float32Array(v.buffer, v.byteOffset, v.length/4);
    const from: number[] = [], at = new Int32Array(v.length/stride), ix: number[] = [];
    function add(start: Piece, end: Piece, only?: Panel) {
      for (let k = starts[start]; k < starts[end]; k += 3) {
        const panel = v[index[k]*stride+31];
        if (only !== undefined && panel !== only || !extra && (panel === Panel.Belt || panel === Panel.Neck || panel === Panel.Facing || panel === Panel.Sock)) continue;
        if (!extra && !far) {
          const p = index[k]*8, q = index[k+1]*8, r = index[k+2]*8;
          const low = min(f[p+5],f[q+5],f[r+5]);
          if (panel === Panel.Tape && top === Field && low > .23 || panel === Panel.Sleeve && low > .563) continue;
          if (panel === Panel.Seat && low > -.025 || panel === Panel.Trouser && max(f[p+5],f[q+5],f[r+5]) < .04) continue;
          if (start === Piece.Wax && !(panel === Panel.Tape || panel === Panel.Pocket && (low < .13 || low > .23))) continue;
        }
        for (let j = k; j < k+3; j++) {
          const n = index[j];
          if (!at[n]) at[n] = from.push(n);
          ix.push(at[n]-1);
        }
      }
    }
    if (far) add(Piece.Coat, Piece.Hands);
    else if (extra) {
      add(Piece.Arms, Piece.Legs);
      if (pack) add(Piece.Harness, Piece.Coat);
      if (boots) add(Piece.Riding, Piece.Scarf);
      if (!scarf) add(Piece.Coat, Piece.Upper);
      else add(Piece.Tails, Piece.Gown);
      if (top !== Wool && top !== Field) add(Piece.Wax, Piece.Riding);
      if (top === Shell || top === Down) add(Piece.Runner, Piece.Calf);
    } else {
      add(Piece.Coat, Piece.Hands);
      if (top === Field) add(Piece.Wax, Piece.Riding);
      else if (top !== Wool) add(Piece.Wax, Piece.Riding, Panel.Tape);
      if (scarf) add(Piece.Scarf, Piece.Tails);
    }
    const n = from.length, position = new Float32Array(3*n), normal = new Float32Array(3*n), uv = new Float32Array(2*n), color = new Uint8Array(4*n);
    for (let j = 0; j < n; j++) {
      const i = from[j]*stride, q = i/4, panel = v[i+31], a = v[i+28], b = v[i+29], w = v[i+30]/255;
      const u = f[q+4], t = f[q+5];
      let x = f[q], y = f[q+1], z = f[q+2];
      if (panel === Panel.Scarf) { x *= .95; z *= .95; y -= .008; }
      if (panel === Panel.Tape) x *= .82;
      if (panel === Panel.Neck && top === Field) { x *= .95; y -= .017; z *= .94; }
      const arm = panel === Panel.Sleeve, leg = panel === Panel.Trouser || panel === Panel.Seat;
      const tile = far && (arm || panel === Panel.Back) ? arm ? Wear.DistantSleeve : Wear.Distant : arm ? top+1 : leg ? Wear.Jeans : panel === Panel.Scarf || panel === Panel.Tail ? Wear.Scarf :
        panel === Panel.Hump ? Wear.Bag : panel === Panel.Webbing ? Wear.Strap :
        panel === Panel.Buckle ? Wear.Pull : panel === Panel.Neck ? top === Field ? Wear.Collar : top :
        panel === Panel.Tape ? Wear.Placket : panel === Panel.Pocket ? extra ? Wear.Welt : Wear.Pocket :
        panel === Panel.Boot ? boots ? Wear.Boot : Wear.Shoe : panel === Panel.Sole ? Wear.Sole :
        panel === Panel.Facing || panel === Panel.Edge ? Wear.Cuff : top;
      const o = j*3;
      fit(position,o,x,y,z,a,1-w,panel,false);
      fit(normal,o,bytes[i+12],bytes[i+13],bytes[i+14],a,1-w,panel,true);
      if (w) {
        fit(position,o,x,y,z,b,w,panel,false);
        fit(normal,o,bytes[i+12],bytes[i+13],bytes[i+14],b,w,panel,true);
      }
      const r = 1/(Math.hypot(normal[o],normal[o+1],normal[o+2]) || 1);
      normal[o] *= r; normal[o+1] *= r; normal[o+2] *= r;
      uv[2*j] = u; uv[2*j+1] = t;
      color[4*j] = v[i+24]; color[4*j+1] = bones[a]*16+bones[b]; color[4*j+2] = v[i+30]; color[4*j+3] = tile;
      if (!a && !b && y < .19 && !leg && panel !== Panel.Hump && panel !== Panel.Webbing) {
        color[4*j+1] = x < 0 ? 6 : 9;
        color[4*j+2] = Math.round(154*unit((.19-y)*5.6)*unit(abs(x)*9));
      }
    }
    return { material: 'cloth', position, normal, uv, color, index: Uint32Array.from(ix) };
  };
}

/** Three silhouettes use the same elbows and knees as the other two sizes. Their
 * sleeves and backs take the right colours from the placement, even in a crowd. */
export function tailor(levels: Pattern[]) {
  const extra = [outside(1), outside(2)], far = outline();
  return coats.map((_,i) => {
    const fit = fitting(i);
    const sizes = extra.map((trim,lod) => [fit(levels[lod+1]),fit(trim,true)]);
    if (i === 0 || i === 1 || i === 16) sizes.push([fit(far,false,true)]);
    return sizes;
  });
}

export function dress(faces: Node[], clothes: ReturnType<typeof tailor>) {
  return faces.map(n => {
    const [id,lod] = n.name.slice(6).split('/').map(Number);
    return { ...n, parts: [...n.parts, ...clothes[id][lod]] };
  });
}
