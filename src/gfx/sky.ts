import { fetchImage, fetchJSON, shut, together } from '../shared/files.ts';
import type { Device, Program, Tex } from './gl.ts';
import { AURORA_GLSL } from './fx/aurora.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import type { AirLook } from './places.ts';

interface SkyEntry { base: string; gain: string; gainMin: number; gainRange: number; azimuth: number; elevation: number; sunDirection: number[]; sunColor: number[]; sunIrradianceRgb: number[]; exposure: number }

/** Under strong northern lights only a blur of the picture shows, behind lights and stars the game draws itself. So by night it has this many points all round, and the graphics card keeps 88 MB. */
export const NIGHT_POINTS = 512;
export const byNight = (look: Pick<AirLook, 'aurora' | 'stars'>): boolean => Math.max(look.aurora ?? 0, look.stars ?? 0) > 0.5;

/** `sunGain` is meant for level ground, and a low sun only grazes that: without this an evening road would get less light from the sun than from the sky, and its shadows would hardly show. Only for a clear sun by day; `up` = the sine of its height. */
export const lowSun = (look: Pick<AirLook, 'sunGain' | 'aurora'>, up: number): number => look.sunGain < 2 || look.aurora ? 1 : 1 / Math.min(0.85, Math.max(0.45, up));

