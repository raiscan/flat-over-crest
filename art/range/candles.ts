/** The little single. Four heat slots in the nose, a narrow waist and daylight below the saddle. */
import { quad, guard, tank } from './quad.ts';
import { body, bright, dark, rubber, paint, sides, plate, board, label, pipe, white, gold, ribs } from './motorcycle.ts';
import { rail } from './open.ts';
import { bolt, brushed, pressing, saddle } from './shed_fittings.ts';
import { X, Y, Z, mul, steps } from './press.ts';

await quad('candles', [.176, .731, -.894], [.184, .711, .898], p => {
  const n = p.count(20, 10, 6);
  for (const s of sides) {
    const a = s * .158;
    rail(p, body, bright, .021, [[a,.59,-.799],[a,.246,-.325],[a,.25,.182],[a,.69,.65],[a,.68,.838]]);
    rail(p, body, bright, .021, [[a,.56,-.63],[a,.73,-.267],[a,.686,.765]]);
    rail(p, body, dark, .016, [[a,.329,.155],[a,.49,-.023],[a,.694,.07]]);
    pipe(p, body, bright, [[a,.287,-.303],[s*.349,.28,-.259],[s*.377,.283,.126],[a,.309,.327]], .016, n, 8);
    for (let i = 0; i < 5; i++) p.box(body, rubber, [.267*s,.285,i*.074-.175],[.193,.018,.03]);
    // Thin dipped wings with a return below the painted edge.
    for (const rear of [false, true]) {
      const points = rear ? [[.172,.081,.425,.455,.31],[.267,.157,.573,.63,.408],[.409,.21,.683,.731,.399],[.664,.251,.709,.761,.374],[.897,.181,.67,.712,.393],[.916,.128,.666,.681,.422]]
        : [[-.843,.092,.702,.718,.395],[-.761,.176,.709,.751,.417],[-.605,.214,.724,.787,.39],[-.431,.183,.655,.736,.39],[-.344,.134,.526,.644,.368],[-.289,.097,.451,.484,.33]];
      const stripe = rear ? guard(.185, .92, .235, .62) : guard(-.835, -.292, .218, .582);
      pressing(p, points.map(([z, w, b, t, x]) => [z, w, b, t, s * x]), stripe, .45);
      pressing(p, points.map(([z, w, b, , x], i) => [z + (i ? i < points.length - 1 ? 0 : -.003 : .003), w - .003, b - .016, b + .006, s * x]), gold, .45);
    }
    p.tube(body, bright, [a,.481,-.378], [s*.369,.725,-.685], .017);
    p.tube(body, dark, [a,.612,.324], [s*.267,.685,.61], .017);
    // A slight toe-in on the number board to clear the rider's boots.
    const angle = s * .099;
    p.box(body, paint, [s * .621, .696, .565], [.018, .173, .221], .008, white, [[s, 0, -.099], Y, [angle, 0, 1]]);
    plate(p, body, [s * .632, .696, .565], [-.021, 0, -s * .211], [0, .169, 0], board);
    for (const d of sides) {
      const z = .565 + d * .085;
      p.tube(body, dark, [s * .551, .711, z], [s * (.62 + d * .008), .746, z], .011);
      bolt(p, body, [s * (.634 + d * .009), .761, z], mul(X, s), .005);
      bolt(p, body, [s * (.39 + d * .078), .788, -.604], Y, .007);
    }
    p.box(body, dark, [s * .176, .73, -.837], [.152, .147, .09], p.lod ? 0 : .04);
    p.box(body, dark, [s * .18, .708, .858], [.117, .097, .064], p.lod ? 0 : .022);
    const axis = mul(X, s);
    p.lathe(body, dark, [a, .364, .017], axis, [[-.022, .113], [.018, .116], [.029, .097], [.032, .001]], n);
    p.lathe(body, bright, [a, .364, .017], axis, [[.028, .087], [.041, .085], [.044, .071], [.047, .002]], n, brushed);
    if (!p.lod) {
      for (const q of steps(7, 0, Math.PI * 2).slice(1)) bolt(p, body, [s * .18, .364 + .101 * Math.cos(q), .017 + .101 * Math.sin(q)], axis, .007);
      p.lathe(body, dark, [a, .364, .017], axis, [[.044, .043], [.049, .039], [.052, .021]], 16);
      bolt(p, body, [s * .211, .364, .017], axis, .017);
    }
  }
  p.box(body, dark, [0,.383,.022], [.283,.247,.351], .06);
  p.tube(body, bright, [-.159,.364,.017], [.159,.364,.017], .104, n, true);
  ribs(p, bright, [0,.426,-.09], .23, [[0,.106,.08],[.17,.104,.09],[.214,.124,.09],[.246,.122,.09]]);
  pipe(p, body, bright, [[0,.58,-.164],[.177,.583,-.315],[.215,.402,-.177],[.223,.468,.204],[.244,.591,.59]], .023, n, 8);
  p.lathe(body, dark, [.245,.61,.497], Z, [[0,.024],[.065,.067],[.34,.067],[.375,.035],[.412,.035],[.413,.018]], n);
  for (const z of [.575,.806]) p.tube(body, bright, [.245,.61,z], [.245,.61,z+.02], .07, n);
  p.lathe('axle_R', bright, [-.141, .274, .655], mul(X, -1), [[0, .035], [0, .104], [.017, .106], [.017, .069], [.019, .031]], n, brushed);
  if (!p.lod) {
    for (const a of steps(10, 0, Math.PI * 2).slice(1)) {
      const y = .274 + .082 * Math.cos(a), z = .655 + .082 * Math.sin(a);
      p.tube('axle_R', dark, [-.158, y, z], [-.161, y, z], .012, 7, true);
    }
    for (const z of [.574, .81]) bolt(p, body, [.314, .612, z], X, .008);
    p.lathe(body, rubber, [.245, .61, .907], Z, [[-.02, .019], [.002, .018], [.002, .001]], 14);
  }
  for (const d of sides) p.tube(body, dark, [-.149,.364+d*.053,.038], [-.149,.274+d*.103,.655], .011);
  pressing(p, [[-.934, .062, .552, .583], [-.854, .199, .41, .791], [-.688, .24, .392, .835], [-.42, .176, .598, .874], [-.245, .193, .674, .925], [.065, .139, .673, .794], [.37, .182, .593, .763], [.778, .218, .638, .824], [.884, .116, .678, .769]], tank, .62);
  saddle(p, [[-.208, .107, .751, .899], [-.065, .124, .729, .851], [.161, .136, .736, .824], [.349, .156, .724, .859], [.521, .165, .765, .898], [.75, .155, .78, .883], [.816, .076, .802, .839]]);
  // Four tall heat slots, with a recessed screen and a short bright lip along each side.
  p.box(body, paint, [0, .545, -.91], [.256, .22, .074], .034, gold);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .052;
    p.box(body, rubber, [x, .545, -.949], [.036, .155, .016], p.lod ? 0 : .008);
    if (!p.lod) for (const y of steps(5, .486, .599)) p.box(body, dark, [x, y, -.958], [.03, .004, .006]);
  }
  for (const s of sides) {
    p.tube(body, bright, [s * .179, .465, -.952], [s * .174, .555, -.787], .016);
    p.tube(body, dark, [s * .135, .724, .829], [s * .163, .712, .87], .022);
    bolt(p, body, [s * .092, .792, -.907], mul(Z, -1), .006);
  }
  pipe(p, body, bright, [[-.294,.331,-.536],[-.233,.44,-.954],[0,.467,-.974],[.233,.44,-.954],[.294,.331,-.536]], .018, n, 8);
  p.box(body, paint, [0, .74, -.873], [.214, .204, .062], .025, gold);
  plate(p, body, [0, .74, -.906], [-.201, 0, 0], [0, .17, 0], board);
  p.box(body, paint, [0, .723, .878], [.293, .098, .018], .008, white);
  plate(p, body, [0,.724,.888], [.282,0,0],[0,.088,0], label);
});
