/** Two generations of working quad. The footboards turn up to meet a full set of wings. */
import { blue, body, bright, dark, gold, paint, rubber, sides, pipe, plate, board, label, white, ribs } from './motorcycle.ts';
import { badge, guard, tank } from './quad.ts';
import { bolt, brushed, pressing, saddle } from './shed_fittings.ts';
import { rail } from './open.ts';
import { type Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';

export function rack(p: Press, at: V, w: number, length: number) {
  const [, y, z] = at;
  for (const s of sides) {
    const x = s * w;
    rail(p, body, dark, .016, [[0,y,z-length],[x*.92,y,z-length],[x,y,z-length*.78],[x,y,z+length*.78],[x*.92,y,z+length],[0,y,z+length]]);
    for (const b of sides) {
      p.tube(body, dark, [x * .62, y - .165, z + b * length * .61], [x * .72, y, z + b * length * .61], .019);
      if (!p.lod) {
        p.box(body, dark, [x * .73, y, z + b * length * .66], [.075, .031, .042], .005);
        bolt(p, body, [x * .73, y + .018, z + b * length * .66], Y, .009);
      }
    }
  }
  for (let i = -2; i <= 2; i++) p.tube(body, dark, [-w,y,z+i*length*.33],[w,y,z+i*length*.33],.012);
}

export function utility(p: Press, farm: boolean) {
  const n = p.count(20, 12, 6), high = farm ? -.083 : 0, f = farm ? -.983 : -1.067, end = farm ? 1.03 : 1.084;
  p.box(body, dark, [0,.51,.005], [.492,.319,1.563], .052);
  p.box(body, bright, [0,.343,0], [.571,.067,1.59], .024);
  for (const s of sides) {
    const panel = (rows: number[][]) => {
      const front = rows[0][0] < 0;
      const pattern = guard(front ? f : end, front ? -.21 : .18, .337, .684);
      pressing(p, rows.map(([z, w, b, t, x]) => [z, w, b + high, t + high, x * s]), pattern, .36);
    };
    panel([[f,.148,.723,.895,.322],[f+.084,.259,.825,.952,.393],[-.757,.289,.884,.989,.41],[-.523,.282,.832,.956,.411],[-.356,.231,.699,.866,.417],[-.293,.172,.421,.592,.391],[-.206,.145,.402,.448,.37]]);
    panel([[.178,.139,.405,.455,.359],[.266,.188,.466,.613,.403],[.41,.254,.719,.904,.421],[.586,.259,.863,.963,.431],[.865,.272,.881,.986,.416],[end,.228,.75,.935,.431],[end+.026,.191,.752,.835,.421]]);
    for (const b of sides) {
      const x = .677 * s;
      // The rubber follows the lower edge of the guard down to the footboard.
      const foot = b < 0 ? [[.64,.708,-.362],[.556,.435,-.296],[.51,.405,-.215]] : [[.664,.728,.412],[.583,.474,.268],[.49,.4,.182]];
      pipe(p, body, rubber, [[x*.87,.806+high,1.043*b],[x,.891+high,.794*b],[x*.98,.813+high,.481*b], ...foot.map(([w,y,z]): V => [w*s,y+high,z])], .024, n, 7);
      p.tube(body, dark, [s*.146,.644,b*.68],[s*.48,.889+high,b*.722],.022);
    }
    p.box(body, dark, [s*.36,.413+high,0],[.357,.061,.576],.027);
    if (!p.lod) {
      const axis = mul(X, s);
      p.lathe(body, dark, [s * .272, .557, .01], axis, [[0, .146], [.049, .142], [.057, .122], [.061, .001]], n);
      p.lathe(body, bright, [s * .327, .557, .01], axis, [[0, .105], [.009, .112], [.021, .099], [.022, .001]], n, brushed, .78);
      for (const a of steps(6, 0, Math.PI * 2).slice(1)) bolt(p, body, [s * .327, .557 + .123 * Math.cos(a), .01 + .123 * Math.sin(a)], axis, .007);
      plate(p, body, [s * .351, .558, .01], [0, 0, -s * .155], [0, .035, 0], badge);
      for (const y of [.573, .652]) bolt(p, body, [s * .603, y + high, end + .014], Z, .009);
    }
    for (let i = -4; i <= 4; i++) p.box(body, rubber, [s*.38,.449+high,.056*i],[.296,.025,.029]);
    rail(p, body, dark, .021, [[s*.182,.31,.312],[s*.329,.455+high,.312],[s*.448,.79+high,.537]]);
    for (let i = 0; i < 3; i++) p.box(body, paint, [s*.534,.682+high+i*.037,-.35-i*.023], [.119,.019,.052], .008, gold);
    p.box(body, 'lamp_indicator', [s * .518, .64 + high, end + .019], [.154, .024, .012], .004);
    p.box(body, rubber, [s*.541,.674+high,end],[.253,.297,.026], .01);
    p.box(body, paint, [s*.69,.812+high,.546],[.024,.153,.208], .011, white);
    plate(p, body, [s*.704,.812+high,.546], [0,0,-s*.184], [0,.141,0], board);
    for (const b of sides) bolt(p, body, [s * .705, .868 + high, .546 + b * .089], mul(X, s), .005);
  }
  for (const t of farm ? [0] : sides) ribs(p, bright, [0,.512,-.003], t*.58, [[0,.14,.072],[.224,.146,.091],[.281,.164,.095]]);
  p.tube(body, dark, [-.285,.53,.02],[.285,.53,.02],.135,n,true);
  p.lathe(body, bright, [.277, .711, .643], Z, [[0, .034], [.055, .079], [.379, .079], [.413, .041], [.436, .041], [.437, .026]], n, brushed);
  p.tube(body, rubber, [.277,.711,1.06], [.277,.711,1.079], .026,n,true);
  // Paint the centre stripe directly on the tank. It stays flush with the side panels as the shape simplifies.
  const spine = [[f-.046,.299,.597,.867],[f,.451,.531,.927],[-.808,.456,.638,.958],[-.559,.35,.735,.968],[-.319,.217,.746,1.019],[-.12,.215,.712,1.035],[.197,.164,.742,.92],[.527,.272,.675,.921],[end,.339,.653,.942],[end+.017,.29,.749,.861]];
  pressing(p, spine.map(([z, w, b, t]) => [z, w, b + high, t + high]), tank, .44);
  const cap: V = [0, 1.023 + high, -.248];
  p.lathe(body, rubber, cap, Y, [[-.011, .057], [.007, .058], [.014, .049], [.014, .001]], n);
  if (!p.lod) {
    p.lathe(body, bright, cap, Y, [[.013, .044], [.018, .043], [.019, .001]], 18, brushed);
    p.box(body, dark, plus(cap, Y, .02), [.058, .012, .012], .004);
  }
  saddle(p, [[-.143, .109, .882, 1.034], [.026, .167, .809, .971], [.169, .177, .854, .955], [.36, .181, .879, .994], [.612, .192, .904, 1.036], [.761, .149, .936, 1.012]].map(([z, w, b, t]) => [z, w, b + high, t + high]));
  // A radiator core behind the pressed surround. The Wade has vertical bars, the newer twin a pair of chevrons.
  const front = mul(Z, -1), mouth = f - .113;
  p.box(body, dark, [0,.712+high,f-.062], [.472,.356,.089], .044);
  p.box(body, rubber, [0, .713 + high, mouth], [.425, .281, .021], .01);
  if (!p.lod) for (const x of steps(20, -.198, .198)) p.box(body, dark, [x, .711 + high, mouth - .012], [.005, .249, .005]);
  if (farm) {
    for (const x of steps(8, -.186, .186)) p.box(body, bright, [x, .711 + high, mouth - .023], [.014, .239, .022], p.lod ? 0 : .005, brushed);
  } else {
    for (const s of sides) for (const y of steps(5, .59, .809)) {
      const axis: V = [.97 * s, .23, 0];
      p.box(body, dark, [s * .102, y, mouth - .021], [.212, .027, .027], p.lod ? 0 : .006, undefined, [axis, [-.23 * s, .97, 0], Z]);
      if (!p.lod) p.tube(body, bright, [0, y - .016, mouth - .033], [s * .201, y + .031, mouth - .033], .0036, 6);
    }
  }
  p.box(body, paint, [0, .714 + high, mouth - .044], [.237, .067, .026], .011, farm ? white : gold);
  plate(p, body, [0, .714 + high, mouth - .059], [-.22, 0, 0], [0, .051, 0], badge);
  for (const s of sides) {
    p.box(body, paint, [s * .345, .823 + high, f - .048], [.19, .19, .07], p.lod ? 0 : .032, farm ? white : blue);
    p.box(body, dark, [s * .344, .815 + high, f - .08], [.152, .148, .039], p.lod ? 0 : .018);
    p.box(body, 'lamp_indicator', [s * .371, .902 + high, f - .087], [.116, .025, .021], p.lod ? 0 : .009);
    p.box(body, dark, [s * .389, .846 + high, end + .014], [.131, .118, .033], p.lod ? 0 : .012);
    for (const y of [.582, .842]) bolt(p, body, [s * .213, y + high, mouth + .008], front, .009);
    rail(p, body, dark, .024, [[s * .183, .338, f + .219], [s * .22, .442, f - .142], [s * .39, .698 + high, f - .112], [s * .508, .744 + high, f + .024], [s * .578, .821 + high, f + .113]]);
  }
  // The cable leaves the drum between two bright rollers. A snatch hook hangs through the thimble.
  const drum: V = [0, .461 + high, f - .144];
  p.box(body, dark, [0, .466 + high, f - .062], [.361, .159, .149], .026);
  p.tube(body, bright, plus(drum, X, -.117), plus(drum, X, .117), .048, n, true);
  for (const s of sides) {
    p.lathe(body, dark, drum, mul(X, s), [[.103, .059], [.111, .069], [.154, .067], [.165, .045], [.165, .001]], n);
    if (!p.lod) {
      p.tube(body, bright, [s * .113, .411 + high, f - .207], [s * .113, .512 + high, f - .207], .012, 9, true);
      p.tube(body, bright, [-.126, .461 + high + s * .031, f - .216], [.126, .461 + high + s * .031, f - .216], .009, 9, true);
      bolt(p, body, [s * .151, .486 + high, f - .208], front, .008);
    }
  }
  if (!p.lod) for (const x of steps(20, -.1, .094)) p.tube(body, rubber, plus(drum, X, x), plus(drum, X, x + .0065), .051, 14);
  p.tube(body, dark, [0, .465 + high, f - .193], [0, .445 + high, f - .251], .009);
  p.lathe(body, bright, [0, .435 + high, f - .25], Z, [[-.012, .012], [-.009, .022], [.007, .022], [.012, .012], [-.012, .012]], n);
  pipe(p, body, 'caliper', [[0, .429 + high, f - .25], [-.013, .362 + high, f - .248], [.006, .34 + high, f - .25], [.044, .34 + high, f - .251], [.057, .371 + high, f - .251], [.047, .386 + high, f - .25]], .013, p.count(17, 10, 5), p.count(8, 6, 4));
  if (!p.lod) p.tube(body, bright, [.003, .415 + high, f - .25], [.048, .381 + high, f - .25], .004);
  rack(p,[0,1.049+high,-.815],.483,.209);
  p.box(body, paint, [0, .823 + high, end + .023], [.433, .138, .022], .01, white);
  for (const s of sides) bolt(p, body, [s * .201, .872 + high, end + .037], Z);
  p.box(body, dark, [0, .421, end - .063], [.092, .071, .31], p.lod ? 0 : .014);
  p.lathe(body, bright, [0, .455, end + .052], Y, [[0, .029], [.039, .012], [.052, .028], [.077, .03], [.091, .015], [.094, .001]], p.count(14, 8, 5));
  plate(p, body, [0, .823 + high, end + .036], [.412, 0, 0], [0, .12, 0], label);
}
