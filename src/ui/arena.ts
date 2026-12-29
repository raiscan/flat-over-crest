import { CAR_SPEC, liveryOf, type CarId, type Livery } from '../contracts.ts';
import { CUPS, ROUND, type Board } from '../game/chain.ts';
import { bodyFor, rack, team } from '../gfx/monsters/rack.ts';
import { BULLS } from '../game/bull.ts';
import { DODGERS, SECONDS, TARGETS, type Survive } from '../game/survive.ts';
import { POINTS, SURVIVE } from '../shared/arena-set.ts';
import { BULLRING } from '../shared/bullring.ts';
import { MONSTERS, monster, monsterFrame } from '../shared/monsters.ts';
import { Prompts, cycle, pageHead, type Ctx, type Screen } from './core.ts';
import { css } from './css.ts';
import { h, s, setText, svg, toggle } from './dom.ts';
import { icon, trophy } from './glyphs.ts';
import { rose } from './roses.ts';
import type { NavInput, ResultsData } from './types.ts';

const points = (n: number) => n.toLocaleString('en-GB');
const GAMES = [POINTS, BULLRING, SURVIVE], TITLES = ['For points', 'Just drive', 'Dodge'];

function truck() {
  return svg('0 0 88 70', 'ring-truck',
    s('path', { fill: 'currentColor', 'fill-rule': 'evenodd', d: 'M12 28V15l7-10h28l11 13 15 3 5 9-6 2H16zM25 10l-4 9h12v-9zm13 0v9h13l-7-9zM25 31h38v12H25z' }),
    ...[22, 66].map(cx => s('circle', { cx, cy: 49, r: 13.8, fill: 'none', stroke: 'currentColor', 'stroke-width': 11 })));
}
function cups(n: number, goals = false, targets: readonly number[] = CUPS) {
  return targets.map((goal, i) => h('span', i < n ? 'won' : '', trophy(i < n ? (i + 1) as 1 | 2 | 3 : 0), goals && String(goal)));
}

/** One door on the shelf. Try any body on a truck here without touching the car left in the garage. */
export class RingDoor implements Screen {
  readonly el: HTMLElement;
  private prompts: Prompts;
  private game = POINTS;
  private small: CarId[] = [];
  private get list() { return this.game === POINTS ? this.trucks : this.game === SURVIVE ? this.small : this.cars; }
  private car: CarId = 'pogo';
  private look!: Livery;
  private line = h('b');
  private coat = h('b');
  private coatRow: HTMLElement;
  private modes: HTMLButtonElement[];
  private cars: CarId[] = [];
  private trucks: CarId[] = [];
  private best = h('div', 'foc-label sig ring-best');
  private tip = h('div', 'ring-tip');
  constructor(private ctx: Ctx, private close: () => void) {
    this.prompts = new Prompts(ctx);
    const change = (key: NavInput, dir: 'left' | 'right') => {
      const arrow = h('button', 'ring-arrow', icon(dir)); arrow.type = 'button';
      arrow.setAttribute('aria-label', (dir === 'left' ? 'Previous' : 'Next') + (key.startsWith('tab') ? ' body' : ' car'));
      arrow.addEventListener('click', () => ctx.press(key)); return arrow;
    };
    this.modes = TITLES.map((name, i) => {
      const b = h('button', '', i === 2 ? truck() : i ? icon('play') : rose(), name);
      b.type = 'button'; b.addEventListener('click', () => {
        if (GAMES[i] !== this.game) ctx.press(GAMES[(i + 2) % 3] === this.game ? 'down' : 'up');
      });
      return b;
    });
    this.coatRow = h('div', 'ring-pick', change('tabL', 'left'), this.coat, change('tabR', 'right'));
    const go = h('button', 'foc-take', 'Go!', icon('right')); go.type = 'button'; go.addEventListener('click', () => ctx.press('ok'));
    this.el = h('div', 'foc-safe foc-ring-pick', pageHead('The shed / ' + BULLRING.name, this.best),
      h('div', 'ring-panel rise', h('div', 'ring-modes', ...this.modes), this.tip,
        h('div', 'ring-pick', change('left', 'left'), this.line, change('right', 'right')), this.coatRow,
        h('div', 'ring-go', go)), this.prompts.el);
  }

