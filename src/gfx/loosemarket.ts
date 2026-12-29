import { STOCK } from '../shared/market.ts';
import { loadGLB, type Node, type Part } from './glb.ts';

/** The houses and the traders draw from the same kit. Release our hold as soon as both have it. */
const waiting = new WeakMap<object, Promise<Node[]>>();
export function cityKit(stage: object): Promise<Node[]> {
  const known = waiting.get(stage);
  if (known) { waiting.delete(stage); return known; }
  const file = loadGLB('props/medina.glb').then(nodes => {
    // A length of bare kerb is the seat with its carpet taken up, at all three distances.
    const bare = nodes.filter(n => n.name.startsWith('bench/')).map(n => ({ ...n, name: n.name.replace('bench/', 'kerb/'),
      parts: n.parts.map(p => ({ ...p, index: p.index.filter(i => p.color![4 * i + 3] === 0) })) }));
    return nodes.concat(bare);
  });
  waiting.set(stage, file); return file;
}

/** Dress the kit in the materials shared by standing and broken props. The city keeps the originals.
 * Turn the handcart so its shafts lie along the long axis of the collision capsule. */
function dress(p: Part, name: string): Part {
  const color = p.color!.slice();
  for (let i = 0; i < color.length; i += 4) {
    const tile = color[i + 3] & 15;
    color[i + 3] = tile === 1 ? 2 : tile === 5 ? 1 : tile === 7 ? 5 : 0;
    if (tile === 6 || tile === 0) { color[i] *= .48; color[i + 1] *= .156; color[i + 2] *= .07; }
    if (tile === 1) { color[i] *= .64; color[i + 1] *= .43; color[i + 2] *= .28; }
    if (tile === 9) { color[i] *= .93; color[i + 1] *= .095; color[i + 2] *= .028; }
    if (tile === 2) { color[i] *= .04; color[i + 1] *= .22; color[i + 2] *= .54; }
    if (tile === 14) { color[i] *= .12; color[i + 1] *= .35; color[i + 2] *= .035; }
  }
  // The third basket stands in front of the other two. Centre the group over its footprint.
  if (name.startsWith('baskets/')) return { ...p, color, position: p.position.map((a, i) => i % 3 === 2 ? a + .25 : a) };
  if (!name.startsWith('cart/')) return { ...p, color };
  const turn = (v: Float32Array, offset: number) => v.map((a, i) => i % 3 === 0 ? v[i + 2] + offset : i % 3 === 2 ? -v[i - 2] : a);
  return { ...p, color, position: turn(p.position, .65), normal: turn(p.normal, 0) };
}

export function marketModels(nodes: Node[]): Node[] {
  return nodes.filter(n => Object.hasOwn(STOCK, n.name.split('/')[0])).map(n =>
    ({ ...n, name: 'market:' + n.name, parts: n.parts.map(p => dress(p, n.name)) }));
}
