/** Weather in metres, independent of the size of a house or the repeated picture on it.
 * Both the prop workshops and the buildings made of blocks use this coat. */
export const WEATHERING = `
  // xy is distance along and up the wall. Returns relief in metres and the amount of damp.
  vec2 weatherWall(inout vec3 base, vec2 p, float foot, float seed, float px, bool lime) {
    vec2 q = p + vec2(23.7, 41.1) * seed;
    float close = 1.0 - smoothstep(.018, .085, px);
    float old = vnoise(q * .53), patchy = vnoise(q * 2.4), fleck = vnoise(q * 12.0);
    float run = vnoise(q * vec2(6.3, .39) + .28 * patchy);
    float damp = (1.0 - smoothstep(-.08, 1.05, foot + .42 * (patchy - .5) + .24 * (run - .5)));
    float stain = smoothstep(.52, .88, .65 * run + .35 * old);
    base *= (.90 + .16 * old + .08 * (patchy - .5)) * (1.0 - .18 * stain);
    base *= mix(vec3(1), vec3(.67, .62, .53), damp * (.46 + .54 * run));
    float h = .0022 * (fleck - .5) + .0035 * (patchy - .5);
    if (lime) {
      // Patches float over older work. In the dampest places the lime has come away down to the brick.
      float grit = vnoise(q * 48.0);
      float wear = .49 * old + .27 * patchy + .15 * fleck + .09 * grit + .13 * damp + .035 * stain;
      float mend = smoothstep(.35, .392, wear), bare = smoothstep(.772, .813, wear);
      base *= mix(vec3(1.105, 1.095, 1.06), vec3(1.0), mend) * (1.0 + .14 * close * (grit - .5));
      h -= .0026 * mend;
      if (bare > .0) {
        vec2 brick = (p + .009 * fleck + .004 * grit) / vec2(.33, .127);
        brick.x += .5 * mod(floor(brick.y), 2.0);
        vec2 edge = (.5 - abs(fract(brick) - .5)) * vec2(.33, .127);
        float face = mix(.88, smoothstep(.003, .011 + px * .5, min(edge.x, edge.y)), close);
        vec3 clay = mix(vec3(.21,.085,.048), vec3(.405,.195,.107), hash21(floor(brick) + seed));
        vec3 oldWall = mix(vec3(.31,.28,.23), clay, face) * (.74 + .44 * fleck + .15 * (grit - .5));
        base = mix(base, oldWall, bare) * (1.0 - .80 * bare * (1.0 - bare));
        h -= (.016 - .006 * face) * bare;
      }
    }
    return vec2(h * close, damp);
  }
`;
