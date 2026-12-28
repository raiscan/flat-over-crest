/**
 * Linux, with X11 or XWayland; the way of windows.ts in other words.
 * The page makes the pane itself: with X11 nobody has to wait for anybody else. A window that asks for no events lets mouse and keys through to the one it lies in.
 */
import { byAddress, system } from './calls.ts';
import type { Taker } from './menus.ts';
import type { Surface } from './windows.ts';

const X = 'libX11.so.6', EGL = 'libEGL.so.1', C = 'libc.so.6';
/** the numbers for file, offset, bytes in a row and arrangement (two halves) of each of the up to four parts of a picture */
const PARTS = [[0x3272, 0x3273, 0x3274, 0x3443, 0x3444], [0x3275, 0x3276, 0x3277, 0x3445, 0x3446], [0x3278, 0x3279, 0x327A, 0x3447, 0x3448], [0x3440, 0x3441, 0x3442, 0x3449, 0x344A]] as const;
export function surface(parent: number, width: number, height: number): Surface & { fit(w: number, h: number): void; taker(program: number, extensions: Set<string>): Taker | null } {
  const x = system(X, { XOpenDisplay: 'h:h', XDefaultScreen: 'i:h', XGetVisualInfo: 'h:hlpp', XCreateColormap: 'h:hhhi', XCreateWindow: 'h:hhiiuuuiuhlp', XMapWindow: 'i:hh', XResizeWindow: 'i:hhuu', XRaiseWindow: 'i:hh', XSetErrorHandler: 'h:p', XFlush: 'i:h', XSync: 'i:hi' });
  const egl = system(EGL, { eglInitialize: 'u:hpp', eglBindAPI: 'u:u', eglChooseConfig: 'u:hppip', eglGetConfigAttrib: 'u:hhip', eglCreateContext: 'h:hhhp', eglCreateWindowSurface: 'h:hhhp', eglMakeCurrent: 'u:hhhh', eglSwapBuffers: 'u:hh', eglSwapInterval: 'u:hi', eglGetProcAddress: 'h:s', eglQueryString: 's:hi' });
  const display = x.XOpenDisplay(0); if (!display) throw new Error('No X11 here. On Wayland it takes XWayland.'); const open = ['eglGetPlatformDisplay', 'eglGetPlatformDisplayEXT' /* its name before EGL 1.5 */].map(n => Number(egl.eglGetProcAddress(n))).find(Boolean); if (!open) throw new Error('This EGL is too old.');
  const d = byAddress(open, 'h:uhp')(0x31D5 /* X11: asked without that, EGL has to guess, and where EGL_PLATFORM says wayland it takes our display for one of those and falls over */, display, null), many = new Int32Array(2), found = new BigUint64Array(1), visual = new Int32Array(2);
  if (!egl.eglInitialize(d, null, null) || !egl.eglBindAPI(0x30A2 /* OpenGL, not the small one */)) throw new Error('no EGL');
  if (!egl.eglChooseConfig(d, new Int32Array([0x3040, 0x8, 0x3033, 4, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3038]), found, 1, many) || !many[0]) throw new Error('the driver has no such window');
  egl.eglGetConfigAttrib(d, found[0], 0x302E, visual);
  // XVisualInfo: visual (pointer), visualid (long), screen, depth, ... ; the search asks by its number
  const { koffi } = globalThis as unknown as { koffi: { decode(at: unknown, kind: string, n?: number): any; register(f: () => number, kind: unknown): unknown; pointer(kind: unknown): unknown; proto(text: string): unknown } }, ask = new Uint8Array(64), v = new DataView(ask.buffer); v.setBigUint64(8, BigInt(visual[0]!), true); const info = x.XGetVisualInfo(display, 1, ask, many); if (!info) throw new Error('no such colours on this screen');
  const [look] = koffi.decode(BigInt(info), 'uintptr_t', 1), depth = koffi.decode(BigInt(info) + 20n, 'int', 1)[0], colours = x.XCreateColormap(display, parent, look, 0);
  // XSetWindowAttributes: border_pixel at 24, colormap at 96
  const wish = new Uint8Array(112), w = new DataView(wish.buffer); w.setBigUint64(96, BigInt(colours), true); const pane = Number(x.XCreateWindow(display, parent, 0, 0, width, height, 0, depth, 1, look, 0x8 | 0x2000, wish)); x.XMapWindow(display, pane); x.XSync(display, 0);
  // whoever closes the window takes the pane with it, and the next word about it is an error: by itself X would end the whole program for that
  x.XSetErrorHandler(koffi.register(() => 0, koffi.pointer(koffi.proto('int FocHush(void *, void *)'))));
  const line = egl.eglCreateContext(d, found[0], 0, new Int32Array([0x3098, 4, 0x30FB, 5, 0x30FD, 1, 0x3038])), face = egl.eglCreateWindowSurface(d, found[0], pane, null); if (!line || !face || !egl.eglMakeCurrent(d, face, face, line)) throw new Error('The graphics driver is too old: OpenGL 4.5 is needed.');
  // before EGL 1.5 the oldest functions need not be known to eglGetProcAddress: then the library itself has them
  const c = system(C, { dlopen: 'h:si', dlsym: 'h:hs' }), old = ['libOpenGL.so.0', 'libGL.so.1'].map(n => Number(c.dlopen(n, 1))).find(Boolean) ?? 0, address = (n: string): number => Number(egl.eglGetProcAddress(n)) || (old ? Number(c.dlsym(old, n)) : 0);
  /** the engine's pictures as they lie on the card, or null where the driver or the system does not allow it */
  const taker = (program: number, extensions: Set<string>): Taker | null => {
    const l = system(C, { syscall: 'l:lhhh', close: 'i:i' }), from = Number(l.syscall(434 /* pidfd_open */, program, 0, 0)), at = ['eglCreateImage', 'eglDestroyImage', 'glEGLImageTargetTexStorageEXT'].map(n => Number(egl.eglGetProcAddress(n)));
    if (from < 0 || !at.every(Boolean) || !extensions.has('GL_EXT_EGL_image_storage') || !String(egl.eglQueryString(d, 0x3055)).includes('EGL_EXT_image_dma_buf_import_modifiers')) return null;
    const make = byAddress(at[0]!, 'h:hhuhp'), drop = byAddress(at[1]!, 'u:hh'), store = byAddress(at[2]!, 'v:uhp'), calls = { store };
    return { calls, open: p => {
      const [arranged, ...parts] = JSON.parse(p.handle!) as [string, ...[number, number, number][]], how = BigInt(arranged), files: number[] = [], done = () => { for (const f of files) l.close(f); };
      // it is told as red, green, blue although blue comes first: the menus' texture turns that round, as it does for pictures through memory
      const say = [0x3057, p.width, 0x3056, p.height, 0x3271, 0x34324241].map(BigInt); for (const [i, [fd, offset, row]] of parts.entries()) {
        const f = Number(l.syscall(438 /* pidfd_getfd */, from, fd, 0)), n = PARTS[i]!; if (f < 0) { done(); return null; } files.push(f); say.push(...[n[0], f, n[1], offset, n[2], row].map(BigInt)); if (how !== 0xFFFFFFFFFFFFFFn /* not said */) say.push(BigInt(n[3]), how & 0xFFFFFFFFn, BigInt(n[4]), how >> 32n);
      }
      const image = make(d, 0, 0x3270 /* a dmabuf */, 0, new BigInt64Array([...say, 0x3038n])); done(); if (!image) return null; calls.store(0xDE1, image, null); return () => drop(d, image);
    } };
  };
  // after every change of size the engine makes itself a new, empty window and puts it on top of ours: ours goes up again before each picture, and now and then for pages that stand still
  const up = () => { x.XRaiseWindow(display, pane); }; setInterval(() => { up(); x.XFlush(display); }, 250);
  return { address, swap: () => { up(); egl.eglSwapBuffers(d, face); }, wait: n => egl.eglSwapInterval(d, n), fit: (a, b) => { x.XResizeWindow(display, pane, a, b); x.XFlush(display); }, taker };
}

/**
 * In the program. A picture of the engine's on the card is an open file here (a dmabuf), and its number means nothing to anybody else. The page fetches a copy of it for itself (`taker`).
 * Most systems let a process reach only into those it has started itself (Yama), and it was we who started the page: so we say that this one may.
 */
export function lender(page: number): (handle: { nativePixmap?: { modifier: string; planes: { fd: number; offset: number; stride: number }[] } }) => string {
  system(C, { prctl: 'i:ihhhh' }).prctl(0x59616D61 /* PR_SET_PTRACER */, page, 0, 0, 0);
  return ({ nativePixmap: p }) => (p?.planes.length ? JSON.stringify([p.modifier, ...p.planes.map(q => [q.fd, q.offset, q.stride])]) : '');
}
