import { Rng } from '../../shared/rng.ts';
import type { Device } from '../gl.ts';

// Small, single-use brush atlas. Red is brightness, green straw, blue flowers.
// Premultiplying these weights keeps mipmapped stems from picking up dark rims.
export function makeTufts(g: Device) {
  const size = 256;
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const tex = g.texture({ name: 'verge brushes', kind: 'array', width: size, height: size, depth: 10, format: 'rgba8', filter: 'mip', levels: 0 });
  const rng = new Rng(381221);
  function stroke(x: number, y: number, a: number, b: number, width: number) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.lineWidth = width; c.stroke();
  }
  function oval(x: number, y: number, w: number, h: number, tilt: number) {
    c.beginPath(); c.ellipse(x, y, w, h, tilt, 0, Math.PI * 2); c.fill();
  }
  function ink(r: number, g = 0, b = 0) {
    c.strokeStyle = c.fillStyle = 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }
  for (let layer = 0; layer < 10; layer++) {
    c.clearRect(0, 0, size, size);
    if (layer < 4) {
      const lean = rng.range(-19, 19);
      for (let i = 0; i < 76; i++) {
        const x = rng.range(72, 184), dx = rng.range(-65, 65), h = rng.range(66, 238) - Math.abs(dx) * 0.57;
        const dip = rng.range(0, 0.72) * Math.abs(dx) / 79, w = rng.range(0.75, 2.33);
        ink(rng.range(53, 234), rng.next() ** 5 * 48);
        c.beginPath(); c.moveTo(x - w, 256);
        c.quadraticCurveTo(x + dx * 0.18 - w, 256 - h, x + dx + lean, 256 - h + h * dip);
        c.quadraticCurveTo(x + dx * 0.18 + w, 256 - h, x + w, 256); c.fill();
      }
    } else if (layer < 6) {
      for (let i = 0; i < 6; i++) {
        const x = rng.range(93, 163), a = x + rng.range(-64, 64), b = rng.range(11, 87);
        ink(164, 44); stroke(x, 256, a, b, 2.4);
        if (layer === 4) {
          for (let k = 0; k < 18; k++) {
            const dx = (k % 2 ? 1 : -1) * rng.range(0.9, 4.5), y = b + k * 1.63;
            ink(rng.range(112, 232), rng.range(80, 174));
            oval(a + (x - a) * (y - b) / (256 - b) + dx * 0.46, y, 1.3, 5.5, dx * 0.116);
          }
        } else {
          for (let k = 0; k < 8; k++) {
            const t = k * 0.7854;
            ink(182, 7, rng.range(137, 247)); oval(a + 3.3 * Math.cos(t), b + 3.3 * Math.sin(t), 3.5, 1.6, t);
          }
          ink(173, 252); oval(a, b, 2.6, 2.6, 0);
        }
      }
    } else if (layer === 9) {
      // Paired, tapering pinnae with a continuous rachis. The mesh supplies the arch.
      ink(162, 35); stroke(128, 256, 128, 3, 3.4);
      for (let i = 0; i < 21; i++) for (const sign of [-1, 1]) {
        const t = (i + 1) / 22;
        const y = 4 + t * 212 + 1.7 * sign;
        const half = 100 * Math.sin(t * 2.3) * rng.range(0.8, 1.14);
        const end = y - half * rng.range(0.24, 0.43);
        ink(rng.range(137, 229), rng.range(0, 24));
        stroke(128, y, 128 + sign * half, end, 2);
        for (let j = 0; j < 14; j++) {
          const f = j / 14, x = 128 + sign * f * half;
          const v = y * (1 - f) + f * end;
          ink(rng.range(105, 221), rng.range(0, 18));
          oval(x, v, (1 - f * 0.6) * 5.3, 2.2, 0.88 * sign);
        }
      }
    } else {
      for (let i = 0; i < 14; i++) {
        const x = rng.range(96, 160), a = rng.range(25, 231), b = rng.range(24, 145);
        ink(81, 29); stroke(x, 256, a, b, 2.6);
        for (let j = 0; j < 16; j++) {
          const t = 1 - j * 0.046, u = x + (a - x) * t, v = 256 + (b - 256) * t;
          const side = j % 2 ? 1 : -1;
          ink(rng.range(86, 224), rng.range(0, 12));
          if (layer === 8) { stroke(u, v, u + side * rng.range(5, 17), v - 12, 1.8); continue; }
          const r = layer === 6 ? 5 : 11;
          oval(u + side * r * 0.61, v - 4, r, r * 0.48, -side * 0.68);
          if (layer === 6 && j < 6) { ink(155, 54, 38); oval(u + side * 3, v - 5, 2.2, 3, 0); }
        }
      }
    }
    const bytes = c.getImageData(0, 0, size, size).data;
    for (let j = 0; j < bytes.length; j += 4) {
      const a = bytes[j + 3] / 255;
      bytes[j] *= a; bytes[j + 1] *= a; bytes[j + 2] *= a;
    }
    g.upload(tex, new Uint8Array(bytes.buffer), { z: layer });
  }
  g.mips(tex);
  return tex;
}

