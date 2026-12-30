/** Signs are drawn at the signwriter's scale. The distance to the nearest cut gives the keyline,
 * the second edge and the light on the bevel. Each layer is printed just once per truck. */
import type { Pair } from './kit.ts';

export const clamp = (q: number) => Math.max(0, Math.min(1, q));
export function mix(a: number, b: number, t: number) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const v = Math.round(256 * t), u = 256 - v;
  return ((((a & 0xff00ff) * u + (b & 0xff00ff) * v) >>> 8) & 0xff00ff) | ((((a & 0xff00) * u + (b & 0xff00) * v) >>> 8) & 0xff00);
}
export type Ink = null | number | ((x: number, y: number, d: number, light: number) => number);
type Cut = { r: number; loops: Pair[][] };
type Layer = { cuts: Cut[]; ink: Ink; key: number; dark: number; rim: number; edge: number; dx: number; dy: number; wall: number };

/** A bare pair is a corner, Q takes a handle and an end, C two handles and an end.
 * Slash starts a hole, a bar starts a new shape. A positive radius draws with a round nib. */
export class Press {
  private cuts: Cut[] = [];
  private layers: Layer[] = [];
  bend?: (x: number, y: number) => Pair;
  add(data: string, r = 0, x = 0, y = 0, sx = 1, sy = sx) {
    for (const shape of data.split('|')) {
      const loops = shape.split('/').map(loop => {
        const a = loop.match(/[QC]|-?[\d.]+/g)!, points: Pair[] = [];
        let i = 0, u = 0, v = 0;
        const point = (a: number, b: number) => {
          const l = x + a * sx, t = y + b * sy;
          points.push(this.bend ? this.bend(l, t) : [l, t]);
        };
        while (i < a.length) {
          const curve = a[i] === 'Q' || a[i] === 'C', cubic = a[i] === 'C';
          if (curve) i++;
          const f = +a[i++], g = +a[i++], j = curve ? +a[i++] : f, k = curve ? +a[i++] : g;
          const p = cubic ? +a[i++] : j, q = cubic ? +a[i++] : k;
          if (curve) {
            const count = Math.ceil(Math.sqrt(Math.abs(u - 2 * f + j) + Math.abs(v - 2 * g + k)
              + (cubic ? Math.abs(f - 2 * j + p) + Math.abs(g - 2 * k + q) : 0)));
            for (let n = 1; n < count; n++) {
              const t = n / count, s = 1 - t, b = s * s, c = t * t;
              if (cubic) point(s * b * u + 3 * b * t * f + 3 * s * c * j + t * c * p, s * b * v + 3 * b * t * g + 3 * s * c * k + t * c * q);
              else point(b * u + 2 * s * t * f + c * p, b * v + 2 * s * t * g + c * q);
            }
          }
          point(u = p, v = q);
        }
        return points;
      });
      this.cuts.push({ r, loops });
    }
  }
  stroke(a: Pair, b: Pair, r: number) { this.cuts.push({ loops: [[a, b]], r }); }
  dot(x: number, y: number, r: number) { this.stroke([x, y], [x, y], r); }
  // Null ink cuts through to the paint.
  print(ink: Ink, key = 0, dark = 0, rim = 0, edge = 0xfff9dd, dx = 0, dy = 0, wall = dark) {
    this.layers.push({ cuts: this.cuts, ink, key, dark, rim, edge, dx, dy, wall });
    this.cuts = []; this.bend = undefined;
  }

  bounds() {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const { cuts, key, rim, dx, dy } of this.layers) for (const { r, loops } of cuts) {
      const e = r + key + rim + 1;
      for (const path of loops) for (const [x, y] of path) {
        left = Math.min(left, x - e + Math.min(0, dx)); top = Math.min(top, y - e + Math.min(0, dy));
        right = Math.max(right, x + e + Math.max(0, dx)); bottom = Math.max(bottom, y + e + Math.max(0, dy));
      }
    }
    return { left, top, width: right - left, height: bottom - top };
  }

  run(w: number, h: number) {
    const { left, top, width, height } = this.bounds();
    const sx = w / width, sy = h / height, scale = Math.min(sx, sy);
    const rgba = new Uint8ClampedArray(w * h * 4), field = new Float32Array(w * h), buf = new Float32Array(w * h);
    const sheet = { left, top, w, h, sx, sy, scale, rgba, field };
    for (const layer of this.layers) {
      const { cuts, ink, key, rim } = layer;
      field.fill(-1e4);
      let x0 = w, x1 = 0, y0 = h, y1 = 0;
      const spread = (key + rim) * scale + 2;
      for (const { r, loops } of cuts) {
        const radius = r * scale, pad = radius + (r || typeof ink === 'number' ? spread : Math.max(spread, 11 * scale + 1));
        const rows: number[][] = [];
        let l = w, t = h, m = 0, n = 0;
        for (const path of loops) for (const [u, v] of path) {
          const x = (u - left) * sx, y = (v - top) * sy;
          l = Math.min(l, x); t = Math.min(t, y); m = Math.max(m, x); n = Math.max(n, y);
        }
        l = Math.max(0, Math.floor(l - pad)); t = Math.max(0, Math.floor(t - pad));
        m = Math.min(w, Math.ceil(m + pad)); n = Math.min(h, Math.ceil(n + pad));
        x0 = Math.min(x0, l); x1 = Math.max(x1, m); y0 = Math.min(y0, t); y1 = Math.max(y1, n);
        for (let y = t; y < n; y++) buf.fill(1e8, y * w + l, y * w + m);
        for (const path of loops) for (let k = r ? 1 : 0; k < path.length; k++) {
          const [i, j] = path[k ? k - 1 : path.length - 1], [a, b] = path[k];
          const x = (i - left) * sx - .5, y = (j - top) * sy - .5, u = (a - i) * sx, v = (b - j) * sy;
          const low = Math.min(y, y + v), high = Math.max(y, y + v);
          if (!r) for (let p = Math.ceil(low); p < high; p++) (rows[p] ??= []).push(Math.ceil(x + (p - y) * u / v));
          const a0 = Math.max(l, Math.ceil(Math.min(x, x + u) - pad)), a1 = Math.min(m, Math.ceil(Math.max(x, x + u) + pad));
          const b1 = Math.min(n, Math.ceil(high + pad));
          distance(buf, w, a0, a1, Math.max(t, Math.ceil(low - pad)), b1, x, y, u, v);
        }
        for (let y = t; y < n; y++) {
          const row = rows[y];
          if (row) {
            row.sort((a, b) => a - b);
            for (let i = 0; i < row.length; i += 2) for (let z = y * w + row[i], end = y * w + row[i + 1]; z < end; z++) buf[z] = -buf[z];
          }
          addRow(buf, field, y * w + l, y * w + m, radius);
        }
      }
      shade(sheet, layer, x0, x1, y0, y1);
    }
    return rgba;
  }
}

