/** Seconds, shared by the person doing it and the picture on the tape. */
export const TUMBLE = 1.35, FLIGHT = .88, LID = 1.12;

/** What physics, picture, sound and drawing of a solo bike must agree on. Nobody outside this table asks which of them it is. */
export interface Frame {
  /** fork, from vertical */ readonly rake: number;
  /** of the swinging arm: height, aft */ readonly pivot: readonly [number, number];
  /** half span, height, aft */ readonly grip: readonly [number, number, number];
  /** where the pointers of the two clocks end: rpm, km/h */ readonly dials: readonly [number, number];
  /** The front comes up with the button. car.shed[2] is how far, [3] the stunt over a crest. */ readonly wheelie?: boolean;
  /** to the back wheel, and one hears it */ readonly chain?: boolean;
  /** lamp and clocks are on a fairing that stays where it is when the bars turn */ readonly still?: boolean;
  /** it was drawn on road tyres; else on knobs. The other kinds are made in src/gfx/biketyres.ts */ readonly road?: boolean;
}
export const FRAME = {
  puddle: { rake: .385, pivot: [.475, .138], grip: [.347, 1.194, -.322], dials: [12000, 200], wheelie: true, chain: true },
  margherita: { rake: .237, pivot: [.272, .163], grip: [.282, 1.056, -.329], dials: [10000, 120], road: true },
  billycan: { rake: .515, pivot: [.372, .205], grip: [.352, 1.132, -.172], dials: [8000, 160], chain: true },
  conker: { rake: .506, pivot: [.342, .19], grip: [.342, 1.083, -.178], dials: [10000, 140], chain: true },
  mousetrap: { rake: .48, pivot: [.452, .19], grip: [.357, 1.237, -.183], dials: [13000, 140], chain: true },
  lighthouse: { rake: .489, pivot: [.465, .205], grip: [.38, 1.29, -.187], dials: [10000, 200], chain: true, still: true },
  elbows: { rake: .489, pivot: [.435, .17], grip: [.39, 1.21, -.18], dials: [10000, 180] },
  carryon: { rake: .445, pivot: [.35, .315], grip: [.375, 1.108, -.374], dials: [8000, 300], chain: true, still: true, road: true },
  organetto: { rake: .471, pivot: [.335, .215], grip: [.32, 1.052, -.19], dials: [10000, 260], chain: true, road: true },
  teaspoon: { rake: .436, pivot: [.282, .225], grip: [.123, .655, -.243], dials: [18000, 180], chain: true, still: true, road: true },
} as const satisfies Record<string, Frame>;
export type Bike = keyof typeof FRAME;
/** anything but a solo bike: undefined */
export const frameOf = (id: string): Frame | undefined => (FRAME as Record<string, Frame>)[id];

/** The last few pizzas stay beside the track. */
export const PIZZAS = 6;
