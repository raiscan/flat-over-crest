/** A little signwriter. The same strokes go into the masks on the card and into the pictures from the command line.
 * A point is in hundredths of the sign, from its top left. Letters are single strokes, in tenths of a cap height. */
import type { Pair } from './kit.ts';
import { marks, type Name } from './names.ts';
import { Press } from './press.ts';

// A pair of digits is one point. A space lifts the brush.
const letters: Record<string, string> = {
  A: '094089 1666', B: '090050617364047475685909', C: '7160100108196978', D: '09004072865909', E: '70000979 0464',
  F: '700009 0464', G: '711001081969786454', H: '0009 7079 0474', I: '1070 4049 1979', J: '107078691908',
  K: '0009 700579', L: '000979', M: '0900458089', N: '09007970', O: '106071786919080110', P: '09006071736404',
  Q: '106071776919080110 4679', R: '09006071736404 4479', S: '70100103146475786909', T: '0080 4049', U: '000819697870',
  V: '004980', W: '0019457980', X: '0079 7009', Y: '004580 4549', Z: '00700979',
  0: '106071786919080110 0861', 1: '124049 1979', 2: '01106071740979', 3: '0070446475786909',
  4: '6069 600676', 5: '700004647578691908', 6: '60100108196978756414', 7: '007029', 8: '106071736414030110 146475786919081514',
  9: '1969787160100103146473', '-': '1464', '.': '4849', '!': '4046 4849', "'": '4032', '/': '0970', '+': '4147 1464',
  '(': '50112859', ')': '10515819', ',': '484928', '%': '0970 1021221110 5768685957', '£': '7160211128180979 0464', '?': '011060717345 4849', ':': '4243 4748', '&': '79574413205061431308196975', ' ': '',
};
// A null width fills a box between two corners. Zero fills a polygon.
type Stroke = [ink: string, width: number | null, points: Pair[]];
export class Sign {
  numbered = false;
  mark?: [Name, number, number, number, number];
  /** In hundredths of the panel. The name goes on last, over the paint or pattern. */
  name(id: Name, x = 2, y = 4, w = 96, h = 92) {
    if (this.mark || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 100 || y + h > 100) throw Error('Leave room for one whole name.');
    this.mark = [id, x, y, w, h];
  }
  readonly strokes: Stroke[] = [];
  line(ink: string, width: number, ...points: Pair[]) { this.strokes.push([ink, width, points]); }
  fill(ink: string, ...points: Pair[]) { this.line(ink, 0, ...points); }
  box(ink: string, x: number, y: number, w: number, h: number) { this.strokes.push([ink, null, [[x, y], [x + w, y + h]]]); }
  disc(ink: string, x: number, y: number, rx: number, ry = rx) {
    this.fill(ink, ...Array.from({ length: 32 }, (_, i): Pair => [x + rx * Math.cos(i * Math.PI / 16), y + ry * Math.sin(i * Math.PI / 16)]));
  }
  text(ink: string, words: string, x = 5, y = 12, width = 90, height = 76, slope = .08, weight = 1.37) {
    const h = height / 9, w = width / (words.length * 11 - 3 + slope * 9);
    for (const ch of words.toUpperCase()) {
      for (const stroke of (letters[ch] ?? letters['?']).split(' ')) {
        if (!stroke) continue;
        const pts: Pair[] = [];
        for (let j = 0; j < stroke.length; j += 2) {
          const v = Number(stroke[j + 1]);
          pts.push([x + (Number(stroke[j]) + slope * (9 - v)) * w, y + v * h]);
        }
        this.line(ink, -weight * w, ...pts);
      }
      x += w * 11;
    }
  }
}

type Print = { x: number; y: number; w: number; h: number; back: string; art: Sign; proof?: Image };

type Image = { name: Name; left: number; top: number; cols: number; rows: number; src: Uint8ClampedArray };

function impression({ x, y, w, h, art }: Print, last?: Image): Image {
  const [name, a, b, width, height] = art.mark!;
  const left = x + Math.round(w * a / 100), top = y + Math.round(h * b / 100);
  const cols = Math.round(w * width / 100), rows = Math.round(h * height / 100);
  // The two faces of the milk float's light box have the same letters on different grounds.
  if (last?.name === name && last.cols === cols && last.rows === rows) return { ...last, left, top };
  const p = new Press();
  marks[name][1](p);
  return { name, left, top, cols, rows, src: p.run(cols, rows) };
}

/** Cut around the painted silhouette. Leave a narrow bridge through the gaps between letters.
 * Each cut has to clear the ink in both adjoining strips, even on the coarsest model. */
