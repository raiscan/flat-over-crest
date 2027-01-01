/** Plinth Sole Trader. Right, up, back, in metres. Run with bun art/range/soletrader.ts. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Press, type V, type UV, O, X, Y, Z, mul, plus, sub, mix, steps } from './press.ts';
import { abs, cos, lash, pebble, PI, sin, tau, thread } from './flint.ts';
import { people } from './runners.ts';
import { sides, tag, body } from './touring.ts';

const spec = CAR_SPEC.soletrader, dir = 'assets/car/soletrader/', tex = dir + 'tex/';
const head: V = [.317, .997, -1.492], brake: V = [.486, 1.243, 1.19];
const bark = 'bark', wood = 'wood', dark = 'basalt', pale = 'ivory', gold = 'honey', ink = 'ink', rock = 'shale', cord = 'cord';
const finish = (base: V, roughness = .83) => ({ base, roughness, metallic: 0 });
const materials = {
  bark: { ...finish([1, 1, 1]), textures: { color: 'bark.webp', normal: 'bark_nrm.jpg' } },
  rings: { ...finish([1, 1, 1]), textures: { color: 'rings.webp', normal: 'rings_nrm.jpg' } },
  seat: { ...finish([1, 1, 1], .59), textures: { color: 'seat.webp', normal: 'seat_nrm.jpg' } },
  wood: finish([.648, .347, .122]), heart: finish([.425, .158, .049]), rust: finish([.558, .097, .034]), leather: finish([.177, .052, .02]),
  basalt: { ...finish([1, 1, 1]), textures: { color: 'grain.webp', normal: 'grain_nrm.jpg' } },
  shale: finish([.286, .284, .257]), flint: finish([.084, .101, .139], .52), chalk: finish([.78, .735, .667]),
  moss: finish([.121, .207, .051]), lichen: finish([.348, .451, .098]), twine: finish([.934, .692, .363]),
  cord: { ...finish([.76, .467, .191]), textures: { normal: 'cord_nrm.jpg' } },
  oat: finish([.986, .524, .247]), nut: finish([.633, .284, .152]), nail: finish([.984, .655, .466]),
  plum: finish([.17, .039, .064]), sole: finish([.93, .298, .161]), honey: finish([1, .54, .076]), ivory: finish([.944, .873, .717]),
  ink: finish([.019, .024, .039]), hair: finish([.056, .021, .018]), sea: finish([.046, .532, .462]), lagoon: finish([.015, .207, .219]), berry: finish([.755, .081, .095]),
  lamp_head: { ...finish([1, 1, 1], .24), clearcoat: .79, textures: { color: 'amber.webp' } },
  lamp_brake: finish([.72, .016, .01], .29), lamp_reverse: finish([1, .902, .685], .34), lamp_tail: finish([.42, .02, .008]),
  paint: { ...finish([.037, .29, .26]), textures: { mask: 'livery_mask.png', decals: 'livery_decals.webp' } },
};

function roller(p: Press, f: number, s: number) {
  const name = 'wheel_' + (f < 0 ? 'F' : 'R') + tag(s);
  const at: V = [s * spec.track / 2, spec.radius, f * spec.wheelbase / 2];
  p.node(name, at);
  const n = p.count(42, 26, 15), phase = s + .684 * f;
  const stone = (a: number, x: number, r: number) => plus(at, [s * x, r * cos(a), r * sin(a)]);
  const chip = (a: number) => .008 * sin(a * 11 + phase) + .009 * cos(7 * a - phase) + .005 * sin(17 * a - phase);
  // Keep the centre of the tread round. Chip away at both edges, and pick out two beds of lighter stone.
  const rim = [[-.158, .064], [-.156, .326], [-.115, .381], [-.07, .387], [.075, .387], [.116, .382], [.153, .349], [.16, .32], [.159, .126], [.156, .061]];
  const surface = (a: number, i: number) => {
    const [x, r] = rim[i], damage = abs(x) > .14 ? 1 : .26;
    return stone(a, x + damage * .006 * sin(7 * a + i * 5 + phase), r + damage * chip(a + (i > 5 ? 0 : .2)));
  };
  p.skin(name, dark, steps(n, 0, tau), p.lod === 2 ? [0, 1, 2, 5, 6, 9] : rim.map((_, i) => i), surface, (a, i) =>
    [s * [-1, -.7, -.19, 0, 0, .13, .61, .91, 1, 1][i], (.01 + Number(i > 0 && i < 8)) * cos(a), (.01 + Number(i > 0 && i < 8)) * sin(a)],
    (_, u, v) => [u / PI, v / 5.1], .94, true);
  const face = mul(X, s);
  p.lathe(name, 'flint', at, face, [[-.17, .012], [-.17, .095], [.17, .137], [.178, .112]], p.count(14, 10, 7));
  p.lathe(name, 'rings', at, face, [[.16, .1], [.182, .109], [.199, .088], [.2,.001]], p.count(12, 8, 5),
    ([, y, z]) => [.5 + (z - at[2]) * 4.4, .5 - (y - at[1]) * 4.4]);
  p.tube(name, 'leather', stone(.23,.201,-.07), stone(.23,.201,.07), .023, 6, true);
  // The old wheelwright cut a spiral round each pin.
  const stripe = (a: number) => stone(a + phase, .17, .147 + .023 * a);
  if (p.lod < 2) {
    thread(p, name, 'flint', steps(p.count(36,21,8), 0, 7.22).map(stripe), .012, X);
    thread(p, name, 'chalk', steps(p.count(36,21,8), 0, 7.22).map(a => plus(stripe(a), face, .01)), .006, X, 4);
    // The wheelwright picked out his cut with a dab of ground pigment.
    for (const a of steps(9, 0, tau).slice(1)) {
      const t = a + phase;
      p.skin(name, 'lagoon', [-1, 0, 1], [0, 1], (u, v) =>
        stone(t + u * (.076 - .067*v), .169, .308 - .036*v), face);
      p.skin(name, pale, [-1, 0, 1], [0, 1], (u, v) =>
        stone(t + .086 + u * .011, .17, .309 - .024*v), face);
    }
    p.lathe(name, 'sea', at, face, [[.174,.126],[.18,.12],[.18,.113]], n);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.394 + phase, k = .095 + sin(i * 37 + phase) * .04;
      p.skin(name, i % 3 ? rock : 'flint', 1, 1, (u, v) => stone(a + k * (u - .5) * (1 + v), .158 + .01 * (1 - v), .278 + v * .074), face);
    }
    for (let j = 0; j < 7; j++)
      pebble(p, name, j % 3 ? 'moss' : 'lichen', stone(phase + .12 * j, .168, .318 - .014 * sin(j * 7)), [.017,.037,.026], p.count(7,5,4));
  }
  if (!p.lod) for (let j = 0; j < 11; j++) {
    const a = j * 2.402 + phase + .24;
    thread(p, name, j % 3 ? 'flint' : rock, [stone(a, .119, .38), stone(a + .052, .163, .343), stone(a - .01, .168, .324), stone(a + .071, .167, .27)], .0046, Y, 4, .94, true);
  }
}

function trunk(p: Press, s: number) {
  const n = p.count(23, 14, 8), rings = p.count(19, 11, 6), span = steps(rings, -1.517, 1.49);
  const axis = (z: number): V => [s * (.688 + .018 * sin(z * 4)), .86 + .066 * z * z, z];
  const limb = (z: number, a: number, extra = 0) => {
    const r = .099 - .014 * z + .011 * cos(a * 7 + z) + .007 * sin(5 * a - z * .66) + extra;
    return plus(axis(z), [r * sin(a), r * cos(a), 0]);
  };
  p.skin(body, bark, steps(n, 0, tau), span, (a, z) => limb(z, a), (a, z) => [sin(a),cos(a),-.1 * z], (_, a, z) => [.5 + .6 * z, a / PI], .98, true);
  if (!p.lod) {
    for (let j = 0; j < 24; j++) {
      const a = j * .392 + s * .08, start = -.98 + .52 * sin(j * 82);
      thread(p, body, j % 3 ? 'leather' : 'heart', steps(9, start, Math.min(1.481, start + 1.76 + .59 * cos(j * 8))).map(z =>
        limb(z, a + .029 * sin(8 * z + j), .001)), .005, Y, 4, .93, true);
    }
  }
  for (const f of sides) {
    const z = f < 0 ? -1.517 : 1.49, cap = axis(z), end = mul(Z, f), r = .101 - .014 * z;
    p.lathe(body, 'rings', cap, end, [[-.039,r], [.009,r], [.011,.001]], n,
      ([x, y]) => [.5 + (x - cap[0]) * .485 / r, .5 - (y - cap[1]) * .485 / r]);
    if (p.lod < 2) {
      p.lathe(body, 'heart', cap, end, [[.011,r * .84], [.012,r * .81]], n);
      if (!p.lod) thread(p, body, 'leather', [[cap[0],cap[1] + r,.015 * f + z], plus(cap, [s * .021,.026,.016 * f]), plus(cap, [-s * .006,-.027,.014 * f])], .004, X, 4, 1, true);
    }
    // Separate stub axles keep the whole space below the bench clear.
    const post: V = [.576 * s,.388,1.265 * f], crown = axis(1.265 * f);
    p.tube(body, 'heart', post, crown, .079, p.count(11, 8, 6), true);
    p.tube(body, 'flint', plus(post,X,-.039 * s), plus(post,X,.27 * s), .091, p.count(12, 8, 6), true);
    p.tube(body, wood, plus(post,X,-.06 * s), plus(post,X,-.034 * s), .055, 7, true);
    lash(p, body, crown, Z, mul(X, s), .11 - .014 * crown[2], 5);
    if (p.lod < 2) lash(p, body, mix(post, crown, .59), Y, mul(X, s), .079, 3);
  }
  const joint = axis(.013);
  lash(p, body, joint, Z, mul(X, s), .106, 4);
  // The loom holds the hide clear of both heads. Leave the sides open for the elbows.
  for (const f of sides) {
    const a = axis(f < 0 ? -.813 : .61), b: V = [.747 * s,1.854,f < 0 ? -.632 : .472];
    const route = [a,mix(a,b,.27),plus(mix(a,b,.6),X,.027 * s),b];
    thread(p,body, 'heart',route,.043,Z,p.count(10,7,5));
    lash(p,body,a,Z,mul(X,s),.108 - .008 * a[2],3);
    if (p.lod < 2) {
      lash(p,body,mix(a,b,.16),Y,mul(X,s),.045,3);
      p.tube(body,wood,mix(a,b,.6),plus(b,X,-s * .209),.028,7);
      const post = (h: number) => mix(route[2], b, h);
      for (let j = 0; j < 5; j++)
        p.tube(body, [pale,'sea',gold,'lagoon',pale][j], post(.31 + .061 * j), post(.366 + .061 * j), .047, 9);
      if (!p.lod) {
        const hanger = plus(post(.706), X, s*.049);
        thread(p,body,cord,[post(.69),hanger,plus(hanger,[s*.024,-.13,.021*f])],.006,Z,5);
        pebble(p,body, 'sea', plus(hanger,[s*.018,-.07,.01*f]), [.024,.026,.024], 8);
        p.lathe(body,pale,plus(hanger,[s*.022,-.084,.012*f]),[s*.16,-1,.17*f],
          [[0,.013],[.029,.026],[.096,.004]],8);
      }
    }
  }
}

/** The two crosspieces in front of the driver still have their bark. Their sawn ends face the rails. */
function beam(p: Press, half: number, y: number, z: number, r: number, n: number) {
  if (p.lod) return p.tube(body, 'heart', [-half, y, z], [half, y, z], r, n, true);
  p.lathe(body, bark, [0, y, z], X, [[-half, r], [half, r]], n,
    ([x], a) => [.5 + .77*x, a * (r > .09 ? 2 : 1)]);
  for (const s of sides) p.lathe(body, 'rings', [s*half, y, z], mul(X, s), [[0, r], [0, .0001]], n,
    ([, h, t]) => [.5 + (h-y)*.49/r, .5 + (t-z)*.49/r]);
}

