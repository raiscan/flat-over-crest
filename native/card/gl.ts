/**
 * WebGL2 as the game knows it (src/gfx), handed straight to the OpenGL driver of the system: no browser, no translator, no other process in between.
 * The game's shaders are written for GLSL ES 3.00, and every desktop driver since OpenGL 4.3 takes them as they are.
 *
 * The game never draws into the window. "No target" means `Screen`, a picture as large as its canvas; `show` lays the menus over it and hands both to the window.
 * So the last picture stays when nothing new is drawn, and it can be copied for a photograph.
 */
import { byAddress, type Call } from './calls.ts';

/** every function of the driver that is used, with its shape (see calls.ts) */
const DRIVER = {
  ActiveTexture: 'v:u', AttachShader: 'v:uu', BeginQuery: 'v:uu', BindAttribLocation: 'v:uus', BindBuffer: 'v:uu', BindBufferBase: 'v:uuu', BindFramebuffer: 'v:uu', BindSampler: 'v:uu', BindTexture: 'v:uu', BindVertexArray: 'v:u',
  BlendEquation: 'v:u', BlendFunc: 'v:uu', BlendFuncSeparate: 'v:uuuu', BufferData: 'v:uzpu', BufferSubData: 'v:uzzp', CheckFramebufferStatus: 'u:u', Clear: 'v:u', ClearBufferfv: 'v:uip', ClearDepthf: 'v:f', ClientWaitSync: 'u:hul', ClipControl: 'v:uu',
  ColorMask: 'v:iiii', CompileShader: 'v:u', CreateProgram: 'u:', CreateShader: 'u:u', CullFace: 'v:u', DeleteBuffers: 'v:ip', DeleteFramebuffers: 'v:ip', DeleteProgram: 'v:u', DeleteShader: 'v:u', DeleteSync: 'v:h', DeleteTextures: 'v:ip', DeleteVertexArrays: 'v:ip',
  DepthFunc: 'v:u', DepthMask: 'v:i', Disable: 'v:u', DrawArrays: 'v:uii', DrawArraysInstanced: 'v:uiii', DrawBuffers: 'v:ip', DrawElements: 'v:uiuz', DrawElementsInstanced: 'v:uiuzi', Enable: 'v:u', EnableVertexAttribArray: 'v:u', EndQuery: 'v:u', FenceSync: 'h:uu', Flush: 'v:',
  FramebufferTexture2D: 'v:uuuui', FramebufferTextureLayer: 'v:uuuii', GenBuffers: 'v:ip', GenFramebuffers: 'v:ip', GenQueries: 'v:ip', GenSamplers: 'v:ip', GenTextures: 'v:ip', GenVertexArrays: 'v:ip', GenerateMipmap: 'v:u', GetActiveUniform: 'v:uuipppp', GetError: 'u:',
  GetIntegerv: 'v:up', GetProgramInfoLog: 'v:uipp', GetProgramiv: 'v:uup', GetQueryObjectuiv: 'v:uup', GetShaderInfoLog: 'v:uipp', GetShaderiv: 'v:uup', GetString: 's:u', GetStringi: 's:uu', GetSynciv: 'v:huipp', GetUniformLocation: 'i:us', InvalidateFramebuffer: 'v:uip',
  LinkProgram: 'v:u', PixelStorei: 'v:ui', PolygonOffset: 'v:ff', ReadBuffer: 'v:u', ReadPixels: 'v:iiiiuup', SamplerParameteri: 'v:uui', Scissor: 'v:iiii', ShaderSource: 'v:uiwp', TexParameterf: 'v:uuf', TexParameteri: 'v:uui', TexStorage2D: 'v:uiuii', TexStorage3D: 'v:uiuiii',
  TexSubImage2D: 'v:uiiiiiuup', TexSubImage3D: 'v:uiiiiiiiuup', Uniform1f: 'v:if', Uniform2f: 'v:iff', Uniform3f: 'v:ifff', Uniform4f: 'v:iffff', Uniform1i: 'v:ii', Uniform2i: 'v:iii', Uniform1fv: 'v:iip', Uniform2fv: 'v:iip', Uniform3fv: 'v:iip', Uniform4fv: 'v:iip',
  UniformMatrix3fv: 'v:iiip', UniformMatrix4fv: 'v:iiip', UseProgram: 'v:u', VertexAttribDivisor: 'v:uu', VertexAttribIPointer: 'v:uiuiz', VertexAttribPointer: 'v:uiuiiz', Viewport: 'v:iiii',
} as const;
export type Driver = Record<keyof typeof DRIVER, Call>;
export function driver(address: (name: string) => bigint | number): Driver {
  const g = {} as Driver, lost: string[] = []; for (const [k, shape] of Object.entries(DRIVER)) { const at = address('gl' + k); if (at) g[k as keyof Driver] = byAddress(at, shape); else lost.push(k); }
  if (lost.length) throw new Error(`This graphics driver is too old: it has no ${lost.slice(0, 5).join(', ')}`); return g;
}