  open(car?: CarId) {
    const others = this.ctx.cars().filter(id => !monsterFrame(id));
    this.trucks = [...MONSTERS];
    if (this.ctx.host.purse.owns('car:moonster')) this.trucks.push('moonster');
    this.cars = [...this.trucks, ...others];
    this.small = others.filter(id => DODGERS.includes(id));
    if (!this.small.length) this.small.push('fubuki');
    if (car && monsterFrame(car) && this.trucks.includes(car) && this.game !== SURVIVE) this.car = car;
    this.choose();
    this.show(car ? undefined : this.look?.body);
  }
  private choose() {
    if (this.list.includes(this.car)) return;
    const car = this.ctx.settings().car;
    this.car = this.game === SURVIVE ? this.small.includes(car) ? car : this.small[0] : 'pogo';
  }
  private show(body?: string) {
    const id = this.car, s = this.ctx.settings();
    this.look = liveryOf(s, id);
    if (monster(id)) {
      body ??= this.look.body;
      if (body === 'matador' && !this.trucks.includes('moonster')) body = 'pickup';
      if (body && body !== this.look.body) Object.assign(this.look, team(id, body), { body });
      this.coat.textContent = bodyFor(id, this.look.body)!.name;
    }
    this.coatRow.hidden = !monster(id);
    this.line.textContent = CAR_SPEC[id].name;
    this.modes.forEach((b, i) => { toggle(b, 'is-focus', this.game === GAMES[i]); b.setAttribute('aria-pressed', String(this.game === GAMES[i])); });
    const n = this.ctx.host.ringBest?.() ?? 0;
    this.best.textContent = this.game === POINTS && n ? 'Best   ' + points(n) : '';
    if (this.game === SURVIVE) {
      const best = this.ctx.host.dodgeBest?.();
      if (best && (best.trucks || best.roses)) this.best.replaceChildren('Best', truck(), String(best.trucks), rose(), String(best.roses));
      this.tip.replaceChildren(h('div', '', SECONDS + ' seconds', h('small', '', 'Stay clear of the tyres.')), h('div', 'ring-cups', ...cups(3, true, TARGETS)));
    } else if (this.game === POINTS) this.tip.replaceChildren(h('div', '', ROUND + ' seconds', h('small', '', 'Jump, slide and knock things over.')), h('div', 'ring-cups', ...cups(3, true)));
    else this.tip.replaceChildren(h('div', '', 'No clock', h('small', '', 'Try any car. All the time you like.')));
    this.ctx.host.machine?.(id, false, this.look);
    this.refresh();
  }
  refresh() {
    this.prompts.set([{ nav: 'up', label: 'Game' }, { nav: 'left', label: this.game === POINTS ? 'Truck' : 'Car' },
      ...(monster(this.car) ? [{ nav: 'tabR' as const, label: 'Body' }] : []), { nav: 'ok', label: 'Go!' }, { nav: 'back', label: 'Back' }]);
  }
  says() { return [TITLES[GAMES.indexOf(this.game)], CAR_SPEC[this.car].name, 'Drive it!']; }
  nav(input: NavInput) {
    const { host } = this.ctx;
    if (input === 'back') { host.sound('back'); this.close(); return; }
    if (input === 'ok' || input === 'start') {
      host.sound('select'); host.startStage(this.game, { ghost: false, arena: this.car, arenaLook: this.look }); return;
    }
    let body: string | undefined;
    if (input === 'up' || input === 'down') {
      this.game = cycle(GAMES, this.game, input === 'up' ? -1 : 1);
      const before = this.car; this.choose(); if (before === this.car) body = this.look.body;
    } else if (input === 'left' || input === 'right') {
      this.car = cycle(this.list, this.car, input === 'left' ? -1 : 1);
    } else if (monster(this.car)) {
      const list = rack(this.car).filter(b => b.id !== 'matador' || this.trucks.includes('moonster'));
      body = cycle(list, bodyFor(this.car, this.look.body)!, input === 'tabL' ? -1 : 1).id;
    } else return;
    host.sound('move'); this.show(body);
  }
}


