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
  /** drag torque in Nm where the engine is much smaller than the works one */ engineBrake?: number;
  /** only the front wheels are driven; its best differentials bring the others along */ front?: true;
}
export const ROAD: Partial<Record<PrivateCar, Road>> = {
  vesper: { limit: 6700, speeds: [40, 58, 85, 122, 174, 246], torque: [66, 110, 165, 265, 299, 290, 262, 180], drag: .47, turbo: [.5, 2300, 3500, 3] },
  tarn: { limit: 6500, speeds: [40, 58, 84, 121, 171, 240], torque: [78, 130, 230, 298, 295, 285, 253, 160], drag: .47, turbo: [.4, 1700, 2700, 5] },
  rattlebag: { limit: 7500, speeds: [49, 67, 96, 127, 161, 202], torque: [97, 165, 217, 264, 288, 305, 296, 253, 191], drag: .61, engineBrake: 42 },
  trophee: { limit: 6600, speeds: [40, 100, 130, 167, 214, 273, 345], torque: [228, 380, 690, 690, 690, 690, 645, 380], drag: .42, turbo: [.5, 900, 2200, 3.6] },
  givre: { limit: 7000, speeds: [42, 57, 93, 131, 169, 209], torque: [38, 63, 94, 117, 132, 142, 140, 125, 77], drag: .337, engineBrake: 26 },
  bousculade: { limit: 6500, speeds: [42, 59, 94, 132, 172, 207], torque: [52, 89, 122, 185, 210, 205, 188, 137], turbo: [.438, 2240, 3760, 2.88], drag: .567, engineBrake: 27 },
  dorata: { limit: 8500, speeds: [40, 80, 107, 143, 189, 249, 325], torque: [144, 240, 315, 390, 430, 470, 490, 480, 428, 320], drag: .5 },
  pietrisco: { limit: 8500, speeds: [51, 75, 112, 156, 199, 247, 296, 361], torque: [208, 311, 376, 427, 465, 508, 548, 560, 536, 472], drag: .492, engineBrake: 65 },
  soprabito: { limit: 7200, speeds: [41, 65, 105, 149, 193, 233], torque: [164, 273, 339, 407, 462, 488, 500, 452, 370], drag: .983, engineBrake: 74 },
  lama: { limit: 7600, speeds: [40, 66, 92, 128, 175, 238], torque: [54, 90, 150, 200, 226, 222, 212, 191, 130], drag: .42 },
  sbuffo: { limit: 7500, speeds: [53, 72, 112, 157, 193, 237], torque: [119, 171, 196, 214, 223, 226, 222, 209, 166], drag: .487, engineBrake: 41 },
  dado: { limit: 6500, speeds: [40, 52, 76, 111, 159, 226], torque: [66, 110, 220, 298, 290, 267, 215, 110], drag: .5, turbo: [.42, 1700, 2700, 5] },
  bock: { limit: 7200, speeds: [40, 60, 88, 127, 182, 258], torque: [66, 110, 170, 290, 348, 340, 328, 278, 120], drag: .5, turbo: [.55, 2400, 3700, 3] },
  luggage: { limit: 7200, speeds: [54, 65, 103, 149, 190, 239, 297], torque: [82, 128, 201, 365, 410, 407, 367, 303, 207], drag: 0.44, turbo: [0.535, 2350, 3520, 3.53], engineBrake: 44 },
  fubuki: { limit: 7200, speeds: [40, 56, 82, 118, 168, 238], torque: [66, 110, 190, 275, 290, 275, 242, 170, 80], drag: .46, turbo: [.42, 2000, 3300, 4] },
  treeline: { limit: 6500, speeds: [46, 55, 95, 138, 188, 242], torque: [70, 109, 189, 240, 237, 229, 199, 135], drag: 0.56, turbo: [0.373, 1700, 3050, 4.3], engineBrake: 36 },
  oni: { limit: 7600, speeds: [40, 58, 85, 122, 174, 246], torque: [84, 140, 260, 373, 365, 345, 317, 260, 130], drag: .5, turbo: [.42, 1500, 2900, 5] },
  foldaway: { limit: 6000, speeds: [48, 57, 97, 141, 194, 242], torque: [85, 136, 219, 284, 263, 217, 150], drag: 0.44, turbo: [0.347, 1850, 3080, 3.71], engineBrake: 45 },
  tentpeg: { limit: 7000, speeds: [52, 66, 121, 173, 233, 279], torque: [128, 192, 267, 311, 343, 348, 319, 267], drag: 0.814, engineBrake: 63 },
  baram: { limit: 6600, speeds: [40, 52, 72, 98, 133, 179, 240], torque: [96, 160, 275, 275, 275, 268, 239, 150], drag: .45, turbo: [.4, 1100, 1900, 6], front: true },
  dressrehearsal: { limit: 21000, speeds: [45, 61, 99, 137, 175, 218, 260], torque: [770, 770, 770, 770, 770, 770, 760.5, 631, 547, 479, 419, 371, 324, 284, 249, 219, 194, 172, 153, 137, 122, 108, 81], drag: .472 },
  feedbag: { limit: 5800, speeds: [39, 48, 83, 124, 163], torque: [42, 66, 85, 99, 105, 95, 76], drag: 0.441, engineBrake: 23 },
  pip: { limit: 6400, speeds: [40, 52, 79, 117, 172], torque: [39, 65, 88, 94, 99, 95, 86, 55], drag: .43 },
  bogey: { limit: 7200, speeds: [40, 56, 80, 112, 156, 216], torque: [57, 95, 125, 145, 159, 167, 161, 130, 70], drag: .4 },
  citizen: { limit: 8600, speeds: [40, 58, 84, 119, 168, 234], torque: [39, 65, 100, 118, 128, 133, 147, 157, 159, 120], drag: .39 },
  highc: { limit: 9000, speeds: [55, 68, 106, 146, 187, 224, 267], torque: [64, 103, 134, 155, 175, 178, 181, 207, 218, 195, 131], drag: .351, engineBrake: 38 },
  curvy: { limit: 6800, speeds: [46, 51, 91, 135, 184, 232], torque: [75, 112, 143, 165, 180, 182, 172, 138], drag: .621, engineBrake: 34 },
  // two old diesels: all there at two thousand, all over at four
  errand: { limit: 4000, speeds: [26, 30, 49, 78, 122], torque: [63, 105, 130, 128, 112], drag: .8 },
  dripper: { limit: 4600, speeds: [25, 29, 47, 75, 118], torque: [60, 100, 124, 124, 108, 80], drag: 1.1 },
  teatime: { limit: 6600, speeds: [40, 58, 80, 108, 146, 197, 258], torque: [126, 210, 290, 320, 312, 302, 284, 220], drag: .39 },
  blur: { limit: 7000, speeds: [53, 61, 105, 151, 200, 253], torque: [74, 127, 220, 305, 310, 295, 251, 190], drag: .48, turbo: [.42, 1850, 3150, 4.5] },
  passe: { limit: 4700, speeds: [33, 43, 77, 115, 158, 201, 246], torque: [85, 157, 310, 278, 229, 137], drag: .41, turbo: [.48, 1150, 1960, 5.4], engineBrake: 37 },
  chaperone: { limit: 6200, speeds: [50.7, 50.85, 94.2, 135.46, 185.59], torque: [60, 98, 133, 149, 160, 152, 128, 80], drag: .47 },
  biscuit: { limit: 6500, speeds: [36, 49, 80, 118, 166], torque: [36, 56, 81, 98, 105, 99, 89, 63], drag: .43 },
  shortcrust: { limit: 6500, speeds: [49, 53, 88, 126, 168, 204, 243], torque: [63, 136, 235, 240, 240, 237, 215, 152], drag: 0.574, turbo: [0.442, 1100, 1820, 6.2], engineBrake: 32 },
  brolly: { limit: 5500, speeds: [28, 36, 60, 90, 125], torque: [24, 47, 61, 68, 65, 55.3, 41], drag: .518, engineBrake: 12 },
  flatpack: { limit: 6200, speeds: [35, 53, 88, 135, 196, 246], torque: [85, 129, 173, 222, 233, 215, 162, 100], drag: .59, turbo: [.36, 2100, 3350, 3] },
  snowbun: { limit: 5800, speeds: [33, 49, 82, 122, 169], torque: [56, 93, 121, 140, 142, 128, 99], drag: .497, engineBrake: 23 },
  boxroom: { limit: 6200, speeds: [48, 57, 99, 156, 216, 272], torque: [72, 122, 188, 241, 260, 251, 197, 130], drag: 0.493, turbo: [0.36, 2100, 3370, 3.35], engineBrake: 43 },
  cricket: { limit: 12500, engineBrake: 9, speeds: [31, 61, 82, 104, 128, 149, 166], torque: [10, 18, 26, 33, 40, 45, 47, 51, 55, 59, 62, 64, 58, 45], drag: .55 },
  knucklebone: { limit: 7000, speeds: [36, 48, 84, 119, 160, 201], torque: [25, 48, 86, 112, 116, 111, 100, 81], drag: .46, turbo: [.355, 1470, 3150, 7.1], engineBrake: 13 },
  halfstep: { limit: 9000, speeds: [22, 25, 36, 47, 58, 69, 80], torque: [57, 57, 57, 41.2, 29, 23, 19, 16.2, 14, 12.2], drag: .459 },
  quickmarch: { limit: 16000, speeds: [49, 64, 103, 145, 184, 226, 260], torque: [1050, 1050, 1050, 1050, 1050, 1050, 890, 743, 636, 551, 482, 420, 361, 313, 269, 228, 190, 148], drag: .316 },
  hedgefund: { limit: 7600, speeds: [44, 67, 97, 128, 159, 194, 229], torque: [67, 138, 211, 249, 277, 300, 275, 238.7, 193], drag: .659, engineBrake: 33 },
  turnip: { limit: 7500, engineBrake: 11, speeds: [29, 35, 57, 84, 114, 143], torque: [20, 34, 51, 63, 70, 69, 62, 53, 39], drag: .63, turbo: [.28, 1800, 3500, 5] },
  ladybird: { limit: 4600, speeds: [31, 35, 65, 101, 142], torque: [55, 82, 102, 103, 88, 53], drag: .55 },
  cabbage: { limit: 4100, speeds: [24, 29, 49, 79, 118], torque: [77, 129, 166, 159, 143, 79], drag: .78 },
  // As it leaves the builder, on the low boost pulley and two forward speeds.
  moonster: { limit: 5800, speeds: [32, 74, 143], torque: [840, 1140, 1430, 1540, 1490, 1318, 1020], drag: 1.72 },
  cattlegrid: { limit: 6200, speeds: [37, 37, 67, 104, 141, 172, 204], torque: [44, 83, 143, 145, 139, 119, 83, 61], drag: 0.484, turbo: [0.519, 1100, 1890, 6.43], engineBrake: 23 },
};
