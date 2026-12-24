/** Small DOM helpers. No innerHTML anywhere: text always goes in through textContent. */

export type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  add(el, kids);
  return el;
}

export function add(el: Element, kids: Child[]): void {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function s<K extends keyof SVGElementTagNameMap>(
  tag: K, attrs?: Record<string, string | number>, ...kids: (Node | null | undefined | false)[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) for (const key in attrs) el.setAttribute(key, String(attrs[key]));
  for (const k of kids) if (k) el.appendChild(k);
  return el;
}

/** an <svg> with a viewBox and a class */
export function svg(viewBox: string, cls: string, ...kids: (Node | null | undefined | false)[]): SVGSVGElement {
  const el = s('svg', { viewBox, class: cls, 'aria-hidden': 'true', focusable: 'false' }, ...kids);
  return el;
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** set text only when it changed (cheap guard for per-frame callers) */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function toggle(el: Element, cls: string, on: boolean): void {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
