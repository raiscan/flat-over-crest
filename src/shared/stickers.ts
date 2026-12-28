/**
 * The stickers themselves, drawn by code when they are first needed: the car (src/gfx/wrap.ts) and the page they are chosen on (src/ui/stickers.ts) use the same
 * pictures. Every drawing fills a square from -100 to 100; on the car that is 16 to 34 cm, so a line of 7 is about 8 mm.
 */
import type { WrapId } from '../contracts.ts';
import { dustShield, SHELL } from './dustshield.ts';

export type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Draw = (c: Pen) => void;
const INK = '#20140f', WHITE = '#fdfbf4';

// ------------------------------------------------------------------------------------------------ the pencil case

const fill = (c: Pen, d: string, tone: string) => { c.fillStyle = tone; c.fill(new Path2D(d)); };
const line = (c: Pen, d: string, width = 7, tone = INK) => { c.strokeStyle = tone; c.lineWidth = width; c.stroke(new Path2D(d)); };
/** a shape with an outline; `inside` is cut off at its edge: shadows, spots, light */
function shape(c: Pen, d: string, tone: string, inside: [string, string][] = [], width = 7): void {
  const p = new Path2D(d); c.fillStyle = tone; c.fill(p);
  if (inside.length) { c.save(); c.clip(p); for (const [q, t] of inside) fill(c, q, t); c.restore(); }
  if (width) { c.strokeStyle = INK; c.lineWidth = width; c.stroke(p); }
}
const ring = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const at = (c: Pen, x: number, y: number, turn: number, size: number, draw: Draw) => { c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.scale(size, size); draw(c); c.restore(); };
/** a big shiny eye that looks somewhere: -1..1 both ways */
function eye(c: Pen, x: number, y: number, r: number, lookX = 0, lookY = 0, pupil = 0.56, width = 6): void {
  shape(c, ring(x, y, r, r * 1.12), WHITE, [], width); const px = x + lookX * r * (0.92 - pupil), py = y + lookY * r * (1.04 - pupil);
  fill(c, ring(px, py, r * pupil), INK); fill(c, ring(px + r * 0.17, py - r * 0.2, r * 0.19), WHITE); fill(c, ring(px - r * 0.2, py + r * 0.2, r * 0.09), WHITE);
}
/** an open laughing mouth, `w` to each side */
const laugh = (c: Pen, x: number, y: number, w: number, h = w * 1.05) => shape(c, `M${x - w} ${y}Q${x} ${y + h * 0.22} ${x + w} ${y}C${x + w * 0.95} ${y + h * 0.75} ${x + w * 0.45} ${y + h} ${x} ${y + h}S${x - w * 0.95} ${y + h * 0.75} ${x - w} ${y}Z`, '#7a1420', [[ring(x + w * 0.1, y + h * 1.02, w * 0.62, h * 0.42), '#ff6f7d'], [`M${x - w} ${y - 4}H${x + w}V${y + h * 0.27}Q${x} ${y + h * 0.42} ${x - w} ${y + h * 0.27}Z`, WHITE]], 5.5);
const smile = (c: Pen, x: number, y: number, w: number, width = 6) => line(c, `M${x - w} ${y}Q${x} ${y + w * 1.15} ${x + w} ${y}`, width);
const cheeks = (c: Pen, x: number, y: number, apart: number, tone: string, r = 9) => { for (const s of [-1, 1]) fill(c, ring(x + s * apart, y, r, r * 0.68), tone); };
const shades = (c: Pen, x: number, y: number, w: number) => { // sunglasses
  line(c, `M${x - w * 1.12} ${y - w * 0.1}L${x - w} ${y - w * 0.14}M${x + w} ${y - w * 0.14}L${x + w * 1.12} ${y - w * 0.1}`, 7);
  for (const s of [-1, 1]) shape(c, `M${x + s * w * 0.1} ${y - w * 0.26}H${x + s * w}C${x + s * w * 1.05} ${y + w * 0.36} ${x + s * w * 0.72} ${y + w * 0.5} ${x + s * w * 0.52} ${y + w * 0.5}S${x + s * w * 0.08} ${y + w * 0.3} ${x + s * w * 0.1} ${y - w * 0.26}Z`, '#23272e', [[`M${x + s * w * 0.55 - w * 0.02} ${y - w * 0.3}l${w * 0.22} 0l${-w * 0.34} ${w * 0.9}l${-w * 0.2} 0Z`, '#7fc4e8']], 5);
  line(c, `M${x - w * 0.14} ${y - w * 0.18}Q${x} ${y - w * 0.3} ${x + w * 0.14} ${y - w * 0.18}`, 7);
};

// ------------------------------------------------------------------------------------------------ bananas

