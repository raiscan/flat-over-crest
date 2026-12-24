export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const saturate = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => { const t = saturate((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const remap = (x: number, a: number, b: number, c: number, d: number) => c + (d - c) * saturate((x - a) / (b - a));
/** frame-rate independent approach: how far to go this frame when `rate` is per second */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const wrapPi = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
