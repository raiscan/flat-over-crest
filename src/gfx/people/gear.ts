import { Cut, Panel, Piece, samples, stitch } from './cut.ts';
import { coat, facing } from './body.ts';

const { PI, sin, cos, max, sqrt } = Math;

/** Cloth over cloth. The seams on the coat underneath continue beneath each lapel or pad. */
export function gear(k: Cut) {
  harness(k);
  const across = k.pick(16, 10, 6), along = k.pick(17, 9, 4);
  // A fairing over the shoulder blades. The thin end meets the belt, the blunt end the helmet.
  k.sew(Piece.Hump, Panel.Hump, samples(across, -1, 1), samples(along), (u, v) => {
    const r = sqrt(max(0, 1-u*u)), h = .211 + .286*v - .018*u*u;
    const a = PI + u * (.173 + .56 * v) * (.63 + .37 * sin(PI*v));
    const puff = r * sin(v * PI) ** .64 * (.045 + .053 * v);
    const p = coat(a, h, puff + .006);
    return stitch(p.p, u, v, 0, 0, 0, .69 + .3*r, u*u*.65);
  }, true, false);
  // The original pacenotes sit at z=.163. A turned leather lip grips all four edges.
  const section = k.level === 2 ? [[.004,.106], [.003,.168], [-.014,.168]] :
    [[.003,.097], [.009,.145], [.009,.16], [.005,.17], [-.002,.171], [-.016,.169], [-.019,.164], [-.018,.161]];
  const arc = samples(k.pick(10, 5, 2));
  for (let turn = 0; turn < 4; turn++) {
    k.sew(Piece.Holder, Panel.Holder, arc, section.map((_,i) => i), (t,i) => {
      const [d,z] = section[i], w = .089+d, h = .121+d, s = turn > 1 ? -1 : 1;
      const x = s*(turn%2 ? w : (2*t-1)*w), y = s*(turn%2 ? (1-2*t)*h : h);
      return stitch([x,.315+y,z], x, y, 0, 0, 0, .73 + .19*z/.17, i === 3 ? .82 : .18);
    }, true, false);
  }
  if (k.level === 2) return;
  const line = facing(k), short = k.level !== 0;
  // A stuffed patch, with a single line of teeth down the middle. The ends tuck into the collar and waistband.
  line(Piece.Belly, Panel.Bib, [[.066,-.19,.19,0], [.09,-.45,.45], [.143,-.65,.65], [.181,-.69,.69],
    [.225,-.739,.739], [.274,-.773,.773], [.322,-.721,.721], [.37,-.66,.66], [.416,-.53,.53], [.453,-.393,.393],
    [.478,-.199,.199,.04]], .012, short ? 7 : 14, .005);
  line(Piece.Belly, Panel.Tape, samples(short ? 11 : 21, .068, .487).map(h => [h, -.047, .047]), .021, 4, .002);
  k.oval(Piece.Belly, Panel.Buckle, 0, [0,.399,-.167], [.009,.023,.007], short ? 6 : 10);
  const stud = (piece: Piece, a: number, h: number, size: number, lift = .016) =>
    k.oval(piece, Panel.Buckle, 0, coat(a, h, lift).p, [size, size, .003], short ? 5 : 8);
  const edge = (w: number, h: number, z: number) => k.sew(Piece.Rally, Panel.Collar, samples(short ? 14 : 26, -PI, PI),
    [0, .12, .86, 1], (a, v) => stitch([(w - .006*v) * sin(a), h + .038*v - .009*cos(a), -.012 - (z - .005*v) * cos(a)], a*.11, v*.04, 0), true);
  edge(.112, .477, .115);
  line(Piece.Rally, Panel.Tape, samples(short ? 11 : 21, .052, .482).map(h => [h, -.063, .063]), .007, 3, .002);
  // The neckerchief is tucked under one side of the jacket.
  line(Piece.Chef, Panel.Collar, [[.37, -.035, .11], [.407, -.165, .175], [.448, -.325, .346], [.506, -.46, .48]], .013, 6, .006);
  line(Piece.Chef, Panel.Pocket, [[.158, -.42, .32], [.226, -.417, .4], [.293, -.418, .415], [.359, -.418, .406], [.415, -.402, .36], [.459, -.382, .2]], .009, 8, .002);
  line(Piece.Tweed, Panel.Bib, [[.207, -.03, .03], [.294, -.304, .304], [.404, -.376, .376], [.497, -.54, .54]], .011, 6);
  line(Piece.Tweed, Panel.Tie, [[.218, 0, .026], [.312, -.106, .085], [.431, -.081, .081], [.458, -.126, .126], [.473, -.092, .092]], .015, 4, .003);
  for (const s of [-1, 1]) {
    for (const h of [.203, .264, .323, .383, .434]) if (!short || h < .42) stud(Piece.Chef, s * .307, h, .0095, .015);
    const lapel = [[.178, -.01, .05], [.26, .114, .314], [.323, .18, .476], [.39, .238, .738], [.404, .257, .558],
      [.427, .281, .67], [.465, .342, .78], [.494, .416, .661]];
    line(Piece.Tweed, Panel.Lapel, lapel.map(([h,a,b])=>[h,s*a,s*b]), .019, 5, .008);
    line(Piece.Tweed, Panel.Pocket, [[.084, .395*s, .953*s], [.092, .32*s, 1.01*s], [.12, .33*s, 1.017*s], [.132, .35*s, 1.02*s, 0]], .014, 4, .003);
    line(Piece.Tweed, Panel.Collar, [[.382, .111*s, .14*s], [.417, .028*s, .28*s], [.469, .155*s, .486*s], [.477, .193*s, .55*s]], .022, 3, .003);
    for (const side of [0, PI]) {
      // The two braces sit on top of the jersey but pass underneath the rigid plates.
      line(Piece.Armour, Panel.Pad, [[.389, .36, .53], [.414, .389, .595], [.433, .421, .632], [.458, .46, .683], [.484, .501, .774], [.517, .61, .848]]
        .map(([h,a,b])=>[h, side + s*a, side + s*b]), .007, 4, .001);
      for (let row = 0; row < 3; row++) {
        const h = .206 + .084*row;
        k.sew(Piece.Armour, Panel.Armour, samples(short ? 5 : 11, 0, 1), [0, .086, .33, .73, .95, 1], (u,v) => {
          const a = .024 + (.862 - .177*(row/2) - .151*(1-v)**3) * u;
          const y = h + .095*v + .036*u*u - .009*(1-u)*v;
          const p = coat(side + s*a, y, .014 + .011*sin(u*PI) + .006*v - .004*(1-v)**6);
          return stitch(p.p, u, v, 0, 0, 0, .65 + .34*sin(v*PI), .4*u);
        }, s > 0, false);
      }
    }
  }
  for (const h of [.13, .188, .246]) stud(Piece.Tweed, .014, h, .0085, .021);
}

