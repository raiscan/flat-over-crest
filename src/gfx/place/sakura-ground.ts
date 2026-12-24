import { FALLEN_GLSL, PETALS_GLSL } from '../fallen.ts';

/**
 * The mountain road of Hanamori. Layers: 0 road, 1 concrete of the drain, 2 bare earth, 3 grass with leaves, 4 cedar needles, 5 moss,
 * 6 rock, 7 short grass. The road ends in a cast drain; petals gather there and in the lee of everything.
 * Goes after the head all roads share (crazed(), groundRipples()).
 */
export const SAKURA_ROAD = `${FALLEN_GLSL}${PETALS_GLSL}
#define DRAIN 0.46 // metres from the edge of the tar to the far lip of the drain
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  bool here = abs(d) < 99.0; float tar = here ? 1.0 - smoothstep(-0.03, 0.03, e + (n2 - 0.5) * 0.05) : 0.0, lip = DRAIN + (n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.16, bed_ = here ? (1.0 - smoothstep(lip - 0.04, lip + 0.06, e)) * (1.0 - tar) : 0.0, off = 1.0 - tar - bed_;
  w[0] = tar; w[1] = bed_;
  float steep = smoothstep(0.84, 0.54, N.y + (n2 - 0.5) * 0.2), bone = rocky * 1.15 + steep * 0.9, ragged = (n2 - 0.5) * 0.85 + (vnoise(xz * 0.83 + 5.0) - 0.5) * 0.55, rk = smoothstep(0.34, 0.88, bone + ragged * smoothstep(0.02, 0.35, bone));
  float rest = off * (1.0 - rk), wood = smoothstep(0.20, 0.60, canopy + (n1 - 0.5) * 0.5), bare = 1.0 - smoothstep(0.10, 0.45, growth + (n2 - 0.5) * 0.4);
  // moss likes the shade, the banks and the foot of everything
  float bank = smoothstep(0.985, 0.86, N.y) * (1.0 - smoothstep(2.5, 8.0, e + n3 * 3.0)) * (here ? 1.0 : 0.0), moss = smoothstep(0.40, 0.62, n1 * 0.55 + n3 * 0.45), green = saturate(max(bank * smoothstep(0.30, 0.55, n1 * 0.6 + n2 * 0.4), wood * moss * 0.9));
  w[6] = off * rk * (1.0 - 0.6 * bank * moss); w[5] = rest * green + off * rk * 0.6 * bank * moss + rest * (1.0 - wood) * 0.08; rest *= 1.0 - green;
  w[4] = rest * wood; float open = rest * (1.0 - wood), near = 1.0 - smoothstep(4.0, 16.0, e + n3 * 8.0);
  float hem = here ? 1.0 - smoothstep(1.6, 4.5, e + (n2 - 0.5) * 2.0) : 0.0; bare *= 1.0 - 0.85 * hem; w[3] = open * mix(0.30, 1.0, near) * (1.0 - bare * 0.6); w[7] = open * (1.0 - near * 0.8); w[2] = open * bare * 0.7; // grass grows right up to the drain
  puddle = (wetMask - 0.75) * 4.0;
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz; bool here = abs(d) < 99.0; float px = max(fwidth(xz.x), fwidth(xz.y)), pe = fwidth(e) + 0.004, far = smoothstep(20.0, 90.0, dist);
  float mid = abs(d - 0.36 + (vnoise(xz * 0.21) - 0.5) * 0.5 + (vnoise(xz * 2.3) - 0.5) * 0.04), wm = fwidth(mid);
  float fell = fallenAt(xz, 0.0), about = fallenAt(xz, 4.5), heap = vnoise(xz * 1.9) * 0.55 + vnoise(xz * 0.47 + 7.0) * 0.45, dens;
  if (here && e < DRAIN + 0.05) {
    float worn = vnoise(xz * 11.0) * 0.55 + n2 * 0.45, track = exp(-sq((abs(d) - 0.92) / 0.42)); 
    if (e < 0.02) {
      c *= 1.0 - 0.13 * track; r *= 1.0 - 0.10 * track;
      // where the road was opened and closed again: darker, smoother strips with a tarred seam round them
      float patch_ = smoothstep(0.62, 0.64, vnoise(xz * 0.085 + 40.0) + 0.05 * step(0.0, d)), seam = patch_ * (1.0 - patch_) * 4.0; c *= 1.0 - 0.20 * patch_ - 0.35 * seam * (1.0 - far); r = mix(r, r * 0.92, patch_); 
      float joint = (1.0 - smoothstep(0.012, 0.016 + wm, mid)) * min(1.0, 0.018 / max(wm, 0.003)) * smoothstep(0.40, 0.62, n3 * 0.55 + n1 * 0.45);
      float tired = smoothstep(0.60, 0.76, n1 * 0.55 + n2 * 0.45) * (1.0 - smoothstep(8.0, 26.0, dist)); if (tired > 0.01) tired *= 1.0 - smoothstep(0.010, 0.050 + dist * 0.003, crazed(xz * 2.9 + (vec2(n2, worn) - 0.5) * 0.7));
      c *= 1.0 - max(0.26 * joint, 0.32 * tired); r = mix(r, 0.72, joint * 0.6);
      // moss creeps in from the edge where nobody drives
      float creep = smoothstep(-0.30, 0.0, e + (n2 - 0.5) * 0.35) * smoothstep(0.45, 0.65, n1 * 0.5 + n3 * 0.5); c = mix(c, vec3(0.055, 0.075, 0.022) * (0.6 + 0.8 * worn), creep * 0.75); r = mix(r, 0.95, creep);
      float line = (1.0 - smoothstep(0.065 - pe * 0.5, 0.065 + pe, abs(e + 0.30))) * min(1.0, 0.13 / (pe * 1.5)); line *= smoothstep(0.24, 0.50, worn + 0.10 * (1.0 - creep)); c = mix(c, vec3(0.66, 0.655, 0.63), line * 0.88 * (1.0 - creep * 0.6)); r = mix(r, 0.45, line);
      float edge = smoothstep(-1.15, -0.10, e), swept = 1.0 - 0.80 * track;
      dens = fell * ((0.05 + 0.34 * sq(heap)) * swept + edge * (0.10 + 0.95 * sq(heap))) + about * edge * 0.22 * heap;
    } else {
      // the drain: a cast channel, dark and damp at the bottom
      float in_ = smoothstep(0.09, 0.15, e) * (1.0 - smoothstep(0.31, 0.37, e)), rimLight = (1.0 - in_) * (0.92 + 0.16 * worn), slime = smoothstep(0.35, 0.65, n1 * 0.6 + worn * 0.4); c *= mix(rimLight, 0.30, in_); c = mix(c, vec3(0.040, 0.060, 0.018), 0.55 * slime * (0.35 + 0.65 * in_)); r = mix(r, 0.55, in_ * 0.5);
      dens = smoothstep(0.02, 0.55, fell) * (0.25 + 1.05 * heap) * mix(0.55, 1.0, in_) + smoothstep(0.03, 0.40, about) * in_ * (0.15 + 0.75 * sq(heap));
    }
  } else {
    // spring meadow: hollows deeper, ribs yellower, last year's straw between the new blades
    float swell = vnoise(xz * 0.017 + 4.0), fold = vnoise(xz * 0.11) * 0.62 + n1 * 0.38, flat_ = smoothstep(0.62, 0.80, N.y); c *= mix(vec3(0.72, 0.86, 0.70), vec3(1.30, 1.10, 0.86), smoothstep(0.28, 0.72, swell * 0.45 + fold * 0.55));
    if (far > 0.0) c = mix(c, c * vec3(0.55, 0.62, 0.45), 0.6 * far * smoothstep(0.52, 0.66, (vnoise(xz * 0.57 + 3.0) * 0.65 + vnoise(xz * 1.21 + 9.0) * 0.35) * 0.55 + fold * 0.45) * flat_);
    float foot = here ? smoothstep(DRAIN + 0.9, DRAIN, e) : 0.0; float drift_ = smoothstep(0.44, 0.72, heap + (vnoise(xz * 0.9 + 3.0) - 0.5) * 0.35); dens = fell * (0.05 + 0.46 * drift_) * flat_ + foot * smoothstep(0.05, 0.6, fell) * 0.40 * sq(heap); // grass swallows them; they show where the wind has swept them together
    // seen from across the valley the hills are woods: dark cedars, crown beside crown, and among them the wild cherries
    float off_ = smoothstep(130.0, 330.0, dist); if (off_ > 0.0) {
      float stand = vnoise(xz * 0.0052 + 11.0) * 0.45 + vnoise(xz * 0.019 + 5.0) * 0.55, grove = fallenAt(xz, 1.0), wood_ = max(smoothstep(0.33, 0.42, stand + (vnoise(xz * 0.09) - 0.5) * 0.10), smoothstep(0.03, 0.25, grove)) * smoothstep(0.52, 0.72, N.y);
      vec2 sunward = uSun.xz * 3.2; float big = vnoise(xz * 0.19), crown = big * 0.65 + vnoise(xz * 0.43 + 8.0) * 0.35, lit = clamp((big - vnoise((xz + sunward) * 0.19)) * 1.7 + crown * 0.6 + 0.25, 0.0, 1.4);
      float bloom = smoothstep(0.60, 0.70, (vnoise(xz * 0.009 + 23.0) * 0.66 + vnoise(xz * 0.031 + 1.0) * 0.34) * 0.62 + vnoise(xz * 0.13 + 2.0) * 0.38) * smoothstep(0.30, 0.62, crown) * (1.0 - 0.6 * smoothstep(900.0, 2600.0, dist)); vec3 trees = mix(mix(vec3(0.016, 0.034, 0.016), vec3(0.050, 0.080, 0.030), crown) * (0.30 + 1.0 * lit) * (1.0 - 0.45 * grove), vec3(0.52, 0.29, 0.335) * (0.45 + 0.65 * lit), bloom);
      c = mix(c, trees, wood_ * off_); r = mix(r, 0.95, off_); dens *= 1.0 - wood_ * off_;
    }
  }
  petalsOn(c, r, xz, saturate(dens), dist, px);
}
`;