/** The rings and the bar are painted only when their length changes by a pixel. */
class Clock {
  private clock = h('b');
  private stroke = s('circle', { cx: 50, cy: 50, r: 44, pathLength: 360, fill: 'none', 'stroke-linecap': 'round', stroke: 'currentColor', 'stroke-width': 8, 'stroke-dasharray': 360 });
  readonly el = h('div', 'ring-time', svg('0 0 100 100', '', s('circle', { cx: 50, cy: 50, r: 44, stroke: '#ffffff33', 'stroke-width': 8, fill: 'none' }), this.stroke), this.clock);
  private time = -1;
  frame(seconds: number, round: number) {
    const time = Math.ceil(360 * seconds / round);
    if (this.time !== time) {
      this.time = time;
      this.stroke.setAttribute('stroke-dashoffset', String(360 - time));
      setText(this.clock, time ? String(Math.ceil(seconds)) : round === ROUND ? '+' : '0');
      toggle(this.el, 'soon', !!time && seconds <= 10);
      toggle(this.el, 'extra', !time);
    }
  }
}

export class RingHUD {
  private count = h('b');
  private small = h('small');
  private club = h('div', 'ring-cups');
  private timer = new Clock();
  private bar = h('div', '');
  private link = h('b');
  private gain = h('small');
  private chain = h('div', 'ring-chain', this.gain, this.link, h('div', 'ring-track', this.bar));
  readonly el = h('div', 'ring-hud', h('div', 'ring-roses', h('span', '', rose(), this.count), this.small), this.timer.el, this.club, this.chain);
  private last = -1; private lit = -1; private left = -1; private links = -1; private gainWas = -1;
  constructor() { this.el.hidden = true; }
  frame(b: Board) {
    if (this.last !== b.score) {
      this.last = b.score; setText(this.small, points(b.score)); setText(this.count, String(b.roses));
    }
    if (this.lit !== b.cups) { this.lit = b.cups; this.club.replaceChildren(...cups(b.cups)); }
    this.timer.frame(b.seconds, ROUND);
    if (b.chain !== this.links) {
      this.links = b.chain; this.chain.hidden = !b.chain; setText(this.link, '×' + b.chain);
    }
    if (!b.chain) return;
    if (b.gain !== this.gainWas) { this.gainWas = b.gain; setText(this.gain, b.gain ? '+' + points(b.gain) : ''); }
    const left = Math.ceil(500 * b.bar);
    if (this.left !== left) { this.left = left; this.bar.style.transform = 'scaleX(' + left / 500 + ')'; }
    toggle(this.chain, 'held', b.held);
    toggle(this.chain, 'low', !b.held && b.bar < .25);
  }
}