/** Two woven straps, each in one piece from the lap buckle across the shoulder and down the back.
 * Follow the chest by its section. Over the shoulder keep a little air between belt and cloth. */
function harness(k: Cut) {
  const clasp = Piece.Harness, size = k.pick(12, 8, 6);
  const path = [[.159, .173], [.188, .252], [.218, .297], [.259, .377], [.302, .431], [.336, .471],
    [.369, .492], [.411, .516], [.442, .54], [.467, .56], [.489, .598], [.506, .658],
    [.513, .79, .035], [.528, 1.571, .109], [.509, 2.336, .069], [.46, 2.59], [.34, 2.63], [.279, 2.67]];
  const steps = path.map((_, i)=>i).filter(i => !k.level || i%2===0 || i===13);
  for (const s of [-1, 1]) {
    k.sew(clasp, Panel.Webbing, samples(k.pick(9,4,2), -1,1), steps, (u, i) => {
      const [h,a,clearance] = path[i], x = .029 * u, edge = u**6;
      const p = coat(s*(a + x*(a > 1.57 ? -6.2 : 6.2)), h, (clearance ?? .022) - .0026 * edge);
      if (i >= 12 && i <= 14) {
        p.p[0] = s*(.121 + x);
        p.p[1] = h + .003 - .003*edge;
        p.p[2] = (i-13)*.097;
      }
      const slide = 1 - .29 * Math.exp(-((h-.322)**2)*2708);
      return stitch(p.p, x, h, 0, 0, 0, (.974-.09*edge)*slide, .17+.49*edge);
    }, s > 0, false);
    if (k.level === 2) continue;
    // A stamped adjuster with webbing folded back through both slots.
    const line = facing(k);
    line(clasp, Panel.Buckle, [[.294,.168*s,.652*s],[.303,.171*s,.662*s],[.336,.204*s,.678*s],[.344,.212*s,.681*s]], .031, 6, .002);
    line(clasp, Panel.Webbing, [[.302,.218*s,.598*s],[.309,.245*s,.611*s],[.325,.26*s,.626*s],[.335,.28*s,.652*s]], .039, 6, .001);
  }
  k.oval(clasp, Panel.Buckle, 0, [0,.165,-.136], [.045,.038,.018], size);
  if (k.level !== 2) k.oval(clasp, Panel.Clasp, 0, [0,.166,-.15], [.027,.026,.01], size);
}
