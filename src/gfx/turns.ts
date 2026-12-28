/** Geometry on a lathe. A turn about one of the three axes often lands very close to an earlier vertex.
 * Store sine and cosine in millionths. The game needs no trigonometry and rounds just as the build did. */
export type Turn = [axis: number, centreU: number, centreV: number, cosine: number, sine: number];

/** Odd and even codes turn the earlier corner in opposite directions. Zero keeps the usual guess. */
export function turn(q: Uint16Array, i: number, code: number, r: Turn, into: Int32Array) {
  const a = r[0], u = (a + 1) % 3, v = (a + 2) % 3, j = 5 * (i - ((code + 1) >>> 1));
  const x = q[j + u] - r[1], y = q[j + v] - r[2], c = r[3], s = code & 1 ? r[4] : -r[4];
  into[a] = q[j + a];
  into[u] = r[1] + Math.round((x * c - y * s) / 1e6);
  into[v] = r[2] + Math.round((y * c + x * s) / 1e6);
}

/** Build only. Try the pivot and the middle of the part as the spindle. Give a part at most one turn.
 * Estimate the gain after paying for both the header and the numbers of the earlier corners. */
export function findTurn(q: Uint16Array, lo: number[], take: Int32Array | undefined, costs: Float64Array) {
  const n = costs.length, count = take ? n - take.reduce((s, k) => s + Number(!!k), 0) : n;
  if (count < 20) return;
  const high = [0, 0, 0], predicted = new Int32Array(3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) high[k] = Math.max(high[k], q[5 * i + k]);
  let best: { r: Turn; codes: Uint32Array } | undefined, most = 128 + .25 * count;
  for (let a = 0; a < 3; a++) for (const middle of [false, true]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, x = middle ? Math.round(high[u] / 2) : -lo[u], y = middle ? Math.round(high[v] / 2) : -lo[v];
    if (x < 0 || y < 0 || x > high[u] || y > high[v]) continue;
    const rings = new Map<number, number[]>(), turns = new Map<number, { r: Turn; hits: Map<number, [number, number]> }>();
    for (let i = 0; i < n; i++) {
      const dx = q[i * 5 + u] - x, dy = q[i * 5 + v] - y, radius = Math.round(Math.sqrt(dx * dx + dy * dy));
      if (radius < 4) continue;
      // Same place along the spindle, same radius within one step. Bound the search at a dense seam.
      const key = q[i * 5 + a] * 131072 + radius;
      if (!take?.[i] && costs[i] > 5) for (let at = key - 1; at <= key + 1; at++) {
        const ring = rings.get(at); if (!ring) continue;
        for (let l = Math.max(0, ring.length - 8); l < ring.length; l++) {
          const j = ring[l], sx = q[j * 5 + u] - x, sy = q[j * 5 + v] - y, cross = sx * dy - sy * dx;
          if (!cross) continue;
          const sides = Math.round(2 * Math.PI / Math.atan2(Math.abs(cross), sx * dx + sy * dy));
          if (sides < 3 || sides > 180) continue;
          let one = turns.get(sides);
          if (!one) {
            const t = 2 * Math.PI / sides;
            turns.set(sides, one = { r: [a, x, y, Math.round(1e6 * Math.cos(t)), Math.round(1e6 * Math.sin(t))], hits: new Map() });
          }
          const code = 2 * (i - j) - Number(cross > 0);
          turn(q, i, code, one.r, predicted);
          const gain = costs[i] - Math.log2(2 * (i - j)) - Math.log2(1 + 2 * Math.abs(q[i * 5 + u] - predicted[u])) - Math.log2(1 + 2 * Math.abs(q[i * 5 + v] - predicted[v]));
          if (gain > (one.hits.get(i)?.[1] ?? 1.5)) one.hits.set(i, [code, gain]);
        }
      }
      const ring = rings.get(key); if (ring) ring.push(i); else rings.set(key, [i]);
    }
    for (const { r, hits } of turns.values()) {
      let saved = 0; for (const [, gain] of hits.values()) saved += gain;
      if (saved <= most) continue;
      most = saved;
      const codes = new Uint32Array(n); for (const [i, [code]] of hits) codes[i] = code;
      best = { r, codes };
    }
  }
  return best;
}
