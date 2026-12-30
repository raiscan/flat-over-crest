/** The lid of cloud over the lake. Intersect the ray with the band first, so even on the summit all the samples lie in it. */
export const INVERSION = `
uniform vec4 uLayer; // base, top, height of the billows, fraction left open
float wisps(vec3 p) {
  p.xz += uWind.xy * uTime.x * 3.1;
  return textureLod(uNoise, p * vec3(0.0011, 0.0042, 0.0011), 0.0).r * 0.67
       + textureLod(uNoise, p * vec3(0.0035, 0.008, 0.0035) + 0.37, 0.0).r * 0.25
       + textureLod(uNoise, p * 0.012, 0.0).r * 0.08;
}
vec4 inversion(vec3 dir, float far, float jitter, vec3 haze) {
  float lo = uLayer.x, hi = uLayer.y, roll = uLayer.z, dy = abs(dir.y) < 0.0001 ? 0.0001 : dir.y;
  vec2 limits = (vec2(lo - roll, hi + roll) - uCam.y) / dy;
  float first = max(0.0, min(limits.x, limits.y)), last = min(far, max(limits.x, limits.y));
  if (last <= first) return vec4(0.0, 0.0, 0.0, 1.0);
  float T = 1.0, prev = first, white = luma(shIrradiance(vec3(0.0, 1.0, 0.0)));
  vec3 L = vec3(0.0), lit = white * vec3(0.90, 0.98, 1.13) + 0.27 * uSunCol.rgb;
  // A cut in the cloud above the spillway. From the ladder one looks right through it at the wall below.
  vec2 gap = vec2(262.0, -1982.0);
  for (int i = 0; i < 18; i++) {
    float f = float(i + 1) / 18.0, end = mix(first, last, mix(f, f * f, 0.76)), t = mix(prev, end, jitter), dt = end - prev;
    prev = end;
    vec3 p = uCam.xyz + dir * t;
    float n = wisps(p), x = (n - 0.5) * roll * 2.8;
    float head = hi - p.y + x, foot = p.y - lo + x * 0.55;
    float wet = smoothstep(-3.0, 8.0, min(foot, head)) * smoothstep(uLayer.w, uLayer.w + 0.18, n + 0.13);
    vec2 toGap = (p.xz - gap) / vec2(224.0, 284.0);
    wet *= smoothstep(0.55, 1.08, dot(toGap, toGap) + (n - 0.5) * 0.38);
    if (wet < 0.002) continue;
    float dense = wet * (0.022 + 0.044 * n), pass = exp(-dense * dt);
    float bright = smoothstep(lo - 8.0, hi + 3.0, p.y), edge = smoothstep(-6.0, 19.0, head);
    float light = wisps(p + uSun.xyz * 26.0), shade = clamp(0.93 + 1.7 * (n - light) - 0.18 * edge, 0.50, 1.25);
    vec3 tint = mix(white * vec3(0.62, 0.71, 0.85) * (0.58 + n * 0.85), lit * shade, bright);
    tint = mix(tint, haze, 1.0 - exp(-t * 0.00025));
    L += T * (1.0 - pass) * tint;
    T *= pass; if (T < 0.013) break;
  }
  return vec4(L, T);
}
`;
