/** Three stopwatches on the left. On the right the examiner has left his pencil at home. */
import type { Practice } from '../../game/practice.ts';
import { EXAM } from '../../shared/privateer/events.ts';
import { LINE, LOOPS, PITS, type Loop } from '../../shared/privateer/track.ts';
import { steering } from '../../sim/tuning.ts';
import { css } from '../css.ts';
import { h, s, toggle } from '../dom.ts';
import { speedValue, stageTime } from '../format.ts';
import type { HudFrame, StagePreview } from '../types.ts';

export const PRACTICE_CSS = css`
.foc-hud.club .foc-prog, .foc-hud.club .foc-clock { display: none; }
.mile-clock, .mile-note { position: absolute; top: 0; font-variant-numeric: tabular-nums; padding: 16u 22u; }
.mile-clock { left: 0; display: flex; gap: 21u; align-items: center; border-left: 7u solid var(--sig); }
.mile-clock svg { width: 128u; height: 146u; }
.mile-clock .foc-label { font-size: 20u; }
.mile-clock .now { font: 600 66u/1 'FOC Cond',sans-serif; margin: 3u 0 6u; }
.mile-clock .pair { display: flex; gap: 21u; }
.mile-clock small { display: block; font-size: 19u; color: var(--dim); }
.mile-clock b { font: 600 31u/1.1 'FOC Cond',sans-serif; }
.mile-clock .best, .mile-note .target { color: var(--sig); }
.mile-note { right: 0; max-width: 555u; border-right: 7u solid var(--sig); }
.mile-note .target { display: flex; justify-content: space-between; align-items: baseline; gap: 20u; font: 600 27u/1.1 'FOC Cond',sans-serif; }
.mile-note .target span { color: white; }
.mile-note .target:empty, .mile-note[hidden] { display: none; }
.mile-note .answer { font: 600 42u/1.06 'FOC Cond',sans-serif; margin: 4u 0; }
.mile-note .words { font-size: 26u; line-height: 1.23; }
.mile-note.good { border-color: #90e7bd; }
.mile-note.good .answer { color: #90e7bd; }
.mile-note.try .answer { color: #ffbb82; }
.foc.compact .mile-clock { padding: 10u 15u; gap: 12u; }
.foc.compact .mile-clock svg { width: 93u; height: 110u; }
.foc.compact .mile-clock .now { font-size: 49u; }
.foc.compact .mile-clock small { font-size: 21u; }
.foc.compact .mile-clock b { font-size: 27u; }
.foc.compact .mile-note { max-width: 506u; padding: 10u 16u; }
.foc.compact .mile-note .answer { font-size: 35u; }
.foc.compact .mile-note .words { font-size: 24u; }
/* Thumbs need the bottom half. The dials and pause button sit just below these boards. */
.foc.touching .mile-clock { gap: 10u; padding: 8u 12u; }
.foc.touching .mile-clock svg { width: 84u; height: 96u; }
.foc.touching .mile-clock > div { display: grid; column-gap: 18u; align-items: center; }
.foc.touching .mile-clock .now { font-size: 46u; margin: 0; }
.foc.touching .mile-clock .pair { grid-area: 1 / 2 / 3 / 3; display: grid; gap: 4u; }
.foc.touching .mile-clock .pair > div { display: flex; gap: 10u; align-items: baseline; justify-content: space-between; }
.foc.touching .mile-note { padding: 6u 14u; max-width: 540u; }
.foc.touching .mile-note .target { font-size: 24u; }
.foc.touching .mile-note .answer { font-size: 32u; margin: 1u 0; }
.foc.touching .mile-note .words { font-size: 23u; line-height: 1.1; }
`;

type Units = 'mph' | 'kmh';
const unitsOf = (units: Units) => units === 'mph' ? ' mph' : ' km/h';
const full = Math.ceil(180 * steering.flickAngle / Math.PI);
const term = (p: Practice) => p.result === 'fine' ? 'With distinction' : p.result === 'pass' ? 'That would pass' : 'Have another go';

