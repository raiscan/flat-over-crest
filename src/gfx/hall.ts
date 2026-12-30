import { Room } from './shed/room.ts';
import type { CarId, SceneFrame } from '../contracts.ts';
import { makerOf, PLATE, type Maker } from '../shared/privateer/makers.ts';
import type { AirLook } from './places.ts';
import type { Car } from './car.ts';
import { christmas } from '../shared/prizes.ts';
import { ATTR, type Mesh, type Program, type Tex } from './gl.ts';
import type { WorldMaps } from './maps.ts';
import type { Drawable, Guest, Renderer } from './renderer.ts';
import { Sky } from './sky.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

/**
 * The garage: a dark hall with a grid of lights over the car. Everything in it is made of a few lines of GLSL, so it is there as soon as the
 * car is, whatever the scenery outside is doing.
 */
const X = 11.5, Z = 12.5, H = 6.6;
/** somebody has put up the fairy lights */
const FESTIVE = christmas(new Date()) > 0;

/** What the walls and the ceiling send out. The room that is drawn and the room that the car mirrors are the same lines. */
const ROOM_GLSL = `
const vec3 ROOM = vec3(${X.toFixed(1)}, ${H.toFixed(1)}, ${Z.toFixed(1)}); const vec3 AMBER = vec3(1.0, 0.50, 0.02);
float roomHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float slab(vec2 p, vec2 size, float soft) { vec2 q = abs(p) - size; return smoothstep(soft, -soft, max(q.x, q.y)); }
/** u along the wall, v up, w = which wall */
vec3 wallAt(float u, float v, float w) {
  float cell = floor(u / 2.5 + 0.5), in01 = u / 2.5 + 0.5 - cell, seam = smoothstep(0.012, 0.004, min(in01, 1.0 - in01)), high = smoothstep(1.02, 1.08, v);
  vec3 c = mix(vec3(0.0105, 0.0115, 0.0130), vec3(0.030, 0.0315, 0.034), high) * (0.9 + 0.2 * roomHash(cell + w * 17.0)) * (1.0 - 0.7 * seam);
  float ribs = 0.93 + 0.07 * cos(v * 41.0); c *= mix(1.0, ribs, high); c *= 1.0 - 0.6 * smoothstep(0.03, 0.0, abs(v - 1.05)); // sheet metal above, a painted plinth below
  float down = ROOM.y - v, off = (in01 - 0.5) * 2.5, cone = exp(-sq2(off / (0.22 + 0.24 * down))) * exp(-down * 0.42) / (0.35 + 0.25 * down); c *= 0.55 + 7.0 * cone + 1.5 * exp(-v * 0.75);
  float h = u - (w == 2.0 ? 5.6 : -5.6), hill = w < 2.0 ? 0.0 : exp(-h * h / 5.2), d = abs(v - 1.75 - 1.5 * hill) / sqrt(1.0 + sq2(0.577 * h * hill)); // a line all the way round, with a crest in front and one behind
  return c + AMBER * (2.6 * smoothstep(0.040, 0.022, d) + 0.055 * exp(-d * 5.0));
}
/** the same wall with strings of coloured bulbs, hung from panel to panel; each of them breathes in its own time */
vec3 dressedWall(float u, float v, float w, float now) {
  const float APART = 0.27; vec3 c = wallAt(u, v, w); if (!${FESTIVE} || abs(v - 4.4) > 1.4) return c;
  float n = floor(u / APART + 0.5), a = fract(u / 2.5 + 0.5) * 2.0 - 1.0; c *= 1.0 - 0.75 * smoothstep(0.015, 0.007, abs(v - 4.10 - 0.62 * a * a) / sqrt(1.0 + a * a)); // the wire
  for (int i = -2; i <= 2; i++) {
    float k = n + float(i), at = k * APART, t = fract(at / 2.5 + 0.5) * 2.0 - 1.0, id = k + w * 101.0, own = roomHash(id), kind = mod(k + w, 5.0); vec2 q = vec2(u - at, v - 4.05 - 0.62 * t * t);
    vec3 tint = kind < 0.5 ? vec3(1.0, 0.045, 0.02) : kind < 1.5 ? vec3(1.0, 0.50, 0.05) : kind < 2.5 ? vec3(0.03, 0.72, 0.09) : kind < 3.5 ? vec3(0.05, 0.20, 1.0) : vec3(1.0, 0.09, 0.42);
    float d = length(q * vec2(1.0, 0.8)), lit = 0.74 + 0.26 * sin(now * (1.0 + 1.3 * own) + 43.0 * own); c += tint * lit * (7.0 * smoothstep(0.052, 0.034, d) + 0.24 * exp(-d * 8.0));
  }
  return c;
}
vec3 ceilingAt(vec2 p) {
  float beam = smoothstep(0.17, 0.13, abs(fract(p.y / 2.5 + 0.5) - 0.5) * 2.5); vec3 c = mix(vec3(0.0055, 0.006, 0.0068), vec3(0.013, 0.0135, 0.014), beam);
  float k = clamp(floor(p.x / 0.95 + 0.5), -3.0, 3.0); vec2 q = vec2(p.x - k * 0.95, p.y); return c + vec3(1.0, 0.975, 0.93) * 24.0 * slab(q, vec2(0.10, 2.7), 0.02);
}
`.replace(/sq2\(/g, 'roomSq(').replace('float roomHash', 'float roomSq(float x) { return x * x; }\nfloat roomHash');

/** the same room from its middle, for the light on the car and what its paint mirrors; four long lamps are added there that nobody sees directly */
const SEEN_GLSL = `${ROOM_GLSL}
vec3 seen(vec3 d) {
  vec3 eye = vec3(0.0, 0.9, 0.0), far = (step(0.0, d) * 2.0 - 1.0) * vec3(ROOM.x, 0.0, ROOM.z); vec3 t = vec3(abs(d.x) > 1e-5 ? (far.x - eye.x) / d.x : 1e9, abs(d.y) > 1e-5 ? ((d.y > 0.0 ? ROOM.y : 0.0) - eye.y) / d.y : 1e9, abs(d.z) > 1e-5 ? (far.z - eye.z) / d.z : 1e9);
  float s = min(t.x, min(t.y, t.z)); vec3 p = eye + d * s; if (s == t.y) return d.y > 0.0 ? ceilingAt(p.xz) : vec3(0.21, 0.205, 0.195) * exp(-dot(p.xz, p.xz) / 46.0);
  vec3 at = s == t.x ? vec3(p.z, p.y, d.x > 0.0 ? 0.0 : 1.0) : vec3(p.x, p.y, d.z > 0.0 ? 2.0 : 3.0), c = dressedWall(at.x, at.y, at.z, 0.0);
  if (s == t.x) c += vec3(0.93, 0.97, 1.0) * 8.0 * slab(vec2(p.z, p.y - 3.5), vec2(7.0, 0.62), 0.22); else c += vec3(1.0, 0.96, 0.9) * 5.0 * slab(vec2(p.x, p.y - 3.3), vec2(4.2, 0.5), 0.22);
  return c + vec3(0.30, 0.295, 0.285) * smoothstep(3.4, 1.2, p.y); // upright metal mirrors what is behind the camera: not only darkness
}
`;

const FLOOR = `
    vec2 q = vWorld.xz, a = abs(q); float big = fbm2(q * 0.42 + 3.0), fine = fbm2(q * 2.7 + 11.0), grit = vnoise(q * 46.0);
    vec3 c = mix(vec3(0.044, 0.045, 0.047), vec3(0.080, 0.079, 0.077), big) * (0.86 + 0.28 * fine) * (0.95 + 0.10 * grit); float rough = 0.05 + 0.11 * big * big + 0.09 * fine * fine;
    vec2 j = abs(fract(q / 3.4) - 0.5) * 3.4; float joint = smoothstep(0.016, 0.006, 1.7 - max(j.x, j.y)); c *= 1.0 - 0.62 * joint; rough = mix(rough, 0.8, joint);
    float tread = exp(-sq((a.x - 0.77) / 0.10)) * smoothstep(1.2, 2.2, a.y) * smoothstep(0.35, 0.7, vnoise(vec2(q.x * 9.0, q.y * 0.9))) * 0.5; c *= 1.0 - 0.45 * tread; rough = mix(rough, 0.5, tread * 0.6);
    const vec2 bay = vec2(1.62, 3.05); float edge = max(smoothstep(0.055, 0.045, abs(a.x - bay.x)) * step(a.y, bay.y + 0.05) * step(bay.y - 0.9, a.y), smoothstep(0.055, 0.045, abs(a.y - bay.y)) * step(a.x, bay.x + 0.05) * step(bay.x - 0.9, a.x));
    float worn = edge * smoothstep(0.20, 0.42, fine * 0.7 + grit * 0.3 + 0.10); c = mix(c, vec3(0.80, 0.42, 0.012), worn); rough = mix(rough, 0.34, worn);
    float pool = mix(0.10, 1.0, exp(-pow(length(q * vec2(1.0, 0.9)) / 8.6, 2.4))); s.albedo = c * pool; s.rough = rough;
    vec2 wave = vec2(vnoise(q * 1.7) - vnoise(q * 1.7 + vec2(0.35, 0.0)), vnoise(q * 1.7) - vnoise(q * 1.7 + vec2(0.0, 0.35))); s.normal = normalize(vec3(wave.x * 0.010, 1.0, wave.y * 0.010));`;

/** A maker always puts the same thing in the little lit recess beside the sign.
 * Two cuts in a piece of brass, the silhouette and the highlights. Coordinates in a 100 by 120 window. */
const SHELF: Record<string, [string, string]> = {
  'tea urn': ['M25 35H75V42H86V65H74V94H64V104H36V94H25V65H14V42H25ZM21 33Q30 22 45 22V16H55V22Q70 22 79 33ZM26 105H74V112H26Z', 'M34 41H42V86H34ZM46 71H66V76H55V89H46ZM18 46H25V60H18ZM75 46H82V60H75Z'],
  oilskin: ['M35 29Q35 0 50 0Q65 0 65 29L83 36L97 82L81 88L71 62L76 112H24L29 62L19 88L3 82L17 36Z', 'M39 28Q50 4 61 28L50 44ZM48 44H52V108H48ZM31 70L44 75V79L31 74ZM69 70L56 75V79L69 74Z'],
  'small stool': ['M8 44Q50 35 92 44V58H84L90 112H79L74 89H26L21 112H10L16 58H8ZM29 58L26 81H74L71 58Z', 'M12 47H88V51H12ZM20 61H24L17 105H14Z'],
  'welding mask': ['M19 21L71 12L88 26V76L70 112L26 103L14 60ZM10 43H15V61H10ZM88 43H94V61H88Z', 'M26 38L69 33V60L26 62ZM77 25L83 30V74L75 89ZM27 73H41V76H27ZM28 80H42V83H28Z'],
  'straw bales': ['M4 74H48V112H4ZM52 74H96V112H52ZM22 34H71V71H22Z', 'M14 74H18V112H14ZM35 74H39V112H35ZM62 74H66V112H62ZM84 74H88V112H84ZM33 34H37V71H33ZM57 34H61V71H57Z'],
  'rubber plant': ['M28 78H72L66 112H34ZM48 79L43 33Q29 18 42 2Q61 10 48 33L50 46Q63 14 93 23Q91 48 52 51V65Q62 39 97 49Q85 72 52 70V79ZM45 64Q10 71 4 39Q34 37 45 64M42 45Q12 39 17 17Q39 17 42 45', 'M31 82H69V87H31ZM36 90H41L43 109H39Z'],
  'measuring rule': ['M17 112L33 9L49 12L33 112ZM39 112L70 36L83 41L56 112Z', 'M36 20L46 22L45 25L35 23ZM33 39L43 41L42 44L32 42ZM30 58L40 60L39 63L29 61ZM27 77L37 79L36 82L26 80ZM24 96L34 98L33 101L23 99Z'],
  'standard lamp': ['M24 12H76L89 47H53V104L72 108V112H28V108L47 104V47H11ZM76 46H79V76H76Z', 'M29 16H71L81 42H19Z'],
  cup: ['M25 13H75V24H96Q94 64 65 65L54 76V91H75V112H25V91H46V76L35 65Q6 64 4 24H25ZM25 31H12Q15 55 30 56ZM75 31L70 56Q85 55 88 31Z', 'M32 20H41Q41 49 48 63Q34 59 32 20M33 98H67V106H33Z'],
  loudspeaker: ['M20 9H80V112H20ZM28 27a10 10 0 1 0 20 0a10 10 0 1 0-20 0M27 76a23 23 0 1 0 46 0a23 23 0 1 0-46 0', 'M40 76a10 10 0 1 0 20 0a10 10 0 1 0-20 0M57 22H72V33H57Z'],
  skis: ['M20 112L36 16Q43-6 51 9L34 112ZM48 112L64 16Q71-6 79 9L62 112Z', 'M29 60L42 62V68L28 66ZM57 60L70 62V68L56 66ZM25 80L38 82V88L24 86ZM53 80L66 82V88L52 86Z'],
  'cable reel': ['M30 23V12H70V23L60 27V36H40V27ZM24 91L10 112H90L76 91ZM10 66a40 40 0 1 0 80 0a40 40 0 1 0-80 0', 'M18 66a32 32 0 1 0 64 0a32 32 0 1 0-64 0M23 66a27 27 0 1 0 54 0a27 27 0 1 0-54 0M39 66a11 11 0 1 0 22 0a11 11 0 1 0-22 0'],
  rucksack: ['M25 112L18 41Q20 25 39 25Q50-5 61 25Q80 25 82 41L75 112ZM9 65H22V103H9ZM78 65H91V103H78Z', 'M25 44L49 52L75 44V50L51 59ZM31 70H69V95H31ZM46 49H54V66H46Z'],
  'paper lantern': ['M33 16H47V1H53V16H67V26C101 37 101 85 67 96V103H53V118H47V103H33V96C-1 85-1 37 33 26Z', 'M24 42H76V46H24ZM19 54H81V58H19ZM19 66H81V70H19ZM24 78H76V82H24Z'],
  metronome: ['M43 11H57L82 112H18ZM45 94L7 33L12 30L51 89Z', 'M46 17H54L61 85H39ZM25 96H75V101H25ZM13 53L27 44L34 56L20 65Z'],
  'weather house': ['M50 8L94 44H84V108H16V44H6ZM27 60V100H44V60ZM56 60V100H73V60Z', 'M50 18L73 37H27ZM32 72H39V98H32ZM61 72H68V98H61ZM35 64a4 4 0 1 0 1 0ZM64 64a4 4 0 1 0 1 0Z'],
  thimble: ['M22 92L32 32Q50 4 68 32L78 92ZM14 96H86V112H14Z', 'M38 36H44V42H38ZM54 36H60V42H54ZM36 52H42V58H36ZM56 52H62V58H56ZM34 68H40V74H34ZM58 68H64V74H58ZM20 101H80V104H20Z'],
  kite: ['M56 4L88 42L48 84L22 34ZM47 84Q30 92 40 100T30 116H25Q35 106 30 100T44 84Z', 'M56 12L52 40L30 36ZM58 14L80 42L55 42ZM22 96L36 100L24 105ZM44 108L30 108L42 115Z'],
  saddle: ['M12 48Q22 26 44 40Q62 50 78 32Q92 30 90 48Q82 70 60 70L56 104H42L44 70Q18 72 12 48Z', 'M22 48Q32 40 46 50Q64 60 80 44M46 78H54V96H46Z'],
  'packing case': ['M10 26H90V110H10Z', 'M18 34H82V44H18ZM18 92H82V102H18ZM22 48H34L78 88H66ZM66 48H78L34 88H22Z'],
  windsock: ['M12 10H17V112H12ZM17 19L39 10L95 25V42L39 54L17 29ZM17 23V25L38 47V15Z', 'M52 14L64 17V49L52 52ZM77 21L87 23V44L77 46Z'],
};

/** One painted pane, made when the visitor changes maker. A hundred drawing units to the metre. */
function paintWindow(m: Maker, low: boolean): ImageBitmap {
  const width = low ? 920 : 1840, height = low ? 264 : 528, pane = new OffscreenCanvas(width, height), c = pane.getContext('2d', { alpha: false })!;
  c.scale(width / 2300, height / 660);
  const rect = (colour: string | CanvasGradient, x: number, y: number, w: number, h: number) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
  const glow = (x: number, y: number, r: number, colour: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, colour); g.addColorStop(1, 'transparent'); rect(g, x - r, y - r, 2 * r, 2 * r);
  };
  const sky = c.createLinearGradient(0, 80, 0, 550); sky.addColorStop(0, '#102034'); sky.addColorStop(0.54, '#465065'); sky.addColorStop(0.89, '#ae795b'); sky.addColorStop(1, '#24222b');
  rect(sky, 0, 0, 2300, 660);
  if (!low) {
    for (let i = 0; i < 42; i++) {
      const x = i * 56, y = 426 - 50 * Math.sin(i * 3.3) - 45 * Math.sin(i * 0.76);
      rect('#141b25', x, y, 58, 660 - y);
      for (let j = 0; j < 3; j++) if ((i + j) % 3) rect(j === 0 ? '#ffc365' : '#896844', x + 8 + 15 * j, y + 18, 8, 12);
    }
    for (const x of [380, 725, 1750, 2005]) {
      rect('#121720', x, 325, 6, 300); glow(x, 325, 75, '#ffd287a0'); rect('#fff5cc', x - 10, 317, 26, 16);
    }
  }
  for (let x = 10; x < 2300; x += 190) { rect('#070e15', x - 7, 0, 14, 660); rect('#8a8583', x + 7, 0, 2, 600); }
  rect('#070e15', 0, 208, 2300, 10); rect('#111316', 0, 580, 2300, 80);
  rect('#0c0e11', 595, 0, 1110, 660); rect(m.ink, 610, 0, 1080, 630);
  const lamps = c.createLinearGradient(0, 0, 0, 630);
  lamps.addColorStop(0, '#03060aee'); lamps.addColorStop(0.45, '#03050955'); lamps.addColorStop(1, '#06090df5'); rect(lamps, 610, 0, 1080, 636);
  if (!low) for (let x = 620; x < 1690; x += 24) { rect('#05070d40', x, 0, 3, 630); rect('#fff5e812', x + 3, 0, 2, 630); }
  for (const x of [605, 1690]) { rect(m.light, x, 0, 6, 600); glow(x, 380, 190, m.light + '48'); }
  rect(m.light, 0, 606, 2300, 6); rect('#06090b', 0, 638, 2300, 22);
  // Two shelves, one with the object, one with the date cast in brass.
  c.save(); c.translate(0, 38);
  for (const x of [718, 1582]) {
    rect('#080a0f', x - 84, 248, 168, 183); rect(m.ink, x - 79, 253, 158, 170);
    glow(x, 255, 164, m.light + 'df'); rect('#ffeed2', x - 46, 253, 92, 5);
    rect('#111416', x - 85, 420, 170, 12); rect(m.light, x - 85, 420, 170, 2);
  }
  c.save(); c.translate(654, 276); c.scale(1.28, 1.28);
  const [silhouette, detail] = SHELF[m.prop]!;
  c.fillStyle = '#0f1216'; c.fill(new Path2D(silhouette), 'evenodd'); c.fillStyle = m.light; c.fill(new Path2D(detail), 'evenodd'); c.restore();
  c.fillStyle = '#14151a'; c.textAlign = 'center'; c.font = '600 30px "FOC Cond", sans-serif'; c.fillText('EST.', 1582, 331);
  c.font = '600 64px "FOC Cond", sans-serif'; c.fillText(String(m.since), 1582, 393, 135);
  glow(1150, 300, 345, m.light + '30');
  const name = m.name.toUpperCase(); c.font = '600 119px "FOC Cond", sans-serif'; c.letterSpacing = '6px';
  const span = Math.min(443, c.measureText(name).width), start = 1150 - (span + 185) / 2;
  c.save(); c.translate(start, 224); c.scale(2.36, 2.36);
  c.fillStyle = m.ink; c.fill(new Path2D(PLATE)); c.strokeStyle = m.light; c.lineWidth = 1.2; c.stroke(new Path2D(PLATE));
  c.fillStyle = m.light; c.fill(new Path2D(m.sign), 'evenodd'); c.restore();
  c.fillStyle = m.light; c.fillText(name, start + 185 + span / 2, 340, span); c.restore();
  return pane.transferToImageBitmap();
}