// Combine a cut with the rest of this layer. All edges have contributed their nearest distances.
function addRow(buf: Float32Array, field: Float32Array, first: number, end: number, radius: number) {
  for (let z = first; z < end; z++) {
    const d = buf[z], a = d < 0 ? Math.sqrt(-d) : radius - Math.sqrt(d);
    if (a > field[z]) field[z] = a;
  }
}

// Squared distance to one edge. Do the square root only once the nearest edge is known.
function distance(buf: Float32Array, w: number, a0: number, a1: number, b0: number, b1: number, x: number, y: number, u: number, v: number) {
  const inv = 1 / (u * u + v * v || 1);
  for (let q = b0; q < b1; q++) {
    const g = q - y;
    for (let p = a0, z = q * w + p; p < a1; p++, z++) {
      const f = p - x, h = clamp((f * u + g * v) * inv), d = (f - h * u) ** 2 + (g - h * v) ** 2;
      if (d < buf[z]) buf[z] = d;
    }
  }
}

type Sheet = { left: number; top: number; w: number; h: number; sx: number; sy: number; scale: number; rgba: Uint8ClampedArray; field: Float32Array };

function shade(sheet: Sheet, layer: Layer, x0: number, x1: number, y0: number, y1: number) {
  const { left, top, w, h, sx, sy, scale, rgba, field } = sheet;
  const { ink, key, dark, rim, edge, dx, dy, wall } = layer;
  // A few stitches can be a layer of their own. Touch only their part of the sign.
  const u = Math.round(dx * sx), v = Math.round(dy * sy), shift = u + w * v, border = key * scale, outer = border + rim * scale;
  x0 = Math.max(0, x0 + Math.min(0, u)); x1 = Math.min(w, x1 + Math.max(0, u));
  y0 = Math.max(0, y0 + Math.min(0, v)); y1 = Math.min(h, y1 + Math.max(0, v));
  for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x; x < x1; x++, i++) {
    const d = field[i], back = shift && x >= u && x < w + u ? field[i - shift] ?? -1e4 : d, a = Math.max(d, back) + outer + .5;
    // Half-size liveries sample four colours before blending with the paint. Continue the rim
    // through the transparent texel next to it, even across the diagonal.
    const z = i * 4;
    if (a < -Math.SQRT2 || a <= 0 && rgba[z + 3]) continue;
    let c = back > d ? wall : dark;
    if (rim && a < 1 + rim * scale) c = mix(edge, c, a - rim * scale);
    if (shift && c !== dark) c = mix(c, dark, d + border + .5);
    if (d > -.5) {
      if (ink === null) {
        rgba[z] = dark >> 16; rgba[z + 1] = dark >> 8 & 255; rgba[z + 2] = dark & 255;
        rgba[z + 3] = 255 * clamp(.5 - d);
        continue;
      }
      const light = (field[i + 1] - field[i - 1] + field[i + w] - field[i - w]) * .35;
      const colour = typeof ink === 'number' ? ink : ink((x + .5) / sx + left, (y + .5) / sy + top, d / scale, light);
      c = key && d < .5 ? mix(c, colour, d + .5) : colour;
    }
    if (a >= 1 || a <= 0) {
      rgba[z] = c >> 16; rgba[z + 1] = c >> 8 & 255; rgba[z + 2] = c & 255; rgba[z + 3] = a > 0 ? 255 : 0;
      continue;
    }
    const f = a, g = (1 - f) * rgba[z + 3] / 255, o = f + g;
    rgba[z] = ((c >> 16) * f + rgba[z] * g) / o;
    rgba[z + 1] = ((c >> 8 & 255) * f + rgba[z + 1] * g) / o;
    rgba[z + 2] = ((c & 255) * f + rgba[z + 2] * g) / o;
    rgba[z + 3] = o * 255;
  }
}
