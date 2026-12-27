/** A little box on the windscreen or the screen that came with the car. One drawing surface.
 * The next corner is a direction on the map. Its grade, cautions and timing belong to the co-driver. */
import type { PaceNote, RoadData, VehicleState } from '../../contracts.ts';
import { room } from '../../game/rescue.ts';
import { css } from '../css.ts';
import { h, s, svg, toggle } from '../dom.ts';
import { stageTimeWhole } from '../format.ts';
import type { HudFrame, RaceInfo } from '../types.ts';

export const MAP_CSS = css`
.foc-nav { position: absolute; left: 0; bottom: 0; width: 408u; height: 240u; border-radius: 22u; border: 5u solid #0a0d10;
  background: #101e2d; color: #faffff; overflow: hidden; contain: layout paint style; }
.foc-nav .map { position: static; display: block; width: 100%; height: 174u; background: #152b38; }
.foc-nav .head, .foc-nav .remark { height: 56u; padding: 0 18u; display: flex; align-items: center; gap: 12u; white-space: nowrap;
  font: 600 33u/1 'FOC Cond', sans-serif; font-variant-numeric: tabular-nums; }
.foc-nav .head svg { width: 38u; height: 38u; color: #7ee1ff; }
.foc-nav .head b { color: #7ee1ff; font-weight: 600; margin-left: auto; }
.foc-nav .head small { font-size: 21u; font-weight: 500; letter-spacing: .04em; margin-right: 6u; }
.foc-nav .remark { position: absolute; top: 0; left: 0; right: 0; background: inherit; font-size: 26u; color: #ffe2a1; }
.foc-nav .remark[hidden] { display: none; }
.foc-nav.portable { width: 332u; height: 256u; border: 13u solid #292925; border-radius: 22u; background: #163861; box-shadow: 0 0 0 3u #87857a, 0 5u 0 4u #0e0d0d; }
.foc-nav.portable .head, .foc-nav.portable .remark { padding: 0 12u; gap: 6u; font-size: 28u; }
.foc-nav.portable .remark { font-size: 23u; }
.foc-nav.portable .map { background: #e5d8b2; }
.foc-nav.portable .head b, .foc-nav.portable .head svg { color: white; }
/** At the start the car beside you is exactly where the map would be. */
.foc:not(.touching) .foc-nav.small-lap { transform: scale(.72); transform-origin: bottom left; background: #101e2dbd; }
.foc:not(.touching) .foc-nav.small-lap .map { background: transparent; }
.foc:not(.touching) .foc-nav.portable.small-lap { background: #163861bb; }
.foc-hud.guided .foc-hint { left: 424u; }
.foc.compact .foc-nav { transform: scale(.8); transform-origin: bottom left; }
.foc.compact .guided .foc-hint { left: 340u; }
.foc.touching .foc-nav { top: 246u; left: auto; right: 0; bottom: auto; }
.foc.compact.touching .foc-nav { top: 0; width: 320u; height: 126u; transform: none; border-width: 4u; border-radius: 10u; box-shadow: none; }
.foc.compact.touching .foc-nav .map { height: 90u; width: 167u; }
.foc.compact.touching .foc-nav .head { position: absolute; right: 0; width: 145u; padding: 6u 8u; height: 90u; gap: 5u; font-size: 26u; flex-wrap: wrap; }
.foc.compact.touching .foc-nav .head svg { width: 27u; height: 27u; }
.foc.compact.touching .foc-nav .head b { margin: 0; width: 100%; }
.foc.compact.touching .foc-nav .remark { left: 167u; height: 90u; padding: 6u; white-space: normal; font-size: 21u; line-height: 1.12; }
.foc.compact.touching .guided .foc-prog { background: none; border: none; width: 320u; height: 126u; }
.foc.compact.touching .guided .foc-prog .row, .foc.compact.touching .guided .foc-prog .strip { display: none; }
.foc.compact.touching .guided .foc-prog .next { top: 94u; padding-top: 3u; left: 12u; right: 12u; }
`;