function cab(p: Press) {
  for (const s of sides) {
    trunk(p, s);
    p.box(body, 'seat', [s * .36,.729,.111], [.62,.118,.39], .054,
      ([x, y, z]) => [.5 + (x - s*.36) * 1.56, .5 + (z - .111) * 2.41 + (y - .729) * .44]);
    p.tube(body, wood, [s * .69, .885, .035], [s * .515,.686,.061], .047, 7);
    p.box(body, 'seat', [s * .36,.941,.277], [.526,.335,.077], .038,
      ([x, y, z]) => [.5 + (x - s*.36) * 1.84, .5 - (y - .941) * 2.82 + (z - .277) * .51]);
    if (!p.lod) for (const h of [-1, 1]) {
      const y = .941 + h * .131;
      thread(p, body, wood, [[s*.36-.212,y,.316],[s*.36,y+.004*h,.317],[s*.36+.212,y,.316]], .005, Z);
    }
    if (p.lod < 2) {
      for (const k of sides) {
        const x = s * .36 + k * .211;
        p.tube(body, wood, [x,.682,.228], [x,1.117,.336],.023, 7, true);
        p.tube(body, 'twine', [x,1.085,.327], [x,1.104,.334], .026, 8);
      }
      for (let j = -3; j <= 3; j++) p.tube(body, 'heart', [s * .36 + .047 * j,.823,.309], [s * .36 + .047 * j,.995,.309], .005, 4);
    }
  }
  p.tube(body, 'heart', [-.72,.706,.082],[.72,.706,.082],.059,10);
  beam(p, .698, .883, -1.078, .073, 11);
  const foot: V = [.36, .952, -1.08], hub: V = [.36, 1.193, -.408];
  if (p.lod) p.tube(body, 'heart', foot, hub, .04, 9);
  else {
    // Two short bindings where the pole seats in the beam and meets the yoke.
    const axis = sub(hub, foot);
    p.lathe(body, bark, foot, axis, [[0, .04], [Math.hypot(...axis), .04]], 9,
      ([, , z], a) => [z, a]);
    for (const t of [.04, .83]) {
      p.tube(body, 'lagoon', mix(foot, hub, t), mix(foot, hub, t+.09), .044, 10);
      for (const k of [t, t+.077]) p.tube(body, cord, mix(foot, hub, k), mix(foot, hub, k+.013), .046, 10);
    }
  }
  const yoke = 'yoke';
  thread(p, yoke, 'heart', [[-.203,.125,0],[-.211,.039,0],[-.18,-.06,0],[-.09,-.094,0],[.09,-.094,0],[.18,-.06,0],[.211,.039,0],[.203,.125,0]], .027, Z, p.count(10,7,5));
  p.tube(yoke, 'leather', [-.209,.023,0],[.209,.023,0],.021,8);
  p.lathe(yoke, 'flint', O, Z, [[-.055,.04],[0,.073],[.044,.06],[.046,.002]], p.count(14,9,5));
  pebble(p,yoke,gold,[0,0,.044],[.037,.037,.017],p.count(10,7,4));
  for (const s of sides) {
    p.tube(yoke, cord, [.211 * s,-.015,0], [.204 * s,.126,0], .032, 7, true);
    if (!p.lod) for (const y of [0,.104]) p.tube(yoke, 'sea', [.208 * s,y,0], [.208 * s,y+.006,0], .033, 7);
  }
  // No moving parts inside the gearbox.
  p.tube(body, 'leather', [0,.705,.076], [0,.895,-.363], .046, 8);
  p.tube(body, pale, [0,.877,-.35], [.028,1.145,-.217], .025, 8);
  for (const s of sides) pebble(p, body, pale, [.029 + .024 * s,1.143,-.217], [.036,.037,.044],p.count(10,7,4));
  if (!p.lod) {
    p.lathe(body, 'leather', [0,.899,-.35], Y, [[-.061,.026], [0,.063], [.037,.04]], 10);
    lash(p, body, [0,.891,-.347], Y, Z, .054, 3);
  }
}

