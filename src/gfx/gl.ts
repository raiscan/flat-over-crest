/**
 * A thin layer over WebGL2: programs, textures, targets, meshes, state. Every program shares one uniform block, `Frame`,
 * which always lives at binding point 0 (the default for a new program, so nothing needs setting up per program).
 */
import { contextOf } from '../shared/card.ts';

export type TexKind = '2d' | 'array' | '3d' | 'cube';

export interface TexFormat { internal: number; format: number; type: number; bytes: number }

export interface TexOptions {
  kind?: TexKind; width: number; height: number; depth?: number; levels?: number; format: keyof Formats;
  filter?: 'nearest' | 'linear' | 'mip'; wrap?: 'repeat' | 'clamp' | 'mirror'; wrapT?: 'repeat' | 'clamp'; aniso?: number; name?: string;
}
type Formats = ReturnType<typeof formats>;

function formats(gl: WebGL2RenderingContext) {
  const f = (internal: number, format: number, type: number, bytes: number): TexFormat => ({ internal, format, type, bytes });
  return {
    rgba8: f(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 4), srgb8a: f(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, 4), rgb8: f(gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, 3),
    rg8: f(gl.RG8, gl.RG, gl.UNSIGNED_BYTE, 2), r8: f(gl.R8, gl.RED, gl.UNSIGNED_BYTE, 1),
    rgba16f: f(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 8), rg16f: f(gl.RG16F, gl.RG, gl.HALF_FLOAT, 4), r16f: f(gl.R16F, gl.RED, gl.HALF_FLOAT, 2),
    rgba32f: f(gl.RGBA32F, gl.RGBA, gl.FLOAT, 16), rg32f: f(gl.RG32F, gl.RG, gl.FLOAT, 8), r32f: f(gl.R32F, gl.RED, gl.FLOAT, 4),
    r11g11b10f: f(gl.R11F_G11F_B10F, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV, 4), rgb10a2: f(gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, 4),
    r32ui: f(gl.R32UI, gl.RED_INTEGER, gl.UNSIGNED_INT, 4), rgba32ui: f(gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 16),
    d32f: f(gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT, 4), d24: f(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, 4),
  };
}

export interface Tex { handle: WebGLTexture; target: number; kind: TexKind; width: number; height: number; depth: number; levels: number; f: TexFormat; format: keyof Formats; name: string }
export interface Target { fbo: WebGLFramebuffer | null; color: Tex[]; depth: Tex | null; width: number; height: number }

interface Slot { loc: WebGLUniformLocation; type: number; unit: number; size: number }

export class Program {
  readonly slots = new Map<string, Slot>();
  ready = false; disposed = false;
  constructor(readonly g: Device, readonly name: string, readonly handle: WebGLProgram, private vs: WebGLShader, private fs: WebGLShader, private sources: [string, string]) {}

