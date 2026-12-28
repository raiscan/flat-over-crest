/**
 * The program with a window of its own (native/) has a line to the graphics card that goes past the browser. It puts `card` on the page before the game starts.
 * In a browser there is none, and everything here is what a browser does by itself.
 */
export interface Card {
  /** draws into that window; the canvas only says how large the picture is */
  context(canvas: HTMLCanvasElement | OffscreenCanvas): WebGL2RenderingContext;
  /** when the window wants its next picture */
  next(draw: (stamp: number) => void): void;
  /** the last picture, to keep: our canvas on the page stays empty */
  still(): HTMLCanvasElement;
  /** the window itself: 'full' for the whole screen, or a size such as '1600x900' */
  room: Room;
}
export interface Room { /** 'full' first, then the sizes that fit on this screen */ readonly choices: readonly string[]; /** as it is now, also when somebody has pulled at its edge */ now(): string; set(to: string): void }
const card = (): Card | undefined => (globalThis as { card?: Card }).card;

/** the window we may change ourselves; in a browser there is none */
export const room = (): Room | undefined => card()?.room;
export const contextOf = (canvas: HTMLCanvasElement | OffscreenCanvas, options: WebGLContextAttributes): WebGL2RenderingContext | null => card()?.context(canvas) ?? canvas.getContext('webgl2', options) as WebGL2RenderingContext | null;
export const nextPicture = (draw: (stamp: number) => void): void => { const c = card(); if (c) c.next(draw); else requestAnimationFrame(draw); };
/** the next picture; a page nobody looks at gets none, and there the work goes on without */
export const frameYield = (): Promise<void> => new Promise<void>(resolve => {
  if (typeof requestAnimationFrame === 'undefined') { resolve(); return; }
  const on = () => { clearInterval(watch); setTimeout(resolve, 0); }, watch = setInterval(() => { if (document.hidden) on(); }, 250);
  requestAnimationFrame(on);
});
/** where the picture can be copied from */
export const shownOn = (canvas: HTMLCanvasElement): HTMLCanvasElement => card()?.still() ?? canvas;
