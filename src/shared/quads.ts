/** A saddle across a pair of axles. Metres to the right, up and aft of the centre of the wheelbase. */
interface Seat {
  grip: number[]; hip: number[]; peg: number[]; mate: number[]; rest: number[]; dials: number[];
}
export const QUADS = {
  candles: { grip: [.355, 1.068, -.315], hip: [.91, .154], peg: [.25, .343, .045], mate: [.996, .572], rest: [.27, .452, .37], dials: [12000, 160] },
} satisfies Record<string, Seat>;
export type Quad = keyof typeof QUADS;
export const quad = (id: string): id is Quad => id in QUADS;
