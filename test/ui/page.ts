/** Just enough of a web page for the menus to be built and pressed without a browser: no layout, no pictures. Import it before anything of src/ui. */
export class El {
  tag: string; className = ''; kids: El[] = []; parentNode: El | null = null; data = ''; type = ''; value = ''; hidden = false; readonly attrs = new Map<string, string>(); readonly dataset: Record<string, string> = {}; private readonly heard = new Map<string, ((e: any) => void)[]>();
  readonly style: any = new Proxy({ setProperty() {} } as any, { get: (t, k) => t[k] ?? '', set: (t, k, v) => { t[k] = v; return true; } });
  constructor(tag: string) { this.tag = tag; }
  get classList() {
    const names = () => this.className.split(' ').filter(Boolean), put = (n: string[]) => { this.className = n.join(' '); };
    return { contains: (c: string) => names().includes(c), add: (...c: string[]) => put([...new Set([...names(), ...c])]), remove: (...c: string[]) => put(names().filter(n => !c.includes(n))), toggle: (c: string, on = !names().includes(c)) => { put(names().filter(n => n !== c).concat(on ? [c] : [])); return on; } };
  }
  appendChild(k: El) { k.remove(); this.kids.push(k); k.parentNode = this; return k; }
  append(...k: El[]) { for (const x of k) this.appendChild(x); } prepend(...k: El[]) { for (const x of k.reverse()) { this.appendChild(x); this.kids.unshift(this.kids.pop()!); } }
  scrollBy() {} scrollTo() {} get lastChild(): El | null { return this.kids.at(-1) ?? null; } replaceChildren(...k: El[]) { this.kids = []; this.append(...k); } replaceWith(k: El) { const p = this.parentNode!; k.remove(); p.kids[p.kids.indexOf(this)] = k; k.parentNode = p; this.parentNode = null; }
  removeChild(k: El) { this.kids = this.kids.filter(x => x !== k); k.parentNode = null; return k; }
  remove() { this.parentNode?.removeChild(this); }
  get firstChild() { return this.kids[0] ?? null; } get children(): El[] { return this.kids.filter(k => k.tag !== '#text'); } get firstElementChild(): El | null { return this.children[0] ?? null; } get lastElementChild(): El | null { return this.children.at(-1) ?? null; }
  get textContent(): string { return this.tag === '#text' ? this.data : this.kids.map(k => k.textContent).join(''); }
  set textContent(t: string) { if (this.tag === '#text') { this.data = t; return; } this.kids = []; if (t) this.appendChild(text(t)); }
  setAttribute(k: string, v: string) { this.attrs.set(k, String(v)); if (k === 'class') this.className = String(v); } getAttribute(k: string) { return this.attrs.get(k) ?? null; } removeAttribute(k: string) { this.attrs.delete(k); }
  addEventListener(name: string, f: (e: any) => void) { this.heard.set(name, [...this.heard.get(name) ?? [], f]); } removeEventListener() {}
  click() { for (const f of this.heard.get('click') ?? []) f({ stopPropagation() {}, preventDefault() {}, target: this }); }
  fire(name: string, more: object = {}) { for (const f of this.heard.get(name) ?? []) f({ stopPropagation() {}, preventDefault() {}, target: this, ...more }); }
  /** only `.class` and `tag`, one inside another, or several of these with commas */
  querySelectorAll(q: string): El[] { const one = (k: El, p: string) => (p[0] === '.' ? k.classList.contains(p.slice(1)) : k.tag === p), is = (k: El) => q.split(', ').some(p => { const way = p.split(' '); if (!one(k, way.pop()!)) return false; let up = k.parentNode; for (const w of way.reverse()) { while (up && !one(up, w)) up = up.parentNode; if (!up) return false; up = up.parentNode; } return true; }); return this.kids.flatMap(k => [...is(k) ? [k] : [], ...k.querySelectorAll(q)]); }
  querySelector(q: string) { return this.querySelectorAll(q)[0] ?? null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; } getTotalLength() { return 100; } focus() {} select() {} blur() {} scrollIntoView() {}
  getContext() { return new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }); }
  scrollTop = 0; offsetTop = 0; offsetWidth = 100; offsetHeight = 100; clientWidth = 1920; clientHeight = 1080;
}
const text = (t: string) => { const e = new El('#text'); e.data = t; return e; };
const listening = { addEventListener() {}, removeEventListener() {} }, kept = new Map<string, string>();
export const page: any = { hidden: false, ...listening, createElement: (t: string) => new El(t), createElementNS: (_: string, t: string) => new El(t), createTextNode: text, querySelector: () => null, getElementById: () => null, hasFocus: () => true, baseURI: 'http://127.0.0.1:1/', documentElement: new El('html'), head: new El('head'), fonts: { add() {}, load: async () => [], ready: Promise.resolve() } };
const before = new Map<string, PropertyDescriptor | undefined>();
/** puts something into this page as a global */
export function put(things: Record<string, unknown>) { for (const [k, value] of Object.entries(things)) { if (!before.has(k)) before.set(k, Object.getOwnPropertyDescriptor(globalThis, k)); Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }); } }
/** the page is closed: the tests of other files find everything as it was */
export function close() { for (const [k, was] of before) if (was) Object.defineProperty(globalThis, k, was); else delete (globalThis as any)[k]; before.clear(); }
/** opens it. That has happened as soon as this file is there, and is needed once more by whoever comes after a test that has closed it */
export const open = () => put({ window: globalThis, document: page, ...listening, innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1, FontFace: class { load() { return Promise.resolve(this); } },
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } } });
open();
