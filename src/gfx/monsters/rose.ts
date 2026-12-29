import { tau, type Kit, type V } from './kit.ts';

/** A thorn catches just outside the last block of tread. The head lies
 * nearer the hub so that it can make it all the way home in one piece. */
export function rose(k: Kit) {
  const { radius, tyre } = k.spec, stem = '#78bd38', petal = '#ff1032', sides = k.pick(7, 5, 4);
  const a: V = [-tyre + .12, radius - .105, 0], b: V = [-tyre - .08, radius - .038, 0];
  const c: V = [-tyre - .2, .48, .04], cup: V = [-tyre - .43, .11, 0];
  k.part('rose', [0, 0, 0], () => {
    k.tube(stem, a, b, .022, .025, sides);
    k.tube(stem, b, c, .025, .03, sides);
    k.tube(stem, c, cup, .03, .035, sides);
    k.both(s => {
      const p: V = [c[0] - .084, c[1] + .025, c[2] + .112 * s];
      k.rotate(p, [-.37 * s, -.47 * s, .29], () => k.oval(stem, p, [.04, .086, .163], sides));
    });
    k.dark(.6, () => k.oval(stem, [cup[0] + .139, .17, 0], [.105, .122, .105], sides));
    k.dark(.55, () => k.oval(petal, cup, [.207, .204, .205], sides));
    for (let j = 0; j < k.pick(3, 2, 1); j++) {
      const count = 6 - j, p: V = [cup[0] - .067 * j, .281 - .053 * j, 0];
      for (let i = 0; i < count; i++) k.rotate(cup, [tau * i / count + .42 * j, 0, 0], () =>
        k.rotate(p, [.24, -.22, .32 - .36 * j], () =>
          k.dark(1 - .14 * j, () => k.oval(petal, p, [.179 - .035 * j, .057, .15 - .021 * j], sides, k.pick(4, 3, 2)))));
    }
  });
}
