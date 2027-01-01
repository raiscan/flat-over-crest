/** The cabinet: the first shelf belongs to the classes, the circuits and the hills, the other two to the drag strip and the local clubs. The list has all of it by name, and what is chosen there lights up behind the glass. */
import { CAR_SPEC } from '../../contracts.ts';
import { RING, TOURS, type Tour } from '../../shared/privateer/arcade.ts';
import { AHEAD, climbName, richer } from '../../shared/privateer/calendar.ts';
import { CLASSES, CUPS, POINTS, SILVER, levelFor, nextRound, region, standings, type Class, type Cup } from '../../shared/privateer/events.ts';
import { roadName } from './kit.ts';
import { css } from '../css.ts';
import { h, s, svg, toggle, type Child } from '../dom.ts';
import { trophy } from '../glyphs.ts';
import { PLACE_NAME } from '../format.ts';
import { Split, finished, placeWord, pounds, say, star, type Line, type Press, type Row, type Shell, type Sheet } from './kit.ts';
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
  nose: ['M8 70L38 24L47 34L60 12L92 70ZM52 9A9 9 0 0 1 70 9Z', 'M38 24L43 40L49 33M60 12L55 30L64 38L68 28M61 1L69 -4M24 62Q38 50 50 59T78 56'],
  climb: ['M30 2H38V14H62V2H70V72H62V62H38V72H30ZM38 22V32H62V22ZM38 42V52H62V42Z', 'M34 6V68M66 6V68'],
  cross: ['M50 4A33 33 0 1 0 50 70A33 33 0 1 0 50 4ZM50 21A16 16 0 1 1 50 53A16 16 0 1 1 50 21Z', 'M38 6L45 14M56 5L62 14M72 13L74 24M82 31L76 38M80 50L69 53M67 65L56 61M49 70L41 61M30 63L29 51M19 48L24 39M19 27L29 24'],
  strip: ['M10 64V27Q10 4 33 4H46Q69 4 69 27V52H97V64ZM40 19A14 14 0 1 0 40 47A14 14 0 1 0 40 19Z', 'M75 52V58M81 52V56M87 52V58M93 52V56M97 48V70M10 56H4V28M40 29V37'],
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