/** Two lamps in a carved owl. Light comes through amber round the dark centres. */
function prow(p: Press) {
  const n = p.count(27, 16, 8), front = mul(Z, -1);
  beam(p, .697, .981, -1.346, .124, n);
  for (const s of sides) {
    const eye: V = [s * head[0], head[1], head[2]];
    p.lathe(body, 'heart', eye, front, [[-.167,.086],[-.09,.216],[-.037,.229],[.008,.211],[.017,.179]], n);
    p.lathe(body, ink, eye, front, [[-.013,.194],[.026,.186],[.048,.164],[.048,.121]], n);
    p.lathe(body, cord, eye, front, [[.038,.184],[.054,.179],[.055,.161]], n);
    p.lathe(body, 'lamp_head', eye, front, [[.037,.161],[.062,.145],[.078,.117],[.078,.061]], n,
      ([x,y]) => [.5 - (x - eye[0]) * 3.02, .5 - (y - eye[1]) * 3.02]);
    p.lathe(body, 'flint', eye, front, [[.069,.09],[.081,.081],[.093,.058],[.094,.001]], n);
    pebble(p, body, pale, plus(eye,[-.024,.035,-.094]), [.021,.021,.012], p.count(10,7,4));
    const crown: V[] = [[.063*s,1.1,-1.528],[.203*s,1.165,-1.529],[.345*s,1.197,-1.516],[.51*s,1.168,-1.483],[.647*s,1.245,-1.427]];
    thread(p,body,wood,crown,.047,Z,p.count(11,7,4),1,true);
    if (p.lod < 2) {
      thread(p,body,'leather',crown.map(q => plus(q,[0,.023,.037])),.042,Z,7,.86,true);
      p.lathe(body, 'lagoon', eye, front, [[.009,.211],[.023,.202],[.025,.183]], n);
      // Chipped inlay beneath the brow, alternating shell and turquoise.
      for (let i = 0; i < 15; i++) {
        const a = (.32 + .099 * i) * PI;
        p.skin(body, i%2 ? 'sea' : pale, [-1,0,1], [0,1], (u,v) => {
          const t = a + .126 * u * (1 - .91*v), r = .206 - .022*v;
          return plus(eye,[s*r*sin(t),r*cos(t),-.026 - .003*v]);
        }, front);
      }
      if (!p.lod) {
        thread(p, body, 'sea', crown.map(q => plus(q,[0,.029,-.037])), .009,Z,6,1,true);
        for (let j=0; j<4; j++) {
          const q = plus(mix(crown[3], crown[4], j*.22),[0,.009,-.017]);
          p.lathe(body, j%2 ? pale : 'rust', q, [.52*s,1,.08], [[0,.028],[.037,.032],[.076+j*.012,.001]], 7);
        }
      }
    }
    // One feather on either side of the bill, cut through the bark.
    const quill: V = [s * .082,.938,-1.461];
    p.lathe(body, 'leather', quill, [s * .23,-1,.38], [[-.121,.087],[.023,.116],[.244,.021]], 8);
    if (p.lod < 2) for (let j = 0; j < 4; j++) {
      const a: V = [.081*s,.971-j*.039,-1.569+j*.023];
      p.tube(body,'twine',a,plus(a,[.069*s,-.038,.037]), .008, 5, true);
    }
  }
  p.lathe(body,gold,[0,1.025,-1.526],[0,-1,-.24],[[-.107,.018],[-.043,.092],[.014,.125],[.113,.081],[.223,.008]],p.count(9,7,5));
  p.lathe(body,'flint',[0,1.025,-1.526],[0,-1,-.24],[[.144,.061],[.196,.037],[.231,.002]],7);
}

