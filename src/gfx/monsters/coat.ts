import type { Node } from '../glb.ts';
import type { V } from './kit.ts';

export type Finish = { base: V; roughness: number; metallic?: number; opacity?: number; clearcoat?: number; emissive?: V };
const tyre: Finish = { base: [.048, .048, .049], roughness: .83 };
const finishes: Record<string, Finish> = {
  skin: { base: [.617, .314, .212], roughness: .71 }, crepe: { base: [.89, .85, .73], roughness: .98 },
  paint: { base: [.72, .72, .72], clearcoat: .8, roughness: .29 },
  helmet: { base: [.92, .91, .86], roughness: .19 }, suit: { base: [.086, .113, .135], roughness: .82 },
  visor: { base: [.012, .021, .025], roughness: .14 }, tyre, slick: tyre, trim: { base: [.012, .013, .016], roughness: .62 },
  torch: { base: [.59, .39, .87], roughness: .85 },
  brass: { base: [.83, .451, .082], metallic: .71, roughness: .263 },
  bronze: { base: [.354, .179, .077], metallic: .89, roughness: .39 },
  verdigris: { base: [.068, .214, .169], metallic: .17, roughness: .66 },
  metal_dark: { base: [.135, .142, .15], metallic: 1, roughness: .43 },
  metal_bright: { base: [.71, .74, .77], metallic: 1, roughness: .23 },
  cage: { base: [.25, .275, .29], roughness: .32, clearcoat: .49 }, rim: { base: [.47, .49, .51], metallic: .77, roughness: .36 },
  interior: { base: [.048, .049, .048], roughness: .62 }, glass: { base: [.13, .21, .24], roughness: .12, opacity: .27 },
  mirror: { base: [.73, .75, .77], metallic: 1, roughness: .04 },
  lamp_glass: { base: [.76, .81, .84], roughness: .09, opacity: .13 },
  lamp_head: { base: [.64, .63, .54], metallic: .34, emissive: [.99, .91, .72], roughness: .14 },
  lamp_drive: { base: [.9, .86, .66], emissive: [.97, .86, .65], roughness: .18 },
  lamp_tail: { base: [.32, .003, .006], roughness: .23, clearcoat: .7 }, lamp_brake: { base: [.61, .008, .009], roughness: .19, clearcoat: .76 },
  lamp_reverse: { base: [.78, .73, .67], roughness: .2 }, lamp_indicator: { base: [.94, .216, .006], roughness: .23, clearcoat: .65 },
  privet: { base: [.074, .29, .034], roughness: .72 },
  wood: { base: [.38, .177, .056], roughness: .67 }, rubber: { base: [.022, .023, .023], roughness: .86 },
  wool: { base: [.53, .019, .033], roughness: .93 },
  fur: { base: [.45, .365, .25], roughness: .9 }, scales: { base: [.113, .316, .195], roughness: .44, clearcoat: .27 },
  matt: { base: [.072, .078, .091], roughness: .95 }, fabric: { base: [.147, .16, .176], roughness: .95 },
  harness: { base: [.69, .042, .014], roughness: .75 }, dash: { base: [.43, .55, .51], roughness: .41 },
  disc: { base: [.52, .51, .49], metallic: 1, roughness: .44 },
};
export const colour = (hex: string): V => [1, 3, 5].map(i => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
}) as V;

export function colours(nodes: Node[]) {
  const table: Record<string, Finish> = {};
  for (const node of nodes) for (const p of node.parts) {
    const name = p.material;
    if (table[name]) continue;
    if (finishes[name]) table[name] = finishes[name];
    else if (/^bristle_[0-9a-fA-F]{6}$/.test(name)) table[name] = { base: colour('#' + name.slice(8)), roughness: .969 };
    else if (/^(?:bulb|fire)_[0-9a-fA-F]{6}$/.test(name)) table[name] = { base: colour('#' + name.slice(5)), roughness: .19 };
    else if (/^#[0-9a-f]{6}$/i.test(name)) table[name] = { base: colour(name), roughness: .5 };
    else throw Error('Unknown finish ' + name);
  }
  return table;
}
