/** Seconds, shared by the person doing it and the picture on the tape. */
export const TUMBLE = 1.35, FLIGHT = .88, LID = 1.12;
/** Until the water boils again. */
export const BREW = 3.6;
/** Two conkers on strings: how long until they hang still, and when they knock. */
export const BONK = 2.6, TOCKS = [.14, .5, .86] as const;

/** What physics, picture, sound and drawing of a solo bike must agree on. Nobody outside this table asks which of them it is. */
export interface Frame {
  /** fork, from vertical */ readonly rake: number;
  /** of the swinging arm: height, aft */ readonly pivot: readonly [number, number];
  /** half span, height, aft */ readonly grip: readonly [number, number, number];
  /** where the pointers of the two clocks end: rpm, km/h */ readonly dials: readonly [number, number];
  /** The front comes up with the button. car.shed[2] is how far, [3] the stunt over a crest. */ readonly wheelie?: boolean;
  /** to the back wheel, and one hears it */ readonly chain?: boolean;
}
export const FRAME = {
  puddle: { rake: .385, pivot: [.475, .138], grip: [.347, 1.194, -.322], dials: [12000, 200], wheelie: true, chain: true },
  margherita: { rake: .237, pivot: [.272, .163], grip: [.282, 1.056, -.329], dials: [10000, 120] },
  billycan: { rake: .515, pivot: [.372, .205], grip: [.352, 1.132, -.172], dials: [8000, 160], chain: true },
  conker: { rake: .506, pivot: [.342, .19], grip: [.342, 1.083, -.178], dials: [10000, 140], chain: true },
  mousetrap: { rake: .48, pivot: [.452, .19], grip: [.357, 1.237, -.203], dials: [10000, 160], wheelie: true, chain: true },
} as const satisfies Record<string, Frame>;
export type Bike = keyof typeof FRAME;
/** anything but a solo bike: undefined */
export const frameOf = (id: string): Frame | undefined => (FRAME as Record<string, Frame>)[id];

/** The last few pizzas stay beside the track. */
export const PIZZAS = 6;
