/** The other side of Hare. A wicker basket and a little twin behind the footboard. */
import { quad } from './quad.ts';
import { bars, blue, body, board, bright, dark, gold, label, paint, pipe, plate, ribs, rubber, shell, sides, white } from './motorcycle.ts';
import { Y, Z, type V } from './press.ts';

await quad('buspass', [.202, .594, -.701], [.293, .564, .824], p => {
  const n = p.count(18, 12, 7);
  shell(p, body, paint, [[-.763, .156, .27, .38], [-.61, .324, .173, .418], [-.478, .326, .154, .332], [-.395, .313, .153, .223], [.108, .315, .16, .225], [.274, .307, .164, .411], [.819, .285, .207, .503], [.861, .209, .25, .48]], blue, .37);
  p.box(body, rubber, [0, .247, -.12], [.61, .038, .611], .014);
  p.box(body, paint, [0, .527, -.599], [.504, .343, .218], .063, blue);
  p.box(body, paint, [0, .726, -.506], [.178, .481, .183], .034, white);
  p.box(body, paint, [0, .586, -.71], [.204, .178, .041], .018, white);
  plate(p, body, [0, .586, -.733], [-.181, 0, 0], [0, .149, 0], board);
  shell(p, body, paint, [[.135, .188, .359, .484], [.215, .298, .349, .574], [.671, .302, .347, .639], [.824, .283, .411, .606]], blue, .45);
  p.box(body, paint, [0, .519, .819], [.467, .136, .044], .019, white);
  plate(p, body, [0, .52, .843], [.388, 0, 0], [0, .118, 0], label);
  for (const s of sides) {
    const x = s * .405;
    for (const f of [-.604, .604]) {
      const wing = [[-.225, .352, .364], [-.126, .458, .511], [.09, .458, .516], [.218, .337, .362]];
      shell(p, body, paint, wing.map(([z, b, t]) => [z + f, .115, b, t, x]), blue, .36);
      shell(p, body, paint, wing.map(([z, b]) => [z + f, .116, b-.015, b + .004, x]), white, .36);
      p.tube(body, bright, [x, .472, f], [s * .201, .28, f], .024);
    }
    p.box(body, paint, [s * .288, .548, .559], [.04, .107, .479], .012, gold);
    for (let j = 0;j < 5;j++) p.box(body, dark, [s * .31, .554, .396 + .062 * j], [.008, .077, .025], .004);
    pipe(p, body, bright, [[s * .212, .27, .372], [s * .241, .651, .338], [s * .237, .661, .607], [s * .244, .497, .715]], .018, 10, 6);
    pipe(p, body, bright, [[s * .22, .523, .14], [s * .233, .892, .169], [s * .233, .898, -.151], [s * .23, .707, -.171]], .016, 10, 6);
    p.box(body, rubber, [s * .234, .919, .033], [.077, .052, .339], .019);
  }
  p.box(body, 'kid', [0, .667, .035], [.46, .101, .422], .035);
  p.box(body, 'kid', [0, .813, .246], [.433, .32, .087], .035);
  p.box(body, 'kid', [0, .756, .562], [.418, .104, .392], .043);
  p.box(body, paint, [0, .704, .566], [.417, .046, .412], .014, white);
  for (const s of sides) {
    const x = s * .096;
    ribs(p, bright, [x, .299, .03], .19, [[0, .082, .1], [.159, .091, .108], [.224, .084, .1]]);
    pipe(p, body, bright, [[x, .468, -.076], [x, .425, -.122], [s * .214, .306, -.073], [s * .22, .292, .119], [.204, .29, .377]], .024, n, 7);
  }
  p.lathe(body, bright, [.21, .36, .463], Z, [[0, .03], [.033, .059], [.334, .059], [.355, .039], [.435, .039], [.435, .03]], n);
  p.tube(body, rubber, [.21, .36, .867], [.21, .36, .894], .03, n, true);
  // Wicker. Alternate the course that passes outside each upright.
  p.box(body, 'willow', [0, .711, -.773], [.448, .022, .214], .009);
  for (const s of sides) {
    p.tube(body, bright, [s * .132, .67, -.557], [s * .148, .712, -.839], .012);
    for (let i = 0;i <= 12;i++) p.tube(body, 'honey', [(i-6)*.035, .701, -.773 + s * .101], [(i-6)*.039, .934, -.773 + s * .125], .006, 5);
    for (let i = 0;i <= 5;i++) p.tube(body, 'honey', [s * .215, .701, -.84 + i * .027], [s * .248, .934, -.861 + i * .034], .006, 5);
  }
  for (let i = 0;i <= 12;i++) {
    if (p.lod === 2 && i % 2) continue;
    const w = .211 + i * .003, z = .098 + i * .002, y = .714 + i * .018;
    for (const s of sides) {
      const colour = i===12 || i===0 ? 'willow' : i % 2 ? 'honey' : 'reed';
      p.tube(body, colour, [-w-.004, y, -.773 + s * z], [w + .004, y, -.773 + s * z], p.lod === 2 ? .018 : .0096, 6);
      p.tube(body, colour, [s * w, y, -.773-z], [s * w, y, -.773 + z], p.lod === 2 ? .018 : .0096, 6);
    }
  }
  // A crook on one side and a furled umbrella on the other.
  for (const s of sides) {
    const x = .319 * s, z = .696;
    p.lathe(body, dark, [x, .524, z], Y, [[0, .052], [.218, .052], [.22, .041], [.16, .041]], n);
    for (const y of [.604, .72]) p.tube(body, bright, [x, y, z], [x, y + .016, z], .053, n);
    pipe(p, body, 'willow', [[x, .565, z], [x, 1.329, z], [x, 1.406, z + .024], [x, 1.445, z + .09], [x, 1.39, z + .15], [x, 1.337, z + .134]], .016, n, 8);
    if (s > 0) {
      p.lathe(body, 'scarlet', [x, .649, z], Y, [[0, .012], [.258, .027], [.393, .04], [.599, .064], [.61, .018]], n);
      for (let j = 0;j < 8;j++) { const a = j * Math.PI/4; p.tube(body, 'wool', [x + .014 * Math.cos(a), .714, z + .014 * Math.sin(a)], [x + .067 * Math.cos(a), 1.256, z + .067 * Math.sin(a)], .0045, 5); }
      p.tube(body, 'kid', [x, 1.049, z], [x, 1.076, z], .047, n);
    }
  }
  // The rug hangs over the knees, down the front and either side.
  const fold = (x: number, y: number, z: number) => [x, y-2.08 * Math.max(0, Math.abs(x) - .212), z] as V;
  const edge = [[.9, .038], [.914, -.178], [.894, -.329], [.814, -.385], [.631, -.398], [.463, -.386]];
  const widths = [-.303, -.242, -.199, -.159, -.114, -.037, .037, .114, .159, .199, .242, .303];
  const rug = (u: number, v: number): V=> { const [y, z] = edge[v];return fold(widths[u], y + .008 * Math.sin(u * 4), z); };
  p.skin(body, 'check', widths.map((_, i)=>i), edge.map((_, i)=>i), rug, [0, 1, -1], (_, u, v) => [u/11, v/5]);
  for (let j = 0;j < 28;j++){
    const a = fold((j-13.5)*.021, .465, -.386);
    if (Math.abs(a[0])<.23) p.tube(body, 'wool', a, [a[0]+.006, a[1]-.042, a[2]-.008], .003, 4);
  }
  p.box(bars, dark, [.164, .994, -.44], [.086, .059, .051], .01);
  p.tube(bars, 'scarlet', [.168, 1.015, -.436], [.168, 1.038, -.436], .019, n, true);
}, 'tweed', { willow: {base: [.217, .092, .029], roughness: .58}, honey: {base: [.62, .315, .086], roughness: .76}, reed: {base: [.394, .151, .043], roughness: .75}, check: {base: [1, 1, 1], textures: {color:'rug.webp'}, roughness: .92} });
