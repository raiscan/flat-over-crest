import type { Node } from '../glb.ts';
import { take } from '../arms.ts';

/** Three silhouettes cover every figure beyond the second change of distance. Include the ones with the flags. */
export function silhouettes(nodes: Node[]) {
  return nodes.filter(n => !n.name.endsWith('/2') || /^person(0|1|16)\//.test(n.name));
}

/** The speaking faces, fingers and the things in their hands come from one cast.
 * Keep the baked hairline and the glasses. The flat caps use the cloth tile too. */
export function faces(nodes: Node[]) {
  return nodes.map(n => {
    const parts = n.parts.map(p => take(p, (i, j, k) => {
      const tile = p.color![4*i+3];
      if (tile === 64) {
        // The bare patches on the shoulders of the old clothes are tucked under the new ones.
        const x = Math.abs(p.position[3*i]+p.position[3*j]+p.position[3*k])/3;
        return x < .118 || x > .30;
      }
      return tile === 20 || tile === 65 || tile === 66 && p.position[3*i+1] > 1.6 || tile === 70 || tile === 71 || tile === 74 || tile >= 76;
    })).filter(p => p.index.length);
    return { ...n, parts };
  });
}
