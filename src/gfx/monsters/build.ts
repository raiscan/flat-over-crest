import { type Monster, Kit, type V } from './kit.ts';
import { frame } from './frame.ts';

type Finish = { base: V; roughness: number; metallic?: number; opacity?: number; clearcoat?: number; emissive?: V };
export const finishes: Record<string, Finish> = {
  helmet: { base: [.92, .91, .86], roughness: .19 }, suit: { base: [.086, .113, .135], roughness: .82 },
  visor: { base: [.012, .021, .025], roughness: .14 }, tyre: { base: [.022, .023, .025], roughness: .79 }, trim: { base: [.012, .013, .016], roughness: .62 },
  metal_dark: { base: [.135, .142, .15], metallic: 1, roughness: .43 },
  metal_bright: { base: [.71, .74, .77], metallic: 1, roughness: .23 },
  cage: { base: [.33, .35, .37], roughness: .28, clearcoat: .55 }, rim: { base: [.43, .445, .46], roughness: .34 },
  interior: { base: [.048, .049, .048], roughness: .62 }, glass: { base: [.13, .21, .24], roughness: .12, opacity: .27 },
};

export function drawTruck(id: Monster, lod: number) {
  const k = new Kit(id, lod);
  frame(k);
  k.box('cage', [0, k.floor + .168, 0], [1.96, .31, k.tail * 2], .08);
  k.box('cage', [0, k.floor + 1.15, k.cab], [1.76, .117, 1.26], .046);
  return k.finish();
}

export function proxyTruck(id: Monster) {
  const k = new Kit(id, 2), { radius, track, tyre } = k.spec;
  k.box('trim', [0, k.floor + .12, 0], [1.93, .62, k.tail * 2]);
  k.box('trim', [0, k.floor + .85, k.cab], [1.76, .74, 1.44]);
  k.both(s => k.both(end => k.box('trim', [s * track * .5, radius, end * k.spec.wheelbase * .5], [tyre * 2, radius * 1.8, radius * 1.8])));
  return k.finish();
}