const surface = {
  name: 'hall', varyings: ['vec3 vWorld', 'flat int vSide'], passes: ['g', 'probe'] as ('g' | 'probe')[],
  vertexHead: 'layout(location = 0) in vec4 aPosition;',
  vertex: `vWorld = aPosition.xyz; vSide = int(aPosition.w + 0.5); rel = aPosition.xyz - uCam.xyz; prevRel = rel + uCamDelta.xyz; normal = vSide == 0 ? vec3(0.0, 1.0, 0.0) : vSide == 1 ? vec3(0.0, -1.0, 0.0) : vSide < 4 ? vec3(vSide == 2 ? -1.0 : 1.0, 0.0, 0.0) : vec3(0.0, 0.0, vSide == 4 ? -1.0 : 1.0);`,
  surfaceHead: ROOM_GLSL + 'uniform sampler2D uWindow; uniform vec4 uHouse;',
  surface: `
  if (vSide == 0 && uHouse.w > 0.0) {
    vec2 q = vWorld.xz;
    float radius = length(q), edge = 1.0 - smoothstep(0.02, 0.045, abs(radius - 3.24));
    float outside = smoothstep(3.25, 3.29, radius), joint = outside * (1.0 - smoothstep(0.002, 0.009, min(abs(fract(q.x * 0.5) - 0.5), abs(fract(q.y * 0.5) - 0.5))));
    float grain = uHouse.w > 1.5 ? vnoise(q * 27.0) : 0.5;
    vec3 slate = vec3(0.056, 0.061, 0.068) * (0.87 + grain * 0.26) * (1.0 - 0.5 * joint);
    s.albedo = mix(slate * (1.0 - 0.5 * outside) + 0.12 * uHouse.rgb * exp(-abs(radius - 3.2) * 3.0), uHouse.rgb, edge);
    s.normal = vec3(0., 1., 0.); s.rough = 0.075 + 0.045 * grain + 0.36 * joint;
  } else if (vSide == 0) {${FLOOR}
  } else {
    float along = vSide < 4 ? vWorld.z : vWorld.x, wall = float(vSide - 2); vec3 c;
    if (vSide == 4 && uHouse.w > 0.0) c = textureLod(uWindow, vec2(0.5 - vWorld.x / (ROOM.x * 2.0), 1.0 - vWorld.y / ROOM.y), 0.0).rgb * 1.36;
    else c = vSide == 1 ? ceilingAt(vWorld.xz) : dressedWall(along, vWorld.y, wall, uTime.x);
    float top = max3(c); s.model = MODEL_GLOW;
#ifdef PASS_PROBE
    s.param = 1.0; s.albedo = c / 64.0;
#else
    s.param = top > 4.0 ? 0.5 : top > 1.0 ? 0.0625 : 0.015625; s.albedo = c / (s.param * 64.0); // few steps of brightness, each of them exact, so that dark walls show no bands
#endif
  }`,
};