export function outline(job: Print, steps: number) {
  const { left, top, cols, rows, src } = job.proof ??= impression(job);
  const hi = Array(steps + 1).fill(.42), lo = Array(steps + 1).fill(.58);
  for (let x = 0; x < cols; x++) {
    let a = 0, b = rows;
    while (a < b && !src[(a * cols + x) * 4 + 3]) a++;
    if (a === b) continue;
    while (!src[((b - 1) * cols + x) * 4 + 3]) b--;
    const k = Math.floor((left - job.x + x + .5) * steps / job.w);
    for (let i = k; i <= k + 1; i++) {
      hi[i] = Math.min(hi[i], (top - job.y + a) / job.h - .035);
      lo[i] = Math.max(lo[i], (top - job.y + b) / job.h + .035);
    }
  }
  return [hi, lo] as number[][];
}

export const paper = 1024;
const gap = 6;
/** The three daubs at the foot are for plain painted parts. Everything else is cut to fit the lettering. */
export class Signs {
  private jobs = new Map<string, Print>();
  get numbered() { return Array.from(this.jobs.values()).some(j => j.art.numbered); }
  private rows: { x: number; y: number; height: number }[] = [];
  private top = 0;
  private foot = paper - 32;
  reserve(back: string, [width, height]: Pair, draw: (pen: Sign) => void) {
    const art = new Sign(); draw(art);
    const key = JSON.stringify([back, width, height, art.numbered, art.strokes, art.mark]);
    let job = this.jobs.get(key);
    if (!job) {
      // Names take the width of the sheet from the foot up. A later level of detail
      // can still add small signs at the top without moving any existing UVs.
      if (art.mark) {
        // Allow about 128,000 pixels per name. The same drawing fits the light box and the side.
        const [id, , , a, b] = art.mark, ratio = marks[id][0];
        const w = Math.ceil(Math.min(896, Math.sqrt(128000 * ratio))), h = Math.round(w * a / (b * ratio));
        this.foot -= h + 2 * gap;
        job = { x: gap, y: this.foot + gap, w, h, back, art };
      } else {
        // A thin stripe running the length of a truck can use a whole row. Keep its sloping edges clean.
        const span = width > 4 && height < 1 ? 896 : 480;
        const scale = Math.min(440, span / Math.max(width, height)), w = Math.max(48, Math.round(width * scale)), h = Math.max(32, Math.round(height * scale));
        const right = paper - w - 2 * gap, tall = h + 2 * gap;
        let row = this.rows.find(r => r.x <= right && r.height >= tall) ?? this.rows.at(-1);
        if (!row || row.x > right) this.rows.push(row = { x: 0, y: this.top, height: 0 });
        job = { x: row.x + gap, y: row.y + gap, w, h, back, art };
        row.x += w + 2 * gap; row.height = Math.max(row.height, tall);
        this.top = Math.max(this.top, row.y + row.height);
      }
      if (this.top > this.foot) throw Error('The sheet is full. Reuse a sign or make it smaller.');
      this.jobs.set(key, job);
    }
    return job;
  }