const YELLOW = '#ffd52b', RIPE = '#f3a70c', PALE = '#fff0a0';
/** hangs from its stem at the top and bends to the left at the foot; its fat belly has room for a face */
const banana: Draw = c => {
  shape(c, 'M8 -92L27 -93C27 -82 30 -74 38 -64C70 -24 62 38 14 74C-2 86 -22 92 -32 87C-40 82 -36 72 -28 67C-18 58 -16 36 -20 8C-23 -20 -14 -48 6 -66C12 -73 10 -82 8 -92Z', YELLOW,
    [['M38 -64C70 -24 62 38 14 74C-2 86 -22 92 -32 87C10 74 48 34 44 -14C42 -36 36 -52 26 -64Z', RIPE], ['M-10 -30C-18 -8 -14 22 -13 40C-7 22 -10 -4 -2 -34C0 -44 -6 -42 -10 -30Z', PALE], ['M0 -100H40V-78Q24 -72 4 -78Z', '#8a6a2a'], ['M-50 64L-20 72L-14 100H-50Z', '#5d3d1c']]);
};
const peel: Draw = c => { // half undressed, and somebody has had a bite already
  shape(c, 'M-30 20C-34 -14 -24 -46 -6 -66C2 -76 8 -84 16 -86C18 -76 26 -72 34 -76C36 -66 46 -64 52 -66C48 -50 34 -34 30 -14C28 0 30 10 32 20Z', '#fff3cf', [['M54 -70C44 -46 34 -34 32 -14C30 0 32 12 36 24H18C14 -10 24 -42 42 -66Z', '#f0d48e'], ['M-22 -20C-18 -38 -10 -50 0 -60L4 -54C-6 -44 -12 -32 -15 -18Z', '#ffffff'], ['M10 -92L16 -86C18 -76 26 -72 34 -76C36 -66 46 -64 52 -66L46 -56C36 -54 30 -60 28 -66C18 -64 10 -72 8 -80Z', '#fffbe8']]);
  shape(c, 'M-31 14C-36 34 -30 58 -14 76L-9 92H9L14 76C32 58 38 34 32 14Q0 30 -31 14Z', YELLOW, [['M8 22C18 46 12 70 2 94H40V8Z', RIPE], ['M-14 84H14V98H-14Z', '#5d3d1c']]);
  for (const s of [-1, 1]) shape(c, `M${s * 28} 16C${s * 40} -14 ${s * 72} -20 ${s * 88} 4C${s * 97} 20 ${s * 94} 44 ${s * 82} 58C${s * 82} 40 ${s * 72} 26 ${s * 56} 27C${s * 44} 28 ${s * 38} 38 ${s * 30} 50Z`, YELLOW, [[`M${s * 24} 46C${s * 40} 14 ${s * 68} 12 ${s * 92} 62L${s * 60} 66Z`, s > 0 ? RIPE : '#ffe88a']]);
  shape(c, 'M-15 18C-24 38 -18 62 2 74C22 62 26 38 17 18Q0 26 -15 18Z', YELLOW, [['M8 14C18 38 14 58 2 80H40V10Z', RIPE], ['M-10 26C-14 42 -10 54 -4 60C-6 48 -6 38 -4 26Z', PALE]], 6);
};
const BANANAS: Draw[] = [
  c => { at(c, -6, 0, 10, 1, banana); eye(c, 2, -21, 13, 0.3, -0.1); eye(c, 32, -18, 13, 0.3, -0.1); laugh(c, 14, 3, 19); },
  c => { peel(c); eye(c, -9, -28, 12, 0.5, -0.9, 0.5, 5); eye(c, 16, -31, 12, 0.3, -0.9, 0.5, 5); shape(c, ring(3, -4, 6, 7.5), '#7a1420', [], 5); },
  c => { at(c, -8, 0, 14, 1.02, banana); at(c, 16, -17, 10, 1, q => shades(q, 0, 0, 40)); line(c, 'M0 21Q16 34 34 16M31 11L38 18', 6); },
  c => { // a bunch
    at(c, -14, 8, 48, 0.86, banana); at(c, 2, 4, 14, 0.92, banana); at(c, 22, 6, -20, 0.92, banana); shape(c, 'M16 -92L42 -90L46 -66C36 -54 16 -56 8 -66Z', '#7c5b22', [['M30 -100H60V-50H34Z', '#5d3d1c']]);
  },
  c => { // what is left of one: mind your step
    for (const [turn, size] of [[-78, 0.94], [78, 0.94], [-34, 1], [32, 1]] as const) at(c, 0, -16, turn, size, q => shape(q, 'M-15 -2C-22 34 -22 66 -5 94C0 99 5 97 8 91C22 62 22 34 15 -2Z', turn === 32 || turn === -78 ? RIPE : YELLOW, [['M-8 14C-13 40 -12 60 -4 80C-4 58 -3 36 0 12Z', PALE], ['M-20 84H20V104H-20Z', '#7c5b22']]));
    shape(c, 'M-24 -6C-24 -30 -13 -34 -11 -50L-9 -72H9L11 -50C13 -34 24 -30 24 -6C14 6 -14 6 -24 -6Z', YELLOW, [['M4 -80H30V10H6C14 -14 4 -40 4 -80Z', RIPE], ['M-14 -80H14V-60H-14Z', '#5d3d1c']]); eye(c, -9, -16, 8, 0.4, 0.5, 0.6, 5); eye(c, 9, -16, 8, 0.4, 0.5, 0.6, 5);
  },
];

// ------------------------------------------------------------------------------------------------ poo

