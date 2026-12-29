import { css } from './css.ts';
import { h, s, svg } from './dom.ts';

export const ROSE_CSS = css`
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
  39%, 85% { transform: none; }
  100% { transform: translate(38u, 46u) rotate(9deg); }
}
@media (prefers-reduced-motion: reduce) {
  .foc .foc-ole { animation: foc-quiet-ole 1.44s both !important; }
  .foc .foc-ole .foc-rose { animation: none !important; }
  @keyframes foc-quiet-ole { 0%, 100% { opacity: 0; } 10%, 86% { opacity: 1; } }
}
`;

/** The stem draws the underline. */
export function rose() {
  const ink = '#200f16';
  const cut = (fill: string, d: string, width = 3) => s('path', { d, fill, stroke: width ? ink : 'none', 'stroke-width': width, 'stroke-linejoin': 'round' });
  return svg('0 0 260 106', 'foc-rose',
    cut('#48974e', 'M6 62Q99 97 208 65L209 71Q145 93 92 86L80 93L83 85Q43 83 5 66Z'),
    cut('#78be56', 'M143 82Q123 83 103 66Q126 60 143 82Z'),
    cut('#32885c', 'M168 80Q151 105 124 98Q145 78 168 80Z'),
    cut('#9cd55d', 'M150 91L162 82L142 93Z', 0),
    cut('#48974e', 'M203 73Q184 76 171 57Q191 65 207 53L219 68L223 92Z'),
    cut('#c70f34', 'M193 63Q184 54 190 45Q186 30 198 21Q196 12 214 14Q235 2 248 23Q260 24 253 42L250 57Q236 80 213 76Q193 77 193 63Z', 4),
    cut('#ff3646', 'M193 50Q188 34 212 18Q232 9 243 23Q231 19 215 31Q197 42 207 56Z', 2),
    cut('#ff634d', 'M210 45Q210 29 229 26Q243 26 239 36Q229 30 222 38L229 42Z', 2),
    cut('#f92537', 'M192 42Q201 61 228 41L253 28Q244 58 210 65Q200 62 192 42Z', 2),
    cut('#9f0b2c', 'M199 61Q240 64 252 40Q244 85 206 73Z', 2),
    cut('#ff6054', 'M208 69Q231 68 245 54Q229 76 208 69Z', 0),
    cut('#ffc7a8', 'M197 38Q205 21 222 19Q208 25 197 38M206 51Q217 49 235 39Q218 54 206 51', 0));
}

export function ole(hud: HTMLElement): void {
  hud.querySelector('.foc-ole')?.remove();
  const sign = h('div', 'foc-ole', h('b', '', 'OLÉ!'), rose());
  sign.addEventListener('animationend', e => { if (e.target === sign) sign.remove(); });
  hud.appendChild(sign);
}