  print(number = 7, plain = false) {
    const mask = new Uint8Array(paper * paper * 4), decals = new Uint8Array(mask.length);
    const paints = ['primary', 'secondary', 'accent'], swatch = new Uint8Array(8), pair = new Uint32Array(swatch.buffer);
    const inks = new Uint32Array(decals.buffer), sheets = new Uint32Array(mask.buffer);
    let ink: string | undefined;
    function colour(value: string) {
      if (value === ink) return;
      ink = value;
      // Mask and decal travel together. Clear the last colour even where the next one is transparent.
      swatch.fill(0); swatch[3] = 255;
      const dye = paints.indexOf(value);
      if (dye >= 0) swatch[dye] = 255;
      else {
        if (!/^#[0-9a-f]{6}$/i.test(value)) throw Error('Use paint or six hex digits on a sign. Found ' + value);
        const n = Number.parseInt(value.slice(1), 16);
        swatch[4] = n >> 16; swatch[5] = n >> 8; swatch[6] = n; swatch[7] = 255;
      }
    }
    function wash(x: number, y: number, w: number, h: number) {
      if (w <= 0 || h <= 0) return;
      const i = y * paper + x;
      for (let j = i; j < i + h * paper; j += paper) {
        inks.fill(pair[1], j, j + w); sheets.fill(pair[0], j, j + w);
      }
    }
    for (let m = 0, x = 0; m < 3; m++) {
      const end = Math.ceil((m + 1) * paper / 3);
      colour(paints[m]); wash(x, paper - 32, end - x, 32); x = end;
    }
    // A sheet can have hundreds of little discs. Reuse the same rows for all their edges.
    const runs: number[][] = [];
    let last: Image | undefined;
    for (const job of this.jobs.values()) {
      const { x, y, w, h, back, art } = job;
      colour(back);
      wash(x - gap, y - gap, w + 2 * gap, h + 2 * gap);
      let drawing = art;
      if (art.numbered) {
        if (plain) continue;
        drawing = new Sign();
        // A stamped enamel plate. Keep the digits entirely on the enamel so a number change needs no new mask.
        drawing.box('#172530', 0, 0, 100, 100);
        drawing.fill('#fffbed', [4, 14], [9, 7], [91, 7], [96, 14], [96, 86], [91, 93], [9, 93], [4, 86]);
        for (const x of [8, 92]) for (const y of [13, 87]) drawing.disc('#69727a', x, y, 1.48, 2.1);
        for (let j = 0; j < 3; j++) {
          const x = 33 + 12 * j;
          drawing.fill(['secondary', 'accent', 'primary'][j], [x, 6], [x + 3, 0], [x + 13, 0], [x + 10, 6]);
        }
        drawing.text('#121c25', String(number).padStart(2, '0'), 14, 17, 76, 66, .19, 2.17);
      }
      for (const [paint, size, path] of drawing.strokes) {
        colour(paint);
        const pts = path.map(([a, b]): Pair => [x + a * w / 100, y + b * h / 100]);
        if (size === null) {
          const [[a, b], [u, v]] = pts;
          const left = Math.max(x, Math.round(Math.min(a, u))), right = Math.min(x + w, Math.round(Math.max(a, u)));
          const top = Math.max(y, Math.ceil(Math.min(b, v) - .5)), bottom = Math.min(y + h, Math.ceil(Math.max(b, v) - .5));
          wash(left, top, right - left, bottom - top);
        } else if (size === 0) {
          let top = y + h, bottom = y;
          for (let p = 0; p < pts.length; p++) {
            const [a, b] = pts[p], [u, v] = pts[(p + 1) % pts.length];
            const low = Math.max(y, Math.ceil(Math.min(b, v) - .5)), high = Math.min(y + h, Math.ceil(Math.max(b, v) - .5));
            top = Math.min(top, low); bottom = Math.max(bottom, high);
            for (let j = low; j < high; j++) (runs[j] ??= []).push(Math.round(a + (j + .5 - b) * (u - a) / (v - b)));
          }
          for (let j = top; j < bottom; j++) {
            const edges = runs[j];
            if (!edges) continue;
            if (edges.length > 2 || edges[0] > edges[1]) edges.sort((a, b) => a - b);
            for (let p = 0; p + 1 < edges.length; p += 2) {
              const start = Math.max(x, edges[p]), end = Math.min(x + w, edges[p + 1]);
              if (end > start) wash(start, j, end - start, 1);
            }
            edges.length = 0;
          }
        } else {
          const radius = Math.max(.7, (size < 0 ? Math.min(-size * w, h * 17) : size * h) / 200);
          for (let p = 1; p < pts.length; p++) {
            // Each row of a round stroke is one run, bounded by two caps and two straight edges.
            const [a, b] = pts[p - 1], [u, v] = pts[p], dx = u - a, dy = v - b, f = radius / (Math.hypot(dx, dy) || 1);
            const low = Math.max(y, Math.floor(Math.min(b, v) - radius)), high = Math.min(y + h, Math.ceil(Math.max(b, v) + radius));
            for (let j = low; j < high; j++) {
              const da = j + .5 - b, db = j + .5 - v, r = radius * radius;
              let l = x + w, t = x;
              if (da * da <= r) {
                const d = Math.sqrt(r - da * da); l = a - d; t = a + d;
              }
              if (db * db <= r) {
                const d = Math.sqrt(r - db * db); l = Math.min(l, u - d); t = Math.max(t, u + d);
              }
              if (dy) for (let s = -1; s <= 1; s += 2) {
                const q = (da - s * dx * f) / dy;
                if (q < 0 || q > 1) continue;
                const p = a + q * dx - s * dy * f; l = Math.min(l, p); t = Math.max(t, p);
              }
              const start = Math.max(x, Math.ceil(l - .5)), end = Math.min(x + w, Math.floor(t + .5));
              if (end > start) wash(start, j, end - start, 1);
            }
          }
        }
      }
      if (art.mark) {
        last = job.proof ?? impression(job, last);
        lay(inks, decals, last);
        job.proof = undefined;
      }
    }
    return { mask, decals };
  }
}

function lay(inks: Uint32Array, decals: Uint8Array, image: Image) {
  const { left, top, cols, rows, src } = image;
  const pixels = new Uint32Array(src.buffer);
  for (let j = 0, i = 0; j < rows; j++) for (let k = 0, d = ((top + j) * paper + left) * 4; k < cols; k++, i += 4, d += 4) {
    const alpha = src[i + 3];
    if (!alpha && decals[d + 3]) continue;
    // Keep coverage over the player's paint. Over a solid backing, blend here.
    if (alpha < 255 && decals[d + 3]) {
      for (let c = 0; c < 3; c++) decals[d + c] = Math.round(decals[d + c] + (src[i + c] - decals[d + c]) * alpha / 255);
    } else {
      inks[d >> 2] = pixels[i >> 2];
    }
  }
}
