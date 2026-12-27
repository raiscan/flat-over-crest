/** Windows: the pane in the program's window that the picture appears in, and the driver's line to it. The program makes the pane (so that it never stands still while a road loads), the page draws into it. */
import { byAddress, system, type Call } from './calls.ts';
import type { Taker } from './menus.ts';

export interface Surface { /** where the driver has a function */ address(name: string): bigint | number; /** hands the picture to the screen */ swap(): void; /** 1: wait for the screen, 0: do not */ wait(turns: number): void }

const wide = (s: string) => new Uint8Array(new Uint16Array([...s + '\0'].map(c => c.charCodeAt(0))).buffer);
/** a form for the colours that both sides agree on: 32 bits, drawn behind and then swapped, OpenGL */
function form(): Uint8Array { const p = new Uint8Array(40), v = new DataView(p.buffer); v.setUint16(0, 40, true); v.setUint16(2, 1, true); v.setUint32(4, 0x4 | 0x20 | 0x1, true); p[9] = 32; return p; }

export interface Place { x: number; y: number; width: number; height: number }
/**
 * In the program. The picture gets a sheet of its own that lies on the window: inside it the engine would paint over everything. The sheet belongs to the window, so it is always right above it and goes when it goes.
 * It is of the kind made for words beside a button, which lets the mouse through to what lies under it, as long as both were made by the same hand.
 */
export function pane(owner: bigint | number): { handle: number; lie(on: Place): void; show(yes: boolean): void } {
  const user = system('user32.dll', { CreateWindowExW: 'h:uppuiiiihhhh', SetWindowPos: 'i:hhiiiiu', ShowWindow: 'i:hi' }), SHEET = 0x80000000 /* WS_POPUP, not a child: its place counts from the corner of the screen */, QUIET = 0x08000000 | 0x80 /* never gets the keys, not in the task bar */;
  const handle = Number(user.CreateWindowExW(QUIET, wide('STATIC'), wide(''), SHEET, 0, 0, 16, 16, owner, 0, 0, 0)); if (!handle) throw new Error('no sheet for the picture');
  return { handle, lie: ({ x, y, width, height }) => { user.SetWindowPos(handle, 0, x, y, width, height, 0x10 | 0x4 | 0x200); }, show: yes => { user.ShowWindow(handle, yes ? 8 : 0); } };
}

/** In the page. The driver checks every call: that costs nothing that could be measured, and without it one wrong call takes the program down instead of doing nothing */
export function surface(handle: number): Surface {
  const user = system('user32.dll', { GetDC: 'h:h' }), gdi = system('gdi32.dll', { SwapBuffers: 'i:h', ChoosePixelFormat: 'i:hp', SetPixelFormat: 'i:hip' }), kernel = system('kernel32.dll', { GetModuleHandleW: 'h:p', GetProcAddress: 'h:hs' });
  const wgl = system('opengl32.dll', { wglCreateContext: 'h:h', wglMakeCurrent: 'i:hh', wglDeleteContext: 'i:h', wglGetProcAddress: 'h:s' }), dc = user.GetDC(handle), f = form(); gdi.SetPixelFormat(dc, gdi.ChoosePixelFormat(dc, f), f); // here, not where the pane was made: the driver only knows what its own process has told it
  const first = wgl.wglCreateContext(dc); if (!first || !wgl.wglMakeCurrent(dc, first)) throw new Error('no line to the graphics card');
  const old = kernel.GetModuleHandleW(wide('opengl32.dll')), address = (n: string) => { const at = Number(wgl.wglGetProcAddress(n)); return at > 3 && at !== -1 ? at : Number(kernel.GetProcAddress(old, n)); };
  const made = address('wglCreateContextAttribsARB'), line = made && byAddress(made, 'h:hhp')(dc, 0, new Int32Array([0x2091, 4, 0x2092, 5, 0x9126, 1 /* without what is long out of use */, 0]));
  if (!line) throw new Error('The graphics driver is too old: OpenGL 4.5 is needed.'); wgl.wglMakeCurrent(dc, line); wgl.wglDeleteContext(first);
  const pace = address('wglSwapIntervalEXT'), wait: Call = pace ? byAddress(pace, 'i:i') : () => 0; return { address, swap: () => gdi.SwapBuffers(dc), wait: n => wait(n) };
}

/** a picture on the card that belongs to the program: the page gets a key of its own to it */
export function lender(process: number): (handle: { ntHandle: Buffer }) => string {
  const k = system('kernel32.dll', { OpenProcess: 'h:uiu', GetCurrentProcess: 'h:', DuplicateHandle: 'i:hhhpuiu' }), other = k.OpenProcess(0x40, 0, process), out = new BigUint64Array(1);
  return h => k.DuplicateHandle(k.GetCurrentProcess(), h.ntHandle.readBigUInt64LE(), other, out, 0, 0, 2) ? String(out[0]) : '';
}
/** in the page: such a picture becomes a texture */
export function taker(address: (n: string) => bigint | number): Taker | null {
  const at = ['glCreateMemoryObjectsEXT', 'glImportMemoryWin32HandleEXT', 'glTexStorageMem2DEXT', 'glDeleteMemoryObjectsEXT'].map(address); if (!at.every(Boolean)) return null;
  const c = { make: byAddress(at[0]!, 'v:ip'), take: byAddress(at[1]!, 'v:uzuh'), store: byAddress(at[2]!, 'v:uiuiiuz'), drop: byAddress(at[3]!, 'v:ip') }, { CloseHandle } = system('kernel32.dll', { CloseHandle: 'i:h' }), one = new Uint32Array(new ArrayBuffer(8));
  return { calls: c, open: p => {
    const key = BigInt(p.handle!); c.make(1, one); const memory = one[0]!; c.take(memory, 0 /* its size is known to the picture, and some drivers refuse any other number */, 0x958B /* a picture of Direct3D 11 */, key);
    c.store(0xDE1, 1, 0x8058, p.width, p.height, memory, 0); return () => { one[0] = memory; c.drop(1, one); CloseHandle(key); };
  } };
}
