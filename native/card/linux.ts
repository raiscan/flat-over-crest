/**
 * Linux, with X11 or XWayland. NOT YET TRIED ON A LINUX COMPUTER: written from the documentation, beside windows.ts, which works.
 * The page makes the pane itself: with X11 nobody has to wait for anybody else. A window that asks for no events lets mouse and keys through to the one it lies in.
 */
import { system } from './calls.ts';
import type { Surface } from './windows.ts';

const X = 'libX11.so.6', EGL = 'libEGL.so.1';
export function surface(parent: number, width: number, height: number): Surface & { fit(w: number, h: number): void } {
  const x = system(X, { XOpenDisplay: 'h:h', XDefaultScreen: 'i:h', XGetVisualInfo: 'h:hlpp', XCreateColormap: 'h:hhhi', XCreateWindow: 'h:hhiiuuuiuhlp', XMapWindow: 'i:hh', XResizeWindow: 'i:hhuu', XFlush: 'i:h', XSync: 'i:hi' });
  const egl = system(EGL, { eglGetDisplay: 'h:h', eglInitialize: 'u:hpp', eglBindAPI: 'u:u', eglChooseConfig: 'u:hppip', eglGetConfigAttrib: 'u:hhip', eglCreateContext: 'h:hhhp', eglCreateWindowSurface: 'h:hhhp', eglMakeCurrent: 'u:hhhh', eglSwapBuffers: 'u:hh', eglSwapInterval: 'u:hi', eglGetProcAddress: 'h:s' });
  const display = x.XOpenDisplay(0); if (!display) throw new Error('No X11 here. On Wayland it takes XWayland.'); const d = egl.eglGetDisplay(display), many = new Int32Array(2), found = new BigUint64Array(1), visual = new Int32Array(2);
  if (!egl.eglInitialize(d, null, null) || !egl.eglBindAPI(0x30A2 /* OpenGL, not the small one */)) throw new Error('no EGL');
  if (!egl.eglChooseConfig(d, new Int32Array([0x3040, 0x8, 0x3033, 4, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3038]), found, 1, many) || !many[0]) throw new Error('the driver has no such window');
  egl.eglGetConfigAttrib(d, found[0], 0x302E, visual);
  // XVisualInfo: visual (pointer), visualid (long), screen, depth, ... ; the search asks by its number
  const { koffi } = globalThis as unknown as { koffi: { decode(at: unknown, kind: string, n?: number): any } }, ask = new Uint8Array(64), v = new DataView(ask.buffer); v.setBigUint64(8, BigInt(visual[0]!), true); const info = x.XGetVisualInfo(display, 1, ask, many); if (!info) throw new Error('no such colours on this screen');
  const [look] = koffi.decode(BigInt(info), 'uintptr_t', 1), depth = koffi.decode(BigInt(info) + 20n, 'int', 1)[0], colours = x.XCreateColormap(display, parent, look, 0);
  // XSetWindowAttributes: border_pixel at 24, colormap at 96
  const wish = new Uint8Array(112), w = new DataView(wish.buffer); w.setBigUint64(96, BigInt(colours), true); const pane = Number(x.XCreateWindow(display, parent, 0, 0, width, height, 0, depth, 1, look, 0x8 | 0x2000, wish)); x.XMapWindow(display, pane); x.XSync(display, 0);
  const line = egl.eglCreateContext(d, found[0], 0, new Int32Array([0x3098, 4, 0x30FB, 5, 0x30FD, 1, 0x3038])), face = egl.eglCreateWindowSurface(d, found[0], pane, null); if (!line || !face || !egl.eglMakeCurrent(d, face, face, line)) throw new Error('The graphics driver is too old: OpenGL 4.5 is needed.');
  return { address: n => Number(egl.eglGetProcAddress(n)), swap: () => egl.eglSwapBuffers(d, face), wait: n => egl.eglSwapInterval(d, n), fit: (a, b) => { x.XResizeWindow(display, pane, a, b); x.XFlush(display); } };
}
