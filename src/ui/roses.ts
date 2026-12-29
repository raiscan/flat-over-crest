import type { Rose } from '../game/shed.ts';
import type { Ctx } from './core.ts';
import type { UIHost } from './types.ts';
import { css } from './css.ts';
import { h, s, svg } from './dom.ts';

export const ROSE_CSS = css`
.foc-stems { display: block; width: 304u; height: 168u; margin-top: 12u; filter: drop-shadow(0 4u 5u #140a0a80); }
.foc-machine .foc-stems { margin-left: auto; }
.foc.compact .foc-stems { width: 228u; height: 126u; }
.foc-rose-line { display: flex; align-items: center; gap: 21u; margin-top: 30u; font-size: 34u; }
.foc-rose-line b { font: 700 58u/1 'FOC Cond', sans-serif; color: var(--sig); transform: skew(-10deg) rotate(-5deg); }
.foc-rose-line .foc-rose { width: 164u; height: 68u; transform: rotate(-12deg); }
.foc.compact .foc-rose-line, .foc-two .foc-rose-line { margin-top: 12u; gap: 14u; font-size: 24u; }
.foc.compact .foc-rose-line b, .foc-two .foc-rose-line b { font-size: 38u; }
.foc.compact .foc-rose-line .foc-rose, .foc-two .foc-rose-line .foc-rose { width: 108u; height: 45u; }
.foc-ole { position: absolute; left: 10%; top: 31%; width: 380u; height: 206u; transform-origin: 40% 78%; transform: rotate(-9deg); animation: foc-ole 1.44s both; }
.foc-ole b { display: block; color: #fff6de; font: 700 160u/.88 'FOC Cond', sans-serif; letter-spacing: -.035em; transform: skew(-12deg); -webkit-text-stroke: 12u #200f16; paint-order: stroke fill; text-shadow: 0 7u #ffb800, 0 12u #200f16, -5u 9u #200f16, 4u 9u #200f16; }
.foc-ole .foc-rose { position: absolute; width: 390u; height: 158u; left: -36u; top: 64u; animation: foc-throw 1.44s both; }
@keyframes foc-ole {
  0% { opacity: 0; transform: translate(-110u, 36u) rotate(-22deg) scale(.35); }
  13% { opacity: 1; transform: rotate(-5deg) scale(1.13); }
  24%, 83% { opacity: 1; transform: rotate(-9deg); }
  100% { opacity: 0; transform: translateY(-46u) rotate(-12deg) scale(.94); }
}
@keyframes foc-throw {
  0%, 8% { opacity: 0; transform: translate(-490u, 110u) rotate(-53deg); }
  18% { opacity: 1; transform: translate(-150u, -55u) rotate(16deg); }
  29% { transform: translate(7u, 3u) rotate(-3deg); }
  37%, 45% { opacity: 1; transform: none; }
  53%, 100% { opacity: 0; transform: translate(30u, 108u) rotate(15deg) scale(.64); }
}
@media (prefers-reduced-motion: reduce) {
  .foc .foc-ole { animation: foc-quiet-ole 1.44s both !important; }
  .foc .foc-ole .foc-rose { animation: none !important; }
  @keyframes foc-quiet-ole { 0%, 100% { opacity: 0; } 10%, 86% { opacity: 1; } }
}
`;

const ink = '#200f16';
const cut = (fill: string, d: string, width = 3) => s('path', { d, fill, stroke: width ? ink : 'none', 'stroke-width': width, 'stroke-linejoin': 'round' });
const outline = 'M193 63Q184 54 190 45Q186 30 198 21Q196 12 214 14Q235 2 248 23Q260 24 253 42L250 57Q236 80 213 76Q193 77 193 63Z';
function bloom() {
  return s('g', { class: 'bloom' },
    cut('#c70f34', outline, 4),
    cut('#ff3646', 'M193 50Q188 34 212 18Q232 9 243 23Q231 19 215 31Q197 42 207 56Z', 2),
    cut('#ff634d', 'M210 45Q210 29 229 26Q243 26 239 36Q229 30 222 38L229 42Z', 2),
    cut('#f92537', 'M192 42Q201 61 228 41L253 28Q244 58 210 65Q200 62 192 42Z', 2),
    cut('#9f0b2c', 'M199 61Q240 64 252 40Q244 85 206 73Z', 2),
    cut('#ff6054', 'M208 69Q231 68 245 54Q229 76 208 69Z', 0),
    cut('#ffc7a8', 'M197 38Q205 21 222 19Q208 25 197 38M206 51Q217 49 235 39Q218 54 206 51', 0));
}

/** The stem draws the underline. */
export function rose() {
  return svg('0 0 260 106', 'foc-rose',
    cut('#48974e', 'M6 62Q99 97 208 65L209 71Q145 93 92 86L80 93L83 85Q43 83 5 66Z'),
    cut('#78be56', 'M143 82Q123 83 103 66Q126 60 143 82Z'),
    cut('#32885c', 'M168 80Q151 105 124 98Q145 78 168 80Z'),
    cut('#9cd55d', 'M150 91L162 82L142 93Z', 0),
    cut('#48974e', 'M203 73Q184 76 171 57Q191 65 207 53L219 68L223 92Z'),
    bloom());
}

export function underCover(host: UIHost): boolean { return !!host.shed?.roses && !host.purse.owns('car:moonster'); }

/** The other two buds are a question. No rule book on the wall. */
export function stems(host: UIHost) {
  const n = host.shed?.roses ?? 0;
  return svg('0 0 300 168', 'foc-stems', ...[0, 1, 2].map(i =>
    s('g', { transform: `translate(${50 + i * 100} ${i === 1 ? 40 : 49}) rotate(${(i - 1) * 6})` },
      cut('#539c43', 'M-7 110Q-9 83-3 59Q2 34-5 20L5 18Q12 34 4 62Q-3 85 0 109Z'),
      cut('#62b44e', 'M1 74Q-19 78-33 50Q-5 53 1 74Z'),
      cut('#8dc54d', 'M2 56Q11 35 35 36Q22 56 2 56Z'),
      cut('#39864a', 'M-1 37Q-24 27-25 14Q0 24 20 12Q15 28-1 37Z'),
      s('g', { transform: 'rotate(-31) translate(-222 -43)' },
        i < n ? bloom() : s('path', { class: 'bud', d: outline, fill: '#210b13', 'fill-opacity': .56, stroke: '#ffedce', 'stroke-dasharray': '7 6', 'stroke-width': 3 })))));
}

export function cheatRose(ctx: Ctx, fromGarage = false): boolean {
  if (!underCover(ctx.host) || !ctx.host.shed!.cheatRose()) return false;
  ctx.host.purse.roses?.(); ctx.open('shed', fromGarage);
  return true;
}

export function roseLine(result: Rose): HTMLElement {
  const words = result === 1 ? 'One rose.' : result === 2 ? 'Two roses.' :
    result === 'again' ? 'This truck has one already.' : result === 3 ? 'Three roses!' : '';
  return h('div', 'foc-rose-line', rose(), h('b', '', 'OLÉ!'), words);
}

export function ole(hud: HTMLElement): void {
  hud.querySelector('.foc-ole')?.remove();
  const sign = h('div', 'foc-ole', h('b', '', 'OLÉ!'), rose());
  sign.addEventListener('animationend', e => { if (e.target === sign) sign.remove(); });
  hud.appendChild(sign);
}
