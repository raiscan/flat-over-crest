/**
 * Sine, cosine, exponent and friends made only of + - * / and sqrt, which every browser rounds the same way.
 * Math.sin and Math.exp may differ in the last bit between engines, and erosion and route search would blow that up into
 * a different stage. With these the same seed gives the same stage everywhere.
 */
const PI = 3.141592653589793, HALF_PI = PI / 2, TWO_OVER_PI = 2 / PI;

const sinPoly = (x: number) => { const q = x * x; return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 - q / 39916800))))); };
const cosPoly = (x: number) => { const q = x * x; return 1 + q * (-0.5 + q * (1 / 24 + q * (-1 / 720 + q * (1 / 40320 - q * (1 / 3628800 - q / 479001600))))); };

export function dsin(x: number): number {
  const n = Math.round(x * TWO_OVER_PI), r = x - n * HALF_PI;
  switch (((n % 4) + 4) % 4) { case 0: return sinPoly(r); case 1: return cosPoly(r); case 2: return -sinPoly(r); default: return -cosPoly(r); }
}
export function dcos(x: number): number { return dsin(x + HALF_PI); }

export function dexp(x: number): number {
  if (x < -60) return 0;
  if (x > 80) x = 80;
  const t = x / 256; let r = 1 + t * (1 + t * (1 / 2 + t * (1 / 6 + t * (1 / 24 + t / 120))));
  for (let i = 0; i < 8; i++) r *= r;
  return r;
}

export function dlog(x: number): number {
  if (!(x > 0)) return -1e9;
  let e = 0;
  while (x > 1.5) { x *= 0.5; e++; }
  while (x < 0.75) { x *= 2; e--; }
  const y = (x - 1) / (x + 1), q = y * y;
  return e * 0.6931471805599453 + 2 * y * (1 + q * (1 / 3 + q * (1 / 5 + q * (1 / 7 + q * (1 / 9 + q * (1 / 11 + q / 13))))));
}
export const dpow = (x: number, p: number) => (x <= 0 ? 0 : dexp(p * dlog(x)));

function atanSmall(x: number): number { // |x| <= 0.27
  const q = x * x; return x * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q / 13))))));
}
export function datan(x: number): number {
  const neg = x < 0; if (neg) x = -x;
  const inv = x > 1; if (inv) x = 1 / x;
  // tan(pi/8) = 0.41421
  let r = x > 0.2679 ? PI / 6 + atanSmall((x - 0.5773502691896257) / (1 + x * 0.5773502691896257)) : atanSmall(x);
  if (inv) r = HALF_PI - r;
  return neg ? -r : r;
}
export function datan2(y: number, x: number): number {
  if (x > 0) return datan(y / x);
  if (x < 0) return y >= 0 ? datan(y / x) + PI : datan(y / x) - PI;
  return y > 0 ? HALF_PI : y < 0 ? -HALF_PI : 0;
}
export const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