function stern(p: Press) {
  const bridge: V[] = [[-.68,1.012,1.35],[-.623,1.19,1.181],[-.512,1.244,1.065],[.512,1.244,1.065],[.623,1.19,1.181],[.68,1.012,1.35]];
  thread(p, body, 'heart', bridge, .101, Y, p.count(16,10,6));
  // A slab, a few chips in the rim and two pegs through it. Chisel the digits into the light face.
  p.box(body, 'flint', [0,1.25,1.176], [.566,.282,.081], .03);
  p.box(body, 'paint', [0,1.254,1.206], [.533,.253,.057], .021, ([x,y]) => [.5 + .684*x, .898 - .624*(y - 1.254)]);
  for (const s of sides) {
    p.tube(body, 'leather', [.218*s,1.256,1.221],[.218*s,1.256,1.249],.019,7,true);
    if (!p.lod) for (const k of [0,1,2]) {
      const x = s * (.231 - .053 * k), y = 1.254 + .11 * (k === 0 ? -s : s);
      p.tube(body, rock, [x,y,1.233],[x-.011,y-.019 * s,1.235], .006, 4);
    }
    const lamp: V = [s * brake[0], brake[1], brake[2]];
    p.lathe(body, ink, lamp, Z, [[-.119,.095],[-.026,.127],[.011,.119],[.027,.099]],p.count(13,9,6));
    p.lathe(body, 'lamp_tail', lamp, Z, [[.019,.108],[.036,.096],[.038,.071]],p.count(14,9,6));
    p.lathe(body,'lamp_brake',lamp,Z,[[.031,.082],[.056,.061],[.069,.001]],p.count(14,9,6));
    if (p.lod < 2) {
      p.lathe(body, wood, lamp, Z, [[.008,.122],[.024,.115],[.03,.105]],p.count(18,10,6));
      p.lathe(body, gold, lamp, Z, [[.029,.107],[.031,.101]],p.count(18,10,6));
      if (!p.lod) for (const a of steps(8,0,tau).slice(1)) {
        pebble(p,body,pale,plus(lamp,[.111*cos(a),.111*sin(a),.026]),[.008,.008,.007],6);
      }
    }
    pebble(p, body, 'lamp_reverse', plus(lamp, [-s*.13,-.018,-.024]), [.037,.037,.034],p.count(10,7,4));
    if (p.lod < 2) lash(p,body,[s*.332,1.244,1.065],X,Z,.101,3);
    // A raised fork behind the lamps leaves the soles in full view.
    p.tube(body, wood, [.663*s,.952,1.099], [.679*s,1.202,1.145], .047, 8, true);
    if (p.lod < 2) lash(p, body, [.626*s,1.16,1.216], [.29*s,-.69,.654], mul(X,s), .103, 3);
  }
}

