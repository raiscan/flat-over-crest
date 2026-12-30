import type { Node, Part } from '../glb.ts';
import { take } from '../arms.ts';
import { measurements } from './pose.ts';

/** Three silhouettes cover every figure beyond the second change of distance. Include the ones with the flags. */
export function silhouettes(nodes: Node[]) {
  return nodes.filter(n => !n.name.endsWith('/2') || /^person(0|1|16)\//.test(n.name));
}

export type Weather = 'wet' | 'warm' | 'snow';

// One cast, three sets of hats. The mouth and the eyes travel with it. Keep
// the hair under the right hat, and mittens for the snow. Only in the distance
// do hands belong to a body; near by everybody has the one of handmesh.ts.
function keep(p: Part, name: string, id: number, weather: Weather) {
  const common = name === 'cast', hands = name === 'hands';
  const part = take(p, (i, j, k) => {
    const tile = p.color![4*i+3];
    if (tile === 64) {
      const x = Math.abs(p.position[3*i]+p.position[3*j]+p.position[3*k])/3;
      return common ? x < .118 : hands && x > .30;
    }
    if (hands) return false;
    const joint = p.color![4*i+1] >> 4;
    if (common) return tile === 70;
    if (tile === 66) return joint === 1 || weather === 'snow' && (joint === 3 || joint === 5);
    return tile === 65 || tile === 71 || tile === 74 || tile === 79;
  });
  part.material = name;
  if (name === weather && (id === 1 || id === 5)) {
    // The short bob ends in a staircase of cut triangles below the hat.
    // Let the edge curl back from the temple towards the neck.
    const b = measurements(id), pos = part.position;
    for (let j = 0; j < pos.length; j += 3) {
      if (part.color![j/3*4+3] !== 65) continue;
      const low = b[2]+.08-pos[j+1];
      if (low <= 0 || Math.abs(pos[j]) < .046) continue;
      pos[j+2] = Math.max(pos[j+2], b[3]-.099 + low*.52);
    }
  }
  if (hands) {
    // A bare wrist used to be under a sleeve. Take the shadow out of the
    // overlap only, measuring along each forearm rather than across the palm.
    const b = measurements(id), x = b[10]-b[7], y = b[11]-b[8], z = b[12]-b[9], len = Math.hypot(x,y,z);
    const pos = part.position, c = part.color!;
    for (let i = 0, j = 0; i < c.length; i += 4, j += 3) {
      const d = ((Math.abs(pos[j])-b[10])*x + (pos[j+1]-b[11])*y + (pos[j+2]-b[12])*z) / len;
      if (d < .041) c[i] = Math.max(c[i], Math.round(242 * Math.min(1, (.041-d)/.03)));
    }
  }
  if (common) {
    // Light baked under the old collar can fall to a fifth of the light on the
    // cheek. Keep the skin and its own shadows, losing the old collar's shade
    // gradually at the jaw. Leave the mouth, animated on the head, alone.
    const body = measurements(id);
    const c = part.color!;
    for (let i = 0, j = 0; i < c.length; i += 4, j += 3) {
      const h = part.position[j+1] - body[2];
      if (c[i+3] !== 64 || h >= .048) continue;
      if (h > .015 && c[i+1] === 17 && part.position[j+2] < body[3]-.075) continue;
      // The old shirt covered the slopes from the neck to the shoulders.
      // Fold their tips down inside the new neckline, including when waving.
      if (h < -.018) {
        const tucked = Math.min(1, (-h-.018)*30) * Math.min(1, Math.max(0,(Math.abs(part.position[j])-.042)*25));
        part.position[j] *= 1-.43*tucked;
        part.position[j+1] -= .072*tucked;
        part.position[j+2] += (body[3]-part.position[j+2])*.4*tucked;
        if ((c[i+1]&15) === 2 || (c[i+1]&15) === 4) c[i+2] = Math.round(c[i+2]*(1-tucked));
      }
      const fade = Math.min(1, (.048 - h) / .04);
      const under = Math.max(0, -part.normal[j+1]);
      c[i] = Math.max(c[i], Math.round(fade * (244 - 36*under)));
    }
  }
  return part;
}

/** Take the same pieces at the bench and on a page served from source. */
export function cast(nodes: Node[], weather: Weather) {
  if (nodes[0]?.parts[0]?.material === 'cast' || nodes.some(n => n.parts[0]?.material === weather)) return nodes;
  const names = weather === 'wet' ? ['cast', 'hands', weather] : [weather];
  return silhouettes(nodes).map(n => {
    if (!n.name.startsWith('person')) return n;
    const id = Number(n.name.slice(6).split('/')[0]);
    const parts = n.parts.flatMap(p => names.map(name => keep(p, name, id, weather))).filter(p => p.index.length);
    return { ...n, parts };
  }).filter(n => n.parts.length);
}

export function faces(nodes: Node[], weather: Weather = 'wet', other: Node[] = []) {
  const heads = cast(nodes, 'wet');
  if (weather === 'wet') return heads;
  const hats = new Map(cast(other, weather).map(n => [n.name, n.parts]));
  return heads.map(n => {
    if (!n.name.startsWith('person')) return n;
    const parts = n.parts.filter(p => p.material === 'cast' || weather === 'warm' && p.material === 'hands');
    return { ...n, parts: parts.concat(hats.get(n.name) ?? []) };
  });
}