/** a picture in ordinary memory: what `createImageBitmap` gives here (pictures.ts) */
export class Picture {
  constructor(readonly width: number, readonly height: number, /** four bytes a dot, first row at the top */ public data: Uint8Array | null) {}
  close(): void { this.data = null; }
}
/** the browser leaves channels out by itself where a texture has fewer than four */
function channels(p: Picture, format: number): Uint8Array {
  const d = p.data!, k = format === 0x1907 ? 3 : format === 0x8227 ? 2 : format === 0x1903 ? 1 : 4; if (k === 4) return d;
  const n = p.width * p.height, out = new Uint8Array(n * k); for (let i = 0, a = 0, o = 0; i < n; i++, a += 4) for (let c = 0; c < k; c++) out[o++] = d[a + c]!; return out;
}

const TEXTURE_2D = 0xDE1, FRAMEBUFFER = 0x8D40, COLOR = 0x8CE0, SRGB = 0x8DB9, SEAMLESS = 0x884F, STATES = [0xBE2, 0xB71, 0xB44, 0xC11] as const /* blending, depth, back faces, scissors */;
/** two units the game never gets to: it stops at the first 32 */ const OURS = 0x84C0 + 40;
const LAY = `#version 430 core
layout(binding = 40) uniform sampler2D uGame; layout(binding = 41) uniform sampler2D uMenus; layout(location = 0) uniform vec2 uSize; layout(location = 0) out vec4 o;
// dot for dot; a picture that is one or two short repeats its last row, any other is stretched while the window changes its size
vec2 at(vec2 dot, vec2 size) { return dot / (all(lessThan(abs(size - uSize), vec2(2.5))) ? size : uSize); }
void main() { vec2 p = gl_FragCoord.xy; vec4 m = textureLod(uMenus, at(vec2(p.x, uSize.y - p.y), vec2(textureSize(uMenus, 0))), 0.0); o = vec4(textureLod(uGame, at(p, vec2(textureSize(uGame, 0))), 0.0).rgb * (1.0 - m.a) + m.rgb, 1.0); }`;
const CORNERS = `#version 430 core
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0), 0.0, 1.0); }`;