function flick(p: Practice, units: Units): [string, string] {
  const speed = (units === 'mph' ? '31–37' : '50–60') + unitsOf(units);
  const degrees = 180 * p.angle / Math.PI, nearest = Math.round(degrees);
  const round = ' · ' + (nearest === full ? degrees.toFixed(1) : nearest) + '° of ' + full + '°';
  switch (p.reason) {
    case 'slow': return ['Too slow · ' + speedValue(p.speed, units) + unitsOf(units), 'Try ' + speed + ' before you lift off.'];
    case 'power': return ['Still on the power', 'Lift off before you steer across.'];
    case 'air': return ['Still in the air', 'Wait for the wheels to touch down.'];
    case 'long': return ['Too long away', 'Just a quarter of a second away.'];
    case 'gap': return ['Too slow across', 'Straight from one lock to the other.'];
    case 'weak': return ['Not enough lock', 'Use full lock both ways.'];
    case 'swing': return p.pull ? ['Handbrake now', 'Hold it for a second.'] : ['Let it swing', 'Keep the lock on.'];
    case 'early': return ['Handbrake too early' + round, 'Wait a blink before the handbrake.'];
    case 'short': return ['Short pull' + round, 'Hold the handbrake for a second.'];
    case 'angle': return ['Not far enough round' + round, 'Hold full lock as the tail swings.'];
    case 'count': return ['That counts!', p.test?.goal !== 'flicks' ? 'Scandinavian flick' : p.result ? term(p) : 'Once more.'];
    default: return [speed + ' · Lift off', 'Quick jab away, full lock across. Let it swing, then hold the handbrake for a second.'];
  }
}

export class ClubHud {
  private surface = h('div', 'foc-label'); private now = h('div', 'now');
  private last = h('b'); private best = h('b', 'best');
  private title = h('div'); private number = h('span'); private answer = h('div', 'answer'); private words = h('div', 'words');
  private note = h('div', 'mile-note foc-plate-d', h('div', 'target', this.title, this.number), this.answer, this.words);
  private dot = s('circle', { r: 34, fill: '#ffd36b', stroke: '#191b1c', 'stroke-width': 12 });
  private paths: SVGPathElement[] = [];
  readonly el: HTMLElement;
  private loop?: Loop; private lap?: Practice['clock']['last']; private tenth = -1;
  private x = NaN; private z = NaN; private amount = NaN; private result = '-'; private hint = '-'; private unit?: Units;
  private speed = 0; private angle = 0; private reason?: Practice['reason']; private pull = false; private free = false;