const small: readonly Cup[] = ['cross', 'climb', 'strip', ...CUPS.filter(region)];
const titled = (id: Cup) => id === 'cross' ? 'Rallycross' : id === 'climb' ? 'Hill climbs' : id === 'strip' ? 'Drag strip' : PLACE_NAME[id];
export class CabinetPage extends Split {
  private shelves = h('div', 'pv-wood');
  constructor(sh: Shell) { super(sh, 'pv-cabinet'); this.el.prepend(this.shelves); }
  protected chosen(l: Line) { for (const el of Array.from(this.shelves.children) as HTMLElement[]) toggle(el, 'is-focus', el.dataset.cup === l.id); }
  protected lines(): Row[] {
    const { sh, sh: { book } } = this, lines: Row[] = [], tiles: HTMLElement[] = [];
    const add = (id: string, name: string, figure: SVGSVGElement, held: boolean, how: string, best: Child, card: () => Sheet) => {
      const el = h('button', 'pv-silver' + (held ? ' won' : ''), figure, h('b', '', name), h('small', '', best || '\u00b7')); el.type = 'button'; el.dataset.cup = id;
      el.addEventListener('click', () => { sh.ctx.host.sound('move'); this.rows.at(id); });
      tiles.push(el); lines.push({ id, k: name, v: how, cls: held ? 'on' : '', card });
    };
    lines.push({ head: 'Rallies' });
    for (const c of CLASSES) {
      const best = book.best[c.id] ?? 9, how = best < 9 ? placeWord(best) : '';
      add(c.id, levelFor(c).rally.name, trophy(best < 4 ? 4 - best as 1 | 2 | 3 : 0), best < 4, how, book.honoured(c) ? star() : how, () => this.rally(c));
    }
    for (const id of small) {
      const s = book.cabinet[id], won = !!s?.won, how = won ? 'Won' : s?.best ? placeWord(s.best) : s?.rounds.length ? s.rounds.length + ' of 3' : '';
      add(id, titled(id), silver(id, won), won, how, how, () => this.season(id));
      if (id === 'strip') lines.push({ head: 'Regional cups' });
    }
    this.shelves.replaceChildren(...tiles);
    const open = () => sh.go('shelf');
    return [...lines, { head: 'And' }, this.arcade(), { id: 'album', k: 'Album and accounts', card: () => ({ body: [h('small', '', 'Cars and accounts'), h('h2', '', 'The album'), h('em', '', 'A photograph of every car you have owned, and a careful record of what happened to the money.')], buttons: [{ label: 'Open the book', act: open }] }) }];
  }
  /** Rival and the two championships of the normal game, for one's own cars and one's own money */
  private arcade(): Line {
    const { sh, sh: { book } } = this, open = book.arcade, far = (t: Tour) => { const { done, won, car } = book.tours[t]; return `${TOURS[t].name}: ${done.length} of ${book.tourRoads(t).length}${car ? `, with the ${CAR_SPEC[car].name}` : ''}${won ? `. Won ${won}` : ''}`; };
    return { id: 'arcade', k: 'The arcade', v: open ? 'Open' : '', cls: open ? 'on' : '', card: () => ({ body: [h('small', '', 'After the big cups'), h('h2', '', 'The arcade'), h('em', '', 'The big three. Your own car, your own money.'), ...(open ? [say(`Rival: ${book.challenge.foe.name}, this week.`), say(far('rwc')), say(far('rxwc'))] : [say('Rival, RWC and RXWC. Finish the World Cup and a season of rallycross first, in any place.')])],
      buttons: open ? [{ label: 'Rival', act: () => sh.line('duel', 'w') }, { label: 'RWC', act: () => sh.line('gold', 'w') }, ...(book.tourRoads('rxwc').length ? [{ label: 'RXWC', act: () => sh.line('cross', RING) }] : [])] : [{ label: 'Not open yet', off: true, act: () => {} }] }) };
  }
  private rally(cls: Class): Sheet {
    const { sh, sh: { book } } = this, at = CLASSES.indexOf(cls), best = book.best[cls.id], { rally } = levelFor(cls), open = at < book.open, when = open ? book.due(cls) : 0;
    const w = book.weekend(when), ask = open && !w.rallies.includes(cls);
    return {
      body: [h('small', '', cls.name + ' class'), h('h2', '', rally.name), h('em', '', cls.line), say(best ? 'Best finish ' + placeWord(best) : 'Still to be won'), book.gifts.has(cls.id) ? null : say('The first win brings a new car home.'), say(open ? `Week ${book.week + when} · ${pounds(cls.entry)} in, ${pounds(w.clash && w.cross?.cls === cls ? richer(cls.prizes)[0]! : cls.prizes[0]!)} first` : 'After ' + finished(CLASSES[at - 1]!)), say(rally.roads.map(r => r.name).join(' · '), 'dim'), ask ? say('Takes the place of the ' + levelFor(w.rallies[0]!).rally.name + ' that weekend.') : null],
      buttons: [ask && book.event ? { label: 'Finish the event first', off: true, act: () => {} } : { label: ask ? 'Put it on the calendar' : open ? 'See the entry' : 'See the licences', act: () => { if (ask) book.askFor(cls); if (open) sh.go('calendar', when + '/' + rally.id); else sh.go('events'); } }],
    };
  }
  private season(id: Cup): Sheet {
    const { sh, sh: { book } } = this, season = book.cabinet[id], round = nextRound(season) + 1, board = standings(id, season);
    const body: Child[] = [h('small', '', titled(id) + (season?.won ? ' · Won ' + season.won : season?.best ? ' · Best ' + placeWord(season.best) : '')), h('h2', '', SILVER[id][0]), h('em', '', SILVER[id][2])];
    if (!book.gifts.has(id)) body.push(say(`The first win brings a new ${id === 'climb' ? 'bike' : 'car'} home.`));
    let press: Press;
    if (id === 'cross') {
      let day = 0; while (day + 1 < AHEAD && !book.weekend(day).cross) day++;
      const { cross, clash } = book.weekend(day);
      body.push(say('Three finals, on any of the six circuits. Every final counts.'));
      if (cross) body.push(say(`Round ${round} · Week ${book.week + day} · ${cross.road.name}`), say(`${cross.cls.name} · ${pounds(cross.entry)} in, ${pounds((clash ? richer(cross.prizes) : cross.prizes)[0]!)} first`), programme(book, cross.cls, book.week + day));
      press = { label: 'See the meeting', act: () => sh.go('calendar', day + '/cross') };
    } else if (id === 'climb') {
      let day = 0; while (day + 1 < AHEAD && !book.weekend(day).climb) day++;
      const { climb } = book.weekend(day);
      body.push(say('Three meetings, up any of the four hills, or down one of them. Bring a motorbike.'));
      if (climb) body.push(say(`Round ${round} · Week ${book.week + day} · ${climbName(climb)}`), say(`${climb.cls.name} · ${pounds(climb.entry)} in, ${pounds(climb.prizes[0]!)} first`));
      press = { label: 'See the meeting', act: () => sh.go('calendar', day + '/climb') };
    } else if (id === 'strip') {
      let day = 0; while (day + 1 < AHEAD && !book.weekend(day).strip) day++;
      const { strip } = book.weekend(day);
      body.push(say('Three meetings at the old airfield. Eight cars, two at a time, and another distance each time. Any car will do.'));
      if (strip) { const { cls, entry, prizes } = book.dayOn(strip); body.push(say(`Round ${round} · Week ${book.week + day} · ${roadName(strip, sh.ctx.settings().units)}`), say(`${cls.name} · ${pounds(entry)} in, ${pounds(prizes[0]!)} first`)); }
      press = { label: 'See the meeting', act: () => sh.go('calendar', day + '/strip') };
    } else {
      const road = book.course(id), w = book.sprint;
      body.push(say('Finish three sprints here, in any weeks. The local to beat is ' + SILVER[id][1] + '.'),
        say(`Round ${round} · ${road.name} · ${w.cls.name}${w.only ? ' · ' + w.only.name : ''}`),
        say(`${pounds(w.entry)} in, ${pounds(w.prizes[0]!)} first. Takes the place of this week’s sprint.`));
      press = book.event ? { label: 'Finish the event first', off: true, act: () => {} } : { label: book.club === id ? 'See the entry' : 'Hold the sprint here', act: () => { book.invite(id); sh.go('calendar', 'sprint'); } };
    }
    body.push(say(`Points   ${POINTS.slice(0, id === 'cross' ? 5 : 8).join(' · ')}. Latest finish breaks a tie.`, 'dim'));
    if (board.length) body.push(h('div', 'pv-table', h('b', '', season!.rounds.length === 3 ? 'Last season' : 'Standings'), ...board.map((r, n) => h('div', r.who < 0 ? 'own' : '', h('span', '', n + 1 + '   ' + r.name), h('b', '', String(r.points))))));
    return { body, buttons: [press] };
  }
}

