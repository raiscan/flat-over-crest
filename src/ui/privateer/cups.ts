/** The first shelf belongs to the classes and the circuits. The other two belong to the local clubs. */
import { AHEAD, richer } from '../../shared/privateer/calendar.ts';
import { CLASSES, CUPS, POINTS, SILVER, levelFor, nextRound, standings, type Cup } from '../../shared/privateer/events.ts';
import type { PromptDef } from '../core.ts';
import { css } from '../css.ts';
import { h, s, svg, toggle, type Child } from '../dom.ts';
import { trophy } from '../glyphs.ts';
import { PLACE_NAME } from '../format.ts';
import type { NavInput } from '../types.ts';
import { READ, finished, leaf, long, placeWord, pounds, say, star, type Page, type Shell } from './kit.ts';
import { programme } from './programme.ts';

/** A silhouette in metal and the lines cut into it. */
const PLATES: Record<Cup, [string, string]> = {
  glen: ['M7 49Q19 32 38 31L35 20L54 30Q64 30 74 38L92 25L88 46L94 61L74 53Q55 66 42 62L33 70V60Q16 57 7 49Z', 'M26 34Q36 46 26 57M19 44H21M39 45L49 41L43 51M58 40H60M65 45H67M56 50H58'],
  jarvi: ['M20 71L13 65Q14 47 37 38L68 11L64 7L72 2L84 16L78 22L73 17L44 46Q38 67 20 71Z', 'M22 60L39 43M64 15L69 21'],
  fjell: ['M33 66L28 54Q18 33 24 17Q30 3 46 7Q61 9 61 31Q72 16 79 26Q87 34 69 52L62 60L61 68Z', 'M30 56L62 55M44 24V46M34 30L54 40M34 40L54 30M60 31L58 39'],
  col: ['M18 69L27 25C32 1 68 1 73 25L82 69H67L60 29C58 17 42 17 40 29L33 69Z', 'M26 61L30 39M31 34Q33 13 50 13Q68 13 69 34M70 39L74 61'],
  terra: ['M19 69V19H44V8H35V3H65V8H56V19H81V69ZM29 60H71V28H55V39H65V45H35V39H45V28H29Z', 'M26 47H74M34 48V60M42 48V60M50 48V60M58 48V60M66 48V60'],
  noel: ['M41 62H16Q28 52 28 36Q28 17 45 14C39 2 61 2 55 14Q72 17 72 36Q72 52 84 62H59Q55 75 41 62Z', 'M25 54H75M37 40Q37 27 43 24M41 62H59'],
  sakura: ['M13 40H87Q83 61 62 64V70H38V64Q16 58 13 40ZM17 34Q23 21 43 19Q38 6 50 6Q62 6 57 19Q79 22 83 34Z', 'M27 46Q33 57 43 57M59 47L57 51L62 55L67 50L64 47ZM48 18H55'],
  savanna: ['M26 66V51L7 30L3 33L1 18L17 22L13 26L26 33V24H33Q42 1 58 24H72V66Z', 'M73 29C101 10 103 61 73 55M33 32H65M35 40V58'],
  coast: ['M29 56L23 26L39 17C28 -1 72 -1 61 17L77 26L71 56L81 69H19ZM32 30L37 54H63L68 30Z', 'M50 29V52M35 42H65M20 26H80M29 58H71'],
  lava: ['M20 64Q13 60 18 43L3 27H16L27 34L39 28L43 21H57L61 28Q71 29 76 39Q94 71 68 70H31Z', 'M26 35C12 0 85 -9 73 35M25 38H74M30 48L28 56M42 26H58'],
  outback: ['M35 5H65V14L55 25V43H72Q73 65 50 72Q27 65 28 43H45V25L35 14ZM43 10V13L50 19L57 13V10Z', 'M50 46V58M36 48L41 58'],
  island: ['M7 46H92L77 66H22ZM19 39V25H33V14H42V23H53V10H62V23H80V39Z', 'M26 32H32M39 32H45M52 32H58M65 32H71M21 54H79'],
  cross: ['M50 4A33 33 0 1 0 50 70A33 33 0 1 0 50 4ZM50 21A16 16 0 1 1 50 53A16 16 0 1 1 50 21Z', 'M38 6L45 14M56 5L62 14M72 13L74 24M82 31L76 38M80 50L69 53M67 65L56 61M49 70L41 61M30 63L29 51M19 48L24 39M19 27L29 24'],
};
function silver(id: Cup, won: boolean) {
  const [d, lines] = PLATES[id], fill = won ? 'url(#brass-' + id + ')' : '#352b25', shade = won ? '#885021' : 'currentColor';
  return svg('0 -4 100 104', 'foc-cup',
    won && s('defs', {}, s('linearGradient', { id: 'brass-' + id, x2: '94%', y2: '35%' }, ...['#ae743a', '#ffdb75', '#fff7cd', '#da8d31', '#ffc759'].map((c, i) => s('stop', { offset: i / 4, 'stop-color': c })))),
    s('g', { 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', stroke: won ? '#ffdc87' : 'currentColor' },
      s('path', { d: 'M44 61H56L59 77H41Z M23 78H77V94H23Z', fill: won ? '#552e17' : 'none', stroke: shade }),
      s('path', { d, fill, 'fill-rule': 'evenodd' }), s('path', { d: lines, fill: 'none', stroke: shade }),
      s('path', { d: 'M35 86H65', stroke: won ? '#f1c274' : 'currentColor' })));
}

const small = [ ...CUPS.filter(c => c === 'cross'), ...CUPS.filter(c => c !== 'cross') ];
const columns = 6, count = CLASSES.length + small.length;
export class CabinetPage implements Page {
  private shelves = h('div', 'pv-wood'); private sheet = h('div', 'pv-body');
  private album = h('button', 'pv-book', 'Album and accounts'); private action = h('button', 'pv-press');
  readonly el = h('div', 'pv-page pv-cabinet', this.shelves, this.album, h('div', 'pv-card', this.sheet, this.action));
  private at = 0; private tiles: HTMLButtonElement[] = []; private act?: () => void;
  deep = false;
  constructor(private sh: Shell) {
    this.album.type = this.action.type = 'button';
    this.album.addEventListener('click', () => this.openBook());
    this.action.addEventListener('click', () => this.accept());
  }
  private openBook() { this.sh.ctx.host.sound('select'); this.sh.go('shelf'); }
  private accept() { if (this.act) { this.sh.ctx.host.sound('select'); this.act(); } }
  enter(row?: string) {
    const { book } = this.sh;
    this.deep = false;
    const tile = (name: string, figure: SVGSVGElement, held: boolean, note?: Child) => h('button', 'pv-silver' + (held ? ' won' : ''), figure, h('b', '', name), h('small', '', note || '·'));
    this.tiles = [...CLASSES.map(c => {
      const best = book.best[c.id] ?? 9;
      return tile(levelFor(c).rally.name, trophy(best < 4 ? 4 - best as 1 | 2 | 3 : 0), best < 4, book.honoured(c) ? star() : best < 9 ? placeWord(best) : '');
    }), ...small.map(id => {
      const s = book.cabinet[id], won = !!s?.won;
      return tile(id === 'cross' ? 'Rallycross' : PLACE_NAME[id], silver(id, won), won, won ? 'Won' : s?.best ? placeWord(s.best) : s?.rounds.length ? s.rounds.length + ' of 3' : '');
    })];
    this.tiles.forEach((b, i) => { b.type = 'button'; b.addEventListener('click', () => { this.sh.ctx.host.sound('move'); this.focus(i); }); });
    this.shelves.replaceChildren(...this.tiles);
    this.focus(row && small.some(c => c === row) ? CLASSES.length + small.findIndex(c => c === row) : this.at);
  }
  private focus(i: number, deep = false) {
    this.at = i; this.deep = deep;
    this.tiles.forEach((el, n) => toggle(el, 'is-focus', i === n));
    toggle(this.album, 'is-focus', i === count); toggle(this.action, 'is-focus', deep);
    if (!deep) { this.sheet.scrollTop = 0; this.detail(); }
    this.sh.changed();
  }
  private detail() {
    const { at, sh, sh: { book } } = this, cls = CLASSES[at];
    let head: string, sub: string, line: string, action: string, body: HTMLElement[] = [];
    if (at === count) {
      head = 'The album'; sub = 'Cars and accounts'; line = 'A photograph of every car you have owned, and a careful record of what happened to the money.';
      this.act = () => this.openBook(); action = 'Open the book';
    } else if (cls) {
      const best = book.best[cls.id], { rally } = levelFor(cls), open = at < book.open, when = open ? book.due(cls) : 0;
      const w = book.weekend(when), ask = open && !w.rallies.includes(cls);
      head = rally.name; sub = cls.name + ' class'; line = cls.line;
      body = [say(best ? 'Best finish ' + placeWord(best) : 'Still to be won'), say(open ? `Week ${book.week + when} · ${pounds(cls.entry)} in, ${pounds(w.clash && w.cross?.cls === cls ? richer(cls.prizes)[0]! : cls.prizes[0]!)} first` : 'After ' + finished(CLASSES[at - 1]!)), say(rally.roads.map(r => r.name).join(' · '), 'dim')];
      if (ask) body.push(say('Takes the place of the ' + levelFor(w.rallies[0]!).rally.name + ' that weekend.'));
      action = ask ? book.event ? 'Finish the event first' : 'Put it on the calendar' : open ? 'See the entry' : 'See the licences';
      this.act = ask && book.event ? undefined : () => { if (ask) book.askFor(cls); if (open) sh.go('calendar', when + '/' + rally.id); else sh.go('events'); };
    } else {
      const id = small[at - CLASSES.length]!, season = book.cabinet[id], round = nextRound(season) + 1, board = standings(id, season);
      head = SILVER[id][0]; sub = (id === 'cross' ? 'Rallycross' : PLACE_NAME[id]) + (season?.won ? ' · Won ' + season.won : season?.best ? ' · Best ' + placeWord(season.best) : ''); line = SILVER[id][2];
      if (id === 'cross') {
        let day = 0; while (day + 1 < AHEAD && !book.weekend(day).cross) day++;
        const { cross, clash } = book.weekend(day);
        body.push(say('Three finals, on any of the six circuits. Every final counts.'));
        if (cross) body.push(say(`Round ${round} · Week ${book.week + day} · ${cross.road.name}`), say(`${cross.cls.name} · ${pounds(cross.entry)} in, ${pounds((clash ? richer(cross.prizes) : cross.prizes)[0]!)} first`), programme(book, cross.cls, book.week + day));
        action = 'See the meeting'; this.act = () => sh.go('calendar', day + '/cross');
      } else {
        const road = book.course(id), w = book.sprint;
        body.push(say('Finish three sprints here, in any weeks. The local to beat is ' + SILVER[id][1] + '.'),
          say(`Round ${round} · ${road.name} · ${w.cls.name}${w.only ? ' · ' + w.only.name : ''}`),
          say(`${pounds(w.entry)} in, ${pounds(w.prizes[0]!)} first. Takes the place of this week’s sprint.`));
        action = book.event ? 'Finish the event first' : book.club === id ? 'See the entry' : 'Hold the sprint here';
        this.act = book.event ? undefined : () => { book.invite(id); sh.go('calendar', 'sprint'); };
      }
      body.push(say(`Points   ${POINTS.slice(0, id === 'cross' ? 5 : 8).join(' · ')}. Latest finish breaks a tie.`, 'dim'));
      if (board.length) body.push(h('div', 'pv-table', h('b', '', season!.rounds.length === 3 ? 'Last season' : 'Standings'), ...board.map((r, n) => h('div', r.who < 0 ? 'own' : '', h('span', '', n + 1 + '   ' + r.name), h('b', '', String(r.points))))));
    }
    this.sheet.replaceChildren(h('small', '', sub), h('h2', '', head), h('em', '', line), ...body);
    this.action.textContent = action; toggle(this.action, 'off', !this.act);
  }
  nav(input: NavInput) {
    const i = this.at;
    if (this.deep) {
      if (input === 'up' || input === 'down') leaf(this.sheet, input === 'up' ? -1 : 1);
      else if (input === 'ok') this.accept();
      else if (input === 'back' || input === 'left') this.focus(i);
      else return false;
    } else if (input === 'ok') {
      if (i === count) this.openBook();
      else if (long(this.sheet)) this.focus(i, true);
      else this.accept();
    } else if (input === 'left' || input === 'right' || input === 'up' || input === 'down') {
      const next = i === count ? input === 'up' ? count - 1 : 0 : input === 'left' ? i ? i - 1 : count - 1 : input === 'right' ? (i + 1) % count : input === 'up' ? i < columns ? count : i - columns : Math.min(count, i + columns);
      this.sh.ctx.host.sound('move'); this.focus(next);
    } else return false;
    return true;
  }
  prompts(): PromptDef[] {
    return this.deep ? [READ, { nav: 'ok', label: 'Go', only: 'keys' }, { nav: 'back', label: 'Cups' }] : [{ nav: 'left', label: 'Choose' }, { nav: 'ok', label: long(this.sheet) ? 'Read on' : 'Go', only: 'keys' }];
  }
}

export const CABINET_CSS = css`
.foc-priv.foc-screen[data-tab=cups] > .foc-shade { background: radial-gradient(ellipse at 37% 48%,#47251688,#140f0aee); }
.pv-cabinet { --right: 560u; --gap: 48u; --sill: 16u; }
.pv-wood { position: absolute; inset: 0 calc(var(--right) + var(--gap)) 82u 0; display: grid; grid-template-columns: repeat(6,1fr); grid-template-rows: repeat(3,1fr); border: 12u solid #59301d; border-radius: 5u; background: repeating-linear-gradient(86deg,#fff0d004,#fff0d000 3u,#26180916 7u,#fff0d00b 10u),linear-gradient(90deg,#251913,#533523 33%,#382218 86%,#271910); box-shadow: inset 0 0 52u #0a0604,0 5u 0 #251710,0 14u 36u #0009; }
.pv-silver { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: end; background: linear-gradient(#100b08bf,transparent 38%,#0003 81%,#05030044); padding-bottom: calc(var(--sill) + 9u); color: #c0b3a3; min-width: 0; }
.pv-silver::after { position: absolute; content: ''; bottom: 0; left: 0; right: -1u; height: var(--sill); background: linear-gradient(#cd9861,#a6673a 20%,#74411f 54%,#532d18 88%,#331e13); }
.pv-silver .foc-cup { position: absolute; inset: 7% 14% auto; width: 72%; height: 53%; color: #ddc495ae; }
.pv-silver b { color: #f9ebd3; font: 600 24u/1 'FOC Cond',sans-serif; }
.pv-silver small { margin-top: 6u; display: block; min-height: 21u; font: 500 20u/1 'FOC Cond',sans-serif; text-transform: uppercase; letter-spacing: .05em; }
.pv-silver small .foc-ico { width: 19u; height: 19u; } .pv-silver.won { color: #ffd371; }
.pv-silver.is-focus, .pv-silver:hover { color: var(--sig); background: linear-gradient(#ffc97330,#f4b85d59); box-shadow: inset 0 0 0 3u #ffce84; }
.pv-silver.is-focus .foc-cup, .pv-silver:hover .foc-cup { color: #fff1c5; } .pv-silver.is-focus::after { background: var(--sig); }
.pv-book { position: absolute; bottom: 0; left: 0; padding: 12u 30u; border: 2u solid #ffefe799; background: #351f1b; color: var(--paper); font: 600 28u/1 'FOC Cond',sans-serif; text-transform: uppercase; letter-spacing: .1em; }
.pv-book.is-focus, .pv-book:hover { color: var(--sig); border-color: var(--sig); }
.pv-cabinet .pv-card { width: var(--right); background: linear-gradient(105deg,#fbf4e0,#e5d9bc); color: var(--print); border-color: #a43121; box-shadow: 3u 10u 21u #0006; }
.pv-cabinet .pv-body { font: 400 26u/1.22 'FOC Text',sans-serif; }
.pv-cabinet .pv-body small { color: #953527; font: 600 24u/1.1 'FOC Cond',sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.pv-cabinet .pv-body h2 { margin: 5u 0 13u; font: 600 54u/.98 'FOC Cond',sans-serif; }
.pv-cabinet .pv-body em { display: block; font: italic 25u/1.22 Georgia,serif; color: #604f3e; border-bottom: 2u solid #583e2770; padding-bottom: 19u; }
.pv-cabinet .pv-body p { color: inherit; margin: 15u 0 0; font: inherit; }
.pv-cabinet .pv-body .dim { font-size: 22u; color: #604f3e; }
.pv-cabinet .pv-press { color: var(--paper); margin-top: 22u; background: #422b1e; align-self: flex-start; flex-shrink: 0; }
.pv-cabinet .pv-press:is(.is-focus,:hover) { color: #161211; background: var(--sig); }
.pv-table { margin: 15u 0 0; font-size: 22u; } .pv-table > div { display: flex; justify-content: space-between; border-top: 1u solid #583e2750; padding: 2u 0; }
.pv-table .own { font-weight: 600; color: #953527; }
.foc.compact .pv-cabinet { --right: 430u; --gap: 20u; --sill: 8u; }
.foc.compact .pv-wood { bottom: 52u; border-width: 6u; } .foc.compact .pv-silver { padding-bottom: 12u; }
.foc.compact .pv-silver b { font-size: 20u; } .foc.compact .pv-silver small { margin-top: 1u; font-size: 16u; min-height: 16u; }
.foc.compact .pv-silver .foc-cup { top: 3%; height: 51%; } .foc.compact .pv-book { padding: 7u 16u; font-size: 21u; }
.foc.compact .pv-cabinet .pv-card { width: var(--right); padding: 11u 17u; } .foc.compact .pv-cabinet .pv-body { font-size: 20u; }
.foc.compact .pv-cabinet .pv-body small, .foc.compact .pv-cabinet .pv-body .dim, .foc.compact .pv-table { font-size: 19u; }
.foc.compact .pv-cabinet .pv-body h2 { font-size: 35u; margin-bottom: 6u; } .foc.compact .pv-cabinet .pv-body em { font-size: 19u; padding-bottom: 7u; }
.foc.compact .pv-cabinet .pv-body p, .foc.compact .pv-cabinet .pv-press { margin-top: 8u; }
`;
