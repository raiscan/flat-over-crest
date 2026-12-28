import type { Renderer } from '../gfx/renderer.ts';

// The owner's switch. Replay from the map and the explicit ?opening visit remain available.
export const OPENING = false;
const SEEN = 'foc.v1.privateer.opening';

export function firstVisit(store: Pick<Storage, 'getItem' | 'setItem'>, seed: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    if (store.getItem(SEEN) === String(seed)) return false;
    store.setItem(SEEN, String(seed));
    return true;
  } catch { return false; }
}

async function load(signal: AbortSignal) {
  if (!globalThis.__OPENING__) {
    const tag = document.createElement('script');
    tag.src = (globalThis.__DATA__ ?? '') + 'opening.js';
    try {
      await new Promise<void>((yes, no) => {
        signal.addEventListener('abort', () => no(signal.reason), { once: true });
        tag.onload = () => yes(); tag.onerror = () => no(Error('Opening unavailable'));
        document.head.appendChild(tag);
      });
    } finally { tag.remove(); }
  }
  signal.throwIfAborted();
  return globalThis.__OPENING__!;
}

/** Leave the actual map in place underneath. The very first frame can be skipped, even before WebGL starts. */
export class Projector {
  private stop = new AbortController();
  private screen = document.createElement('div');
  private ui = document.getElementById('ui')!;
  private loading = false;
  private show?: () => boolean;

  constructor(private done: () => void) {
    const screen = this.screen;
    screen.id = 'opening';
    screen.style.cssText = 'position:fixed;inset:0;z-index:10;background:#0b0d0f;touch-action:none';
    document.body.appendChild(screen);
    this.ui.inert = true; this.ui.style.visibility = 'hidden';
    const skip = (e: Event) => {
      e.preventDefault(); e.stopImmediatePropagation();
      this.end();
    };
    for (const name of ['pointerdown','click']) window.addEventListener(name, skip, { capture:true, signal:this.stop.signal });
  }

  private async start(r: Renderer, small: boolean, bus?: AudioNode) {
    const { signal } = this.stop;
    try {
      const { gl } = r.g, info = gl.getExtension('WEBGL_debug_renderer_info');
      if (gl.isContextLost() || typeof gl.getParameter(gl.VERSION) !== 'string' ||
          info && /swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) return this.end();
      const play = await load(signal);
      signal.throwIfAborted();
      this.show = await play(r, small, bus, this.screen, signal);
    } catch (e) {
      if (!signal.aborted) { console.warn('Skipping the opening', e); this.end(); }
    }
  }

  /** The first stage builds its ground and cover in large batches. Wind the projector
   * alongside it, but leave both clocks stopped until the table can have the screen. */
  frame(r: Renderer, small: boolean, bus?: AudioNode, wait = false) {
    if (!this.loading) { this.loading = true; void this.start(r, small, bus); }
    try { if (this.show && !wait && !this.show()) this.end(); }
    catch (e) { console.warn('Skipping the opening', e); this.end(); }
    return !this.stop.signal.aborted;
  }

  end = () => {
    if (this.stop.signal.aborted) return;
    this.stop.abort();
    this.screen.remove();
    this.ui.inert = false; this.ui.style.visibility = '';
    this.done();
  };
}