export const CABINET_CSS = css`
.foc-priv.foc-screen[data-tab=cups] > .foc-shade { background: radial-gradient(ellipse at 37% 48%,#47251688,#140f0aee); }
.pv-cabinet { --right: 456u; --sill: 16u; }
.pv-wood { position: absolute; inset: 0 calc(var(--right) + var(--u)*24) 0 var(--by); display: grid; grid-template-columns: repeat(7,1fr); grid-template-rows: repeat(3,1fr); border: 12u solid #59301d; border-radius: 5u; background: repeating-linear-gradient(86deg,#fff0d004,#fff0d000 3u,#26180916 7u,#fff0d00b 10u),linear-gradient(90deg,#251913,#533523 33%,#382218 86%,#271910); box-shadow: inset 0 0 52u #0a0604,0 5u 0 #251710,0 14u 36u #0009; }
.pv-silver { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: end; background: linear-gradient(#100b08bf,transparent 38%,#0003 81%,#05030044); padding-bottom: calc(var(--sill) + 9u); color: #c0b3a3; min-width: 0; }
.pv-silver::after { position: absolute; content: ''; bottom: 0; left: 0; right: -1u; height: var(--sill); background: linear-gradient(#cd9861,#a6673a 20%,#74411f 54%,#532d18 88%,#331e13); }
.pv-silver .foc-cup { position: absolute; inset: 7% 14% auto; width: 72%; height: 53%; color: #ddc495ae; }
.pv-silver b { color: #f9ebd3; font: 600 18u/1 'FOC Cond',sans-serif; white-space: nowrap; }
.pv-silver small { margin-top: 6u; display: block; min-height: 21u; font: 500 20u/1 'FOC Cond',sans-serif; text-transform: uppercase; letter-spacing: .05em; }
.pv-silver small .foc-ico { width: 19u; height: 19u; } .pv-silver.won { color: #ffd371; }
.pv-silver.is-focus, .pv-silver:hover { color: var(--sig); background: linear-gradient(#ffc97330,#f4b85d59); box-shadow: inset 0 0 0 3u #ffce84; }
.pv-silver.is-focus .foc-cup, .pv-silver:hover .foc-cup { color: #fff1c5; } .pv-silver.is-focus::after { background: var(--sig); }
.pv-cabinet .pv-card { left: auto; right: 0; width: var(--right); background: linear-gradient(105deg,#fbf4e0,#e5d9bc); color: var(--print); box-shadow: 3u 10u 21u #0006; } .foc-priv:not(.inside) .pv-cabinet .pv-card { border-color: #a43121; } .pv-cabinet .pv-card.direct .pv-press:not(:hover) { color: var(--sig); background: #2b1a10; }
.pv-cabinet .pv-body { font: 400 26u/1.22 'FOC Text',sans-serif; }
.pv-cabinet .pv-body small { color: #953527; font: 600 24u/1.1 'FOC Cond',sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.pv-cabinet .pv-body h2 { margin: 5u 0 13u; font: 600 54u/.98 'FOC Cond',sans-serif; }
.pv-cabinet .pv-body em { display: block; font: italic 25u/1.22 Georgia,serif; color: #604f3e; border-bottom: 2u solid #583e2770; padding-bottom: 19u; }
.pv-cabinet .pv-body p { color: inherit; margin: 15u 0 0; font: inherit; }
.pv-cabinet .pv-body .dim { font-size: 22u; color: #604f3e; }
.pv-cabinet .pv-press { color: var(--paper); margin-top: 22u; background: #422b1e; }
.pv-cabinet .pv-press:is(.is-focus,:hover) { color: #161211; background: var(--sig); }
.pv-table { margin: 15u 0 0; font-size: 22u; } .pv-table > div { display: flex; justify-content: space-between; border-top: 1u solid #583e2750; padding: 2u 0; }
.pv-table .own { font-weight: 600; color: #953527; }
.foc.compact .pv-cabinet { --right: 370u; --sill: 8u; }
.foc.compact .pv-wood { right: calc(var(--right) + var(--u)*14); border-width: 6u; } .foc.compact .pv-silver { padding-bottom: 12u; }
.foc.compact .pv-silver b { font-size: 13u; } .foc.compact .pv-silver small { margin-top: 1u; font-size: 16u; min-height: 16u; }
.foc.compact .pv-silver .foc-cup { top: 3%; height: 51%; }
.foc.compact .pv-cabinet .pv-card { width: var(--right); padding: 11u 17u; } .foc.compact .pv-cabinet .pv-body { font-size: 20u; }
.foc.compact .pv-cabinet .pv-body small, .foc.compact .pv-cabinet .pv-body .dim, .foc.compact .pv-table { font-size: 19u; }
.foc.compact .pv-cabinet .pv-body h2 { font-size: 35u; margin-bottom: 6u; } .foc.compact .pv-cabinet .pv-body em { font-size: 19u; padding-bottom: 7u; }
.foc.compact .pv-cabinet .pv-body p, .foc.compact .pv-cabinet .pv-press { margin-top: 8u; }
`;
