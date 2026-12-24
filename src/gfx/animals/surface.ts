import { LAMP_GLSL } from '../glsl.ts';
import { IDS_GLSL } from '../ids.ts';
import type { SurfaceDef } from '../surface.ts';
import { POSE_BEFORE } from './pose.ts';

/** Coat, hide and wool. A vertex hangs on two bones: colour.r and .g name them, .b is the share of the second, .a how open the place is (0 marks an eye). */
export const animalSurface: SurfaceDef = {
  name: 'animals',
  varyings: ['vec2 vUV', 'float vOpen', 'flat float vOwn', 'flat float vEye'],
  vertexHead: `
    ${IDS_GLSL}
    uniform sampler2D uBeasts; uniform float uShine;
    layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor;
    vec3 yawTurn(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
    /* the body as it stood in one of the two poses kept for each animal; n goes along */
    vec3 posed(int row, int from, vec3 rest, inout vec3 n, out vec4 root) {
      root = texelFetch(uBeasts, ivec2(from, row), 0); vec4 size = texelFetch(uBeasts, ivec2(from + 1, row), 0); int a = from + 2 + 2 * int(aColor.r * 255.0 + 0.5), b = from + 2 + 2 * int(aColor.g * 255.0 + 0.5); float w = aColor.b;
      vec4 q = texelFetch(uBeasts, ivec2(a, row), 0); vec3 p = qrot(q, rest) + texelFetch(uBeasts, ivec2(a + 1, row), 0).xyz, m = qrot(q, n);
      if (w > 0.0) { q = texelFetch(uBeasts, ivec2(b, row), 0); p = mix(p, qrot(q, rest) + texelFetch(uBeasts, ivec2(b + 1, row), 0).xyz, w); m = mix(m, qrot(q, n), w); }
      p = yawTurn(p * size.x, root.w); p.y += dot(p.xz, size.yz); m = yawTurn(m, root.w); m.xz -= size.yz * m.y; n = m; return p;
    }`,
  vertex: `
    int row = int(fetchId(gl_InstanceID)); vec4 root; vec3 n = aNormal, rest = aPosition; bool eye = aColor.a < 0.02;
    if (eye && uShine > 0.0) { vec3 to = texelFetch(uBeasts, ivec2(0, row), 0).xyz - uCam.xyz; rest += aNormal * clamp(length(to) * 0.0007 - 0.006, 0.0, 0.05); } /* eyes that shine are seen from farther away than their size allows */
    vec3 p = posed(row, 0, rest, n, root); rel = root.xyz - uCam.xyz + p; normal = n;
    #ifdef PASS_G
    vec3 old = aNormal; vec4 was; vec3 before = posed(row, ${POSE_BEFORE}, rest, old, was); prevRel = was.xyz - uCam.xyz + before + uCamDelta.xyz;
    #endif
    vUV = aUv; vOpen = eye ? 1.0 : aColor.a; vEye = eye ? 1.0 : 0.0; vOwn = texelFetch(uBeasts, ivec2(1, row), 0).w;`,
  surfaceHead: `uniform sampler2D uCoat, uCoatN; uniform vec4 uHide; /* fuzz, strength of the bumps, snow, unused */ ${LAMP_GLSL}`,
  surface: `
    vec3 c = texture(uCoat, vUV).rgb, t = texture(uCoatN, vUV).xyz; vec3 n = normalize(vNormal);
    vec3 dx = dFdx(s.rel), dy = dFdy(s.rel); vec2 ux = dFdx(vUV), uy = dFdy(vUV); vec3 a = cross(dy, n), b = cross(n, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14));
    vec2 q = (t.xy * 2.0 - 1.0) * uHide.y; s.normal = normalize(T * k * q.x - B * k * q.y + n * sqrt(max(1.0 - dot(q, q), 0.09))); s.geo = n;
    float light = mix(0.86, 1.12, fract(vOwn * 7.31)), warm = (fract(vOwn * 3.17) - 0.5) * 0.10; s.albedo = c * light * vec3(1.0 + warm, 1.0, 1.0 - warm); s.rough = clamp(t.z, 0.08, 1.0); s.ao = vOpen;
    float wet = uWeather.x; s.albedo *= 1.0 - 0.22 * wet; s.rough = mix(s.rough, max(0.35, s.rough * 0.78), wet);
    if (uHide.x > 0.0) { s.model = MODEL_CLOTH; s.param = uHide.x; }
    if (uHide.z > 0.0) { float lies = smoothstep(0.62, 0.95, n.y + (luma(c) - 0.3) * 0.2 + (vnoise(vUV * 90.0) - 0.5) * 0.35) * uHide.z; s.albedo = mix(s.albedo, vec3(0.78, 0.82, 0.88), lies); }
    if (vEye > 0.5) { s.albedo = vec3(0.012, 0.009, 0.007); s.rough = 0.09; s.model = MODEL_PLAIN; s.param = 0.0; s.ao = 1.0;
      if (uLampCol.w > 0.0) { vec3 L; float back = luma(lampAt(s.rel, L)); back *= smoothstep(0.80, 0.99, dot(normalize(-s.rel), L)) * smoothstep(0.1, 0.6, dot(n, L)); if (back > 0.002) { s.model = MODEL_GLOW; s.albedo = vec3(0.62, 0.94, 1.0); s.param = clamp(back * 1.6, 0.0, 0.9); } } }`,
};