  constructor(private p: Practice, preview: StagePreview) {
    const road = s('svg', { viewBox: '-370 -460 790 830', fill: 'none', 'stroke-width': 17, 'stroke-linejoin': 'round' });
    for (const loop of LOOPS) {
      const step = (preview.xz.length / 2 - 1) / preview.length;
      let d = '';
      for (let i = 0; i < loop.length; i += 10) {
        const a = 2 * Math.round((loop.base + i) * step);
        d += (i ? 'L' : 'M') + Math.round(preview.xz[a]) + ' ' + Math.round(preview.xz[a + 1]);
      }
      const path = s('path', { d: d + 'Z' }); road.appendChild(path); this.paths.push(path);
    }
    road.append(s('path', { d: 'M-148 ' + (LINE + PITS) + 'H219', stroke: '#abbaaf', 'stroke-width': 11 }), this.dot);
    const clock = h('div', 'mile-clock foc-plate-d', road, h('div', '', this.surface, this.now, h('div', 'pair',
      h('div', '', h('small', '', 'Last'), this.last), h('div', '', h('small', '', 'Best'), this.best))));
    this.el = h('div', 'mile', clock, this.note);
    this.title.textContent = p.test ? EXAM[p.test.id][0] : 'The Spare Mile';
  }
  frame(f: HudFrame, units: Units) {
    const { p } = this, changed = p.loop !== this.loop;
    if (changed) {
      this.loop = p.loop; this.surface.textContent = p.loop.name + ' · This lap';
      for (let i = 0; i < this.paths.length; i++) this.paths[i].setAttribute('stroke', p.loop === LOOPS[i] ? '#fff' : '#89918f');
    }
    if (changed || this.lap !== p.clock.last) {
      this.lap = p.clock.last;
      this.last.textContent = this.lap ? stageTime(this.lap.time) : '–:––.––';
      this.best.textContent = p.clock.best ? stageTime(p.clock.best.time) : '–:––.––';
    }
    const n = Math.floor(p.lap * 10);
    if (this.tenth !== n) { this.tenth = n; this.now.textContent = stageTime(n / 10).slice(0, -1); }
    if (f.pose) {
      const x = Math.round(f.pose.pos[0] / 5) * 5, z = Math.round(f.pose.pos[2] / 5) * 5;
      if (x !== this.x || z !== this.z) { this.x = x; this.z = z; this.dot.setAttribute('transform', 'translate(' + x + ' ' + z + ')'); }
    }
    const free = f.time < 8 || Math.abs(f.speed) < .5;
    const amount = p.test?.goal === 'speed' ? speedValue(p.score, units) : p.test?.goal === 'stop' ? Math.floor(p.score * 10) / 10 : p.score;
    if (!changed && this.speed === p.speed && this.angle === p.angle && this.amount === amount && this.result === p.result && this.hint === p.hint && this.reason === p.reason && this.pull === p.pull && this.unit === units && this.free === free) return;
    this.speed = p.speed; this.angle = p.angle; this.amount = amount; this.result = p.result; this.hint = p.hint; this.reason = p.reason; this.pull = p.pull; this.unit = units; this.free = free;
    const { test, mark, result } = p, goal = test?.goal;
    const why = goal === 'flicks' || !test && p.reason === 'count';
    this.note.hidden = !why && !test && !free;
    if (this.note.hidden) return;
    let answer = 'Free practice', words = 'Pause for set-up and lap times.', number = '';
    const home = p.loop === p.home;
    if (test && !home) { answer = 'Back to ' + p.home.name.toLowerCase(); words = 'Across the pits for this test.'; }
    else if (why) {
      if (test) number = p.score + ' / ' + p.mark;
      [answer, words] = flick(p, units);
    } else if (test) {
      switch (goal) {
        case 'time': number = mark.toFixed(1) + ' s'; answer = 'Lap in ' + stageTime(p.target); words = 'Same pace as the test.'; break;
        case 'stop': number = mark.toFixed(1) + ' s'; answer = 'Stop between the flags'; words = p.hint || 'After the flags, before the arch.'; break;
        case 'bumps': number = p.score + ' / ' + mark; answer = 'At most ' + mark + ' bumps'; words = 'One whole lap. Mind the trees.'; break;
        case 'jump': number = Number(mark.toFixed(3)) + ' m'; answer = p.score ? p.score.toFixed(2) + ' m in the air' : 'Over the brow'; words = 'Take a long run at the jump.'; break;
        case 'speed': number = speedValue(mark, units) + unitsOf(units); answer = amount + unitsOf(units); words = 'Best speed anywhere on this road.'; break;
      }
      if (result) { words = goal === 'stop' ? p.score.toFixed(1) + ' s · Back to the pits to try again.' : answer; answer = term(p); }
    }
    toggle(this.note, 'good', home && (why ? p.reason === 'count' : result === 'pass' || result === 'fine'));
    toggle(this.note, 'try', home && (why ? !!p.reason && p.reason !== 'count' && p.reason !== 'swing' : result === 'again'));
    this.number.textContent = number; this.answer.textContent = answer; this.words.textContent = words;
  }
}