/** A photographed sky: decoded to real brightness once, plus its light as nine numbers per colour. */
export class Sky {
  tex!: Tex; /** added to the picture's horizontal coordinate */ turn = 0;
  readonly sh = new Float32Array(36); sunDir: [number, number, number] = [0, 1, 0]; sunColor: [number, number, number] = [0, 0, 0]; ambient: [number, number, number] = [1, 1, 1];
  /** how much stronger the sun shines than `sunGain` says, because it stands low (see lowSun); 1 in rooms, at night and behind clouds */ lift = 1;
  private asked = 0; private decode: Program; private copyProgram: Program;
  constructor(private g: Device) {
    this.copyProgram = g.program('sky:copy', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uT; uniform float uL; void main() { o = textureLod(uT, vUV, uL); }`);
    this.decode = g.program('sky:decode', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uBase, uGain; uniform vec3 uK, uTint;
void main() { vec2 uv = vec2(vUV.x, vUV.y); o = vec4(pow(texture(uBase, uv).rgb, vec3(2.2)) * exp2(texture(uGain, uv).r * uK.y + uK.x) * uK.z * uTint, 1.0); }`);
  }
  /** `ahead` = the compass direction the road mostly takes */
  async load(look: AirLook, ahead = 0) {
    const mine = ++this.asked, g = this.g, table = await fetchJSON<Record<string, SkyEntry>>('sky/sky.json'), e = table[look.sky] ?? table[Object.keys(table)[0]];
    const [base, gain] = await together([fetchImage('sky/' + e.base), fetchImage('sky/' + e.gain)], shut); if (mine !== this.asked) { base.close(); gain.close(); return; } // another stage has been chosen meanwhile
    const tb = g.texture({ width: base.width, height: base.height, format: 'rgba8', wrap: 'repeat', wrapT: 'clamp' }), tg = g.texture({ width: gain.width, height: gain.height, format: 'rgba8', wrap: 'repeat', wrapT: 'clamp' });
    g.upload(tb, base); g.upload(tg, gain); base.close(); gain.close();
    g.freeTexture(this.tex);
    const room = (width: number) => g.texture({ width, height: width / 2, format: 'rgba16f', levels: 0, filter: 'mip', wrap: 'repeat', wrapT: 'clamp', name: 'sky' });
    this.tex = room(tb.width);
    const draw = (t: Tex, level: number) => { const target = g.target([t], null, { level }); g.setTarget(target); g.blend('none'); this.decode.use().t('uBase', tb).t('uGain', tg).f('uK', e.gainMin, e.gainRange, e.exposure * look.skyGain).f('uTint', ...(look.tint ?? [1, 1, 1] as const)); g.full(this.decode); return target; };
    g.freeTarget(draw(this.tex, 0), false); g.mips(this.tex); g.freeTexture(tb); g.freeTexture(tg);
    if (byNight(look) && this.tex.width !== NIGHT_POINTS) { // the picture in assets/ is larger than the one on the finished page
      const large = this.tex, target = g.target([this.tex = room(NIGHT_POINTS)], null); g.setTarget(target); g.blend('none'); this.copyProgram.use().t('uT', large).f('uL', Math.log2(large.width / NIGHT_POINTS)); g.full(this.copyProgram); g.freeTarget(target, false); g.mips(this.tex); g.freeTexture(large);
    }
    const turn = look.sunSide === null ? 0 : ahead + look.sunSide - e.azimuth, el = Math.max(e.elevation, look.sunElevation ?? 0), az = e.azimuth + turn; this.turn = turn / (2 * Math.PI);
    this.sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]; this.lift = lowSun(look, this.sunDir[1]); this.measure(look, turn);
  }
  /** a room instead of a sky, and nothing to fetch for it: `glsl` holds `vec3 seen(vec3 d)`, what the eye meets in direction d from the middle of the room */
  painter(name: string, glsl: string): Program {
    return this.g.program(name, FULL_VERTEX, `${HEAD}${glsl}in vec2 vUV; layout(location = 0) out vec4 o; void main() { float lon = (vUV.x - 0.5) * 6.2831853, lat = (0.5 - vUV.y) * 3.1415927; o = vec4(seen(vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat))), 1.0); }`);
  }
  paint(painter: Program, look: AirLook, sun: [number, number, number]) {
    const g = this.g; g.freeTexture(this.tex); this.tex = g.texture({ width: 2048, height: 1024, format: 'rgba16f', levels: 0, filter: 'mip', wrap: 'repeat', wrapT: 'clamp', name: 'room' });
    const target = g.target([this.tex], null); g.setTarget(target); g.blend('none'); g.full(painter); g.freeTarget(target, false); g.mips(this.tex); this.turn = 0; this.sunDir = sun; this.lift = 1; this.measure(look, 0);
  }
  /** the light arriving from all round, from a small copy of the picture */
  private measure(look: AirLook, turn: number) {
    const g = this.g;
    const W = 128, H = 64, small = g.texture({ width: W, height: H, format: 'rgba32f', filter: 'nearest' }), pixels = new Float32Array(W * H * 4);
    const copy = this.copyProgram; const target = g.target([small], null); g.setTarget(target); copy.use().t('uT', this.tex).f('uL', Math.log2(this.tex.width / W)); g.full(copy); g.gl.readPixels(0, 0, W, H, g.gl.RGBA, g.gl.FLOAT, pixels); g.freeTarget(target);
    this.sh.fill(0);
    for (let j = 0; j < H; j++) {
      const lat = (0.5 - (j + 0.5) / H) * Math.PI, dw = Math.cos(lat) * (Math.PI / H) * (2 * Math.PI / W);
      for (let i = 0; i < W; i++) {
        const lon = ((i + 0.5) / W - 0.5) * 2 * Math.PI + turn, x = Math.sin(lon) * Math.cos(lat), y = Math.sin(lat), z = -Math.cos(lon) * Math.cos(lat), o = (j * W + i) * 4;
        const b = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
        // below the horizon the puresky pictures repeat haze; the ground is handled separately, so only the upper half counts
        const k = y > -0.02 ? dw : dw * 0.25;
        for (let n = 0; n < 9; n++) for (let c = 0; c < 3; c++) this.sh[n * 4 + c] += Math.min(pixels[o + c], 40) * b[n] * k;
      }
    }
    // what an upward surface gets, divided by pi
    for (let c = 0; c < 3; c++) this.ambient[c] = this.sh[c] * 0.282095 + this.sh[4 + c] * 0.325735 + this.sh[24 + c] * -0.078848 + this.sh[32 + c] * -0.136569;
    const lum = 0.2126 * this.ambient[0] + 0.7152 * this.ambient[1] + 0.0722 * this.ambient[2];
    if (look.glow) for (let c = 0; c < 3; c++) { const more = look.glow[c] * lum; this.sh[c] += more * 3.544908; this.ambient[c] += more; }
    for (let c = 0; c < 3; c++) this.sunColor[c] = look.sun[c] * look.sunGain * this.lift * lum * Math.PI;
  }
}
export const SKY_GLSL = `uniform sampler2D uSky; uniform float uSkyTurn;${AURORA_GLSL}
/** stars: at most one in each square of a grid on the faces of a cube, most of them faint; k = the angle one pixel covers */
vec3 stars(vec3 d, float k) {
  vec3 a = abs(d), sum = vec3(0.0); vec2 q; float face; if (a.y > a.x && a.y > a.z) { q = d.xz / a.y; face = 1.0; } else if (a.x > a.z) { q = d.zy / a.x; face = d.x > 0.0 ? 2.0 : 3.0; } else { q = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
  for (int n = 0; n < 2; n++) { float grid = n == 0 ? 17.0 : 50.0, some = n == 0 ? 0.35 : 0.45; vec2 p = q * grid, i = floor(p); vec2 r = hash22(i + face * 71.0 + float(n) * 13.0), s = hash22(i * 1.31 + face * 17.0 + 5.0); if (r.x > some) continue;
    float b = min(pow(1.0 - r.x / some, -0.85), 16.0) * (n == 0 ? 0.20 : 0.055), size = k * grid * (0.62 + 0.10 * min(b, 3.0)); vec2 v = (p - i - 0.15 - 0.7 * s) / size; float glint = exp(-dot(v, v) * 1.1); if (glint < 0.003) continue; /* as in the real sky: for every bright one a crowd of faint ones */
    float twinkle = 0.75 + 0.25 * sin(uTime.x * (3.0 + 5.0 * r.y) + r.y * 60.0); sum += mix(vec3(0.72, 0.84, 1.25), vec3(1.25, 1.0, 0.74), s.x * s.x) * glint * twinkle * b; }
  return sum * smoothstep(0.02, 0.30, d.y); }
/** the photographed sky, and the northern lights and the stars where there are any (uWeather.w) */
vec3 skyAt(vec3 d, float lod) { vec2 uv = equirect(d); uv.x -= uSkyTurn; if (max(uWeather.w, uMisc3.w) > 0.5) lod = max(lod - 3.0, 0.0); /* its own stars are too coarse: a night has an eighth of the points, see NIGHT_POINTS */ vec3 c = textureLod(uSky, uv, lod).rgb; if (uWeather.w > 0.0) { float k = cos(uMisc3.z), s = sin(uMisc3.z); c += aurora(vec3(k * d.x - s * d.z, d.y, s * d.x + k * d.z), uTime.x) * uWeather.w; } return c; }
`;