const POO = '#8d5527', POO_DARK = '#663813', POO_LIGHT = '#b87a41';
/** three rolls and a curl, as if it came out of a tube: wide at the foot, proud at the top */
const poo: Draw = c => {
  shape(c, 'M-58 82C-88 80 -92 44 -62 37C-80 20 -66 -8 -40 -8C-52 -26 -36 -44 -16 -44C4 -46 16 -58 10 -76C9 -83 15 -86 21 -81C46 -62 48 -40 34 -26C58 -24 66 2 52 17C84 14 94 74 60 82Z', POO,
    [['M21 -81C46 -62 48 -40 34 -26C58 -24 66 2 52 17C84 14 94 74 60 82H10C52 78 66 52 46 34C34 24 48 12 40 -4C34 -16 18 -18 22 -34C32 -52 26 -70 14 -84Z', POO_DARK], ['M-40 -2C-54 4 -56 18 -48 24C-46 10 -36 4 -24 0ZM-66 46C-78 54 -76 68 -68 72C-68 60 -62 50 -50 44ZM-20 -38C-34 -36 -38 -26 -34 -20C-28 -28 -18 -32 -6 -34Z', POO_LIGHT]]);
  line(c, 'M-40 -8C-24 2 14 0 34 -26M-62 37C-32 46 24 42 52 17', 5.5, POO_DARK);
};
const fly = (c: Pen, x: number, y: number, turn: number) => at(c, x, y, turn, 1, q => { shape(q, 'M-2 -3C-14 -18 -20 -10 -14 -4C-10 0 -4 0 -2 -3ZM2 -3C14 -18 20 -10 14 -4C10 0 4 0 2 -3Z', '#dff1fb', [], 3.4); fill(q, ring(0, 2, 6, 7.5), INK); });
const POOS: Draw[] = [
  c => { // hands on its hips, and very pleased
    c.translate(0, 8); c.scale(0.86, 0.86); poo(c); for (const s of [-1, 1]) { const arm = `M${s * 56} 12C${s * 84} -14 ${s * 116} 10 ${s * 104} 30C${s * 98} 42 ${s * 84} 48 ${s * 72} 50`; line(c, arm, 21); line(c, arm, 8, s < 0 ? POO_LIGHT : POO); shape(c, ring(s * 70, 50, 10), WHITE, [], 6.5); }
    eye(c, -19, 3, 18, 0.15, -0.35); eye(c, 19, 3, 18, -0.15, -0.35); laugh(c, 0, 31, 27); cheeks(c, 0, 33, 44, '#e58a6a', 10);
  },
  c => { // the king
    c.translate(-2, 16); c.scale(0.86, 0.86); at(c, 0, 12, 0, 0.98, poo); at(c, 13, -66, 12, 1.12, q => { shape(q, 'M-30 16L-36 -22L-17 -6L0 -32L17 -6L36 -22L30 16Q0 24 -30 16Z', '#ffc928', [['M6 -40H50V30H10C18 8 12 -14 6 -40Z', '#e8960c'], [ring(-14, 8, 5), '#e2342c'], [ring(1, 10, 5), '#2d8fe0'], [ring(16, 8, 5), '#e2342c']], 6); for (const [x, y] of [[-36, -23], [0, -33], [36, -23]]) shape(q, ring(x!, y!, 5), '#fff0a0', [], 4.5); });
    eye(c, -19, 17, 17, 0.3, 0.1); line(c, 'M6 20Q20 6 35 18', 7); line(c, 'M-16 47Q8 66 28 40M24 36L32 43', 6.5); cheeks(c, 2, 46, 42, '#e58a6a', 10);
  },
  c => { // tongue out, with company
    at(c, 0, 4, 0, 0.98, poo); eye(c, -20, 7, 19, 0.7, 0.3, 0.42); eye(c, 21, 9, 15, -0.8, -0.3, 0.46); line(c, 'M-27 37Q0 56 29 35', 6.5); shape(c, 'M-4 46C-6 68 2 76 11 74C21 72 24 60 19 43Q8 49 -4 46Z', '#ff6f7d', [['M7 48L10 66', '#d84a5c']], 5.5); line(c, 'M7 50L9 62', 3.6, '#c93d50'); fly(c, -56, -52, -24); fly(c, 68, -30, 30); line(c, 'M-44 -66C-34 -78 -20 -72 -22 -62', 3.4);
  },
  c => { // ready for the start
    at(c, 0, 14, 0, 0.98, poo); shape(c, 'M-55 20C-64 -40 -38 -76 2 -76S64 -40 55 20C50 28 42 26 41 18C38 0 26 -10 0 -10S-38 0 -41 18C-42 26 -50 28 -55 20Z', '#e2342c', [['M16 -80C70 -66 72 0 56 40H38C54 -6 44 -54 8 -80Z', '#a81b1d'], ['M-10 -80H12V0H-10Z', WHITE], ['M-46 -26C-42 -46 -34 -56 -22 -62L-19 -54C-30 -48 -36 -40 -39 -24Z', '#ff9a8c']]);
    shape(c, 'M-42 -20C-24 -34 24 -34 42 -20L38 -4C22 -16 -22 -16 -38 -4Z', '#2c3440', [['M-30 -30L-16 -32L-24 0L-36 0Z', '#7fc4e8']], 6);
    eye(c, -18, 15, 17, 0.1, 0.1); eye(c, 18, 15, 17, -0.1, 0.1); laugh(c, 0, 43, 22, 20);
  },
];

// ------------------------------------------------------------------------------------------------ dinosaurs

