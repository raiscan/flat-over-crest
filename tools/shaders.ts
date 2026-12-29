/**
 * Checks every shader of the game for mistakes without a browser or a graphics card, in a few seconds: bun tools/shaders.ts
 * The game's own code asks a make-believe WebGL for its programs; what it asks for goes through glslangValidator (package glslang).
 */
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { paintPrograms } from '../src/gfx/carmodel.ts';
import { Cheeses } from '../src/gfx/cheese.ts';
import { HillPosts } from '../src/gfx/climb.ts';
import { Device } from '../src/gfx/gl.ts';
import { LATE } from '../src/gfx/place/index.ts';
import { PLACES } from '../src/contracts.ts';
import { Room } from '../src/gfx/shed/room.ts';
import { Atlas } from '../src/gfx/atlas/index.ts';
import { Opening } from '../src/gfx/opening/index.ts';
import { World } from '../src/gfx/world.ts';

const found = new Map<string, [string, string]>(); let place = '';
const plain = Device.prototype.program; Device.prototype.program = function (this: Device, name, vs, fs) { found.set(place ? `${name}@${place}` : name, [vs, fs]); return plain.call(this, name, vs, fs); };
let next = 1; const numbers = new Map<string, number>(), constant = (k: string) => { if (!numbers.has(k)) numbers.set(k, 0x8000 + numbers.size); return numbers.get(k)!; };
const gl: any = new Proxy({}, { get(_, k) {
  if (typeof k !== 'string') return undefined; if (/^[A-Z][A-Z0-9_]*$/.test(k)) return constant(k);
  if (k === 'getParameter') return () => 16; if (k === 'getExtension') return (n: string) => n === 'EXT_disjoint_timer_query_webgl2' || n === 'KHR_parallel_shader_compile' ? null : gl; if (k === 'checkFramebufferStatus') return () => constant('FRAMEBUFFER_COMPLETE');
  if (k === 'getProgramParameter') return (_p: unknown, w: number) => w === constant('ACTIVE_UNIFORMS') || w === constant('ACTIVE_UNIFORM_BLOCKS') ? 0 : true; if (k === 'getShaderParameter') return () => true; if (k === 'isContextLost') return () => false; if (k === 'getUniformBlockIndex') return () => 0;
  return k.startsWith('create') ? () => ({ id: next++ }) : () => null;
} });
const canvas = { width: 1280, height: 720, getContext: () => gl, addEventListener() {}, style: {} } as unknown as HTMLCanvasElement;
(globalThis as any).document ??= { createElement: () => canvas, addEventListener() {} }; (globalThis as any).OffscreenCanvas ??= class { constructor(public width: number, public height: number) {} getContext() { return new Proxy({}, { get: (_, k) => k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'measureText' ? () => ({ width: 1 }) : () => null, set: () => true }); } };
(globalThis as any).ImageBitmap ??= class {}; const quiet = console.warn, sorry = globalThis.fetch; console.warn = () => {}; (globalThis as any).fetch = async () => new Response('', { status: 404 }); process.on('unhandledRejection', () => {}); // no files are needed
const world = new World(canvas), g = world.r.g; paintPrograms(g); new Atlas(world.r); new Opening(world.r); new Room(world.r); new HillPosts(world.r, () => false);
place = 'climb-cheese'; new Cheeses(world.r); world.r.foresee('island', 'cheese');
place = 'climb-sand'; world.r.foresee('dunes', 'sand');
place = 'climb-grass'; world.r.foresee('glen', 'grass');
place = 'climb-rock'; world.r.foresee('col', 'rock');
for (const p of PLACES) { place = p; world.r.foresee(p); }
for (const [name, look] of Object.entries(LATE)) { place = name; look.extras?.(world.r); }
console.warn = quiet; globalThis.fetch = sorry;

const dir = join(process.env.SHADER_DIR ?? tmpdir(), 'shaders'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
// two things every Linux driver takes and Chrome on Windows (Direct3D 11) does not: it drops the whole graphics connection when such a program is first used
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), windows = (vs: string, fs: string) => {
  const v = strip(vs), levels = v.includes('#define SHADOW_AT(map, at) textureLod') && !v.includes('#define SHADOW_AT(map, at) texture(') || /textureLod\(\s*(uShadow|uLampShadow)\b/.test(v);
  const picks = [v, strip(fs)].flatMap(t => t.match(/\bu[A-Z]\w*\[\d+\]\[\s*[a-z(][^\]]*\]/g) ?? []);
  return [levels ? 'the vertex stage looks at a shadow picture with textureLod: put FROM_VERTEX before LAMP_GLSL' : '', picks.length ? `${picks[0]}: use part(v, i) to pick one of four numbers` : ''].filter(Boolean);
};
let bad = 0; const jobs = [...found]; await Promise.all(Array.from({ length: 6 }, async () => { for (let job; (job = jobs.pop());) {
  const [name, [vs, fs]] = job; for (const w of windows(vs, fs)) { bad++; console.log(`${name}, on Windows: ${w}`); } const base = join(dir, name.replace(/[^a-z0-9@]+/gi, '_')); await Bun.write(base + '.vert', vs); await Bun.write(base + '.frag', fs);
  const p = Bun.spawn(['glslangValidator', '-l', base + '.vert', base + '.frag'], { stdout: 'pipe', stderr: 'pipe' }), text = (await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()])).join('\n'); if ((await p.exited) === 0) continue; bad++;
  console.log(`${name}:`); let said = 0; for (const l of text.split('\n')) {
    const m = /^ERROR: (?:.*?(\.vert|\.frag):|\d+:)?(\d+): (.*)/.exec(l); if (!m || /compilation terminated/.test(l) || said++ > 3) continue;
    const src = (m[1] === '.vert' ? vs : fs).split('\n'); console.log(`  ${m[1] ?? ''} line ${m[2]}: ${m[3]}\n    ${(src[Number(m[2]) - 1] ?? '').trim().slice(0, 400)}`); }
  if (!said) console.log('  ' + text.trim().split('\n').slice(-4).join('\n  '));
} }));
console.log(`${found.size} programs, ${bad} with mistakes`); process.exit(bad ? 1 : 0);
