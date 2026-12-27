/**
 * Styles, scoped under `.foc`. One unit `u` is one pixel of a 1920 x 1080 picture; the root sets `--u` so that the whole
 * interface scales as one piece from a phone to a 4K television. Write `24u` and it becomes `calc(var(--u)*24)`.
 */
export function css(strings: TemplateStringsArray, ...values: (string | number)[]): string {
  let out = '';
  for (let i = 0; i < strings.raw.length; i++) out += strings.raw[i] + (i < values.length ? String(values[i]) : '');
  return out.replace(/(^|[\s:(,\/])(-?\d*\.?\d+)u(?=[\s;,)\/]|$)/gm, (_m, lead: string, n: string) => `${lead}calc(var(--u)*${n})`);
}

export const BASE_CSS = css`
.foc {
  --ink: #f3f0e8;
  --dim: rgba(243,240,232,.64);
  --faint: rgba(243,240,232,.26);
  --hair: rgba(243,240,232,.38);
  --sig: #ffb800;
  --gold: #ffd56a;
  --night: #0a0c0d;
  --good: #5fdc7c;
  --bad: #ff5a4a;
  --hairline: max(1px, 1.5u);
  --ease: cubic-bezier(.2,.7,.1,1);
  --pad-x: max(88u, env(safe-area-inset-left), env(safe-area-inset-right));
  --pad-y: max(64u, env(safe-area-inset-top), env(safe-area-inset-bottom));
  position: absolute; inset: 0; overflow: hidden;
  color: var(--ink);
  font: 400 26u/1.35 'FOC Text', 'Barlow Semi Condensed', 'Arial Narrow', sans-serif;
  font-variant-numeric: tabular-nums lining-nums;
  -webkit-font-smoothing: antialiased;
  user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
  touch-action: none;
  pointer-events: none;
  cursor: default;
}
:where(.foc) *, :where(.foc) *::before, :where(.foc) *::after { box-sizing: border-box; margin: 0; padding: 0; }
.foc svg { display: block; overflow: visible; }
:where(.foc) button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; text-align: inherit; }
:where(.foc) input { font: inherit; color: inherit; }

.foc .cond { font-family: 'FOC Cond', 'Barlow Condensed', 'Arial Narrow', sans-serif; }
.foc-label {
  font: 500 21u/1 'FOC Cond', 'Arial Narrow', sans-serif; letter-spacing: .17em; text-transform: uppercase; color: var(--dim);
}
.foc-label.sig { color: var(--sig); }
.foc-h1 { font: 600 104u/.92 'FOC Cond', 'Arial Narrow', sans-serif; letter-spacing: .012em; text-transform: uppercase; }
.foc-h2 { font: 600 56u/1 'FOC Cond', 'Arial Narrow', sans-serif; letter-spacing: .02em; text-transform: uppercase; }
.foc-num { font-family: 'FOC Cond', 'Arial Narrow', sans-serif; font-weight: 600; font-variant-numeric: tabular-nums lining-nums; }
.foc-rule { height: var(--hairline); background: var(--hair); border: 0; }
.foc-shadow { text-shadow: 0 0 3u rgba(0,0,0,.55), 0 2u 18u rgba(0,0,0,.5); }

/* ---------- screens */
.foc-screen {
  position: absolute; inset: 0; pointer-events: auto;
  opacity: 0; transition: opacity .32s ease;
}
.foc-screen.is-in { opacity: 1; }
.foc-screen.is-out { transition-duration: .2s; } .foc-screen.is-out, .foc-screen.is-out * { pointer-events: none !important; } /* a second, impatient tap belongs to the next page */
.foc-screen.pass { pointer-events: none; }
.foc-safe { position: absolute; inset: var(--pad-y) var(--pad-x); }

/* the picture is darkened where words lie on it, the way a film grades a title shot */
.foc-shade { position: absolute; inset: 0; pointer-events: none; }
.foc-shade.left { background: linear-gradient(90deg, rgba(5,7,8,.86) 0%, rgba(5,7,8,.7) 26%, rgba(5,7,8,.28) 56%, rgba(5,7,8,0) 78%); }
.foc-shade.full { background: rgba(5,7,8,.74); }
.foc-shade.wide { background: linear-gradient(90deg, rgba(5,7,8,.9) 0%, rgba(5,7,8,.82) 55%, rgba(5,7,8,.5) 100%); }
.foc-shade.foot { background: linear-gradient(0deg, rgba(5,7,8,.8) 0%, rgba(5,7,8,.38) 22%, rgba(5,7,8,0) 46%); }

/* entrance: lines of a page rise a little, one after the other */
@keyframes foc-rise { from { opacity: 0; transform: translateY(14u); } to { opacity: 1; transform: none; } }
.foc-screen.is-in .rise { animation: foc-rise .5s var(--ease) both; animation-delay: calc(var(--i, 0) * 45ms + 60ms); }

/* ---------- page header (the top line of a roadbook page) */
.foc-head { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: flex-end; gap: 22u; padding-bottom: 18u; border-bottom: var(--hairline) solid var(--hair); }
.foc-head .foc-emblem { width: 34u; height: 34u; margin-bottom: -4u; }
.foc-head .where { flex: 1; }
.foc-head .foc-label b { color: var(--ink); font-weight: 500; }

/* ---------- prompts */
.foc-prompts { position: absolute; left: 0; bottom: 0; display: flex; gap: 44u; align-items: center; }
.foc-prompts.right { left: auto; right: 0; }
.foc-prompt { display: flex; align-items: center; gap: 13u; font: 500 23u/1 'FOC Cond', sans-serif; letter-spacing: .15em; text-transform: uppercase; color: var(--ink); padding: 10u 0; pointer-events: auto; }
.foc-prompt:hover { color: var(--sig); } .foc-prompt.hold { touch-action: none; user-select: none; -webkit-user-select: none; } .foc-prompt.hold:active { color: var(--sig); transform: scale(1.06); }
.foc-key {
  display: inline-flex; align-items: center; justify-content: center; min-width: 38u; height: 38u; padding: 0 9u;
  border: max(1.5px, 2u) solid var(--ink); border-radius: 7u; font: 600 20u/1 'FOC Cond', sans-serif; letter-spacing: .06em; color: var(--ink);
}
.foc-key.pad { border-radius: 50%; padding: 0; width: 38u; }
.foc-key.pad.wide { border-radius: 10u; width: auto; padding: 0 9u; }
.foc-key .foc-ico { width: 17u; height: 17u; }
.foc-key.drawn .foc-ico { width: 20u; height: 20u; }
.foc-key .foc-ico + .foc-ico { margin-left: 5u; }
.foc.dev-mouse .foc-key, .foc.dev-touch .foc-key { display: none; }
.foc.dev-mouse .foc-prompt, .foc.dev-touch .foc-prompt { border-bottom: var(--hairline) solid var(--hair); padding: 12u 2u; }
.foc.dev-touch .foc-prompt { padding: 18u 6u; font-size: 26u; }
.foc.dev-mouse .foc-prompt.keys, .foc.dev-touch .foc-prompt.keys, .foc.dev-keyboard .foc-prompt.pointer, .foc.dev-gamepad .foc-prompt.pointer { display: none; }

/* ---------- toast */
.foc-toast {
  position: absolute; left: 50%; bottom: calc(var(--pad-y) + 86u); transform: translate(-50%, 12u); opacity: 0;
  font: 500 24u/1 'FOC Cond', sans-serif; letter-spacing: .16em; text-transform: uppercase;
  background: rgba(8,10,11,.82); padding: 15u 26u 14u; border-left: 5u solid var(--sig);
  transition: opacity .3s ease, transform .3s var(--ease); pointer-events: none;
}
.foc-toast.is-in { opacity: 1; transform: translate(-50%, 0); }

/* ---------- the big list (main menu, pause): a roadbook column with the route line down its left edge */
.foc-list { --row: 96u; --mark: 58u; --name: 74u; position: relative; padding-left: 40u; }
.foc-list.small { --row: 78u; --mark: 46u; --name: 58u; }
.foc-list.many { --row: 83u; --mark: 50u; --name: 65u; } .foc-list.most { --row: 75u; --mark: 45u; --name: 59u; }
.foc-list::before { content: ''; position: absolute; left: 3u; top: 6u; bottom: 6u; width: var(--hairline); background: var(--hair); }
.foc-list .mark { position: absolute; left: 0; top: 0; width: 7u; height: var(--mark); background: var(--sig); transition: transform .28s var(--ease); will-change: transform; }
.foc-item { display: flex; align-items: baseline; gap: 26u; height: var(--row); width: 100%; pointer-events: auto; }
.foc-item .idx { font: 500 21u/1 'FOC Cond', sans-serif; letter-spacing: .12em; color: var(--dim); width: 34u; transition: color .2s; }
.foc-item .name { font: 600 var(--name)/var(--row) 'FOC Cond', sans-serif; letter-spacing: .018em; text-transform: uppercase; color: var(--ink); opacity: .5; transition: opacity .2s, transform .28s var(--ease); transform-origin: left center; white-space: nowrap; }
.foc-item.is-focus .name { opacity: 1; transform: translateX(10u); }
.foc-item.is-focus .idx { color: var(--sig); }
.foc-item.asked .name { color: var(--bad); }
.foc-blurb { margin-top: 30u; margin-left: 40u; max-width: 600u; color: var(--dim); min-height: 72u; font-size: 27u; }

/* ---------- form rows (options, random stage, garage) */
.foc-form { position: relative; }
.foc-row {
  position: relative; display: flex; align-items: center; height: 70u; padding: 0 22u 0 26u; width: 100%;
  border-bottom: var(--hairline) solid var(--faint); pointer-events: auto;
}
.foc-row .k { flex: 1; font: 500 31u/1 'FOC Cond', sans-serif; letter-spacing: .09em; text-transform: uppercase; color: var(--dim); white-space: nowrap; transition: color .15s; }
.foc-row .v { display: flex; align-items: center; gap: 16u; font: 600 33u/1 'FOC Cond', sans-serif; letter-spacing: .05em; text-transform: uppercase; white-space: nowrap; }
.foc-row .v .txt { min-width: 200u; text-align: center; }
.foc-row .chev { width: 22u; height: 22u; opacity: 0; color: var(--sig); pointer-events: auto; padding: 0; }
.foc-row .chev .foc-ico { width: 22u; height: 22u; }
.foc-row::before { content: ''; position: absolute; left: 0; top: 14u; bottom: 14u; width: 7u; background: var(--sig); transform: scaleY(0); transition: transform .2s var(--ease); }
.foc-row.is-focus::before { transform: scaleY(1); }
.foc-row.is-focus { background: linear-gradient(90deg, rgba(243,240,232,.1), rgba(243,240,232,.03)); }
.foc-row.is-focus .k { color: var(--ink); }
.foc-row.is-focus .chev { opacity: 1; }
.foc-row.act .k { color: var(--ink); }
.foc-row.gap { margin-top: 26u; border-top: var(--hairline) solid var(--faint); }
.foc-meter { width: 200u; height: 22u; position: relative; }
.foc-meter::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: var(--hairline); background: var(--hair); }
.foc-meter i { position: absolute; left: 0; top: 7u; height: 8u; width: 100%; background: var(--ink); transform-origin: left; transition: transform .15s ease; }
.foc-row.is-focus .foc-meter i { background: var(--sig); }
.foc-row .pct { min-width: 70u; text-align: right; }
.foc-swatches { display: flex; gap: 10u; }
.foc-swatch { width: 40u; height: 40u; border-radius: 50%; border: max(1.5px,2u) solid rgba(243,240,232,.3); position: relative; pointer-events: auto; padding: 0; }
.foc-swatch.on::after { content: ''; position: absolute; inset: -9u; border: max(2px, 3u) solid var(--ink); border-radius: 50%; }
.foc-row.is-focus .foc-swatch.on::after { border-color: var(--sig); }
.foc-swatches.metal { gap: 26u; margin-right: 12u; }
.foc-swatches.metal .foc-swatch { width: 48u; height: 48u; border-color: rgba(0,0,0,.4); }
.foc-row .v .txt.name { min-width: 130u; text-align: right; }
.foc-marks { display: flex; align-items: center; justify-content: center; gap: 20u; min-width: 200u; }
.foc-marks.full { gap: 9u; }
.foc-mark { width: 30u; height: 30u; padding: 0; pointer-events: auto; color: var(--ink); opacity: .4; transition: transform .2s var(--ease), opacity .2s; }
.foc-mark .foc-ico { display: block; width: 100%; height: 100%; }
.foc-mark.gold { color: var(--gold); opacity: .6; }
.foc-mark.on { opacity: 1; transform: scale(1.55); }
.foc-marks.full .foc-mark { width: 25u; height: 25u; }
.foc-marks.crowd { gap: 7u; } .foc-marks.crowd .foc-mark { width: 20u; height: 20u; } /* eight-and-twenty of them still stand in one line, and on a small screen in two */
.foc-input {
  background: none; border: 0; border-bottom: max(2px, 2u) solid var(--sig); outline: none; width: 300u; text-align: center;
  font: 600 33u/1.3 'FOC Cond', sans-serif; letter-spacing: .14em; text-transform: uppercase; pointer-events: auto; user-select: text; -webkit-user-select: text;
  caret-color: var(--sig);
}
.foc-tabs { display: flex; gap: 46u; align-items: center; margin-bottom: 26u; }
.foc-tab { font: 600 40u/1 'FOC Cond', sans-serif; letter-spacing: .06em; text-transform: uppercase; color: var(--ink); opacity: .45; padding: 10u 0 12u; border-bottom: 5u solid transparent; pointer-events: auto; transition: opacity .2s, border-color .2s; }
.foc-tab.on { opacity: 1; border-bottom-color: var(--sig); }
.foc-note { color: var(--dim); font-size: 25u; max-width: 760u; margin-top: 24u; min-height: 68u; }

/* ---------- small screens: tighter margins, the same pieces */
.foc.compact { --pad-x: max(60u, env(safe-area-inset-left), env(safe-area-inset-right)); --pad-y: max(34u, env(safe-area-inset-top), env(safe-area-inset-bottom)); }
.foc.compact .foc-list { --row: 80u; --mark: 50u; --name: 62u; }
.foc.compact .foc-list.small { --row: 64u; --mark: 40u; --name: 48u; }
.foc.compact .foc-list.many { --row: 57u; --mark: 36u; --name: 45u; } .foc.compact .foc-list.most { --row: 51u; --mark: 33u; --name: 42u; }
.foc.compact .foc-marks { gap: 13u; }
.foc.compact .foc-marks.many { flex-wrap: wrap; justify-content: flex-start; width: 352u; gap: 9u 14u; } /* two short lines: one long one would run out of the page */
.foc.compact .foc-marks.many .foc-mark { width: 26u; height: 26u; }
.foc.compact .foc-marks.full { gap: 9u 10u; } .foc.compact .foc-marks.full .foc-mark { width: 22u; height: 22u; }
.foc.compact .foc-marks.crowd { gap: 12u 8u; } .foc.compact .foc-marks.crowd .foc-mark { width: 16u; height: 16u; }
.foc.compact .foc-head { padding-bottom: 12u; }
.foc.compact .foc-head .foc-emblem { width: 28u; height: 28u; }
.foc.compact .foc-tabs { margin-bottom: 12u; gap: 36u; }
.foc.compact .foc-tab { font-size: 34u; padding: 6u 0 8u; }
.foc.compact .foc-prompts { gap: 34u; }
.foc.compact .foc-prompt { font-size: 21u; }

@media (prefers-reduced-motion: reduce) {
  .foc *, .foc *::before, .foc *::after { animation-duration: .01s !important; animation-delay: 0s !important; transition-duration: .01s !important; }
}
`;
