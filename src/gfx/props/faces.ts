import type { Node } from '../glb.ts';
import { take } from '../arms.ts';
import { measurements } from './pose.ts';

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
    // Light baked under the old collar can fall to a fifth of the light on the
    // cheek. Keep the skin and its own shadows, losing the old collar's shade
    // gradually at the jaw. Leave the mouth, animated on the head, alone.
    const body = measurements(Number(n.name.slice(6).split('/')[0]));
    for (const p of parts) {
      const c = p.color!;
      for (let i = 0, j = 0; i < c.length; i += 4, j += 3) {
        const h = p.position[j+1] - body[2];
        if (c[i+3] !== 64 || Math.abs(p.position[j]) > .12 || h >= .048) continue;
        if (h > .015 && c[i+1] === 17 && p.position[j+2] < body[3]-.075) continue;
        const fade = Math.min(1, (.048 - h) / .04);
        const under = Math.max(0, -p.normal[j+1]);
        c[i] = Math.max(c[i], Math.round(fade * (244 - 36*under)));
      }
    }
    return { ...n, parts };
  });
}
