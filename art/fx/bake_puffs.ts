/**
 * Bakes the puff pictures used for dust, mist, spray and powder snow: small clouds of noise, ray-marched on the graphics card and
 * lit from six directions (right, top, back | left, bottom, front), so that the game can light them from anywhere.
 *
 *   bun art/fx/bake_puffs.ts            writes assets/fx/puff_a.webp (right, top, back, alpha) and puff_b.webp (left, bottom, front)
 *
 * Tiles 0..11 are billowing clouds, 12..15 are thin, torn wisps. Everything here is made by this script; no downloads.
 */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch } from '../../tools/browser.ts';

const ROOT = new URL('../..', import.meta.url).pathname, TILE = 256, GRID = 4, VOL = 160;

const inPage = async ({ TILE, GRID, VOL }: { TILE: number; GRID: number; VOL: number }) => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 16;
  const gl = canvas.getContext('webgl2')!; gl.getExtension('EXT_color_buffer_float');
  const HEAD = `#version 300 es\nprecision highp float; precision highp sampler3D;\n`;
  const VS = `${HEAD}out vec2 vUV; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const NOISE = `
vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// 1 at a cell's heart, 0 far from any: gives the cauliflower look of rolling dust
float worley(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(x, y, z); vec3 q = o + hash33(i + o) - f; d = min(d, dot(q, q)); }
  return 1.0 - sqrt(d); }
float billow(vec3 p) { return worley(p) * 0.56 + worley(p * 2.03 + 3.1) * 0.27 + worley(p * 4.1 + 7.7) * 0.12 + worley(p * 8.3 + 1.3) * 0.05; }
float fbm(vec3 p) { return vnoise(p) * 0.5 + vnoise(p * 2.07 + 5.0) * 0.27 + vnoise(p * 4.3 + 9.0) * 0.15 + vnoise(p * 8.9 + 2.0) * 0.08; }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }`;
  const FS_VOL = `${HEAD}${NOISE}
in vec2 vUV; uniform float uZ, uSeed, uWisp; out vec4 o;
void main() {
  vec3 p = vec3(vUV, uZ) * 2.0 - 1.0; vec3 s = vec3(uSeed * 17.3, uSeed * 7.1, uSeed * 3.7);
  vec3 warp = vec3(vnoise(p * 1.7 + s), vnoise(p * 1.7 + s + 31.0), vnoise(p * 1.7 + s + 57.0)) - 0.5; vec3 q = p + warp * 0.34;
  float d = 1e9;
  for (int i = 0; i < 7; i++) { vec3 h = hash33(s + float(i) * 11.7), h2 = hash33(s.zxy + float(i) * 5.3);
    vec3 c = (h - 0.5) * vec3(1.15, 0.95, 1.0) * (i == 0 ? 0.2 : 1.0); float r = i == 0 ? 0.42 : 0.16 + 0.22 * h2.x; d = smin(d, length(q - c) - r, 0.2); }
  float dens;
  if (uWisp < 0.5) { float n = billow(q * 3.3 + s) ; dens = clamp((-d + (n - 0.56) * 0.72) * 4.0, 0.0, 1.0); dens *= 0.45 + 0.55 * smoothstep(0.25, 0.7, fbm(q * 6.0 + s)); }
  else { vec3 a = q * vec3(1.0, 2.2, 1.0); float n = fbm(a * 2.2 + s) * 0.7 + billow(a * 3.0 + s) * 0.3; float r = 1.0 - abs(2.0 * fbm(a * 1.3 + s + 9.0) - 1.0); dens = clamp((-d - 0.02 + (n * r - 0.33) * 1.3) * 3.2, 0.0, 1.0) * 0.55; }
  dens *= smoothstep(0.98, 0.72, length(p)); o = vec4(dens);
}`;
  const FS_MARCH = `${HEAD}
in vec2 vUV; uniform sampler3D uVol; uniform float uSigma; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB;
float rho(vec3 p) { return texture(uVol, p * 0.5 + 0.5).r; }
float lightFrom(vec3 p, vec3 L, float jit) { float tau = 0.0, dl = 0.05; for (int i = 0; i < 20; i++) { vec3 q = p + L * (float(i) + jit) * dl; if (dot(q, q) > 1.0) break; tau += rho(q) * dl; dl *= 1.07; }
  float od = tau * uSigma; return exp(-od) * 0.6 + exp(-od * 0.25) * 0.4; } // second term: light that has bounced about inside