const DINOS: Draw[] = [
  c => { // big head, big grin, silly little arms
    const G = '#5cb338', D = '#3b8527', L = '#d6ec8c';
    shape(c, 'M-22 20C-52 24 -70 40 -92 26C-90 58 -62 72 -36 66L-34 86H-6L-4 68H8L10 86H40L36 52C44 34 40 12 34 4L72 4C90 2 92 -14 88 -30C86 -58 66 -78 36 -78C2 -78 -16 -56 -14 -26C-13 -8 -10 6 -22 20Z', G,
      [['M-94 30C-70 60 -20 66 6 64L50 40L46 90H-60Z', D], ['M10 12C22 24 22 44 10 58C2 68 -18 62 -14 48C-8 34 -8 24 -2 12Z', L], [ring(-44, 42, 6), D], [ring(-26, 32, 5), D], [ring(4, -62, 6), D], [ring(20, -70, 4), D]]);
    shape(c, 'M22 -12Q58 -4 89 -20C88 -2 80 5 66 5H36C28 4 22 -2 22 -12Z', '#7a1420', [['M24 -14L31 0L38 -11L45 2L52 -10L59 2L66 -12L73 0L80 -14L90 -10V-24H20Z', WHITE]], 5.5);
    for (const [x, y, t] of [[-17, -46, -78], [-15, -22, -90], [-22, 4, -100], [-44, 20, -66], [-68, 28, -72]] as const) at(c, x, y, t, 1, q => shape(q, 'M-9 0L0 -15L9 0Z', '#ff9a2e', [], 5)); eye(c, 38, -46, 14, 0.5, 0.1); fill(c, ring(80, -40, 3), INK);
    line(c, 'M34 24C46 20 52 26 50 34M50 34L57 32M50 34L54 40', 11); line(c, 'M34 24C46 20 52 26 50 34', 5, G);
  },
  c => { // long neck, sweet smile
    const B = '#3f9fdc', D = '#2272ad', L = '#bfe6f7';
    shape(c, 'M10 -34C6 -72 28 -94 58 -90C88 -90 102 -66 92 -50C84 -38 64 -36 48 -38C48 -14 56 10 50 36L52 82H28L24 60H-18L-20 82H-46L-48 52C-64 48 -82 52 -96 32C-80 36 -68 28 -56 14C-38 -8 -4 -6 6 4C14 -4 13 -18 10 -34Z', B,
      [['M-96 34C-62 54 -22 52 8 48C38 44 42 10 38 -34H64V92H-62Z', D], ['M26 -30C26 -4 32 10 24 32C10 50 -22 52 -42 42L-32 64H38C52 56 44 -4 42 -34Z', L], [ring(-36, 12, 7), D], [ring(-16, 4, 6), D], [ring(-22, 22, 4.5), D], [ring(4, 16, 5.5), D], [ring(22, -76, 5), D], [ring(34, -84, 3.6), D]]);
    eye(c, 44, -65, 15, 0.45, 0.15); smile(c, 73, -57, 11, 5.5); fill(c, ring(86, -71, 3), INK); fill(c, ring(56, -46, 7, 4.4), '#ff9fb0'); line(c, 'M-42 78V71M-32 80V73M34 78V71M44 80V73', 4.5);
  },
  c => { // plates all along the back
    const O = '#f08a2c', D = '#c25e12', P = '#8b4fc0';
    for (const [x, y, t, k] of [[-58, 2, -44, 0.72], [-38, -20, -26, 0.95], [-10, -34, -8, 1.15], [20, -30, 14, 1], [44, -12, 34, 0.76]] as const) at(c, x, y, t, k, q => shape(q, 'M-15 12L-19 -14L0 -38L19 -14L15 12Z', P, [['M2 -40L26 -14L20 20H4Z', '#663398']], 6.5));
    shape(c, 'M-92 40C-78 38 -72 24 -60 6C-42 -22 16 -30 42 -2C52 6 66 2 78 8C94 16 94 36 80 42C70 46 58 44 50 42L48 78H24L20 58H-22L-26 78H-50L-52 48C-64 52 -80 54 -92 40Z', O,
      [['M-96 42C-60 46 -20 48 20 44C50 40 60 40 96 34V90H-70Z', D], [ring(-40, 14, 7), D], [ring(-18, 4, 6), D], [ring(6, 14, 7.5), D], [ring(-14, 24, 5), D], [ring(26, 4, 5), D]]);
    eye(c, 68, 18, 10.5, 0.4, -0.2); line(c, 'M66 36Q78 38 86 28', 5); line(c, 'M-88 38L-98 24M-80 34L-86 18', 7); line(c, 'M-46 74V68M-36 75V69M28 74V68M38 75V69', 4.5);
  },
  c => { // just hatched
    const G = '#5cb338', D = '#3b8527';
    shape(c, 'M-42 14C-50 -46 -26 -74 4 -74C38 -74 52 -44 44 14Z', G, [['M22 -76C54 -60 56 -10 48 20H26C40 -14 36 -50 14 -76Z', D], ['M-28 -36C-26 -52 -18 -60 -8 -64L-6 -57C-14 -52 -20 -44 -21 -34Z', '#9bdc6c']]); for (const [x, y, t] of [[-20, -70, -22], [4, -76, 0], [27, -69, 22]] as const) at(c, x, y, t, 1, q => shape(q, 'M-9 2L0 -15L9 2Z', '#ff9a2e', [], 5));
    eye(c, -17, -30, 16, 0.2, 0.1); eye(c, 20, -30, 16, -0.2, 0.1); laugh(c, 1, -9, 18, 17);
    shape(c, 'M-62 26L-42 12L-26 28L-8 13L10 28L28 12L44 28L62 14C72 56 44 90 0 90S-72 56 -62 26Z', '#fff4dc', [['M40 -4C54 40 34 78 -10 92H70V-4Z', '#ecd3a4'], [ring(-34, 40, 8), '#8fd0ec'], [ring(4, 34, 6), '#8fd0ec'], [ring(-8, 62, 9), '#8fd0ec'], [ring(30, 54, 8), '#6db3d3'], [ring(-44, 60, 5), '#8fd0ec']]);
  },
];

// ------------------------------------------------------------------------------------------------ stars, footballs, eyes