export class DodgeHUD {
  private timer = new Clock();
  private count = h('b');
  private rim: number[][] = [[], [], [], []];
  private signs = BULLS.map(b => {
    const top = h('span', '', truck());
    const head = svg('0 0 52 52', 'dodge-pointer', s('path', { d: 'M6 22 26 4l20 18-20-7z', fill: 'currentColor', stroke: '#16151b', 'stroke-width': 4, 'stroke-linejoin': 'round' }));
    const marker = h('div', 'dodge-arrow', head, truck());
    top.style.color = marker.style.color = b.livery.primary;
    return { top, marker, head, x: 0, y: 0 };
  });
  readonly el = h('div', 'ring-hud dodge-hud', h('div', 'dodge-trucks', ...this.signs.map(s => s.top)), this.timer.el,
    h('div', 'ring-roses', h('span', '', rose(), this.count)), h('div', 'dodge-directions', ...this.signs.map(s => s.marker)));
  constructor() { this.el.hidden = true; }
  /** Keep the order around each edge. Leave room for the next arrow even if all five are in line. */
  private space(game: Survive, touch: boolean) {
    for (const edge of this.rim) edge.length = 0;
    for (let i = 0; i < game.arrows.length; i++) {
      const a = game.arrows[i], sign = this.signs[i];
      sign.x = a.x; sign.y = a.y;
      if (!a.show || !a.edge) continue;
      const side = Math.abs(a.x) > .999, edge = this.rim[side ? a.x < 0 ? 0 : 1 : a.y < 0 ? 2 : 3];
      const axis = side ? 'y' : 'x';
      let j = edge.length;
      while (j && this.signs[edge[j - 1]][axis] > sign[axis]) { edge[j] = edge[j - 1]; j--; }
      edge[j] = i;
    }
    for (let k = 0; k < this.rim.length; k++) {
      const edge = this.rim[k], side = k < 2, axis = side ? 'y' : 'x', bottom = touch && k === 3;
      const gap = side ? .29 : .16;
      const high = side ? (touch ? .64 : .88) : bottom ? .70 : touch ? .32 : .82;
      let low = side ? -.6 : bottom ? -.70 : -.82;
      for (let i = 0; i < edge.length; i++) {
        const sign = this.signs[edge[i]];
        sign[axis] = Math.max(low, Math.min(high - gap * (edge.length - 1 - i), sign[axis]));
        low = sign[axis] + gap;
        if (k === 2) sign.y = -.52; // below the clock
      }
    }
  }
  frame(game: Survive, touch: boolean) {
    this.space(game, touch);
    this.timer.frame(game.seconds, SECONDS);
    setText(this.count, String(game.roses));
    for (let i = 0; i < this.signs.length; i++) {
      const sign = this.signs[i], { top, marker, head } = sign, b = game.bulls[i], a = game.arrows[i];
      top.hidden = !b; marker.hidden = !b || !a.show || game.squashed;
      if (!b) continue;
      toggle(top, 'busy', b.busy);
      if (marker.hidden) continue;
      toggle(marker, 'edge', a.edge); toggle(marker, 'quiet', !b.busy);
      const { x, y } = sign;
      marker.style.left = (50 + x * (a.edge ? (touch ? 48.4 : 47) : 53)) + '%'; marker.style.top = (50 + y * (a.edge ? 46 : 54)) + '%';
      marker.style.transform = 'translate(-50%,-50%) scale(' + (b.busy ? 1 + b.stamp * .45 : .72) + ')';
      head.style.transform = 'rotate(' + a.angle + 'rad)';
    }
  }
}

export function dodgeResult(d: Pick<ResultsData, 'time' | 'dodge' | 'record'>) {
  const { won, count, roses, best, flowers } = d.dodge!;
  return h('div', 'ring-result dodge-result rise',
    h('div', 'dodge-line', ...BULLS.slice(0, count).map(b => { const t = truck(); t.style.color = b.livery.primary; return t; })),
    h('b', '', won ? 'Made it!' : 'Squashed!'),
    h('div', 'ring-cups', ...cups(TARGETS.filter(n => n <= best).length, true, TARGETS)),
    h('div', 'ring-totals',
      h('span', '', 'Time', h('b', '', (won ? String(SECONDS) : d.time.toFixed(1)) + ' s')),
      h('span', '', 'Roses', h('b', '', rose(), String(roses))),
      h('span', d.record ? 'high' : '', d.record ? 'New best!' : 'Best', h('b', '', truck(), String(best), rose(), String(flowers)))));
}

export function ringResult(d: Pick<ResultsData, 'record' | 'ring'>) {
  const { roses, score, cups: won, highest, best } = d.ring!;
  return h('div', 'ring-result rise', h('div', 'ring-roses', rose(), h('b', '', String(roses))),
    h('div', 'ring-cups', ...cups(won, true)),
    h('div', 'ring-totals', h('span', '', 'Points', h('b', '', points(score))), h('span', '', 'Chain', h('b', '', '×' + highest)),
      h('span', d.record ? 'high' : '', d.record ? 'New best!' : 'Best', h('b', '', points(best)))));
}