  dispose() {
    const { gl } = this.g;
    if (this.g.current === this) { gl.useProgram(null); this.g.current = null; }
    if (!this.ready) { gl.deleteShader(this.vs); gl.deleteShader(this.fs); }
    gl.deleteProgram(this.handle);
    this.disposed = true;
  }
  /** look up uniforms once the driver has finished linking */
  finish() {
    if (this.ready) return;
    const gl = this.g.gl;
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS)) {
      for (const [s, src, what] of [[this.vs, this.sources[0], 'vertex'], [this.fs, this.sources[1], 'fragment']] as const) {
        const log = gl.getShaderInfoLog(s);
        if (log && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          const line = Number(/(?:ERROR: )?0:(\d+)/.exec(log)?.[1] ?? 0), lines = src.split('\n');
          const near = lines.slice(Math.max(0, line - 4), line + 3).map((t, i) => `${Math.max(0, line - 4) + i + 1}: ${t}`).join('\n');
          throw new Error(`${this.name} ${what} shader:\n${log.slice(0, 1500)}\n${near}`);
        }
      }
      throw new Error(`${this.name}: ${gl.getProgramInfoLog(this.handle)}`);
    }
    let unit = 0;
    const n = gl.getProgramParameter(this.handle, gl.ACTIVE_UNIFORMS) as number;
    gl.useProgram(this.handle); this.g.current = this;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(this.handle, i)!; const loc = gl.getUniformLocation(this.handle, a.name);
      if (!loc) continue; // inside the Frame block
      const name = a.name.replace(/\[0\]$/, ''), sampler = isSampler(gl, a.type);
      this.slots.set(name, { loc, type: a.type, unit: sampler ? unit : -1, size: a.size });
      if (sampler) { gl.uniform1i(loc, unit); unit++; }
    }
    if (unit > this.g.maxUnits) throw new Error(`${this.name} uses ${unit} textures`);
    gl.deleteShader(this.vs); gl.deleteShader(this.fs);
    this.ready = true;
  }
  use(): this { this.finish(); if (this.g.current !== this) { this.g.gl.useProgram(this.handle); this.g.current = this; } return this; }
  has(name: string) { return this.slots.has(name); }
  f(name: string, x: number, y?: number, z?: number, w?: number): this {
    const s = this.slots.get(name); if (!s) return this; const gl = this.g.gl;
    if (w !== undefined) gl.uniform4f(s.loc, x, y!, z!, w); else if (z !== undefined) gl.uniform3f(s.loc, x, y!, z); else if (y !== undefined) gl.uniform2f(s.loc, x, y); else gl.uniform1f(s.loc, x);
    return this;
  }
  i(name: string, x: number, y?: number): this { const s = this.slots.get(name); if (s) { if (y !== undefined) this.g.gl.uniform2i(s.loc, x, y); else this.g.gl.uniform1i(s.loc, x); } return this; }
  v(name: string, a: Float32Array | number[]): this {
    const s = this.slots.get(name); if (!s) return this; const gl = this.g.gl;
    switch (s.type) {
      case gl.FLOAT: gl.uniform1fv(s.loc, a); break; case gl.FLOAT_VEC2: gl.uniform2fv(s.loc, a); break; case gl.FLOAT_VEC3: gl.uniform3fv(s.loc, a); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(s.loc, a); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(s.loc, false, a); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(s.loc, false, a); break;
      default: throw new Error(`${this.name}.${name}: cannot set an array`);
    }
    return this;
  }
  t(name: string, tex: Tex | null, sampler: WebGLSampler | null = null): this {
    const s = this.slots.get(name); if (!s || !tex) return this;
    this.g.bind(s.unit, tex, sampler); return this;
  }
}

function isSampler(gl: WebGL2RenderingContext, t: number) {
  return t === gl.SAMPLER_2D || t === gl.SAMPLER_2D_ARRAY || t === gl.SAMPLER_3D || t === gl.SAMPLER_CUBE || t === gl.SAMPLER_2D_SHADOW || t === gl.SAMPLER_2D_ARRAY_SHADOW || t === gl.SAMPLER_CUBE_SHADOW
    || t === gl.INT_SAMPLER_2D || t === gl.UNSIGNED_INT_SAMPLER_2D || t === gl.UNSIGNED_INT_SAMPLER_2D_ARRAY || t === gl.INT_SAMPLER_2D_ARRAY;
}

export interface Attribute { name: string; loc: number; size: number; type: 'f32' | 'u8n' | 's8n' | 'u16n' | 's16n' | 'u8' | 'u16' | 'f16' | 'u32'; offset: number; divisor?: number }
export interface Mesh { vao: WebGLVertexArrayObject; count: number; index: 0 | 2 | 4; first: number; triangles: number; buffers: WebGLBuffer[] }

/** attribute slots are the same in every program */
export const ATTR = { position: 0, normal: 1, tangent: 2, uv: 3, color: 4, extra: 5, extra2: 6, instance: 7 } as const;

export type Blend = 'none' | 'alpha' | 'premultiplied' | 'add' | 'max' | 'multiply';