const spikes = (n: number, R: number, r: number, turn = -90, x = 0, y = 0) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = (turn + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L') + 'Z';
/** a fat star with one side of every point in the shade, like folded paper */
const star = (R: number, tone: string, dark: string, x = 0, y = 0): Draw => c => {
  const r = R * 0.47, p = (i: number) => { const a = (-90 + i * 36) * Math.PI / 180, q = i % 2 ? r : R; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; };
  shape(c, spikes(5, R, r, -90, x, y), tone, Array.from({ length: 5 }, (_, i): [string, string] => [`M${x} ${y}L${p(i * 2)}L${p(i * 2 + 1)}Z`, dark]), Math.max(4.5, R * 0.085));
};
const STARS: Draw[] = [
  star(92, '#ffd52b', '#f3a70c'),
  c => { for (const [d, t] of [['M-92 76C-52 54 -20 30 4 -2L26 22C-6 50 -48 70 -92 76Z', '#e2342c'], ['M-78 50C-46 34 -18 12 -2 -14L14 6C-10 28 -44 46 -78 50Z', '#ff9a2e'], ['M-58 24C-36 12 -16 -6 -6 -24L6 -12C-8 6 -34 20 -58 24Z', '#ffd52b']] as const) shape(c, d, t, [], 6); at(c, 32, -30, 14, 1, star(58, '#fff3b0', '#ffd52b')); },
  c => { star(92, '#ffd52b', '#f3a70c')(c); eye(c, -16, -4, 14, 0.2, 0.1); eye(c, 17, -4, 14, 0.2, 0.1); laugh(c, 0, 19, 18, 17); },
  star(88, '#48aee6', '#2272ad'),
  star(88, '#f25a3c', '#b92a1c'),
  c => { c.scale(1.1, 1.1); at(c, -24, 18, -10, 1, star(56, '#ffd52b', '#f3a70c')); at(c, 42, -36, 12, 1, star(42, '#fdfbf4', '#cfd8de')); at(c, 48, 44, -8, 1, star(28, '#48aee6', '#2272ad')); },
];

/** a leather ball with one black patch to the front */
const ball: Draw = c => {
  const R = 78, five = (r: number, turn: number) => Array.from({ length: 5 }, (_, i) => { const a = (turn + i * 72) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r] as const; }), xy = (p: readonly [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`, near = five(27, -90), far = five(53, -90);
  const rim = five(1, -90).map((_, i): [string, string] => { const a = -90 + i * 72, q = (r: number, t: number) => [Math.cos((a + t) * Math.PI / 180) * r, Math.sin((a + t) * Math.PI / 180) * r] as const; return [`M${xy(q(61, -19))}L${xy(q(53, 0))}L${xy(q(61, 19))}L${xy(q(90, 21))}L${xy(q(90, -21))}Z`, INK]; });
  shape(c, ring(0, 0, R), '#fbfaf5', [['M40 -90C64 -30 40 44 -40 74L0 100H100V-90Z', '#d5dade'], ...rim, ['M' + near.map(xy).join('L') + 'Z', INK]], 7.5);
  line(c, near.map((p, i) => `M${xy(p)}L${xy(far[i]!)}`).join('') + near.map((_, i) => { const a = -90 + i * 72, q = (t: number) => [Math.cos((a + t) * Math.PI / 180) * 61, Math.sin((a + t) * Math.PI / 180) * 61] as const; return `M${xy(q(19))}L${xy(q(53))}`; }).join(''), 5);
  fill(c, 'M-60 -24C-54 -44 -42 -56 -28 -62L-26 -57C-38 -50 -48 -38 -53 -22Z', '#ffffff');
};
const FOOTBALLS: Draw[] = [
  ball,
  c => { // a hard shot
    shape(c, 'M-94 40C-78 34 -70 20 -58 10C-66 36 -58 34 -44 24C-58 50 -46 54 -28 42C-44 70 -26 74 -8 62L60 0L0 -58C-20 -52 -36 -40 -46 -26C-52 -44 -66 -40 -74 -24C-82 -8 -80 18 -94 40Z', '#ff7a1f', [['M-78 24C-62 10 -56 0 -46 -8C-56 22 -46 20 -30 8C-42 38 -28 42 -4 30L30 0L0 -34C-22 -30 -42 -18 -50 -6C-58 -14 -66 -4 -78 24Z', '#ffd52b']]); at(c, 28, -8, 20, 0.76, ball);
  },
  c => { at(c, 0, 0, 180, 1.12, q => { shape(q, ring(0, 0, 78), '#fbfaf5', [['M-40 90C-64 30 -40 -44 40 -74L0 -100H-100V90Z', '#d5dade'], [spikes(5, 34, 30, -90, 0, -80), INK], [spikes(5, 34, 30, -90, 76, -22), INK], [spikes(5, 34, 30, -90, -76, -22), INK], [spikes(5, 30, 26, -90, 50, 68), INK], [spikes(5, 30, 26, -90, -50, 68), INK]], 7); }); eye(c, -21, -14, 19, 0.3, -0.2); eye(c, 21, -14, 19, 0.3, -0.2); laugh(c, 0, 18, 27, 27); },
  c => { // the boot
    shape(c, 'M-66 -62C-40 -52 -22 -56 -10 -66C2 -34 26 -14 62 -6C86 0 94 20 86 40L-62 40C-78 10 -76 -30 -66 -62Z', '#e2342c', [['M-90 14C-30 26 40 24 96 14V50H-90Z', '#a81b1d'], [spikes(5, 27, 12, -80, -34, -10), '#ffd52b'], ['M-70 -66H0V-52Q-34 -40 -72 -50Z', '#7d1013']]); shape(c, 'M-66 38H88L84 54H-62Z', WHITE, [], 6); for (const x of [-52, -28, 28, 54, 74]) shape(c, `M${x - 8} 54H${x + 8}L${x + 5} 70H${x - 5}Z`, '#ffd52b', [], 5.5);
    line(c, 'M12 -30L-2 -18M26 -20L12 -8M40 -13L28 0', 6, WHITE);
  },
];

const blob = (c: Pen, x: number, y: number, r: number, lookX: number, lookY: number, pupil = 0.5) => { shape(c, ring(x, y, r), WHITE, [[`M${x - r} ${y + r * 0.2}A${r} ${r} 0 0 0 ${x + r} ${y + r * 0.2}A${r * 1.25} ${r * 0.95} 0 0 1 ${x - r} ${y + r * 0.2}Z`, '#dbe3e8']], 7.5); const k = 0.94 - pupil, px = x + lookX * r * k, py = y + lookY * r * k; fill(c, ring(px, py, r * pupil), INK); fill(c, ring(px - r * 0.16, py - r * 0.2, r * 0.13), WHITE); fill(c, `M${x - r * 0.74} ${y - r * 0.2}A${r * 0.77} ${r * 0.77} 0 0 1 ${x - r * 0.2} ${y - r * 0.74}L${x - r * 0.14} ${y - r * 0.58}A${r * 0.62} ${r * 0.62} 0 0 0 ${x - r * 0.58} ${y - r * 0.14}Z`, '#ffffff'); };
const lid = (c: Pen, x: number, y: number, r: number, low: number, tone: string, tilt = 0) => shape(c, `M${x - r * 1.04} ${y + r * (low - tilt)}A${r * 1.04} ${r * 1.04} 0 0 1 ${x + r * 1.04} ${y + r * (low + tilt)}Q${x} ${y + r * (low + 0.26)} ${x - r * 1.04} ${y + r * (low - tilt)}Z`, tone, [], 7);
const EYES: Draw[] = [
  c => { blob(c, -45, 0, 44, 0.7, 0.7); blob(c, 45, 0, 44, -0.6, 0.8); },                       // cross-eyed
  c => blob(c, 0, 0, 84, 0.72, -0.66, 0.46),
  c => { blob(c, -42, 14, 48, 0.1, -1, 0.34); blob(c, 48, -20, 38, -0.9, 0.2, 0.42); },            // startled
  c => { blob(c, -45, 4, 44, 0.85, 0.35); blob(c, 45, 4, 44, 0.85, 0.35); lid(c, -45, 4, 44, -0.12, '#8b4fc0'); lid(c, 45, 4, 44, -0.12, '#8b4fc0'); }, // tired
  c => blob(c, 0, 0, 84, -0.6, 0.8, 0.5),
  c => { blob(c, -45, 8, 44, 0.6, 0.5); blob(c, 45, 8, 44, -0.6, 0.5); lid(c, -45, 8, 44, -0.36, '#5cb338', -0.24); lid(c, 45, 8, 44, -0.36, '#5cb338', 0.24); }, // up to something
];

const GOLD = '#ffc93c', DEEP = '#b97a1b', PALE_GOLD = '#fff3b8';
/** for a car with gold on every road there is. The medal is as round as the ball, so their outlines are the same */
const GOLDS: Draw[] = [
  star(90, GOLD, DEEP),
  c => { shape(c, ring(0, 0, 87), GOLD, [['M-46 100C-70 34 -44 -50 46 -84L0 -112H-112V100Z', PALE_GOLD], ['M10 84C66 72 92 20 76 -40L110 -20V110H0Z', DEEP]], 8); line(c, ring(0, 0, 71), 5, DEEP); star(60, PALE_GOLD, GOLD, 0, 3)(c); eye(c, -13, -3, 11, 0.2, 0.1, 0.56, 5); eye(c, 14, -3, 11, 0.2, 0.1, 0.56, 5); laugh(c, 0, 14, 14, 13); },
  c => { // a cup
    line(c, 'M-44 -58H-78C-80 -18 -62 0 -34 4M44 -58H78C80 -18 62 0 34 4', 21); line(c, 'M-44 -58H-78C-80 -18 -62 0 -34 4M44 -58H78C80 -18 62 0 34 4', 9, DEEP);
    shape(c, 'M-50 -82H50V-34C50 8 28 30 0 30S-50 8 -50 -34Z', GOLD, [['M22 -90H60V40H0C24 24 28 -10 22 -90Z', DEEP], ['M-40 -78H-26C-28 -40 -24 -10 -12 8C-34 -2 -42 -22 -40 -46Z', PALE_GOLD]]); shape(c, 'M-10 30H10L18 58H-18Z', DEEP); shape(c, 'M-46 58H46V86H-46Z', '#3a2a1c', [['M-24 66H24V78H-24Z', GOLD]]);
  },
  c => { at(c, -24, 18, -10, 1.1, star(56, GOLD, DEEP)); at(c, 46, -38, 12, 1.1, star(42, PALE_GOLD, GOLD)); at(c, 52, 48, -8, 1.1, star(28, GOLD, DEEP)); },
];

/** the shield of Dust Run, for whoever has been all the way */
export const dustPlate = (kind: Parameters<typeof dustShield>[0]): Draw => c => {
  c.save(); c.scale(0.76, 0.76); c.translate(-130, -104); const shell = new Path2D(SHELL);
  for (const { d, fill: tone, line: edge, w, at: to, inside } of dustShield(kind)) { c.save(); if (inside) { c.translate(130, 104); c.scale(0.95, 0.95); c.translate(-130, -104); c.clip(shell); } if (to) { c.translate(to[0], to[1]); c.rotate(to[2] * Math.PI / 180); c.scale(to[3], to[3]); } const p = new Path2D(d); if (tone) { c.fillStyle = tone; c.fill(p, 'evenodd'); } if (edge) { c.strokeStyle = edge; c.lineWidth = w!; c.stroke(p); } c.restore(); }
  c.restore();
};
const DUSTS: Draw[] = [
  dustPlate('car'),
  c => shape(c, ring(0, 0, 86), '#f39a2e', [[ring(0, -8, 40), '#fff0c4'], ['M-100 30C-50 -4 -10 34 30 14S90 4 110 20V110H-110Z', '#c4622a'], ['M-100 58C-40 26 10 66 110 36V110H-110Z', '#8a3d16']], 8), // the sun over the dunes
  c => { shape(c, 'M-12 92C-6 40 -2 4 10 -34L24 -30C16 10 12 48 14 92Z', '#a5672e', [['M4 -40H30V100H8Z', '#7c4a1e']]); for (const [turn, size] of [[-168, 0.9], [-128, 1], [-86, 0.86], [-48, 1], [-8, 0.92]] as const) at(c, 17, -36, turn, size, q => shape(q, 'M0 -7C28 -30 66 -26 84 10C70 2 62 4 56 12C50 2 42 2 36 10C28 2 18 2 8 8Z', '#4f9a34', [['M0 2C30 -10 60 -8 84 10L40 24Z', '#35742a']], 6)); }, // a palm
  c => { shape(c, ring(0, 0, 80), WHITE, [], 9); line(c, 'M-44 -20Q-42 -40 -24 -40Q-4 -40 -4 -22Q-4 -8 -44 34H-2M10 -38H48L22 34', 17); }, // 27
];

// ------------------------------------------------------------------------------------------------ sheets of stickers

export const SCATTERED = { stars: STARS, bananas: BANANAS, poo: POOS, dinos: DINOS, football: FOOTBALLS, eyes: EYES, gold: GOLDS, dust: DUSTS } satisfies Partial<Record<WrapId, Draw[]>>;
export type Scattered = keyof typeof SCATTERED;
export const isScattered = (id: WrapId): id is Scattered => id in SCATTERED;
/** the one with the most fun in its face is the giant of its set: the laughing star, the banana with sunglasses, the king, the T-rex, the ball that laughs, the cross-eyed pair, the medal */
export const HERO: Record<Scattered, number> = { stars: 2, bananas: 2, poo: 1, dinos: 0, football: 2, eyes: 0, gold: 1, dust: 0 };
/** the outline of every giant with its white edge: how far it reaches to the left and to the right, from top to bottom in steps of 20 (a sticker is 218 wide). null: nothing there. A giant that is drawn anew needs a new one */
export const OUTLINE: Record<Scattered, readonly (readonly [number, number] | null)[]> = {
  stars: [[-12, 12], [-21, 21], [-30, 30], [-97, 97], [-97, 97], [-81, 81], [-59, 59], [-59, 59], [-64, 64], [-64, 64], null],
  bananas: [[13, 49], [7, 51], [-17, 57], [-37, 62], [-37, 70], [-40, 69], [-44, 59], [-55, 51], [-73, 38], [-74, 17], [-58, -25]],
  poo: [null, [-33, 29], [-33, 61], [-32, 59], [-39, 47], [-48, 51], [-67, 57], [-71, 70], [-80, 75], [-81, 75], [-76, 70]],
  dinos: [null, [-8, 79], [-40, 93], [-40, 97], [-39, 99], [-65, 98], [-102, 83], [-101, 68], [-95, 58], [-74, 50], [-42, 48]],
  football: [[-35, 35], [-67, 67], [-83, 83], [-92, 92], [-97, 97], [-97, 97], [-97, 97], [-92, 92], [-83, 83], [-67, 67], [-35, 35]],
  eyes: [null, null, [-63, 63], [-89, 89], [-97, 97], [-99, 99], [-97, 97], [-89, 89], [-63, 63], null, null],
  gold: [[-35, 35], [-67, 67], [-83, 83], [-92, 92], [-97, 97], [-97, 97], [-97, 97], [-92, 92], [-83, 83], [-67, 67], [-35, 35]],
  dust: [null, null, [-72, 72], [-71, 71], [-68, 68], [-60, 60], [-97, 97], [-90, 90], [-97, 97], null, null],
};
/** the same for the shark's eye, as it is on the right side of the car */
export const EYE: readonly (readonly [number, number] | null)[] = [null, null, null, [-10, 45], [-68, 95], [-97, 103], [-103, 87], [-85, 74], [-65, 53], null, null];
/** one sheet: at its left edge the giant, `big` cells wide and high, beside it the others, two and two; a cell in pixels */
export const SHEET = { cell: 227, big: 3, cols: 2 };

const canvas = (w: number, h: number): Pen & { canvas: OffscreenCanvas } => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })! as never;
/** one sticker as it comes off the roll, `size` pixels square: cut out with a white edge, and the thin shadow that vinyl has at its own edge */
export function cutOut(draw: Draw, size: number): OffscreenCanvas {
  const raw = canvas(size, size), k = size / 218; raw.translate(size / 2, size / 2); raw.scale(k, k); raw.lineJoin = raw.lineCap = 'round'; draw(raw);
  const wide = (tone: string, r: number) => { const c = canvas(size, size); for (let i = 0; i < 16; i++) c.drawImage(raw.canvas, Math.cos(i * Math.PI / 8) * r * k, Math.sin(i * Math.PI / 8) * r * k); c.globalCompositeOperation = 'source-in'; c.fillStyle = tone; c.fillRect(0, 0, size, size); return c.canvas; };
  const out = canvas(size, size); out.globalAlpha = 0.45; out.drawImage(wide('#000', 6.2), 0, 0); out.globalAlpha = 1; out.drawImage(wide('#fbfaf6', 5), 0, 0); out.drawImage(raw.canvas, 0, 0); return out.canvas;
}

/**
 * Two sets have their fixed places round the front of the car. Their sheet is a flank unrolled, 6 pixels per centimetre: from the middle of the nose round the
 * corner and back along the side (340 cm, the front wheel's middle at 172), from 95 cm above the ground down to 10; below it the bonnet from the nose backwards,
 * from the middle of the car outwards.
 */
export const LONG = { width: 2048, height: 1024, perMetre: 600, wheel: 1.72, top: 0.95, eye: 340 };
type Lick = [tipX: number, tipY: number, notchX: number, notchY: number];
/** tongues of fire, all blown the same way; after every tip a round hollow before the next */
function licks(from: [number, number], list: Lick[], close: string, sway: number, gap: number): string {
  let [x, y] = from, d = `M${x} ${y}`;
  for (const [tx, ty, nx, ny] of list) { const a = tx - x, b = tx - nx, top = ny - gap;
    d += `C${x + a * 0.42} ${y - sway * 0.3} ${x + a * 0.62} ${ty + sway * 1.5} ${tx} ${ty}C${tx - b * 0.34} ${ty + sway * 2} ${nx + b * 0.42} ${top - sway * 0.2} ${nx} ${top}A${gap} ${gap} 0 0 0 ${nx} ${ny + gap}`; [x, y] = [nx, ny + gap]; }
  return d + close;
}
function flames(c: Pen): void {
  const run = (reach: number, stops: [number, string][]) => { const g = c.createLinearGradient(0, 0, reach, 0); for (const [k, t] of stops) g.addColorStop(k, t); return g; };
  const paint = (outer: string, inner: string, reach: number) => {
    line(c, outer, 5, '#fff3d6'); line(c, outer, 2.8, '#5e0c08'); const p = new Path2D(outer), q = new Path2D(inner);
    c.fillStyle = run(reach, [[0, '#ffb01c'], [0.42, '#ff8412'], [0.68, '#f2470f'], [1, '#c2180c']]); c.fill(p); c.save(); c.clip(p); c.fillStyle = run(reach, [[0, '#ffe04a'], [0.4, '#ffd02a'], [0.72, '#ffb01a'], [1, '#ff8a12']]); c.fill(q); c.restore();
  };
  c.save(); c.beginPath(); c.rect(0, 0, 340, 84.6); c.clip();
  paint(licks([-9, 6], [[292, 9, 226, 27], [274, 30, 186, 41], [334, 40, 220, 55], [268, 60, 190, 68], [312, 71, 214, 86]], 'L-9 96Z', 7, 3.6),
    licks([-9, 13], [[250, 14, 178, 27], [232, 33, 142, 42], [286, 46, 174, 55], [232, 63, 146, 69], [262, 75, 170, 88]], 'L-9 96Z', 5, 5), 335); c.restore();
  c.translate(0, 512 / 6); c.beginPath(); c.rect(0, 0.4, 340, 90); c.clip();
  paint(licks([-9, -9], [[140, 0, 66, 13], [104, 24, 46, 31], [132, 45, 62, 53], [98, 63, 42, 70], [120, 82, 58, 94]], 'L-9 99Z', -4, 3.6),
    licks([-9, -9], [[108, 0, 34, 13], [76, 23, 20, 31], [100, 43, 30, 53], [70, 62, 18, 70], [88, 81, 30, 94]], 'L-9 99Z', -3, 5), 140);
}
function shark(c: Pen): void {
  const jaw = 'M-20 51C40 52 92 51 135 41C131 61 84 77 -20 78Z', lip = (x: number) => 51.3 - Math.max(0, x - 58) ** 2 / 580, chin = (x: number) => 78 - x * x / 1010;
  line(c, jaw, 7.4, '#fbfaf6'); line(c, jaw, 4.8, INK); const p = new Path2D(jaw); c.fillStyle = '#5a0c17'; c.fill(p); c.save(); c.clip(p); fill(c, 'M-20 72C30 62 74 62 100 66L60 92H-20Z', '#e0475a'); line(c, jaw, 8, '#c42a3d');
  // rows of teeth, smaller towards the corner of the mouth
  const tooth = (x: number, y: number, w: number, h: number) => shape(c, `M${x - w} ${y}H${x + w}Q${x + w * 0.55} ${y + h * 0.5} ${x} ${y + h}Q${x - w * 0.55} ${y + h * 0.5} ${x - w} ${y}Z`, '#fffdf4', [[`M${x + w * 0.05} ${y}H${x + w * 1.4}L${x} ${y + h}Z`, '#d3dbdf']], 1.8), row = (from: number, to: number, put: (x: number, k: number) => void) => { for (let x = from; x < to; x += 14 * (1 - x / 210)) put(x, 1 - x / 210); };
  row(7, 122, (x, k) => tooth(x, lip(x) - 0.6, 6.7 * k, 16.5 * k)); row(14, 112, (x, k) => tooth(x, chin(x) + 0.6, 6.3 * k, -14 * k)); c.restore(); line(c, jaw, 2.6);
  for (const [x, h] of [[218, 0], [229.5, 1], [241, 2.5]] as const) { const gill = `M${x} ${31 + h}C${x + 7} ${38 + h} ${x + 7} ${47 - h} ${x + 1} ${54 - h}`; line(c, gill, 6.6, '#fbfaf6'); line(c, gill, 4.2); line(c, `M${x + 1.1} ${33.5 + h}C${x + 6} ${39 + h} ${x + 6} ${46 - h} ${x + 1.8} ${51.5 - h}`, 1.3, '#8a1f2c'); }
  // the eye is a sticker of its own, on the right side its reflection: where it fits is different on every car
  c.drawImage(cutOut(sharkEye, LONG.eye), 0, 512 / 6, LONG.eye / 6, LONG.eye / 6);
}
/** it has seen something it likes; the nose is on the left */
export const sharkEye: Draw = c => { shape(c, 'M-78 8C-50 -23 34 -23 80 25C50 80 -50 80 -78 8Z', '#fffdf4', [[ring(8, 25, 34), '#f5b916'], [ring(8, 25, 34) + ring(8, 25, 27), '#e08a12'], [ring(8, 25, 27), '#f5b916'], [ring(10, 25, 18, 24), INK], [ring(20, 12, 8), WHITE]], 12); line(c, 'M-89 -4C-50 -39 34 -37 90 15', 18); };

export interface Sheet { width: number; height: number; pixels: Uint8Array }
/** drawn in centimetres */
export const LONGS = { flames, shark } satisfies Partial<Record<WrapId, Draw>>;
/** the pictures of a set side by side, with another `giant` if need be; null: this one is made of rules, not of pictures */
export function sheet(id: WrapId, giant?: Draw): Sheet | null {
  const long = (LONGS as Partial<Record<WrapId, Draw>>)[id], set = isScattered(id) ? id : null, { cell, big, cols } = SHEET; if (!long && !set) return null;
  const width = long ? LONG.width : (big + cols) * cell, height = long ? LONG.height : big * cell, c = canvas(width, height);
  if (long) { c.lineJoin = c.lineCap = 'round'; c.scale(6, 6); long(c); } else SCATTERED[set!].forEach((d, i) => { if (i === HERO[set!]) c.drawImage(cutOut(giant ?? d, big * cell), 0, 0); else c.drawImage(cutOut(d, cell), (big + i % cols) * cell, Math.floor(i / cols) * cell); });
  // where nothing is drawn the colour of the edge goes on, or a line in the colour of nothing shows round every sticker from a distance
  const pixels = new Uint8Array(c.getImageData(0, 0, width, height).data.buffer), edge = long ? [251, 250, 246] : [30, 26, 24]; for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3]! < 8) { pixels[i] = edge[0]!; pixels[i + 1] = edge[1]!; pixels[i + 2] = edge[2]!; pixels[i + 3] = 0; }
  return { width, height, pixels };
}

// ------------------------------------------------------------------------------------------------ in which colours

export type RGB = [number, number, number];
/** a colour, linear, and whether it is metal */
export interface Tone { rgb: RGB; shine: number }
const DARK: Tone = { rgb: [0.012, 0.013, 0.015], shine: 0 }, LIGHT: Tone = { rgb: [0.86, 0.85, 0.81], shine: 0 }, GREY: Tone = { rgb: [0.2, 0.2, 0.21], shine: 0 };
/** how different two colours look, roughly: 0 the same .. 1.7 black and white */
export const apart = (a: Tone, b: Tone) => Math.hypot(...a.rgb.map((v, i) => Math.cbrt(v) - Math.cbrt(b.rgb[i])));
/** the player's own three colours for the serious sets. One that would vanish against the others makes room for black, white or grey */
export function tones(body: Tone, second: Tone, third: Tone): [Tone, Tone, Tone] {
  const differs = (t: Tone, ...from: Tone[]) => from.every(f => apart(t, f) > 0.3), b = [second, third, DARK, LIGHT].find(t => differs(t, body))!; return [body, b, [third, second, LIGHT, DARK, GREY].find(t => differs(t, body, b))!];
}
