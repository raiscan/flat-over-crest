import type { WheelState } from '../../contracts.ts';

/** The two patches in a row sometimes belong to the same tyre. Count it only once, with its whole load. */
export function paired(wheels: readonly { px: number; pz: number; contact: boolean }[], i: number) {
  const wheel = wheels[i], mate = wheels[i ^ 1];
  return wheels.length === 4 && wheel.px === mate.px && wheel.pz === mate.pz && wheel.contact === mate.contact;
}

type Patch = Pick<WheelState, 'contact' | 'surface' | 'wet' | 'px' | 'py' | 'pz' | 'slipLong' | 'slipLat' | 'load'>;

/** The board looks ahead and behind for balance. Only the tread under the hub leaves a mark. */
export class Tread {
  contact = false; surface: Patch['surface'] = 0; wet = 0; px = 0; py = 0; pz = 0; slipLong = 0; slipLat = 0; load = 0; spin = 0;
  under(w: readonly Patch[]) {
    const a = w[0], b = w[2];
    this.contact = a.contact || b.contact;
    this.px = .5 * (a.px + b.px); this.pz = .5 * (a.pz + b.pz); this.py = .5 * (a.py + b.py);
    this.surface = (a.load > b.load ? a : b).surface; this.wet = Math.max(a.wet, b.wet);
    this.slipLong = .5 * (a.slipLong + b.slipLong); this.slipLat = .5 * (a.slipLat + b.slipLat);
    this.load = a.load + b.load + w[1].load + w[3].load;
    return this;
  }
}
