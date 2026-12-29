/** Folds too shallow to change the outline, running out from seams, the inside of a bent joint or the belt.
 * Directions follow the cloth, in turns round a piece and metres along it. Red is height and green the light left in a tuck. */
import { hill, unit } from './cut.ts';

export const across = 512, along = 384;
export const rolls = [[1, 0, .58], [.46, -.14, .76], [.51, -.09, .96]];
export function folds() {
  const size = across * along, height = new Float32Array(size), shade = new Float32Array(size);
  const out = new Uint8Array(size * rolls.length * 2);
  for (let layer = 0; layer < rolls.length; layer++) {
    const [girth, first, length] = rolls[layer];
    height.fill(0); shade.fill(0);
    // Bend a ridge down the middle, with a trough and a dark side. The two ends run out to nothing.
    function fold(a: number, b: number, c: number, d: number, bow: number, width: number, lift: number) {
      const x = a * girth, y = b - first, dx = (c-a) * girth, dy = d-b, dist = Math.hypot(dx, dy), pad = (3 * width + Math.abs(bow)) * .001;
      const l = Math.floor((x + Math.min(0, dx) - pad) * across / girth), r = Math.ceil((x + Math.max(0, dx) + pad) * across / girth);
      const t = Math.max(0, Math.floor((y + Math.min(0, dy) - pad) * along / length)), end = Math.min(along, Math.ceil((y + Math.max(0, dy) + pad) * along / length));
      for (let j = t; j < end; j++) for (let i = l; i < r; i++) {
        const u = (i + .5) * girth / across - x, v = (j + .5) * length / along - y;
        const q = (u*dx + v*dy) / (dist * dist); if (q <= 0 || q >= 1) continue;
        const ease = 4 * q * (1-q), away = (v*dx - u*dy) * 1000 / dist - bow * ease;
        const h = away / (width * (.36 + .64 * ease)); if (h < -3 || h > 3) continue;
        const rise = hill(h), tuck = hill((h + 1.04) * 1.37), n = j * across + ((i + across) % across);
        height[n] += ease * lift * (rise - .65 * tuck);
        shade[n] += ease * (.105 * rise - .31 * tuck) * Math.min(1, Math.abs(lift) * .27);
      }
    }
    for (const sign of [-1, 1]) {
      const seam = (u: number) => .5 + sign * u, drape = (a: number, b: number, c: number, d: number, bow: number, width: number, lift: number) =>
        fold(seam(a), b + sign * .009, seam(c), d, sign * bow, width, lift);
      if (!layer) {
        // Shoulder blade pulling towards the other hip. A shorter fan under the arm.
        drape(.215, .385, .05, .312, 13, 17, 3.5);
        drape(.19, .366, .083, .289, 8, 8.8, 2.3);
        drape(.159, .396, .043, .419, 8, 10, 2);
        drape(.227, .268, .107, .322, -10, 10, 3);
        drape(.211, .316, .026, .23 + .015 * sign, -16, 16, 4.6);
        drape(.182, .271, .058, .233, -13, 6.7, 2.2);
        drape(.221, .256, .085, .16, -6, 10, 3);
        drape(.178, .187, .008, .215, 14, 12, 4.2);
        drape(.148, .187, .08, .294, 9, 9, 2.8);
        drape(.192, .056, .126, .151, 4, 10, 3.7);
        drape(.167, .123, .034, .074, 12, 13, 3.6);
        drape(.092, .097, .033, .142, 6, 8, 2.6);
        drape(.318, .184, .458, .256, 15, 12, 4.3);
        drape(.296, .32, .46, .204, -11, 12, 3);
        drape(.35, .39, .488, .466, -8, 10, 2.9);
        drape(.377, .054, .46, .139, 10, 11, 4);
        drape(.196, .505, .079, .44, 4, 11, 2.8);
      }
    }
    if (!layer) {
      fold(.395, .283, .603, .361, -12, 15, 2.35);
      fold(.419, .189, .578, .22, 9, 8, 3);
      fold(.502, .167, .472, .258, 7, 9, 3.2);
      fold(.416, .1, .56, .129, -6, 9, 2.6);
    } else if (layer === 1) {
      fold(.06, .093, .357, .146, -13, 14, 3.6);
      fold(.164, .03, .505, .157, -17, 9, 3.1);
      fold(.63, .132, .255, .211, 13, 18, 4.5);
      fold(.347, .19, .629, .161, 9, 9, 3.2);
      fold(.53, .235, .098, .172, 13, 13, 3.6);
      fold(.156, .194, .623, .265, 14, 9, 3.4);
      fold(.626, .241, .367, .257, 6, 7, 2.9);
      fold(.296, .287, .588, .252, 12, 11, 4);
      fold(.48, .28, .786, .335, -15, 10, 5);
      fold(.177, .232, -.204, .298, 3, 14, 4);
      fold(-.26, .257, .344, .302, 14, 8, 4.2);
      fold(-.17, .343, .205, .27, -9, 10, 5);
      fold(-.18, .306, .34, .36, 12, 12, 5.4);
      fold(-.07, .322, .303, .391, -6, 8, 4);
      fold(.705, .372, .24, .419, -10, 14, 4.6);
      fold(.574, .45, .143, .4, 17, 21, 4);
      fold(.279, .499, .68, .524, 12, 9, 3.2);
      fold(.042, .48, .407, .531, -12, 10, 3.6);
      fold(.159, .547, .45, .503, 12, 8, 2.6);
    } else {
      fold(.19, .045, .62, .134, -17, 16, 3.6);
      fold(.47, .057, .16, .112, 18, 13, 4.6);
      fold(.66, .24, .225, .154, -22, 16, 3.2);
      fold(.387, .128, .063, .244, 12, 19, 4);
      fold(.26, .116, -.091, .164, 14, 8, 3.7);
      fold(.086, .231, .32, .279, -8, 13, 3.3);
      fold(.26, .292, .529, .388, 12, 13, 4.2);
      fold(.192, .315, .369, .392, 10, 9, 3);
      fold(.162, .408, .456, .37, 13, 9, 3.6);
      fold(.16, .464, .488, .404, 8, 14, 4.7);
      fold(.364, .429, .653, .484, 15, 11, 4.5);
      fold(.614, .46, .231, .518, -15, 13, 4);
      fold(.19, .539, .56, .517, 12, 10, 3.8);
      fold(.107, .624, .393, .536, 14, 14, 3);
      fold(.388, .756, -.068, .688, -15, 12, 3);
      fold(.276, .704, .635, .776, 9, 11, 3);
    }
    for (let i = 0; i < size; i++) {
      const o = (layer * size + i) * 2;
      out[o] = Math.round(255 * unit(.5 + height[i] / 24)); out[o + 1] = Math.round(255 * unit(.5 + shade[i]));
    }
  }
  return out;
}