type Roads = NonNullable<RaceInfo['roads']>;
const ahead = 'M20 36V4M8 16L20 4L32 16', easy = 'M10 36V26L32 4M15 4H32V21',
  turn = 'M7 36V23Q7 14 16 14H35M24 3L35 14L24 25', tight = 'M7 36V15a11 11 0 0 1 22 0v16M20 22l9 9 9-9',
  flag = 'M6 36V5H34L29 13L34 21H6', ring = 'M32 24A14 14 0 1 1 32 13L35 19M35 6V19H22';
const home = 'You have reached your destination';
const roadColour = '#65d9ff', violet = '#d197ff', twoPi = Math.PI * 2;
const scale = 1.6; // metres per unit on the map
const mark = (road: RoadData, s: number) => Math.min(road.count - 1, Math.max(0, Math.round(s - road.s0)));
export function heading(q: VehicleState['quat']) {
  return Math.atan2(2 * (q[0] * q[2] + q[3] * q[1]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
}

/** The silver time gives it a starting pace. As miles go by the driver's average takes its place.
 * A penalty counts once, even on the first corner. The answer is a reading on the stage clock. */
export function arrival(metres: number, silver: number, s: number, time: number, penalty: number) {
  const done = Math.max(0, Math.min(metres, s)), left = metres - done;
  const guess = silver > 0 ? silver / metres : 1 / 20, opening = Math.min(300, metres * .15);
  const pace = (guess * opening + Math.max(0, time - penalty)) / (opening + done);
  return Math.round(time + left * Math.min(.33, pace));
}

export class Directions {
  private away = -1;
  private last = -40;
  private said = '';
  private reached = false;
  remark(time: number, left: number, wrong: boolean, off: boolean) {
    if (!off) this.away = -1;
    else if (this.away < 0) this.away = time;
    if (!this.reached && left < 18 && !wrong && !off) {
      this.reached = true; this.last = time; this.said = home;
    } else if (time - this.last >= 35 && (wrong || off && time - this.away >= 1.2)) {
      this.last = time;
      this.said = wrong ? 'Make a U-turn where possible' : 'Recalculating';
    }
    return time - this.last < 2.6 ? this.said : '';
  }
}

export class Navigation {
  private arrow = s('path', { d: ahead, fill: 'none', stroke: 'currentColor', 'stroke-width': 4.5, 'stroke-linejoin': 'round' });
  private distance = document.createTextNode('');
  private eta = document.createTextNode('');
  private remark = h('div', 'remark');
  private canvas = h('canvas', 'map');
  private g = this.canvas.getContext('2d');
  readonly el = h('div', 'foc-nav', h('div', 'head', svg('0 0 40 40', '', this.arrow), this.distance, h('b', '', h('small', '', 'Arrival'), this.eta)), this.canvas, this.remark);
  private directions = new Directions();
  private lastWords = '';
  private lastTurn = '';
  private lastLeft = false;
  private lastDistance = -1;
  private lastEta = -1;
  private next = 0;
  private lastX = Infinity; private lastZ = Infinity; private lastAngle = Infinity;
  private count = 0;
  private readonly behind = new Int32Array(8).fill(-100000);
  private width: number;
  private middleX = 0; private middleZ = 0; private zoom = 1 / scale;
  private density: number;
  private readonly lap?: RoadData;
  private readonly road: RoadData;

  constructor(private roads: Roads, private silver: number, private portable: boolean, private low: boolean) {
    this.road = roads.road; this.lap = roads.once;
    this.remark.hidden = true;
    toggle(this.el, 'portable', portable);
    this.density = low ? 1 : 2;
    this.width = portable ? 306 : 398;
    this.size();
  }

  private size() {
    this.canvas.width = this.width * this.density;
    this.canvas.height = 174 * this.density;
    this.lastX = Infinity;
    if (!this.lap) return;
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (const road of [this.lap, this.roads.joker]) if (road) {
      const last = mark(road, this.lap.length);
      for (let i = mark(road, 0); i <= last; i += 4) {
        const x = road.x[i], z = road.z[i];
        l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, z); b = Math.max(b, z);
      }
    }
    this.middleX = (l + r) / 2; this.middleZ = (t + b) / 2;
    this.zoom = Math.min((this.width - 42) / (r - l || 1), 136 / (b - t || 1));
  }
  changeUnits() { this.lastDistance = -1; }
  measure() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.height <= 0) return;
    const w = Math.round(rect.width * 174 / rect.height);
    if (w !== this.width) { this.width = w; this.size(); }
  }

  show(f: HudFrame, notes: readonly PaceNote[], index: number, miles: boolean) {
    const car = f.pose;
    if (!car) return;
    const { time, s } = f, left = this.road.length - s, lap = this.lap, i = mark(this.road, s);
    const off = !lap && Math.abs(car.d) > room(car.joker && this.roads.joker || this.road, i, car.d) + 4;
    const words = this.directions.remark(time, left, f.wrongWay, off);
    if (this.lastWords !== words) { this.lastWords = words; this.remark.hidden = !words; this.remark.textContent = words; }
    const eta = arrival(this.road.length, this.silver, s, time, f.penalty);
    if (eta !== this.lastEta) { this.eta.data = stageTimeWhole(eta); this.lastEta = eta; }
    while (index < notes.length && (notes[index].kind !== 'corner' || notes[index].apex < s)) index++;
    const bend = lap ? undefined : notes[index], grade = bend?.grade ?? 4;
    const direction = lap ? ring : !bend ? flag : grade <= 1 ? tight : grade <= 4 ? turn : easy;
    const mirror = !!bend && bend.dir === 'L';
    if (direction !== this.lastTurn || mirror !== this.lastLeft) {
      this.lastTurn = direction; this.lastLeft = mirror;
      this.arrow.setAttribute('d', direction); this.arrow.setAttribute('transform', mirror ? 'translate(40 0) scale(-1 1)' : '');
    }
    const gap = lap ? Math.min(left, lap.length - Math.max(0, s) % lap.length) : bend ? bend.s - s : left;
    const d = Math.max(0, Math.ceil(gap / (miles ? 9.144 : 10))) * 10;
    if (d !== this.lastDistance) { this.lastDistance = d; this.distance.data = d ? d + (miles ? ' yd' : ' m') : 'Now'; }

    // Never repaint a still view. At speed update the picture at most thirty times a second.
    if (!this.g || time < this.next && time > 0 && this.lastX !== Infinity) return;
    this.next = time + (this.low ? .064 : .032);
    const angle = heading(car.quat), x = car.pos[0], z = car.pos[2];
    let moved = Math.abs(this.lastX - x) + Math.abs(this.lastZ - z) >= .4 || Math.abs(this.lastAngle - angle) > .009;
    if (this.count !== (f.others?.length ?? 0)) { this.count = f.others?.length ?? 0; moved = true; }
    if (lap && f.others) for (let n = 0; n < f.others.length; n++) {
      const p = f.others[n].car.pos, u = Math.round(p[0]), v = Math.round(p[2]);
      if (u !== this.behind[2 * n] || v !== this.behind[2 * n + 1]) moved = true;
      this.behind[2 * n] = u; this.behind[2 * n + 1] = v;
    }
    if (!moved) return;
    this.lastX = x; this.lastZ = z; this.lastAngle = angle;
    this.draw(this.g, i, x, z, angle, f.others);
  }

  private line(g: CanvasRenderingContext2D, road: RoadData, from: number, to: number, colour: string) {
    const step = this.lap ? 6 : this.low ? 8 : 4;
    g.beginPath(); g.moveTo(road.x[from], road.z[from]);
    for (let i = from + step; i < to; i += step) g.lineTo(road.x[i], road.z[i]);
    g.lineTo(road.x[to], road.z[to]);
    g.lineWidth = (this.lap ? 10 : 15) / this.zoom; g.strokeStyle = this.portable ? '#5d5343' : '#04101e'; g.stroke();
    g.lineWidth = (this.lap ? 6 : 10) / this.zoom; g.strokeStyle = colour; g.stroke();
  }

  private draw(g: CanvasRenderingContext2D, i: number, x: number, z: number, angle: number, others: HudFrame['others']) {
    const { lap, density, width, zoom, portable } = this;
    const road = lap ?? this.road, route = portable ? '#fff8de' : roadColour, cx = width / 2, cy = lap ? 87 : 127;
    const mx = lap ? this.middleX : x, mz = lap ? this.middleZ : z;
    g.setTransform(density, 0, 0, density, 0, 0);
    g.clearRect(0, 0, width, 174);
    g.save(); g.translate(cx, cy);
    if (!lap) g.rotate(angle);
    g.scale(zoom, zoom); g.translate(-mx, -mz);
    if (!this.low) {
      // The grid stays put on the land. When the car turns, even a straight road has a bearing.
      const spacing = 52 / zoom, a = Math.floor(mx / spacing), b = Math.floor(mz / spacing);
      g.beginPath();
      for (let k = -5; k <= 5; k++) {
        g.moveTo((a + k) * spacing, (b - 5) * spacing); g.lineTo((a + k) * spacing, (b + 6) * spacing);
        g.moveTo((a - 5) * spacing, (b + k) * spacing); g.lineTo((a + 6) * spacing, (b + k) * spacing);
      }
      g.strokeStyle = portable ? '#bcb688' : '#254151'; g.lineWidth = 1 / zoom; g.stroke();
    }
    const start = mark(road, 0), end = mark(road, road.length);
    g.lineJoin = g.lineCap = 'round';
    if (lap) {
      const joker = this.roads.joker;
      if (joker) this.line(g, joker, mark(joker, 0), mark(joker, lap.length), portable ? '#9835a4' : violet);
      this.line(g, road, start, end, route);
      if (others) for (let n = 0; n < others.length; n++) {
        const p = others[n].car.pos;
        g.beginPath(); g.arc(p[0], p[2], 5.3 / zoom, 0, twoPi);
        g.fillStyle = '#ff744f'; g.fill(); g.lineWidth = 1.7 / zoom; g.strokeStyle = '#100d0b'; g.stroke();
      }
    } else {
      const to = Math.min(end, i + 440), fork = this.roads.joker;
      if (fork && to > i) this.line(g, fork, i, to, portable ? '#9835a4' : violet); // open country: the other way
      if (i > start) this.line(g, road, Math.max(start, i - 320), i, portable ? '#c5a886' : '#60819b');
      if (to > i) this.line(g, road, i, to, portable ? '#436dcc' : route);
      if (to === end) {
        g.translate(road.x[end], road.z[end]); g.rotate(-angle); g.scale(1 / zoom, 1 / zoom);
        g.fillStyle = '#ffffff'; g.fillRect(-2, -29, 25, 16); g.fillRect(-2, -13, 3, 13);
        g.fillStyle = '#182229';
        for (let j = 0; j < 4; j++) g.fillRect(-1 + 6 * j, j % 2 ? -28 : -21, 6, 7);
      }
    }
    g.restore();
    g.translate(cx + (x - mx) * zoom, cy + (z - mz) * zoom);
    if (lap) g.rotate(-angle);
    if (!lap) {
      g.beginPath(); g.arc(0, 0, 28, 0, twoPi);
      g.fillStyle = '#249ef84d'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#c0ffffaa'; g.stroke();
    }
    const size = lap ? 12 : 18;
    g.beginPath(); g.moveTo(0, -size); g.lineTo(.75 * size, .77 * size); g.lineTo(0, .47 * size); g.lineTo(-.75 * size, .77 * size); g.closePath();
    g.lineJoin = 'round'; g.strokeStyle = '#080e19'; g.lineWidth = 6; g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3.3; g.stroke(); g.fillStyle = portable ? '#e83420' : '#ffb012'; g.fill();
  }
}
