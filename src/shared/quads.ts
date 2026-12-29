/** A saddle across a pair of axles. Metres to the right, up and aft of the centre of the wheelbase. */
interface Seat {
  grip: number[]; hip: number[]; peg: number[]; mate: number[]; rest: number[]; dials: number[];
}
/** Distance from the rocker pivot to either driven hub. */
export const TANDEM = .375;
export const QUADS = {
  six: { grip: [.394, 1.181, -.31], hip: [1.024, .191], peg: [.308, .454, .082], mate: [1.115, .632], rest: [.33, .544, .437], dials: [16000, 280] },
  candles: { grip: [.355, 1.068, -.315], hip: [.91, .154], peg: [.25, .343, .045], mate: [.996, .572], rest: [.27, .452, .37], dials: [12000, 160] },
} satisfies Record<string, Seat>;
export type Quad = keyof typeof QUADS;
export const quad = (id: string): id is Quad => id in QUADS;
