/** the houses of the village as art/place_noel/things.py builds them: metres, the front looks along -Z */
export interface House { w: number; d: number; /** half the width across the ridge, half its length, height of the eaves and of the ridge */ half: number; long: number; low: number; ridge: number; /** the gable looks at the street */ gable: boolean; door: number; /** chimney top */ smoke: [number, number, number] }
const BASE = 0.45, OVER = 0.55;
export const HOUSES: House[] = ([[8.4, 6.2, 2.9, 3.3, -1.0], [6.2, 7.4, 2.7, 3.4, 1.0], [10.6, 6.4, 4.9, 3.1, -1.2]] as const).map(([w, d, wall, rise, door], kind) => {
  const gable = kind === 1, half = (gable ? w : d) / 2, long = (gable ? d : w) / 2, slope = rise / half, ridge = BASE + wall + rise, x = gable ? 0.5 : w * 0.22, z = gable ? d * 0.18 : 0.35;
  return { w, d, half, long, low: BASE + wall - OVER * slope, ridge, gable, door, smoke: [x, ridge - (gable ? 0.5 : 0.35) * slope + 1.55, z] };
});