/** @param canvas says how large the picture is  @param K the constants of WebGL2 */
export function webgl(g: Driver, canvas: { width: number; height: number }, K: Record<string, number>) {
  // memory that never moves: the driver writes into it
  const fixed = <T>(Kind: new (b: ArrayBuffer) => T, bytes: number) => new Kind(new ArrayBuffer(bytes));
  const one = fixed(Uint32Array, 8), num = fixed(Int32Array, 64), len = fixed(Int32Array, 8), size = fixed(Int32Array, 8), type = fixed(Uint32Array, 8), name = fixed(Uint8Array, 512), floats = fixed(Float32Array, 16384), text = fixed(Uint8Array, 8192);
  const gen = (f: Call) => () => { f(1, one); return one[0]!; }, del = (f: Call) => (x: number | null) => { if (x) { one[0] = x; f(1, one); } }, list = (a: ArrayLike<number>) => { if (a instanceof Float32Array) return a; floats.set(a); return floats; };
  const log = (f: Call) => (x: number) => { f(x, text.length, len, text); return new TextDecoder().decode(text.slice(0, len[0])); };
  const extensions = new Set<string>(); g.GetIntegerv(0x821D, num); for (let i = 0, n = num[0]!; i < n; i++) extensions.add(g.GetStringi(0x1F03, i));

  // ---- the frame the game draws into, and what is set at the moment, so that `show` can put it back
  const screen = { target: 0, picture: 0, w: 0, h: 0, drawn: false }, on = new Set<number>([0xBD0]), now = { program: 0, mesh: 0, unit: 0x84C0, target: 0, view: [0, 0, 0, 0], mask: [1, 1, 1, 1] };
  const frame = (): number => {
    const w = canvas.width, h = canvas.height; if (screen.w === w && screen.h === h) return screen.target;
    if (screen.target) { one[0] = screen.target; g.DeleteFramebuffers(1, one); one[0] = screen.picture; g.DeleteTextures(1, one); }
    screen.w = w; screen.h = h; g.GenTextures(1, one); screen.picture = one[0]!; g.ActiveTexture(OURS); g.BindTexture(TEXTURE_2D, screen.picture); g.TexStorage2D(TEXTURE_2D, 1, 0x8058, w, h); for (const [k, v] of [[0x2800, 0x2601], [0x2801, 0x2601], [0x2802, 0x812F], [0x2803, 0x812F]]) g.TexParameteri(TEXTURE_2D, k, v);
    g.ActiveTexture(now.unit); g.GenFramebuffers(1, one); screen.target = one[0]!; g.BindFramebuffer(FRAMEBUFFER, screen.target); g.FramebufferTexture2D(FRAMEBUFFER, COLOR, TEXTURE_2D, screen.picture, 0); return screen.target;
  };
  g.Enable(SRGB); g.Enable(SEAMLESS); // GLES does both by itself: soft colours are kept as such, and the sides of a cube join

  let lay = 0, bare = 0;
  const program = (): void => {
    const make = (kind: number, source: string) => { const s = g.CreateShader(kind); g.ShaderSource(s, 1, [source], null); g.CompileShader(s); return s; };
    lay = g.CreateProgram(); g.AttachShader(lay, make(0x8B31, CORNERS)); g.AttachShader(lay, make(0x8B30, LAY)); g.LinkProgram(lay); g.GetProgramiv(lay, 0x8B82, num); if (!num[0]) throw new Error('the menus cannot be laid over the picture: ' + log(g.GetProgramInfoLog)(lay)); g.GenVertexArrays(1, one); bare = one[0]!;
  };
  /** the last picture and the menus over it, into the window. `menus`: a texture, premultiplied, first row at the top */
  const show = (menus: number, w: number, h: number): void => {
    if (!lay) program(); frame(); g.BindFramebuffer(FRAMEBUFFER, 0); g.Disable(SRGB); for (const s of STATES) g.Disable(s); g.ColorMask(1, 1, 1, 1); g.Viewport(0, 0, w, h); g.UseProgram(lay); g.Uniform2f(0, w, h); g.BindVertexArray(bare);
    g.ActiveTexture(OURS); g.BindTexture(TEXTURE_2D, screen.picture); g.ActiveTexture(OURS + 1); g.BindTexture(TEXTURE_2D, menus); g.DrawArrays(4, 0, 3);
    g.ActiveTexture(now.unit); g.UseProgram(now.program); g.BindVertexArray(now.mesh); g.BindFramebuffer(FRAMEBUFFER, now.target); g.Viewport(...now.view); g.ColorMask(...now.mask); g.Enable(SRGB); for (const s of STATES) if (on.has(s)) g.Enable(s); screen.drawn = false;
  };
  /** the last picture, first row at the top */
  const still = (): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } => {
    const target = frame(), { w, h } = screen, raw = new Uint8Array(w * h * 4), data = new Uint8ClampedArray(w * h * 4); g.BindFramebuffer(FRAMEBUFFER, target); g.ReadPixels(0, 0, w, h, 0x1908, 0x1401, raw); g.BindFramebuffer(FRAMEBUFFER, now.target);
    for (let y = 0; y < h; y++) data.set(raw.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < data.length; i += 4) data[i] = 255; return { width: w, height: h, data };
  };

  const loc = (l: { at: number } | null) => l!.at, bytes = (d: ArrayBufferView | null, from = 0) => d && d.byteLength ? from ? new Uint8Array(d.buffer, d.byteOffset + from, d.byteLength - from) : d : null, points = (a: number[]) => a.map(p => p === 0x1800 ? COLOR : p);
  /** what the browser calls extensions is part of every desktop driver, except how much a texture is smoothed at a slant and when a program is ready */
  const extension = (n: string): object | null => n === 'EXT_clip_control' ? { LOWER_LEFT_EXT: 0x8CA1, ZERO_TO_ONE_EXT: 0x935F, clipControlEXT: g.ClipControl } : n === 'EXT_texture_filter_anisotropic' ? extensions.has('GL_EXT_texture_filter_anisotropic') || extensions.has('GL_ARB_texture_filter_anisotropic') ? { MAX_TEXTURE_MAX_ANISOTROPY_EXT: 0x84FF, TEXTURE_MAX_ANISOTROPY_EXT: 0x84FE } : null
    : n === 'KHR_parallel_shader_compile' ? extensions.has('GL_KHR_parallel_shader_compile') || extensions.has('GL_ARB_parallel_shader_compile') ? { COMPLETION_STATUS_KHR: 0x91B1 } : null : n === 'EXT_disjoint_timer_query_webgl2' ? { TIME_ELAPSED_EXT: 0x88BF, GPU_DISJOINT_EXT: 0x8FBB } : /^(EXT_color_buffer_float|OES_texture_float_linear|EXT_float_blend)$/.test(n) ? {} : null;
  const gl = {
    ...K, canvas, getExtension: extension, isContextLost: () => false,
    getParameter: (n: number) => n === 0x1F00 || n === 0x1F01 || n === 0x1F02 ? g.GetString(n) : (g.GetIntegerv(n, num), n === 0x8872 ? Math.min(32, num[0]!) : num[0]!),
    createBuffer: gen(g.GenBuffers), createTexture: gen(g.GenTextures), createSampler: gen(g.GenSamplers), createFramebuffer: gen(g.GenFramebuffers), createVertexArray: gen(g.GenVertexArrays), createQuery: gen(g.GenQueries), createProgram: g.CreateProgram, createShader: g.CreateShader,
    deleteBuffer: del(g.DeleteBuffers), deleteTexture: del(g.DeleteTextures), // what is thrown away while it is set must be forgotten here too, or `show` would set it again, and a strict driver refuses that
    deleteFramebuffer: (x: number | null) => { del(g.DeleteFramebuffers)(x); if (x && now.target === x) g.BindFramebuffer(FRAMEBUFFER, now.target = frame()); }, deleteVertexArray: (x: number | null) => { del(g.DeleteVertexArrays)(x); if (x && now.mesh === x) now.mesh = 0; }, deleteProgram: (x: number | null) => { if (!x) return; g.DeleteProgram(x); if (now.program === x) now.program = 0; }, deleteShader: g.DeleteShader, deleteSync: g.DeleteSync,
    // programs
    shaderSource: (s: number, source: string) => g.ShaderSource(s, 1, [source], null), compileShader: g.CompileShader, attachShader: g.AttachShader, bindAttribLocation: g.BindAttribLocation, linkProgram: g.LinkProgram,
    getProgramParameter: (p: number, n: number) => (g.GetProgramiv(p, n, num), n === 0x8B82 || n === 0x91B1 ? !!num[0] : num[0]), getShaderParameter: (s: number, n: number) => (g.GetShaderiv(s, n, num), !!num[0]), getProgramInfoLog: log(g.GetProgramInfoLog), getShaderInfoLog: log(g.GetShaderInfoLog),
    getActiveUniform: (p: number, i: number) => { g.GetActiveUniform(p, i, name.length, len, size, type, name); return { name: String.fromCharCode(...name.subarray(0, len[0])), size: size[0], type: type[0] }; },
    getUniformLocation: (p: number, n: string) => { const at = g.GetUniformLocation(p, n); return at < 0 ? null : { at }; }, useProgram: (p: number | null) => { g.UseProgram(now.program = p ?? 0); },
    uniform1f: (l: any, x: number) => g.Uniform1f(loc(l), x), uniform2f: (l: any, x: number, y: number) => g.Uniform2f(loc(l), x, y), uniform3f: (l: any, x: number, y: number, z: number) => g.Uniform3f(loc(l), x, y, z), uniform4f: (l: any, x: number, y: number, z: number, w: number) => g.Uniform4f(loc(l), x, y, z, w),
    uniform1i: (l: any, x: number) => g.Uniform1i(loc(l), x), uniform2i: (l: any, x: number, y: number) => g.Uniform2i(loc(l), x, y), uniform1fv: (l: any, a: ArrayLike<number>) => g.Uniform1fv(loc(l), a.length, list(a)), uniform2fv: (l: any, a: ArrayLike<number>) => g.Uniform2fv(loc(l), a.length >> 1, list(a)),
    uniform3fv: (l: any, a: ArrayLike<number>) => g.Uniform3fv(loc(l), a.length / 3, list(a)), uniform4fv: (l: any, a: ArrayLike<number>) => g.Uniform4fv(loc(l), a.length >> 2, list(a)), uniformMatrix3fv: (l: any, _: boolean, a: ArrayLike<number>) => g.UniformMatrix3fv(loc(l), a.length / 9, 0, list(a)), uniformMatrix4fv: (l: any, _: boolean, a: ArrayLike<number>) => g.UniformMatrix4fv(loc(l), a.length >> 4, 0, list(a)),
    // meshes
    bindBuffer: (t: number, b: number | null) => g.BindBuffer(t, b ?? 0), bindBufferBase: g.BindBufferBase, bufferData: (t: number, d: number | ArrayBufferView, use: number) => typeof d === 'number' ? g.BufferData(t, d, null, use) : g.BufferData(t, d.byteLength, bytes(d), use),
    bufferSubData: (t: number, to: number, d: ArrayBufferView, from = 0, n = 0) => { const each = (d as Uint8Array).BYTES_PER_ELEMENT ?? 1, many = n ? n * each : d.byteLength - from * each; if (many > 0) g.BufferSubData(t, to, many, bytes(d, from * each)); },
    bindVertexArray: (v: number | null) => { g.BindVertexArray(now.mesh = v ?? 0); }, enableVertexAttribArray: g.EnableVertexAttribArray, vertexAttribDivisor: g.VertexAttribDivisor, vertexAttribIPointer: g.VertexAttribIPointer, vertexAttribPointer: (i: number, n: number, t: number, whole: boolean, stride: number, at: number) => g.VertexAttribPointer(i, n, t, whole ? 1 : 0, stride, at),
    drawArrays: g.DrawArrays, drawArraysInstanced: g.DrawArraysInstanced, drawElements: g.DrawElements, drawElementsInstanced: g.DrawElementsInstanced,
    // textures
    activeTexture: (u: number) => { g.ActiveTexture(now.unit = u); }, bindTexture: (t: number, x: number | null) => g.BindTexture(t, x ?? 0), bindSampler: (u: number, s: number | null) => g.BindSampler(u, s ?? 0), samplerParameteri: g.SamplerParameteri, texParameteri: g.TexParameteri, texParameterf: g.TexParameterf, texStorage2D: g.TexStorage2D, texStorage3D: g.TexStorage3D, generateMipmap: g.GenerateMipmap,
    pixelStorei: (n: number, v: number | boolean) => { if (n < 0x9240) g.PixelStorei(n, Number(v)); }, // the others are the browser's own
    texSubImage2D: (t: number, level: number, x: number, y: number, ...r: any[]) => {
      if (r.length === 3) { const p = r[2] as Picture; g.TexSubImage2D(t, level, x, y, p.width, p.height, r[0], r[1], channels(p, r[0])); } else g.TexSubImage2D(t, level, x, y, r[0], r[1], r[2], r[3], r[4] instanceof Picture ? channels(r[4], r[2]) : bytes(r[4]));
    },
    texSubImage3D: (t: number, level: number, x: number, y: number, z: number, w: number, h: number, d: number, format: number, kind: number, data: Picture | ArrayBufferView | null) => g.TexSubImage3D(t, level, x, y, z, w, h, d, format, kind, data instanceof Picture ? channels(data, format) : bytes(data)),
    // targets
    bindFramebuffer: (t: number, f: number | null) => { now.target = f ?? frame(); if (!f) screen.drawn = true; g.BindFramebuffer(t, now.target); }, framebufferTexture2D: g.FramebufferTexture2D, framebufferTextureLayer: g.FramebufferTextureLayer, checkFramebufferStatus: g.CheckFramebufferStatus, readBuffer: g.ReadBuffer,
    drawBuffers: (a: number[]) => g.DrawBuffers(a.length, new Uint32Array(a)), invalidateFramebuffer: (t: number, a: number[]) => g.InvalidateFramebuffer(t, a.length, new Uint32Array(points(a))), clear: g.Clear, clearDepth: g.ClearDepthf, clearBufferfv: (b: number, i: number, v: number[]) => g.ClearBufferfv(b, i, list(v)),
    readPixels: (x: number, y: number, w: number, h: number, format: number, kind: number, d: ArrayBufferView) => g.ReadPixels(x, y, w, h, format, kind, d),
    // state
    enable: (s: number) => { on.add(s); g.Enable(s); }, disable: (s: number) => { on.delete(s); g.Disable(s); }, viewport: (x: number, y: number, w: number, h: number) => { const v = now.view; v[0] = x; v[1] = y; v[2] = w; v[3] = h; g.Viewport(x, y, w, h); }, scissor: g.Scissor, depthFunc: g.DepthFunc, depthMask: (x: boolean) => g.DepthMask(x ? 1 : 0),
    colorMask: (r: boolean, gr: boolean, b: boolean, a: boolean) => { const m = now.mask; m[0] = +r; m[1] = +gr; m[2] = +b; m[3] = +a; g.ColorMask(+r, +gr, +b, +a); }, cullFace: g.CullFace, blendFunc: g.BlendFunc, blendFuncSeparate: g.BlendFuncSeparate, blendEquation: g.BlendEquation, polygonOffset: g.PolygonOffset,
    // clocks
    flush: g.Flush, getError: g.GetError, fenceSync: g.FenceSync, clientWaitSync: g.ClientWaitSync, getSyncParameter: (s: unknown, n: number) => { g.GetSynciv(s, n, 1, len, num); return num[0]; }, beginQuery: g.BeginQuery, endQuery: g.EndQuery, getQueryParameter: (q: number, n: number) => { g.GetQueryObjectuiv(q, n, one); return n === 0x8867 ? !!one[0] : one[0]; },
  };
  return { gl: gl as unknown as WebGL2RenderingContext, show, still, screen, extensions, /** where the menus may be bound without the game noticing */ unit: OURS + 1, back: () => g.ActiveTexture(now.unit) };
}
