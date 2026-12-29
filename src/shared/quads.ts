/** A saddle across a pair of axles. Metres to the right, up and aft of the centre of the wheelbase. */
interface Seat {
  grip: number[]; hip: number[]; peg: number[]; mate: number[]; rest: number[]; dials: number[];
}
/** Distance from the rocker pivot to either driven hub. */
export const TANDEM = .375;
/** A rocker may raise one hub this far above its pivot and lower the other by the same amount. */
export const ROCKER = .14;
export const CALL = 4;
export const QUADS = {
  buspass: { grip: [.263, .986, -.424], hip: [.761, .079], peg: [.14, .323, -.345], mate: [.866, .575], rest: [.246, .372, .216], dials: [12000, 160] },
  collie: { grip: [.359, 1.132, -.37], hip: [.962, .069], peg: [.27, .382, -.071], mate: [1.024, .503], rest: [.29, .477, .18], dials: [8000, 120] },
  bog: { grip: [.383, 1.218, -.292], hip: [1.044, .16], peg: [.29, .461, .029], mate: [1.117, .583], rest: [.307, .546, .2], dials: [9000, 160] },
  six: { grip: [.394, 1.181, -.31], hip: [1.024, .191], peg: [.308, .454, .082], mate: [1.115, .632], rest: [.33, .544, .437], dials: [16000, 280] },
  candles: { grip: [.355, 1.068, -.315], hip: [.91, .154], peg: [.25, .343, .045], mate: [.996, .572], rest: [.269, .438, .205], dials: [12000, 160] },
} satisfies Record<string, Seat>;
export type Quad = keyof typeof QUADS;
export const quad = (id: string): id is Quad => id in QUADS;