export const ARENA_CSS = css`
.foc-shed.choosing-ring > .foc-safe:not(.foc-ring-pick), .foc-shed:not(.choosing-ring) > .foc-ring-pick, .foc-ring-pick .ring-pick[hidden] { display: none; }
.foc-ring-pick .ring-panel { position: absolute; left: 0; top: 133u; width: 642u; font: 700 51u/1 'FOC Cond', sans-serif; }
.foc-ring-pick .ring-modes, .foc-ring-pick .ring-pick { display: flex; gap: 9u; align-items: center; }
.foc-ring-pick .ring-modes button, .foc-ring-pick .ring-pick { background: #0d1012e8; border-radius: 10u; min-height: 96u; }
.foc-ring-pick .ring-modes button { display: flex; align-items: center; justify-content: center; gap: 8u; font: inherit; text-transform: uppercase; font-size: 35u; flex: auto; white-space: nowrap; }
.foc-ring-pick .ring-modes .is-focus { background: var(--sig); color: var(--night); }
.foc-ring-pick .ring-modes .ring-truck { width: 44u; }
.foc-ring-pick .ring-best { display: flex; align-items: center; gap: 14u; }
.foc-ring-pick .ring-best svg { width: 1.5em; }
.foc-ring-pick .ring-modes .foc-rose { width: 59u; transform: rotate(-53deg); margin-left: -16u; }
.foc-ring-pick .foc-ico { width: 38u; height: 38u; }
.foc-ring-pick .ring-tip { display: flex; align-items: center; justify-content: space-between; gap: 20u; min-height: 166u; padding: 23u 22u; font-size: 45u; text-shadow: 0 3u 6u #000; }
.foc-ring-pick .ring-tip small { display: block; margin-top: 12u; font-size: 30u; font-weight: 500; line-height: 1.13; }
.foc-ring-pick .ring-pick { margin-top: 12u; justify-content: space-between; text-transform: uppercase; text-align: center; }
.foc-ring-pick .ring-arrow { height: 96u; width: 94u; display: grid; place-items: center; color: var(--sig); }
.foc-ring-pick .ring-arrow:hover { color: var(--ink); }
.foc-ring-pick .ring-go { margin-top: 36u; display: flex; }
.foc-ring-pick .foc-take { min-width: 236u; justify-content: space-between; font-size: 54u; }
.foc .ring-cups { display: flex; align-items: center; gap: 12u; }
.foc .ring-cups span { display: grid; place-items: center; gap: 6u; font: 600 32u/1 'FOC Cond', sans-serif; }
.foc .ring-cups .foc-cup { display: block; width: 68u; height: 68u; }
.foc .ring-roses { display: flex; align-items: center; font: 700 110u/.95 'FOC Cond', sans-serif; }
.foc .ring-roses .foc-rose { width: .93em; height: .38em; transform: rotate(-78deg); }
.foc-hud.for-points :is(.foc-dash,.foc-signals,.foc-field,.foc-msg,.foc-hint,.foc-fan) { display: none; }
.foc-hud.for-points .foc-trick-seat { bottom: 214u; }
.ring-hud, .ring-hud > div { position: absolute; }
.ring-hud { inset: 0; font: 700 100u/1 'FOC Cond', sans-serif; color: #fff8e9; font-variant-numeric: tabular-nums; }
.ring-hud .ring-cups, .ring-hud .ring-roses span, .ring-hud .ring-time { background: #0d1119ae; box-shadow: 0 3u 8u #10080023; border-radius: 16u; }
.ring-hud .ring-roses { left: 0; top: 0; flex-direction: column; align-items: start; }
.ring-hud .ring-roses span { display: flex; align-items: center; gap: 0; padding: 14u 25u 16u 0; }
.ring-hud .ring-roses small { font: 700 42u/1 'FOC Cond', sans-serif; margin: 6u 4u; text-shadow: 0 3u 5u #140c08; }
.ring-hud .ring-cups { top: 0; right: 0; padding: 17u 22u; gap: 22u; }
.ring-hud .ring-time { top: 0; left: 50%; transform: translateX(-50%); width: 176u; height: 176u; display: grid; place-items: center; border-radius: 50%; font-size: 88u; }
.ring-hud .ring-time svg { position: absolute; inset: 0; width: 100%; height: 100%; color: var(--sig); transform: rotate(-90deg); }
.ring-hud .ring-time.soon svg, .ring-hud .ring-chain.low { color: #ff754d; }
.ring-hud .ring-time.extra { background: var(--sig); color: var(--night); }
.ring-hud .ring-chain { right: 0; bottom: 10u; width: 500u; text-align: right; color: var(--sig); text-shadow: 0 3u 6u #241006cf; }
.ring-hud .ring-chain b { font-size: 136u; line-height: .93; }
.ring-hud .ring-chain small { margin-right: 25u; font-size: 54u; vertical-align: 18u; color: var(--ink); }
.ring-hud .ring-track { height: 20u; margin-top: 11u; background: #1b1309a3; border-radius: 20u; }
.ring-hud .ring-track div { background: currentColor; height: 100%; border-radius: inherit; transform-origin: right; }
.ring-hud .held .ring-track div { box-shadow: 0 0 14u #fffbdc; background: repeating-linear-gradient(-60deg, #ffca37 0 24u, #ffe599 24u 36u); }
.ring-result { position: absolute; top: 115u; left: 0; display: grid; gap: 36u; text-shadow: 0 3u 5u #160f0866; }
.foc .ring-result .ring-roses { font-size: 260u; }
.foc .ring-result .ring-cups { gap: 48u; }
.foc .ring-result .ring-cups .foc-cup { width: 130u; height: 130u; }
.ring-result .ring-totals { display: flex; gap: 54u; font: 600 32u/1.1 'FOC Cond', sans-serif; text-transform: uppercase; }
.ring-result .ring-totals b { display: block; font-size: 73u; }
.ring-result .high { color: var(--sig); }
.dodge-hud .dodge-trucks { display: flex; gap: 12u; background: #0d1119ae; padding: 21u; border-radius: 16u; }
.dodge-trucks span { align-items: center; }
.dodge-trucks .ring-truck { width: 84u; display: block; opacity: .73; }
.dodge-trucks .busy .ring-truck { opacity: 1; filter: drop-shadow(0 0 9u currentColor); }
.dodge-hud .ring-roses { left: auto; right: 0; font-size: 84u; }
.dodge-hud .dodge-directions { inset: 0; pointer-events: none; }
.dodge-arrow { position: absolute; width: 83u; height: 83u; display: grid; place-items: center; }
.dodge-arrow.edge { background: #14141bd4; border-radius: 50%; }
.dodge-arrow svg { position: absolute; }
.dodge-arrow .dodge-pointer { width: 100%; }
.dodge-arrow .ring-truck { width: 52%; display: none; }
.dodge-arrow.edge .ring-truck { display: block; }
.dodge-arrow.edge .dodge-pointer { width: 144%; }
.dodge-arrow.quiet { opacity: .84; }
.dodge-hud [hidden] { display: none; }
.dodge-result { gap: 23u; }
.dodge-result > b { font: 700 132u/.93 'FOC Cond', sans-serif; text-transform: uppercase; }
.dodge-result .dodge-line { display: flex; gap: 25u; }
.dodge-result .dodge-line .ring-truck { width: 110u; filter: drop-shadow(0 5u 5u #180f07c0); }
.dodge-result .ring-totals b { display: flex; align-items: center; }
.dodge-result .ring-totals svg { width: 1.1em; margin-right: .13em; }
.dodge-result .ring-totals .foc-rose { transform: rotate(-64deg); }
.foc.compact .ring-panel { top: 70u; transform-origin: top left; scale: .72; }
.foc.compact .ring-result { top: 64u; transform-origin: top left; scale: .62; }
.foc.compact .ring-hud > div { scale: .73; }
.foc.compact .ring-hud .ring-roses { transform-origin: top left; }
.foc.compact .ring-hud .ring-time { transform-origin: top left; }
.foc.compact .dodge-hud .dodge-trucks { transform-origin: top left; }
.foc.compact .dodge-hud .dodge-directions { scale: 1; }
.foc.compact .dodge-hud .dodge-arrow, .foc.touching .dodge-hud .dodge-arrow { width: 60u; height: 60u; }
.foc.compact .dodge-hud .ring-roses { transform-origin: top right; }
.foc.compact .ring-hud .ring-cups { transform-origin: top right; }
.foc.compact .ring-hud .ring-chain { transform-origin: bottom right; }
.foc.compact .foc-hud.for-points .foc-trick-seat { bottom: 155u; }
.foc.touching .ring-hud .ring-chain { top: 0; bottom: auto; right: 338u; transform-origin: top right; scale: .67; }
.foc.compact.touching .ring-hud .ring-chain { right: 242u; scale: .56; }
.foc.compact .foc-ring-pick .ring-go { margin-top: 13u; }
.foc.compact .foc-ring-pick .foc-take { min-height: 80u; font-size: 45u; padding: 12u 23u; }
`;