export class Device {
  readonly gl: WebGL2RenderingContext;
  readonly formats: Formats;
  readonly maxUnits: number;
  readonly maxAniso: number;
  readonly clip: { LOWER_LEFT_EXT: number; ZERO_TO_ONE_EXT: number; clipControlEXT(a: number, b: number): void } | null;
  private anisoExt: EXT_texture_filter_anisotropic | null;
  private timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  current: Program | null = null;
  private bound: (Tex | null)[] = [];
  private boundSampler: (WebGLSampler | null)[] = [];
  private unit = -1;
  private vao: WebGLVertexArrayObject | null = null;
  private empty: WebGLVertexArrayObject;
  private programs: Program[] = [];
  /** samplers that override a texture's own settings */
  readonly shadowSampler: WebGLSampler; readonly nearestSampler: WebGLSampler; readonly linearSampler: WebGLSampler;
  stats = { draws: 0, triangles: 0 };
  timing = false;
  private queries: { name: string; q: WebGLQuery }[] = [];
  private pool: WebGLQuery[] = [];
  times = new Map<string, number>();
  private s = { depthTest: false, depthWrite: true, depthFunc: 0, cull: 0, blend: '' as string, color: true, bias: false, x: -1, y: -1, w: -1, h: -1, scissor: false };
  textureBytes = 0;

