/** Seconds, shared by the person doing it and the picture on the tape. */
export const TUMBLE = 1.35, FLIGHT = .88, LID = 1.12;

/** Fork rake from vertical, rear pivot (height, aft), grips (half span, height, aft). */
export const FRAME = {
  puddle: { rake: .385, pivot: [.475, .138], grip: [.347, 1.194, -.322] },
  margherita: { rake: .237, pivot: [.272, .163], grip: [.282, 1.056, -.329] },
} as const;

/** The last few pizzas stay beside the track. */
export const PIZZAS = 6;
