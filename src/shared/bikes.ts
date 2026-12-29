/** Seconds, shared by the person doing it and the picture on the tape. */
export const TUMBLE = 1.35, FLIGHT = .88, LID = 1.12;

/** How far a deckchair goes back in two notches, radians. */
export const RECLINE = .2;
/** Until there is enough steam for the whistle again, and how long it blows. */
export const STEAM = 5.6, WHISTLE = 2.3;
/** The cranks of the Kettle on its back wheel: radius, length of the rod, where the right pin stands when nothing has turned yet; the left one is a quarter turn ahead. The crosshead stands there on its way from the cylinder to the axle. */
export const CRANK = { r: .062, rod: .25, phase: .9, from: [.3, .15], to: [.355, .75], rest: .21 } as const;
/** Until the drum has rinsed and can spin again, and how long it spins. */
export const RINSE = 6.4, SPIN = 1.5;
/** Seconds until the pan is hot again, and how long it spits. */
export const PAN = 5.2, SPIT = 2.1;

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
  toaster: { rake: .393, pivot: [.395, .2], grip: [.232, .821, -.285], dials: [14000, 330], chain: true, still: true, road: true },
  settee: { rake: .506, pivot: [.335, .3], grip: [.35, 1.041, -.125], dials: [7000, 240], still: true, road: true },
  tembo: { rake: .48, pivot: [.45, .215], grip: [.375, 1.135, -.25], dials: [10000, 240], chain: true, still: true },
  tabby: { rake: .428, pivot: [.425, .205], grip: [.341, 1.078, -.253], dials: [12000, 260], chain: true, still: true, road: true },
  carousel: { rake: .445, pivot: [.398, .205], grip: [.398, 1.021, -.222], dials: [10000, 220], chain: true },
  longweekend: { rake: .89, pivot: [.345, .465], grip: [.33, 1.497, .43], dials: [7000, 180], chain: true, road: true },
  fullenglish: { rake: .559, pivot: [.345, .33], grip: [.425, 1.088, -.159], dials: [7000, 220], road: true },
  boilwash: { rake: .41, pivot: [.4, .21], grip: [.232, .821, -.285], dials: [13000, 320], chain: true, still: true, road: true },
  secondwind: { rake: .34, pivot: [.32, .09], grip: [.32, 1.18, -.22], dials: [6000, 160], road: true, still: true },
  kettle: { rake: .419, pivot: [.355, .4], grip: [.32, 1.09, -.016], dials: [1000, 100], road: true },
} as const satisfies Record<string, Frame>;
export type Bike = keyof typeof FRAME;
/** anything but a solo bike: undefined */
export const frameOf = (id: string): Frame | undefined => (FRAME as Record<string, Frame>)[id];

/** The last few pizzas stay beside the track. */
export const PIZZAS = 6;