  constructor(readonly canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = contextOf(canvas, { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, desynchronized: false });
    if (!gl) throw new Error('This browser cannot open WebGL2.');
    this.gl = gl;
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This graphics card or browser cannot draw to floating-point pictures.');
    gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    this.anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');
    this.clip = gl.getExtension('EXT_clip_control');
    if (this.clip) this.clip.clipControlEXT(this.clip.LOWER_LEFT_EXT, this.clip.ZERO_TO_ONE_EXT);
    this.formats = formats(gl);
    this.maxUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS); this.maxAniso = this.anisoExt ? gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
    this.empty = gl.createVertexArray()!;
    this.shadowSampler = this.sampler(gl.LINEAR, gl.LINEAR); this.nearestSampler = this.sampler(gl.NEAREST, gl.NEAREST); this.linearSampler = this.sampler(gl.LINEAR, gl.LINEAR);
    gl.samplerParameteri(this.shadowSampler, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(this.shadowSampler, gl.TEXTURE_COMPARE_FUNC, gl.GEQUAL);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.disable(gl.DITHER); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); this.s.cull = 1; gl.clearDepth(0);
  }
  private sampler(min: number, mag: number) {
    const gl = this.gl, s = gl.createSampler()!;
    gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, min); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, mag);
    gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return s;
  }

  // ---------------------------------------------------------------------------------------------- programs
  program(name: string, vs: string, fs: string): Program {
    const gl = this.gl, make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const v = make(gl.VERTEX_SHADER, vs), f = make(gl.FRAGMENT_SHADER, fs), p = gl.createProgram()!;
    gl.attachShader(p, v); gl.attachShader(p, f);
    for (const [n, loc] of Object.entries(ATTR)) gl.bindAttribLocation(p, loc, 'a' + n[0].toUpperCase() + n.slice(1));
    gl.linkProgram(p);
    const program = new Program(this, name, p, v, f, [vs, fs]); this.programs.push(program); return program;
  }
  /** programs asked for so far */
  get asked() { return this.programs.length; }
  get all(): readonly Program[] { return this.programs; }
  /** Capture the programs made by one synchronous constructor. A stage can ask for more while that scene loads. */
  ownPrograms(first: number) {
    const group = this.programs.slice(first);
    return () => {
      for (const p of group) p.dispose();
      this.programs = this.programs.filter(p => !p.disposed);
    };
  }
  /** wait until the driver has compiled the requested range, without freezing the page where the browser allows it */
  async finishPrograms(onProgress?: (done: number) => void, end = Infinity, start = 0) {
    await this.linked(this.programs.slice(start, end), onProgress);
  }
  /** the same for these */
  async linked(programs: readonly Program[], onProgress?: (done: number) => void) {
    const list = programs.filter(p => !p.ready), total = list.length || 1; let done = 0;
    for (const p of list) {
      if (this.parallel) while (!p.disposed && !this.gl.getProgramParameter(p.handle, this.parallel.COMPLETION_STATUS_KHR) && !this.gl.isContextLost()) await new Promise(r => setTimeout(r, 4));
      if (p.disposed) continue;
      p.finish(); onProgress?.(++done / total);
      if (!this.parallel) await new Promise(r => setTimeout(r, 0));
    }
  }
  /** the card has finished everything it was given so far */
  async done() {
    const { gl } = this, mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    while (mark && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise(r => setTimeout(r, 8)); gl.deleteSync(mark);
  }

  // ---------------------------------------------------------------------------------------------- textures
  texture(o: TexOptions): Tex {
    const gl = this.gl, kind = o.kind ?? '2d', f = this.formats[o.format], target = { '2d': gl.TEXTURE_2D, array: gl.TEXTURE_2D_ARRAY, '3d': gl.TEXTURE_3D, cube: gl.TEXTURE_CUBE_MAP }[kind];
    const depth = o.depth ?? 1, levels = o.levels === 0 ? 1 + Math.floor(Math.log2(Math.max(o.width, o.height))) : o.levels ?? 1;
    const tex: Tex = { handle: gl.createTexture()!, target, kind, width: o.width, height: o.height, depth, levels, f, format: o.format, name: o.name ?? '' };
    this.bind(this.maxUnits - 1, tex);
    if (kind === 'array' || kind === '3d') gl.texStorage3D(target, levels, f.internal, o.width, o.height, depth); else gl.texStorage2D(target, levels, f.internal, o.width, o.height);
    const integer = f.format === gl.RED_INTEGER || f.format === gl.RGBA_INTEGER, filter = integer ? 'nearest' : o.filter ?? 'linear';
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter === 'nearest' ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter === 'nearest' ? (levels > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST) : filter === 'mip' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const w = { repeat: gl.REPEAT, clamp: gl.CLAMP_TO_EDGE, mirror: gl.MIRRORED_REPEAT };
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, w[o.wrap ?? 'clamp']); gl.texParameteri(target, gl.TEXTURE_WRAP_T, w[o.wrapT ?? o.wrap ?? 'clamp']); gl.texParameteri(target, gl.TEXTURE_WRAP_R, kind === '3d' ? w[o.wrap ?? 'clamp'] : gl.CLAMP_TO_EDGE);
    if (o.aniso && this.anisoExt) gl.texParameterf(target, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, this.maxAniso));
    this.textureBytes += o.width * o.height * depth * f.bytes * (kind === 'cube' ? 6 : 1) * (levels > 1 ? 1.33 : 1);
    return tex;
  }
  bind(unit: number, tex: Tex, sampler: WebGLSampler | null = null) {
    const gl = this.gl;
    if (this.bound[unit] !== tex) { if (this.unit !== unit) { gl.activeTexture(gl.TEXTURE0 + unit); this.unit = unit; } gl.bindTexture(tex.target, tex.handle); this.bound[unit] = tex; }
    if ((this.boundSampler[unit] ?? null) !== sampler) { gl.bindSampler(unit, sampler); this.boundSampler[unit] = sampler; }
  }
  /** after touching texture bindings behind this layer's back */
  forgetBindings() { this.bound.length = 0; this.unit = -1; }
  upload(tex: Tex, data: ArrayBufferView | ImageBitmap | null, o: { level?: number; x?: number; y?: number; z?: number; width?: number; height?: number; depth?: number } = {}) {
    const gl = this.gl, level = o.level ?? 0, w = o.width ?? Math.max(1, tex.width >> level), h = o.height ?? Math.max(1, tex.height >> level), f = tex.f;
    this.bind(this.maxUnits - 1, tex); if (this.unit !== this.maxUnits - 1) { gl.activeTexture(gl.TEXTURE0 + this.maxUnits - 1); this.unit = this.maxUnits - 1; }
    if (tex.kind === 'array' || tex.kind === '3d') gl.texSubImage3D(tex.target, level, o.x ?? 0, o.y ?? 0, o.z ?? 0, w, h, o.depth ?? 1, f.format, f.type, data as ArrayBufferView);
    else if (tex.kind === 'cube') gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + (o.z ?? 0), level, o.x ?? 0, o.y ?? 0, w, h, f.format, f.type, data as ArrayBufferView);
    else if (data instanceof ImageBitmap) gl.texSubImage2D(tex.target, level, o.x ?? 0, o.y ?? 0, f.format, f.type, data);
    else gl.texSubImage2D(tex.target, level, o.x ?? 0, o.y ?? 0, w, h, f.format, f.type, data as ArrayBufferView);
  }
  /** some rows of a large picture: Chrome stops for a twentieth of a second and more when it gets 64 megabytes in one go */
  strip(tex: Tex, picture: ImageBitmap, y: number, rows: number) {
    const gl = this.gl, u = this.maxUnits - 1; this.bind(u, tex); if (this.unit !== u) { gl.activeTexture(gl.TEXTURE0 + u); this.unit = u; }
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(tex.target, 0, 0, y, tex.width, rows, tex.f.format, tex.f.type, picture); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }
  mips(tex: Tex) { if (tex.levels > 1) { const u = this.maxUnits - 1; this.bind(u, tex); if (this.unit !== u) { this.gl.activeTexture(this.gl.TEXTURE0 + u); this.unit = u; } this.gl.generateMipmap(tex.target); } }
  freeTexture(tex: Tex | null | undefined) {
    if (!tex) return; for (let i = 0; i < this.bound.length; i++) if (this.bound[i] === tex) this.bound[i] = null;
    this.gl.deleteTexture(tex.handle); this.textureBytes -= tex.width * tex.height * tex.depth * tex.f.bytes * (tex.kind === 'cube' ? 6 : 1) * (tex.levels > 1 ? 1.33 : 1);
  }

  // ---------------------------------------------------------------------------------------------- targets
  private fit = new Set<string>();
  /** layer: array layer or cube face for all colour pictures */
  target(color: Tex[], depth: Tex | null, options: { layer?: number; level?: number } = {}): Target {
    const gl = this.gl, fbo = gl.createFramebuffer()!, level = options.level ?? 0, main = color[0] ?? depth!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const attach = (point: number, t: Tex) => {
      if (t.kind === 'cube') gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_CUBE_MAP_POSITIVE_X + (options.layer ?? 0), t.handle, level);
      else if (t.kind === '2d') gl.framebufferTexture2D(gl.FRAMEBUFFER, point, t.target, t.handle, level);
      else gl.framebufferTextureLayer(gl.FRAMEBUFFER, point, t.handle, level, options.layer ?? 0);
    };
    color.forEach((t, i) => attach(gl.COLOR_ATTACHMENT0 + i, t));
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.handle, 0);
    gl.drawBuffers(color.length ? color.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    if (!color.length) gl.readBuffer(gl.NONE);
    // whether these formats go together is asked once: the page waits for the answer until the card has done all it was given before, a new road's pictures for example
    const formats = [...color, depth].map(t => t && t.kind + t.format).join();
    if (!this.fit.has(formats)) { const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`target ${main.name}: incomplete 0x${status.toString(16)}`); this.fit.add(formats); }
    return { fbo, color, depth, width: Math.max(1, main.width >> level), height: Math.max(1, main.height >> level) };
  }
  freeTarget(t: Target | null | undefined, textures = true) { if (!t) return; this.gl.deleteFramebuffer(t.fbo); if (textures) { t.color.forEach(c => this.freeTexture(c)); this.freeTexture(t.depth); } }
  setTarget(t: Target | null, x = 0, y = 0, w?: number, h?: number) {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, t ? t.fbo : null);
    this.viewport(x, y, w ?? (t ? t.width : this.canvas.width), h ?? (t ? t.height : this.canvas.height));
  }
  viewport(x: number, y: number, w: number, h: number) { const s = this.s; if (s.x !== x || s.y !== y || s.w !== w || s.h !== h) { this.gl.viewport(x, y, w, h); s.x = x; s.y = y; s.w = w; s.h = h; } }
  scissor(on: boolean, x = 0, y = 0, w = 0, h = 0) { if (on) { this.gl.enable(this.gl.SCISSOR_TEST); this.gl.scissor(x, y, w, h); this.s.scissor = true; } else if (this.s.scissor) { this.gl.disable(this.gl.SCISSOR_TEST); this.s.scissor = false; } }
  clearDepth() { this.depth(true, true); this.gl.clear(this.gl.DEPTH_BUFFER_BIT); }
  clearColor(index: number, r = 0, g = 0, b = 0, a = 0) { this.gl.clearBufferfv(this.gl.COLOR, index, [r, g, b, a]); }
  /** say that these attachments need not be kept or loaded */
  discard(...points: number[]) { this.gl.invalidateFramebuffer(this.gl.FRAMEBUFFER, points); }

  // ---------------------------------------------------------------------------------------------- state
  /** depth is reversed everywhere: 1 at the near plane, 0 at infinity, nearer = greater */
  depth(test: boolean, write: boolean, equal = false) {
    const gl = this.gl, s = this.s, func = equal ? gl.EQUAL : gl.GEQUAL;
    if (s.depthTest !== test) { if (test) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST); s.depthTest = test; }
    if (s.depthWrite !== write) { gl.depthMask(write); s.depthWrite = write; }
    if (test && s.depthFunc !== func) { gl.depthFunc(func); s.depthFunc = func; }
  }
  cull(mode: 'back' | 'front' | 'none') {
    const gl = this.gl, m = mode === 'none' ? 0 : mode === 'back' ? 1 : 2, s = this.s; if (s.cull === m) return;
    if (m === 0) gl.disable(gl.CULL_FACE); else { if (s.cull === 0) gl.enable(gl.CULL_FACE); gl.cullFace(m === 1 ? gl.BACK : gl.FRONT); } s.cull = m;
  }
  blend(mode: Blend) {
    const gl = this.gl, s = this.s; if (s.blend === mode) return;
    if (mode === 'none') gl.disable(gl.BLEND); else {
      if (s.blend === 'none' || s.blend === '') gl.enable(gl.BLEND);
      gl.blendEquation(mode === 'max' ? gl.MAX : gl.FUNC_ADD);
      if (mode === 'alpha') gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else if (mode === 'premultiplied') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else if (mode === 'multiply') gl.blendFunc(gl.DST_COLOR, gl.ZERO); else gl.blendFunc(gl.ONE, gl.ONE);
    }
    s.blend = mode;
  }
  bias(on: boolean, factor = 0, units = 0) { const gl = this.gl; if (on) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(factor, units); } else if (this.s.bias) gl.disable(gl.POLYGON_OFFSET_FILL); this.s.bias = on; }
  colorWrite(on: boolean) { if (this.s.color !== on) { this.gl.colorMask(on, on, on, on); this.s.color = on; } }

  // ---------------------------------------------------------------------------------------------- meshes
  mesh(o: { data: { bytes: ArrayBufferView; stride: number; attributes: Attribute[] }[]; index?: Uint16Array | Uint32Array; count?: number }): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!, buffers: WebGLBuffer[] = [];
    gl.bindVertexArray(vao); this.vao = vao;
    let vertices = 0;
    for (const d of o.data) {
      const b = gl.createBuffer()!; buffers.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.bytes, gl.STATIC_DRAW);
      for (const a of d.attributes) this.attribute(a, d.stride);
      if (!d.attributes.some(a => a.divisor)) vertices = d.bytes.byteLength / d.stride;
    }
    if (o.index) { const b = gl.createBuffer()!; buffers.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, o.index, gl.STATIC_DRAW); }
    gl.bindVertexArray(null); this.vao = null;
    const count = o.count ?? o.index?.length ?? vertices;
    return { vao, count, index: o.index ? (o.index.BYTES_PER_ELEMENT as 2 | 4) : 0, first: 0, triangles: count / 3, buffers };
  }
  private attribute(a: Attribute, stride: number) {
    const gl = this.gl; gl.enableVertexAttribArray(a.loc);
    const t = { f32: gl.FLOAT, u8n: gl.UNSIGNED_BYTE, s8n: gl.BYTE, u16n: gl.UNSIGNED_SHORT, s16n: gl.SHORT, u8: gl.UNSIGNED_BYTE, u16: gl.UNSIGNED_SHORT, f16: gl.HALF_FLOAT, u32: gl.UNSIGNED_INT }[a.type];
    if (a.type === 'u8' || a.type === 'u16' || a.type === 'u32') gl.vertexAttribIPointer(a.loc, a.size, t, stride, a.offset); else gl.vertexAttribPointer(a.loc, a.size, t, a.type.endsWith('n'), stride, a.offset);
    if (a.divisor) gl.vertexAttribDivisor(a.loc, a.divisor);
  }
  draw(mesh: Mesh, instances = 1, first = mesh.first, count = mesh.count) {
    if (instances <= 0 || count <= 0) return;
    const gl = this.gl; if (this.vao !== mesh.vao) { gl.bindVertexArray(mesh.vao); this.vao = mesh.vao; }
    if (mesh.index) { const type = mesh.index === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT; if (instances === 1) gl.drawElements(gl.TRIANGLES, count, type, first * mesh.index); else gl.drawElementsInstanced(gl.TRIANGLES, count, type, first * mesh.index, instances); }
    else if (instances === 1) gl.drawArrays(gl.TRIANGLES, first, count); else gl.drawArraysInstanced(gl.TRIANGLES, first, count, instances);
    this.stats.draws++; this.stats.triangles += (count / 3) * instances;
  }
  /** draw without any vertex data: the shader works from gl_VertexID and gl_InstanceID */
  drawEmpty(vertices: number, instances = 1) {
    if (instances <= 0) return; const gl = this.gl; if (this.vao !== this.empty) { gl.bindVertexArray(this.empty); this.vao = this.empty; }
    if (instances === 1) gl.drawArrays(gl.TRIANGLES, 0, vertices); else gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices, instances);
    this.stats.draws++; this.stats.triangles += (vertices / 3) * instances;
  }
  freeMesh(m: Mesh | null | undefined) { if (!m) return; if (this.vao === m.vao) { this.gl.bindVertexArray(null); this.vao = null; } this.gl.deleteVertexArray(m.vao); m.buffers.forEach(b => this.gl.deleteBuffer(b)); }
  /** one triangle covering the picture */
  full(p: Program) { p.use(); this.depth(false, false); this.cull('none'); this.drawEmpty(3); }

  // ---------------------------------------------------------------------------------------------- timing
  time<T>(name: string, work: () => T): T {
    if (!this.timing || !this.timer) return work();
    const gl = this.gl, q = this.pool.pop() ?? gl.createQuery()!;
    gl.beginQuery(this.timer.TIME_ELAPSED_EXT, q); const r = work(); gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.queries.push({ name, q }); return r;
  }
  collectTimes() {
    if (!this.timer) return; const gl = this.gl;
    while (this.queries.length && gl.getQueryParameter(this.queries[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { name, q } = this.queries.shift()!; const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      this.times.set(name, (this.times.get(name) ?? ms) * 0.9 + ms * 0.1); this.pool.push(q);
    }
  }
}