void main() {
  vec2 xy = vUV * 2.0 - 1.0; const int N = 112; float ds = 2.0 / float(N), T = 1.0; float sum[6]; for (int k = 0; k < 6; k++) sum[k] = 0.0; float wsum = 0.0;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < N; i++) { vec3 p = vec3(xy, 1.0 - (float(i) + jit) * ds); float r = rho(p); float w = T * (r + 0.004) * ds; // the small extra keeps the light defined where there is next to nothing
    if (dot(p, p) < 1.0) { wsum += w;
      sum[0] += w * lightFrom(p, vec3(1, 0, 0), jit); sum[1] += w * lightFrom(p, vec3(0, 1, 0), jit); sum[2] += w * lightFrom(p, vec3(0, 0, -1), jit);
      sum[3] += w * lightFrom(p, vec3(-1, 0, 0), jit); sum[4] += w * lightFrom(p, vec3(0, -1, 0), jit); sum[5] += w * lightFrom(p, vec3(0, 0, 1), jit); }
    T *= exp(-r * uSigma * ds); if (T < 0.003) break; }
  float k = 1.0 / max(wsum, 1e-5); if (wsum < 1e-5) { for (int j = 0; j < 6; j++) sum[j] = 1.0; k = 1.0; }
  // stored with a square root, so that the dark heart of a cloud keeps its detail in eight bits
  oA = vec4(sqrt(sum[0] * k), sqrt(sum[1] * k), sqrt(sum[2] * k), 1.0 - T); oB = vec4(sqrt(sum[3] * k), sqrt(sum[4] * k), sqrt(sum[5] * k), 1.0);
}`;
  const program = (vs: string, fs: string) => { const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader'); gl.attachShader(p, sh); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link'); return p; };
  const pVol = program(VS, FS_VOL), pMarch = program(VS, FS_MARCH), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vol = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_3D, vol); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R16F, VOL, VOL, VOL);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  gl.getExtension('OES_texture_float_linear');
  const fboVol = gl.createFramebuffer()!, size = TILE * GRID, fbo = gl.createFramebuffer()!, tex = [0, 1].map(() => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size); return t; });
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  for (let tile = 0; tile < GRID * GRID; tile++) {
    const wisp = tile >= 12 ? 1 : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboVol); gl.useProgram(pVol); gl.viewport(0, 0, VOL, VOL); gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.uniform1f(gl.getUniformLocation(pVol, 'uSeed'), tile * 1.37 + 0.5); gl.uniform1f(gl.getUniformLocation(pVol, 'uWisp'), wisp);
    for (let z = 0; z < VOL; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, vol, 0, z); gl.uniform1f(gl.getUniformLocation(pVol, 'uZ'), (z + 0.5) / VOL); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.useProgram(pMarch); gl.viewport((tile % GRID) * TILE, Math.floor(tile / GRID) * TILE, TILE, TILE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, vol); gl.uniform1i(gl.getUniformLocation(pMarch, 'uVol'), 0); gl.uniform1f(gl.getUniformLocation(pMarch, 'uSigma'), wisp ? 6 : 8);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r, 5));
  }
  const out: string[] = [];
  for (let i = 0; i < 2; i++) {
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // first row of the file = top of the picture
    const flip = new Uint8Array(px.length); for (let y = 0; y < size; y++) flip.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    let s = ''; for (let k = 0; k < flip.length; k += 32768) s += String.fromCharCode(...flip.subarray(k, k + 32768)); out.push(btoa(s));
  }
  return out;
};

const browser = await launch();
try {
  const page = await browser.newPage(); page.on('console', m => console.log(m.text())); page.on('pageerror', e => console.error(String(e)));
  await page.goto('http://127.0.0.1:5199/src/index.html?nothing=1').catch(() => {});
  const [a, b] = await page.evaluate(inPage, { TILE, GRID, VOL });
  const tmp = `${ROOT}cache/fx`; mkdirSync(tmp, { recursive: true }); mkdirSync(`${ROOT}assets/fx`, { recursive: true });
  const size = TILE * GRID;
  writeFileSync(`${tmp}/a.rgba`, Buffer.from(a, 'base64')); writeFileSync(`${tmp}/b.rgba`, Buffer.from(b, 'base64'));
  execFileSync('magick', ['-size', `${size}x${size}`, '-depth', '8', `rgba:${tmp}/a.rgba`, '-quality', '86', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=100', '-define', 'webp:method=6', `${ROOT}assets/fx/puff_a.webp`]);
  execFileSync('magick', ['-size', `${size}x${size}`, '-depth', '8', `rgba:${tmp}/b.rgba`, '-alpha', 'off', '-quality', '86', '-define', 'webp:method=6', `${ROOT}assets/fx/puff_b.webp`]);
  // pictures to look at
  execFileSync('magick', ['-size', `${size}x${size}`, '-depth', '8', `rgba:${tmp}/a.rgba`, '-alpha', 'off', `${ROOT}shots/fx/puff_a_rgb.png`]);
  execFileSync('magick', ['-size', `${size}x${size}`, '-depth', '8', `rgba:${tmp}/a.rgba`, '-alpha', 'extract', `${ROOT}shots/fx/puff_a_alpha.png`]);
  execFileSync('magick', ['-size', `${size}x${size}`, '-depth', '8', `rgba:${tmp}/b.rgba`, '-alpha', 'off', `${ROOT}shots/fx/puff_b_rgb.png`]);
  rmSync(`${tmp}/a.rgba`); rmSync(`${tmp}/b.rgba`);
  console.log('baked', size);
} finally { await browser.close(); }
