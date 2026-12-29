/** One scavenger for the whole shed. Draw the swag at the tip of the bill. */
import type { BodyKit, V } from './body.ts';

export function gull(k: BodyKit, [x, y, z]: V, stolen?: (beak: V) => void, { scale: f = 1, parent, sleep }: { scale?: number; parent?: string; sleep?: boolean } = {}) {
  const white = '#fff8dc', grey = '#99aab6', ink = 'trim', gold = '#f7ad23', legs = '#c5725a', n = k.pick(9, 7, 5);
  const p = (a: number, b: number, c: number): V => [x + a * f, y + b * f, z + c * f];
  // Stay on the truck for a moment after the button goes down. Land just ahead of the truck.
  k.spring('gull', p(0, .111, 0), { parent, hop: [.18, .46, -.14], horn: .16, delay: .028, duration: .53, limit: .175 }, () => {
    k.oval(white, p(0, .115, .012), [f * .078, f * .079, f * .139], n);
    k.box(ink, p(0, .146, .15), [f * .098, f * .019, f * .095]);
    k.both(s => {
      k.tube(legs, p(s * .033, .009, .012), p(s * .033, .075, .004), f * .009, f * .007, 4);
      k.box(legs, p(s * .033, .008, -.004), [f * .036, f * .016, f * .054]);
    });
    k.rotate(p(0, .127, -.06), [sleep ? -.42 : 0, 0, 0], () => {
      k.oval(white, p(0, .202, -.091), [f * .059, f * .064, f * .069], n);
      k.tube(white, p(0, .126, -.061), p(0, .204, -.091), f * .058, f * .051, n);
      k.tube(gold, p(0, .199, -.135), p(0, .185, -.227), f * .03, f * .009, 6);
      if (k.lod < 2) k.both(s => {
        if (sleep) k.path(ink, [p(.056 * s, .211, -.137), p(.059 * s, .204, -.113), p(.06 * s, .212, -.091)], .004 * f, 4);
        else {
          k.oval(gold, p(.047 * s, .214, -.12), [f * .014, f * .014, f * .014], 6, 3);
          k.oval(ink, p(.054 * s, .214, -.12), [f * .01, f * .01, f * .01], 6, 3);
        }
      });
      stolen?.(p(0, .182, -.22));
    });
  });
  k.both(s => {
    const root = p(.055 * s, .17, -.056);
    k.spring('gull' + s, root, { parent: 'gull', axis: [0, 1, -.53], delay: .028, duration: .53, limit: 1.65, hz: 8, damping: .62,
      move: m => s * Math.sin(m.horn * Math.PI) * (1.29 + .42 * Math.sin(m.horn * 6 * Math.PI)) }, () => {
      k.tube(grey, root, p(.078 * s, .131, .115), f * .045, f * .034, n);
      k.tube(ink, p(.078 * s, .131, .108), p(.064 * s, .101, .209), f * .034, f * .011, n);
      if (!k.lod) k.box(white, p(.081 * s, .107, .184), [f * .021, f * .023, f * .023]);
    });
  });
}
