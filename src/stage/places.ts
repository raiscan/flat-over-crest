import { Surface, type PlaceId, type SurfaceId } from '../contracts.ts';

/** Everything that makes one place different from another, in one table. */
export interface PlaceParams {
  tarmac: boolean; snow: boolean;
  surface: SurfaceId;
  /** half width of the running surface for difficulty 0 and 1 */
  half: [number, number];
  /** sideways grip used for estimating speed, m/s2 */
  grip: number;
  topSpeed: number;
  /** steepest the road may climb */
  maxGrade: number;
  /** ditch depth, metres (0 = none) */
  ditch: number;
  /** slope of cut banks and of filled sides, rise per metre */
  cutSlope: number; fillSlope: number;
  /** how bumpy the running surface is, 0..1 */
  rough: number;
  /** how rough the untouched ground is, 0..1 */
  wild: number;
  /** wetness of the road when nothing special happens, 0..1, and how many puddles */
  wet: number; puddles: number;
  /** steepest natural slope close to the stage */
  steepest: number;
  droplets: number; dropStrength: number;
  /** forest: share of the land, trees per m2 near the road */
  forest: number; density: number;
  jumps: number;
}

export const PLACE: Record<PlaceId, PlaceParams> = {
  glen: {
    tarmac: false, snow: false, surface: Surface.Gravel, half: [3.9, 3.15], grip: 7.0, topSpeed: 42, maxGrade: 0.13, ditch: 0.5, cutSlope: 1.25, fillSlope: 0.62,
    rough: 0.7, wild: 0.8, wet: 0.42, puddles: 1,
    steepest: 0.62,
    droplets: 0.05, dropStrength: 0.25, forest: 0.62, density: 0.075, jumps: 2,
  },
  jarvi: {
    tarmac: false, snow: false, surface: Surface.Gravel, half: [4.2, 3.5], grip: 7.4, topSpeed: 50, maxGrade: 0.12, ditch: 0.35, cutSlope: 0.9, fillSlope: 0.5,
    rough: 0.3, wild: 0.5, wet: 0.05, puddles: 0.08,
    steepest: 0.42,
    droplets: 0.0, dropStrength: 0.3, forest: 0.8, density: 0.07, jumps: 4,
  },
  fjell: {
    tarmac: false, snow: true, surface: Surface.Snow, half: [3.9, 3.2], grip: 5.0, topSpeed: 42, maxGrade: 0.1, ditch: 0.1, cutSlope: 0.9, fillSlope: 0.55,
    rough: 0.25, wild: 0.45, wet: 0, puddles: 0,
    steepest: 0.5,
    droplets: 0.05, dropStrength: 0.3, forest: 0.6, density: 0.06, jumps: 2,
  },
  col: {
    tarmac: true, snow: false, surface: Surface.WetTarmac, half: [3.4, 3.05], grip: 7.6, topSpeed: 46, maxGrade: 0.105, ditch: 0.25, cutSlope: 1.9, fillSlope: 1.15,
    rough: 0.12, wild: 1, wet: 0.5, puddles: 0.35,
    steepest: 0.95,
    droplets: 0.1, dropStrength: 0.35, forest: 0.45, density: 0.045, jumps: 0,
  },
  terra: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [4.0, 3.3], grip: 6.8, topSpeed: 44, maxGrade: 0.13, ditch: 0.25, cutSlope: 1.4, fillSlope: 0.7,
    rough: 0.85, wild: 0.9, wet: 0, puddles: 0,
    steepest: 0.85,
    droplets: 0.3, dropStrength: 0.8, forest: 0.2, density: 0.02, jumps: 2,
  },
};
