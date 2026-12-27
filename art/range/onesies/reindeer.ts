import { Y } from '../press.ts';
import { type Station, hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const reindeer: Suit = {
  id: 'veikko',
  cloth: { split: true, coat: 'caribou', limbs: 'caribou', belly: 'wool', mitts: 'kid', boots: 'kid', hood: 'caribou', trim: 'harness' },
  dyes: {
    caribou: dye([.283, .113, .046]), velvet: dye([.12, .037, .013]), harness: dye([.75, .015, .012], .55),
    brass: { base: [.93, .496, .035], roughness: .31, metallic: .59 },
    bulb_green: dye([.017, .97, .11], .26), bulb_blue: dye([.043, .302, 1], .26),
    bulb_gold: dye([1, .585, .024], .26), bulb_red: dye([1, .024, .017], .26),
  },
  draw(p) {
    const n = p.count(10, 6, 4);
    pad(p, hood, 'wool', [0, -.052, -.178], .095, .071, .119, p.count(12, 8, 6));
    pad(p, hood, 'kid', [0, -.015, -.273], .062, .032, .032);
    for (const s of sides) {
      taper(p, hood, 'caribou', [[.105 * s, .046, 0, .052], [.197 * s, .067, .019, .066], [.284 * s, .117, .03, .002]]);
      taper(p, hood, 'wool', [[.156 * s, .057, -.04, .025], [.197 * s, .067, -.028, .029], [.264 * s, .101, .009, .002]], 6);
      // The brow tine points forward. The crown curves back and divides again above each ear.
      taper(p, hood, 'velvet', [[.093 * s, .107, 0, .039], [.146 * s, .207, -.01, .029], [.239 * s, .241, .004, .031],
        [.291 * s, .268, .023, .032], [.343 * s, .347, .054, .022], [.362 * s, .411, .046, .017], [.355 * s, .472, .017, .002]], n);
      for (const [x, y, z, w, h, d] of [[.147, .206, -.005, .103, .332, -.124], [.253, .25, .014, .219, .436, .011], [.306, .291, .037, .298, .508, .061], [.33, .331, .037, .444, .428, .019]]) {
        taper(p, hood, 'velvet', [[s * x, y, z, .023], [s * w, (y + h) / 2, d, .018], [s * w, h - .046, d, .013], [s * (w - .014), h, d - .015, .002]], n);
      }
      const wire: Station[] = [], bulbs = ['bulb_red', 'bulb_gold', 'bulb_green', 'bulb_blue'];
      for (let i = 0; i < 6; i++) {
        const t = i / 5, x = s * (.11 + .29 * t), y = .285 + .091 * t - .144 * Math.sin(Math.PI * t), z = -.109 + .144 * Math.sin(t * 1.9);
        wire.push([x, y, z, .006]);
        if (!p.lod) p.tube(hood, 'kid', [x, y, z], [x, y - .022, z], .011, 6);
        pad(p, hood, bulbs[(i + (s > 0 ? 2 : 0)) % 4], [x, y - .027, z], .022, .026, .022, p.count(8, 6, 4));
      }
      taper(p, hood, 'kid', wire, 4);
      if (p.lod < 2) {
        const tag = s < 0 ? '_L' : '_R';
        p.lathe('crew_pig_shin' + tag, 'wool', [0, -.4, 0], Y, [[0, .082], [.013, .085], [.07, .082], [.081, .07]], p.count(12, 6, 5));
        p.lathe('crew_pig_sleeve' + tag, 'wool', [0, -.267, 0], Y, [[0, .059], [.02, .064], [.07, .061], [.077, .055]], p.count(12, 6, 5));
        for (let i = 0; i < 4; i++) taper(p, coat, 'wool', [[s * i * .04, .488, -.062, .041],
          [s * i * .04, .431, -.098, .044], [s * i * .034, .329 + .022 * i, -.14, .003]], 6);
      }
      taper(p, coat, 'harness', [[s * .15, .44, .082, .033], [s * .113, .489, 0, .03], [s * .173, .423, -.075, .031], [s * .098, .348, -.137, .035], [0, .333, -.143, .028]]);
      const bell = s < 0 ? 'suit_0' : 'suit_1';
      p.lathe(bell, 'brass', [0, 0, 0], Y, [[-.082, .003], [-.075, .04], [-.066, .041], [-.049, .027], [-.024, .023], [-.013, .008], [0, .008]], n);
      if (p.lod < 2) {
        p.tube(bell, 'velvet', [0, -.077, 0], [0, -.074, 0], .039, n);
        pad(p, bell, 'kid', [0, -.083, 0], .012);
        pad(p, coat, 'brass', [s * .108, .349, -.164], .017);
      }
    }
    pad(p, coat, 'wool', [0, .02, .155], .067, .076, .071, n);
  },
};
