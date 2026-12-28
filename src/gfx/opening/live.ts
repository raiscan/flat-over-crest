/** The only entry to opening.js. No second renderer, animation loop, mixer or file cache. */
import type { Renderer } from '../renderer.ts';
import { fetchBytes } from '../../shared/files.ts';
import { titles } from '../../ui/opening.ts';
import { Opening } from './index.ts';
import { END } from './score.ts';

declare global {
  var __OPENING__: typeof play | undefined;
}

async function music(bus: AudioNode | undefined, stop: AbortSignal) {
  if (!bus || bus.context.state !== 'running') return;
  const bytes = await fetchBytes('audio/opening.mp3');
  stop.throwIfAborted();
  const track = await bus.context.decodeAudioData(bytes);
  stop.throwIfAborted();
  const source = bus.context.createBufferSource();
  source.buffer = track;
  return source;
}

async function play(r: Renderer, small: boolean, bus: AudioNode | undefined, screen: HTMLElement, stop: AbortSignal) {
  const table = new Opening(r);
  stop.addEventListener('abort', () => table.dispose(), { once: true });
  const [source] = await Promise.all([music(bus, stop).catch(() => undefined), table.build(small, true)]);
  stop.throwIfAborted();
  const draw = titles(undefined, 1, stop), sheet = document.createElement('canvas'), c = sheet.getContext('2d')!;
  sheet.style.cssText = 'width:100%;height:100%;display:block';
  const hint = document.createElement('span');
  hint.hidden = true;
  hint.textContent = 'Any key to skip';
  hint.style.cssText = 'position:absolute;top:max(3%,env(safe-area-inset-top));right:max(3%,env(safe-area-inset-right));font:500 clamp(12px,2vh,28px) "FOC Text",sans-serif;color:#fff5de;opacity:.85;text-shadow:0 1px 4px black';
  screen.replaceChildren(sheet, hint);

  // The score keeps running across slow frames. With sound off, use the same seconds from the page clock.
  const now = source ? () => source.context.currentTime : () => performance.now()/1000;
  let start: number | undefined, last = 0;
  stop.addEventListener('abort', () => {
    if (source) { if (start !== undefined) source.stop(); source.disconnect(); }
    sheet.width = sheet.height = 0;
  }, { once: true });
  return () => {
    if (start === undefined) {
      start = now();
      if (source) { source.connect(bus!); source.start(start); }
      screen.style.background = 'transparent';
    }
    const t = now() - start;
    if (t >= END) return false;
    if (t > last || !last) {
      table.show(t, Math.min(.1, t - last || 1/60));
      // The shadow under a card should fall away into the picture, even beyond the 16:9 frame.
      const scale = Math.min(1, 2560 / r.outW, 1080 / r.outH);
      const w = Math.round(r.outW*scale), h = Math.round(r.outH*scale);
      if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
      else c.clearRect(0,0,w,h);
      draw(c,t);
      hint.hidden = t < 2 || t >= 94.5;
      last = t;
    }
    return true;
  };
}

globalThis.__OPENING__ = play;
