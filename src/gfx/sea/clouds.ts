/** Shadows of clouds that travel over the land: uFog3 = share of the land in the shade (0 = no such thing here), how much sun is lost there, 1 / size of a cloud in metres, how fast they go in m/s */
export type CloudShade = [share: number, dark: number, size: number, speed: number];
export const CLOUDS_GLSL = `
float cloudShade(vec3 world) {
  vec2 p = (world.xz + uSun.xz / max(uSun.y, 0.12) * (1100.0 - world.y) - uWind.xy * uFog3.w * uTime.x) * uFog3.z; p += (vec2(vnoise(p * 1.9 + 3.0), vnoise(p * 1.9 + 41.0)) - 0.5) * 0.55;
  float n = vnoise(p) * 0.55 + vnoise(p * 2.17 + 7.0) * 0.29 + vnoise(p * 4.9 + 19.0) * 0.16, at = 1.0 - uFog3.x; at = 0.5 + (at - 0.5) * 0.62; return 1.0 - uFog3.y * smoothstep(at - 0.045, at + 0.055, n);
}
`;