/** One peaked skin with two long corners streaming over the back. The moving seams share the same UVs. */
function canopy(p: Press) {
  const roof = (u: number, t: number): V => {
    const side = abs(u), teeth = .024 * sin(18 * t) + .019 * sin(29 * t + u);
    const z = -.94 + (.5 + .94) * t + .29 * side * (1 - t);
    const width = .767 + .107 * sin(PI * t) + .043 * t + teeth;
    return [u * width, 1.989 + .042 * sin(PI * t) - .177 * side ** 1.4 + .03 * sin(8 * u + .36) * (1 - side) - .038 * side * sin(PI * t), z];
  };
  const rows = steps(p.count(24, 12, 6), -1, 1), along = steps(p.count(18,10,4));
  const wrap: UV = (_, u, t) => [.5 + .476 * u, .018 + t * .541];
  const normal = (u: number): V => [.24 * u,1,0];
  p.skin(body, 'paint', rows, along, roof, normal, wrap);
  p.skin(body, 'heart', rows, along, (u,t) => plus(roof(u,t),Y,-.016), u => mul(normal(u),-1));
  thread(p, body, 'leather', rows.map(u => roof(u,0)), .021, Z);
  thread(p, body, 'leather', rows.map(u => roof(u,1)), .018, Z);
  for (const t of [.052,.96]) thread(p, body, wood, rows.map(u => plus(roof(u,t),Y,-.038)), .025, Z);
  for (const s of sides) {
    const seam = (t: number) => roof(s, t);
    thread(p, body, 'leather', along.map(seam), .017, X);
    if (p.lod < 2) {
      // A pieced skirt, deep at the poles and scalloped across the windows.
      const scallop = (t: number, v: number) => {
        const hem = .067 + .044*sin(8*PI*t)**2 + .036*abs(2*t-1)**4;
        return plus(seam(t),[s * .012 * (1 + sin(27*t)) * v, -.012 - v*hem, .009 * v * cos(15*t)]);
      };
      const edge = steps(p.count(48, 24, 8));
      p.skin(body,'paint',edge,[0,1],scallop,mul(X,s),(_, t, v) => [.027 + .23 * t, .837 + .14 * v]);
      p.skin(body,'heart',edge,[0,1],(t,v) => plus(scallop(t,v),X,-s*.005),mul(X,-s));
      thread(p,body,'leather',edge.map(t=>scallop(t,1)),.006,X,5);
      if (!p.lod) for (let j = 0; j < 8; j++) {
        const q = scallop((j+.5)/8, 1);
        pebble(p,body,j%2 ? pale : gold,plus(q,Y,-.014),[.012,.02,.012],7);
      }
      const n = p.count(31,12,5);
      for (let j = 0; j < n; j++) {
        const t = (j + .4) / n;
        p.tube(body, 'twine', plus(seam(t),[s*.011,-.019,-.016]),plus(roof(.952*s,t),[0,.009,.014]),.004,4);
      }
      // A sailmaker's crossed stitches down the ridge.
      thread(p,body,'leather',along.map(t=>roof(0,t)),.011,X);
      if (!p.lod) for (let j = 0; j < 18; j++) {
        const t = (j+.5)/18;
        p.tube(body,cord,plus(roof(-.047,t),[0,.006,.02*s]),plus(roof(.047,t),[0,.006,-.02*s]),.005,4);
      }
    }
    const node = 'hide_' + tag(s);
    p.node(node, [0,1.903,.5]);
    const tail = (w: number, t: number): V => {
      const u = w * s, q = roof(u,1), tip = .327 + .405 * sin(PI * w) ** 2 + .074 * s;
      return [q[0] + .11 * s * (.49 - w) * t, q[1] - .086*t + t*t*(.187 * sin(PI*w) - .047) + .041*t*sin(3*PI*w), q[2] + tip*t];
    };
    const W = steps(p.count(12, 7, 4)), T = steps(p.count(7, 4, 2));
    p.skin(node,'paint',W,T,tail,u=>normal(u*s),(_,u,t)=>[.5 + s*(.006 + .47*u), .56 + .221*t]);
    p.skin(node, 'heart', W,T, (u,t)=>plus(tail(u,t),Y,-.013),u=>mul(normal(u*s),-1));
    thread(p, node, 'leather', W.map(w=>tail(w,1)), .012, Y);
    for (const w of [0,1]) thread(p,node,cord,T.map(t=>tail(w,t)),.012,X);
    if (p.lod < 2) for (let j = 0; j < 10; j++) {
      const w = (j + .5)/10;
      p.tube(node, 'twine', plus(tail(w,.926),Y,.01), plus(tail(w+.017,1),[0,-.016,.01]), .004,4);
    }
  }
}

