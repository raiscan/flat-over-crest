import type { PrivateCar } from '../shared/privateer/cars';

/**
 * The road car behind each of ours, as its maker sold it: the dealer in the career for grown-ups has no other. Weight, power and seconds for a change of gear stand in
 * its line (src/shared/privateer/cars.ts); here is how the power comes. A car without an entry is the one of the normal game, tamed (`street` in workshop.ts).
 */
export interface Road {
  /** rpm */ limit: number;
  /** km/h at the limit: reverse, then as many gears as it had */ speeds: readonly number[];
  /** Nm at every 1000 rpm with full boost; only the shape counts, the line says how much */ torque: readonly number[];
  /** N per (m/s)^2 */ drag: number;
  /** how much of it comes from the turbocharger, rpm where that wakes up and where it is all there, and how fast */ turbo?: readonly [share: number, from: number, full: number, spool: number];
  /** only the front wheels are driven; its best differentials bring the others along */ front?: true;
}
export const ROAD: Partial<Record<PrivateCar, Road>> = {
  turnip: { limit: 7200, speeds: [30, 42, 65, 90, 118, 148], torque: [32, 52, 65, 75, 84, 81, 74, 62, 49], drag: .55, turbo: [.35, 2000, 3600, 3.5] },
  vesper: { limit: 6700, speeds: [40, 58, 85, 122, 174, 246], torque: [66, 110, 165, 265, 299, 290, 262, 180], drag: .47, turbo: [.5, 2300, 3500, 3] },
  tarn: { limit: 6500, speeds: [40, 58, 84, 121, 171, 240], torque: [78, 130, 230, 298, 295, 285, 253, 160], drag: .47, turbo: [.4, 1700, 2700, 5] },
  trophee: { limit: 6600, speeds: [40, 100, 130, 167, 214, 273, 345], torque: [228, 380, 690, 690, 690, 690, 645, 380], drag: .42, turbo: [.5, 900, 2200, 3.6] },
  dorata: { limit: 8500, speeds: [40, 80, 107, 143, 189, 249, 325], torque: [144, 240, 315, 390, 430, 470, 490, 480, 428, 320], drag: .5 },
  lama: { limit: 7600, speeds: [40, 66, 92, 128, 175, 238], torque: [54, 90, 150, 200, 226, 222, 212, 191, 130], drag: .42 },
  dado: { limit: 6500, speeds: [40, 52, 76, 111, 159, 226], torque: [66, 110, 220, 298, 290, 267, 215, 110], drag: .5, turbo: [.42, 1700, 2700, 5] },
  bock: { limit: 7200, speeds: [40, 60, 88, 127, 182, 258], torque: [66, 110, 170, 290, 348, 340, 328, 278, 120], drag: .5, turbo: [.55, 2400, 3700, 3] },
  fubuki: { limit: 7200, speeds: [40, 56, 82, 118, 168, 238], torque: [66, 110, 190, 275, 290, 275, 242, 170, 80], drag: .46, turbo: [.42, 2000, 3300, 4] },
  oni: { limit: 7600, speeds: [40, 58, 85, 122, 174, 246], torque: [84, 140, 260, 373, 365, 345, 317, 260, 130], drag: .5, turbo: [.42, 1500, 2900, 5] },
  baram: { limit: 6600, speeds: [40, 52, 72, 98, 133, 179, 240], torque: [96, 160, 275, 275, 275, 268, 239, 150], drag: .45, turbo: [.4, 1100, 1900, 6], front: true },
  pip: { limit: 6400, speeds: [40, 52, 79, 117, 172], torque: [39, 65, 88, 94, 99, 95, 86, 55], drag: .43 },
  bogey: { limit: 7200, speeds: [40, 56, 80, 112, 156, 216], torque: [57, 95, 125, 145, 159, 167, 161, 130, 70], drag: .4 },
  citizen: { limit: 8600, speeds: [40, 58, 84, 119, 168, 234], torque: [39, 65, 100, 118, 128, 133, 147, 157, 159, 120], drag: .39 },
  // two old diesels: all there at two thousand, all over at four
  errand: { limit: 4000, speeds: [26, 30, 49, 78, 122], torque: [63, 105, 130, 128, 112], drag: .8 },
  dripper: { limit: 4600, speeds: [25, 29, 47, 75, 118], torque: [60, 100, 124, 124, 108, 80], drag: 1.1 },
  teatime: { limit: 6600, speeds: [40, 58, 80, 108, 146, 197, 258], torque: [126, 210, 290, 320, 312, 302, 284, 220], drag: .39 },
};