const AIR: AirLook = {
  sky: '', sunSide: null, skyGain: 1, sunGain: 0.9, sun: [1.06, 1, 0.92], sunSize: 3.2, fog: { density: 0, falloff: 0.01, haze: 0, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0, sun: 0, banks: 0 },
  wet: 0, rain: 0, snow: 0, wind: 0, exposure: 0.92, adapt: 0, grade: { contrast: 1.34, saturation: 1.06, lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0.01 }, lamps: 0, local: [0.9, 0.9],
};

export class Hall implements Drawable {
  private mesh: Mesh; private prog: SurfacePrograms; private ground: Tex; private black: Tex; private white: Tex; private sky: Sky; private painter: Program; /** Everything the garage needs. Not what shows a car in our paint and our mirrors: that is always another's, and in here there is none. A browser keeps nothing it has not drawn with, so this one takes it two seconds at every start */ readonly programs: readonly Program[]; private guest: Partial<Guest> | null = null;
  constructor(private r: Renderer, private car: Car) {
    const g = r.g, v: number[] = [], idx: number[] = [], wall = (side: number, ...c: number[][]) => { const n = v.length / 4; for (const p of c) v.push(...p, side); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    wall(0, [-X, 0, -Z], [-X, 0, Z], [X, 0, Z], [X, 0, -Z]); wall(1, [-X, H, -Z], [X, H, -Z], [X, H, Z], [-X, H, Z]); wall(2, [X, 0, -Z], [X, 0, Z], [X, H, Z], [X, H, -Z]); wall(3, [-X, 0, -Z], [-X, H, -Z], [-X, H, Z], [-X, 0, Z]); wall(4, [-X, 0, Z], [-X, H, Z], [X, H, Z], [X, 0, Z]); wall(5, [-X, 0, -Z], [X, 0, -Z], [X, H, -Z], [-X, H, -Z]);
    this.mesh = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 16, attributes: [{ name: 'position', loc: ATTR.position, size: 4, type: 'f32', offset: 0 }] }], index: new Uint16Array(idx) });
    this.prog = compileSurface(g, surface); this.sky = new Sky(g); this.painter = this.sky.painter('hall:room', SEEN_GLSL); this.programs = g.all.filter(p => p.name !== 'car:probe'); const dot = (format: 'r32f' | 'rgba8', data: ArrayBufferView) => { const t = g.texture({ width: 1, height: 1, format, filter: 'nearest' }); g.upload(t, data); return t; };
    this.ground = dot('r32f', new Float32Array([0])); this.black = dot('rgba8', new Uint8Array(4)); this.white = dot('rgba8', new Uint8Array([255, 128, 255, 128]));
  }
  private window: Tex | null = null; private id?: CarId; private maker?: Maker; private low = false;
  private colour = new Float32Array(4);
  shop(id: CarId | undefined, low: boolean): void {
    if (id === this.id && low === this.low) return;
    this.id = id;
    const m = id && makerOf(id);
    if (!m) { this.colour[3] = 0; return; }
    this.colour[3] = low ? 1 : 2;
    if (m === this.maker && low === this.low) return;
    this.low = low; this.maker = m;
    for (let i = 0; i < 3; i++) this.colour[i] = (parseInt(m.light.slice(i * 2 + 1, i * 2 + 3), 16) / 255) ** 2.2;
    const g = this.r.g, picture = paintWindow(m, low), { width, height } = picture;
    if (this.window?.width !== width) { g.freeTexture(this.window); this.window = g.texture({ width, height, format: 'srgb8a', filter: 'linear' }); }
    g.upload(this.window, picture); picture.close();
  }
  draw(pass: 'g' | 'shadow' | 'probe', _index: number) {
    if (pass === 'shadow') return; const p = this.prog[pass].use().t('uWindow', this.window ?? this.black).v('uHouse', this.colour), g = this.r.g; if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('none'); g.draw(this.mesh);
  }
  /** once the programs are ready: light the lamps */
  open() {
    if (this.guest) return; const { r, car, sky, white } = this, reflect = r.onReflect; sky.paint(this.painter, AIR, [-0.42, 0.82, -0.39]);
    const maps = { size: 1, bounds: [-X, -Z, 0.5 / X, 0.5 / Z], wide: [0, 0, 0, 0], far: white, bind: (p: Program) => { p.t('uGroundMap', this.ground).t('uCanopyMap', this.black).t('uOpen', white); } } as unknown as WorldMaps;
    this.guest = { indoors: true, air: AIR, sky, things: [this, car], veils: [car.glass], terrain: null, maps, soil: { back: [0.17, 0.168, 0.162], open: 0.8 }, snowLine: 1e9, glass: null, marks: null, behind: null, probeAt: [0, 0.9, 0], lens: null, stops: 0, film: 'none', motionBlur: 0, rayTracing: true, onReflect: p => { reflect?.(p); p.f('uDustOn', 0); } };
  }
  get ready() { return !!this.guest; }
  private room?: Room | null;
  show(scene: SceneFrame, low: boolean, work: () => void) {
    if (!this.guest) return;
    this.shop(scene.dealer,low);
    if (!scene.shed) { this.r.visit(this.guest,work); return; }
    if (this.room === undefined) {
      this.room = new Room(this.r);
      void this.room.build(this.guest,low,FESTIVE).catch(e => { this.room?.drop(); this.room = null; console.warn('Cannot light the shed',e); });
    }
    if (this.room?.guest) this.room.prepare(scene,low);
    this.r.visit(this.room?.guest ?? this.guest,work);
  }
  /** Never put the last delivery under a new ticket, or show a machine before the sheet is ready. */
  park(scene: SceneFrame, low: boolean) {
    const { shed, car, dealer } = scene, id = this.car.model?.id, sheets = this.room?.sheets;
    // The two sheets on Stilts belong to different bodies. Neither may start on the one that is leaving.
    const bull = this.car.model?.shell?.id === 'matador', leaving = bull && !this.car.chosen();
    const ticket = shed?.red ? 'matador' : shed?.id;
    const here = shed && shed.id === id && !leaving && (!shed.red || bull) && (!this.room || this.room.guest);
    const covered = shed && shed.pull !== undefined && shed.pull <= (shed.red ? .64 : 0);
    const fit = here && car && covered && ticket && sheets && !sheets.has(ticket);
    if (leaving || dealer && dealer !== id || shed && (!here || covered && !fit)) scene.car = null;
    try { this.car.update(scene); } finally { scene.car = car; }
    if (!shed) return;
    if (fit) sheets.fit(ticket,this.car,low);
    const ready = !sheets || sheets.stand(shed,scene.camera.cut);
    if (here && ready) shed.shown();
  }
}