mkdirSync(tex, { recursive: true });
for (const lod of [0, 1, 2]) {
  const p = new Press(lod);
  cab(p); prow(p); stern(p); canopy(p);
  for (const f of sides) for (const s of sides) roller(p, f, s);
  people(p);
  const used = new Set<string>();
  let count = 0;
  for (const node of p.nodes.values()) for (const part of node.parts) { used.add(part.material); count += part.index.length / 3; }
  console.log(lod, count, 'triangles', p.nodes.size, 'parts', used.size, 'materials');
  if (p.nodes.size > 57 || used.size > 40) throw new Error('Too many parts or materials');
  for (const key of used) if (!(key in materials)) throw new Error(key);
  p.write(dir + (lod ? 'car_lod' + lod : 'car') + '.glb');
}
const proxy = new Press(2);
proxy.box(body, wood, [0, .906, 0], [1.51, .204, 2.98]);
proxy.box(body, wood, [0, 1.894, -.16], [1.62, .132, 1.51]);
for (const s of sides) for (const f of sides) proxy.tube(body, wood, [s * .67,.88, f * .66], [s * .75,1.86, f * .57], .049, 5, true);
for (const s of sides) for (const f of sides)
  proxy.tube(body, dark, [s * .672, .387, f * 1.265], [s * .988, .387, f * 1.265], .387, 10, true);
proxy.write(dir + 'car_proxy.glb');
await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: [head], drive: [] }, exhaust: [], brake: sides.map(s => [s * brake[0], brake[1], brake[2]]) }, null, 1));
copyFileSync('assets/car/flatpack/tex/digits.png', tex + 'digits.png');
await Bun.write(tex + 'materials.json', JSON.stringify(materials, null, 1));
if (Bun.spawnSync(['python3', 'art/range/soletrader.py'], { stderr: 'inherit' }).exitCode) throw new Error('paint');
