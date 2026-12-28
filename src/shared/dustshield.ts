/**
 * The shield of Dust Run '27: a machine flying up a dune into the sun. As plain shapes, for the pages (src/ui/shields.ts) and as the sticker on the machine of whoever has arrived (src/shared/stickers.ts).
 * Everything lies in a field 260 wide and 210 high.
 */
import type { DustClass } from './dust.ts';

/** one shape: filled, or a line `w` wide. `at`: where its zero lies, how far it is turned (degrees), how big it is. `inside`: cut off at the edge of the shield */
export interface Layer { d: string; fill?: string; line?: string; w?: number; at?: readonly [x: number, y: number, turn: number, size: number]; inside?: true }
export const SHELL = 'M130 4C158 17 190 21 218 19C222 88 206 158 130 204C54 158 38 88 42 19C70 21 102 17 130 4Z';
const INK = '#f3f0e8', DARK = '#1d120b', ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Seen from the side, the nose to the right, the wheels on y = 0; about 120 long */
const MACHINE: Record<DustClass, readonly (readonly [d: string, w?: number])[]> = {
  car: [['M4 -14Q2 -27 8 -31L15 -33L31 -48Q35 -52 43 -52H70Q77 -52 83 -46L95 -34L112 -30Q119 -28 119 -20L118 -12H109A14 14 0 0 0 81 -12H45A14 14 0 0 0 17 -12H5ZM37 -46L27 -35H50V-46ZM55 -46V-35H85L77 -43Q74 -46 69 -46Z'], ['M2 -45L21 -46L19 -41L4 -38ZM8 -39H13V-30H8ZM108 -38H118V-29H108ZM50 -57H62V-51H46Z'], [ring(31, -10, 10)], [ring(95, -10, 10)]],
  bike: [[ring(18, -14, 12), 5.5], [ring(98, -14, 12), 5.5], ['M98 -14L82 -50', 6], ['M18 -14L50 -22', 6], ['M36 -20L62 -14L74 -26L86 -44L82 -52L66 -50L54 -40L24 -44L10 -52L8 -48L28 -34Z'], ['M78 -48L88 -68L94 -64L88 -42Z'], ['M8 -30L34 -34L36 -28L10 -22Z'], ['M52 -20L64 -36L48 -58', 9], ['M47 -56L62 -82', 14], ['M62 -78L72 -62L86 -58', 7], [ring(70, -94, 10)], ['M72 -101L88 -98L87 -94L74 -93Z']],
  truck: [['M2 -18V-76Q2 -80 6 -80H76V-18H46A17 17 0 0 0 12 -18ZM80 -18V-76Q80 -80 84 -80H104Q110 -80 112 -74L119 -44V-14H113A17 17 0 0 0 79 -18ZM90 -72V-48H112L107 -69Q106 -72 103 -72Z'], ['M12 -86H66V-82H12ZM88 -88H106V-83H88ZM116 -34H124V-16H116Z'], [ring(29, -13, 13)], [ring(96, -13, 13)]],
};
/** letters 52 high */
const LETTER: Record<string, readonly [width: number, d: string]> = {
  D: [40, 'M0 0H26Q40 0 40 14V38Q40 52 26 52H0ZM12 10V42H22Q28 42 28 36V16Q28 10 22 10Z'], U: [38, 'M0 0H12V38Q12 42 16 42H22Q26 42 26 38V0H38V40Q38 52 26 52H12Q0 52 0 40Z'], N: [40, 'M0 0H12L28 30V0H40V52H28L12 22V52H0Z'], T: [36, 'M0 0H36V10H24V52H12V10H0Z'], ' ': [10, ''], "'": [10, 'M0 0H10V9L5 19H0Z'],
  S: [37, 'M37 16H25V14Q25 10 21 10H16Q12 10 12 14V17Q12 21 16 21.5L26 23Q37 25 37 35V40Q37 52 25 52H12Q0 52 0 40V36H12V38Q12 42 16 42H21Q25 42 25 38V36Q25 32 21 31.5L11 30Q0 28 0 18V12Q0 0 12 0H25Q37 0 37 12Z'], R: [40, 'M0 0H26Q38 0 38 12V20Q38 29 30 31L40 52H27L19 33H12V52H0ZM12 10V24H22Q26 24 26 20V14Q26 10 22 10Z'],
  2: [37, 'M0 16V12Q0 0 12 0H25Q37 0 37 12V17Q37 23 33 27L14 42H37V52H0V42L23 22Q25 20 25 17V14Q25 10 21 10H16Q12 10 12 14V16Z'], 7: [36, 'M0 0H36V10L20 52H7L23 10H0Z'],
};
function word(text: string, x: number, y: number, k: number, fill: string): Layer[] {
  const gap = 8, wide = [...text].reduce((w, c) => w + LETTER[c]![0] + gap, -gap) * k, out: Layer[] = []; let at = x - wide / 2; for (const c of text) { const [w, d] = LETTER[c]!; if (d) out.push({ d, fill, at: [at, y, 0, k] }); at += (w + gap) * k; } return out;
}

export function dustShield(c: DustClass): Layer[] {
  const size = c === 'truck' ? 0.88 : 0.95, fly: readonly [number, number, number, number] = [c === 'bike' ? 74 : 71, 111, -21, size];
  return [
    { d: SHELL, fill: INK }, { d: 'M30 0H230V210H30Z', fill: '#e8862a', inside: true }, { d: 'M30 60H230V210H30Z', fill: '#f2a23c', inside: true }, { d: 'M30 88H230V210H30Z', fill: '#f8c266', inside: true }, { d: ring(178, 52, 24), fill: '#fff0c4', inside: true },
    // far dunes, and the one that throws it into the sky
    { d: 'M30 118C66 96 92 106 118 100S196 84 236 104V140H30Z', fill: '#d9762b', inside: true }, { d: 'M30 150C78 146 112 122 140 98C146 93 152 93 156 100C172 128 200 134 236 136V210H30Z', fill: '#a84d1c', inside: true }, { d: 'M140 98C146 93 152 93 156 100C172 128 200 134 236 136V210H150C166 170 160 128 140 98Z', fill: '#7a3413', inside: true },
    // sand in the air behind it
    ...([[64, 122, 9], [52, 131, 11], [80, 119, 6], [41, 142, 12], [69, 134, 6]] as const).map(([x, y, r]): Layer => ({ d: ring(x, y, r), fill: '#ffe2ae', inside: true })),
    ...MACHINE[c].map(([d, w]): Layer => (w ? { d, line: DARK, w, at: fly } : { d, fill: DARK, at: fly })),
    { d: 'M8 134H252L242 158L252 182H8L18 158Z', fill: DARK, line: INK, w: 4.5 }, ...word('DUST RUN', 130, 143, 0.58, INK), ...word("'27", 130, 187, 0.23, INK),
  ];
}
