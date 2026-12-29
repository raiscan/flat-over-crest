import { Breath } from '../soletrader.ts';
import { s, toggle } from '../dom.ts';
import { css } from '../css.ts';
import { box, circle, clock, Drums, Glass, label, path, screw, Segments, type Hand } from './dials.ts';
import { fraction, mark, speedScale, type Face, type Scale } from './scales.ts';

export const FACE_CSS = css`
.foc-face { width: 100%; height: 100%; font-family: 'FOC Cond', sans-serif; font-variant-numeric: tabular-nums; }
/* All sizes here are internal units of the 464 by 236 drawing. Leave the outer graduations clear. */
.foc-face.three.twins .speed { font-size: 67px; }
.foc-face.three.tubes .speed { font-size: 61px; }
.foc-face.three.chrome .speed, .foc-face.three.farm .speed { font-size: 82px; }
.foc-face.three.sport .speed, .foc-face.three.square .speed { font-size: 95px; }
.foc-face.three.screen .speed { font-size: 121px; }
.foc-face .hand { will-change: transform; }
.foc-face .spark { opacity: 0; }
.foc-face.shift .spark { opacity: 1; }
.foc-face.shift .gear-plate { fill: #ffba15; }
.foc-face.shift .gear { fill: #131414; }
.foc-face.wins .load { fill: #54f7ac; }
.foc-face.wins.works .load { fill: #125047; }
`;
const white = '#fffdf0', sky = '#67dcec', green = '#76ffbd', orange = '#ffab36', black = '#0b0e11';
const numbers = Array.from({ length: 1000 }, (_, i) => String(i));
const gears = ['R', 'N', '1', '2', '3', '4', '5', '6', '7', '8'];
const shift = ['#52ed84', '#fdc346', '#ff4836'];
const lit = ['.14', '1'];

export interface InstrumentSpec {
  feet?: boolean;
  face: Face; scale: Scale; mph: boolean; night: boolean;
  /** last gear at the limiter, in km/h */ top: number;
  /** what the counter counts. Away from one's own car it is a trip meter. */
  counter: 'ODO' | 'TRIP' | 'HOURS';
}

export class Instruments {
  private readonly feet?: Breath;
  private glass = new Glass();
  readonly el = this.glass.el;
  private speed?: Text;
  private gear!: Text;
  private readout?: Text;
  private digital?: Segments;
  private drums?: Drums;
  private hours?: Drums;
  private mileage?: Segments;
  private screen?: Text;
  private speedometer?: Hand;
  private tach?: Hand;
  private speedScale: Scale;
  private bar: SVGElement[] = [];
  private leds: SVGElement[] = [];
  private zero = 0;
  private lastRev = -1;
  private lastSpeed = -1;
  private lastGear = -9;
  private lastLoad = -Infinity;
  private lastMileage = -1;
  private lastLeds = 0;
  private lastShift = false;
  private unit: string;
  private what: string;
  private electric: boolean;
  private time = -1;

  constructor(readonly spec: InstrumentSpec) {
    const { face, scale, mph, top } = spec;
    this.unit = mph ? 'MPH' : 'KM/H';
    this.electric = scale.low < 0;
    this.what = this.electric ? 'kW' : '×1000';
    this.speedScale = speedScale(top, mph);
    this.el.classList.add(face);
    if (this.electric) this.el.classList.add('power');
    if (spec.feet) {
      this.feet = new Breath(this.el);
      this.speed = this.number('speed', 295, 145, 117, white);
      this.gear = this.number('gear', 408, 122, 41, orange);
      this.el.append(label(407, 170, 22, this.unit, white, 600, 2));
      this.lcd(318, 212, '#ced2d5');
      return;
    }
    switch (face) {
      case 'chrome': case 'farm': this.single(face === 'farm'); break;
      case 'twins': case 'tubes': this.pair(face === 'tubes'); break;
      case 'sport': case 'square': this.sports(face === 'square'); break;
      case 'digital': this.fluorescent(); break;
      case 'screen': this.wide(); break;
      case 'works': this.race(); break;
      case 'plain': this.plain(); break;
    }
  }

  private number(cls: string, x: number, y: number, size: number, ink: string, weight = 700) {
    const t = label(x, y, size, '0', ink, weight);
    if (cls === 'speed') {
      const width = this.spec.face === 'farm' || this.spec.face === 'chrome' ? .79 :
        this.spec.face === 'twins' || this.spec.face === 'tubes' ? .8 : this.spec.face === 'screen' ? 1 : .88;
      t.setAttribute('transform', `translate(${x * (1 - width)} 0) scale(${width} 1)`);
    }
    t.classList.add(cls); this.el.append(t);
    return t.firstChild as Text;
  }
  private slot(x: number, y: number, w: number, h: number, bg: string, fg: string, r = 5) {
    const plate = box(x - w / 2, y - h / 2, w, h, bg, r); plate.classList.add('gear-plate'); this.el.append(plate);
    this.gear = this.number('gear', x, y, h * .9, fg);
  }
  private tell(x: number, y: number, r: number) {
    const glint = circle(x, y, r, this.glass.paint(['#ffffd7', '#ffce2f', '#ff6a00'], true)); glint.classList.add('spark');
    this.el.append(circle(x, y, r + 3, this.glass.steel), circle(x, y, r + 1, '#361810'), glint, circle(x - r * .27, y - r * .3, r * .25, '#ffffff66'));
  }
  private counter(x: number, y: number, ink: string, size = 1) {
    this.el.append(label(x, y + 23 * size, 14 * size, this.spec.counter, ink, 600, 2));
    const modern = this.spec.face === 'sport' || this.spec.face === 'square';
    this.drums = new Drums(this.glass, x, y, this.spec.counter === 'TRIP' ? 4 : modern ? 7 : 6, size);
  }
  private lcd(x: number, y: number, ink: string, segments = false) {
    this.el.append(label(x - 64, y, 16, this.spec.counter, ink, 600, 1));
    if (segments) this.mileage = new Segments(this.el, x - 33, y - 11, 7, 22, ink, true);
    else this.screen = this.number('mileage', x + 14, y, 25, ink, 600);
  }

  private single(farm: boolean) {
    const { night, scale } = this.spec, g = this.glass;
    const ink = '#241d15', ivory = night ? '#ebb872' : '#fff4d6', rim = farm ? g.paint(['#947241', '#ebcd8d', '#735224', '#b89b5e']) : g.steel;
    const face = g.paint([ivory, ivory, ivory, night ? '#b78041' : '#decca8'], true);
    const casework = farm ? g.paint(['#52634b', '#263629', '#1c271a']) : g.paint(['#52443a', '#1e1c19', '#30261f']);
    this.el.append(box(132, 32, 331, 173, '#0e0e0d', 32), box(134, 34, 327, 168, rim, 31), box(142, 41, 312, 154, casework, 24));
    if (farm) {
      this.el.append(screw(438, 57), screw(438, 180), box(202, 54, 148, 126, ivory, 10), box(209, 61, 134, 112, ink, 6));
    } else {
      for (let y = 51; y < 190; y += 8) this.el.append(box(183, y, 253, 2, '#ffffff1b', 1));
      this.el.append(box(184, 48, 163, 139, rim, 26), box(190, 54, 151, 127, ivory, 21));
    }
    this.el.append(circle(117, 118, 116, black), circle(117, 118, 113, rim), circle(117, 118, 105, ink), circle(117, 118, 102, rim));
    this.tach = clock(g, { x: 117, y: 118, r: 98, sweep: 119, face, ink, red: '#b02c19', hand: '#bd2316', scale, unit: this.what, print: 'enamel', fine: true, farm });
    this.counter(117, 167, ink, 1);
    this.speed = this.number('speed', 286, 105, 89, farm ? ivory : ink, farm ? 700 : 600);
    this.el.append(label(286, 153, 20, this.unit, farm ? ivory : ink, 600, 2));
    this.el.append(circle(397, 115, 47, rim));
    this.slot(397, 115, 84, 84, farm ? '#171a13' : '#161310', ivory, 42);
    this.tell(397, 175, 8);
    if (farm && this.spec.counter === 'ODO') {
      this.el.append(box(201, 197, 174, 38, casework, 7), label(244, 216, 16, 'HOURS', ivory, 600, 1));
      this.hours = new Drums(g, 322, 216, 6, .92);
    }
  }

  private pair(tubes: boolean) {
    const { night, scale } = this.spec, g = this.glass, rim = tubes ? g.steel : g.dark;
    const face = g.paint(tubes ? ['#212633', '#101827', '#000309'] : ['#212222', '#161718', '#0b0c0b'], true);
    const ink = night ? tubes ? '#97dfff' : '#ffe0a5' : white, hand = tubes ? '#ff5041' : '#ffb038', red = '#fc4333';
    for (const x of [117, 347]) {
      this.el.append(circle(x, 118, 115, '#000'), circle(x, 118, 113, rim), circle(x, 118, 108, black));
      if (tubes) this.el.append(circle(x, 118, 105, g.paint(['#060811', '#272c38', '#697688'])), circle(x, 118, 98, '#668ab3'));
    }
    const style = { print: tubes ? undefined : 'wide' as const, y: 118, r: tubes ? 96 : 104, sweep: 103, face, ink, hand, red };
    this.tach = clock(g, { ...style, x: 117, scale, unit: this.what });
    this.speedometer = clock(g, { ...style, x: 347, scale: this.speedScale, speed: true, unit: this.unit });
    this.speed = this.number('speed', 347, 117, 83, ink);
    this.el.append(label(347, 163, 20, this.unit, ink, 500, 1.5));
    if (tubes) {
      this.el.append(box(181, 135, 102, 87, g.steel, 13), box(185, 139, 94, 79, black, 10));
      this.slot(232, 178, 83, 74, '#27160e', orange);
      const dots = s('g', { opacity: .42 });
      for (let x = 196; x < 272; x += 4) dots.append(box(x, 145, .9, 66, black));
      for (let y = 145; y < 213; y += 4) dots.append(box(195, y, 74, .9, black));
      this.el.append(dots, label(117, 190, 14, this.spec.counter, orange, 600, 2));
      this.mileage = new Segments(this.el, 74, 158, 7, 19, orange, true);
    } else {
      this.counter(117, 170, ink, .97);
      this.el.append(circle(232, 178, 51, '#050606'), circle(232, 178, 49, g.steel));
      this.slot(232, 178, 90, 90, '#19191a', ink, 45);
    }
    this.tell(232, 116, 8);
  }

  private sports(square: boolean) {
    const { night, scale } = this.spec, g = this.glass, hot = '#ff4b31';
    const face = square ? '#141618' : night ? '#180e11' : '#f6f6ef', ink = night ? square ? '#ffb853' : '#ff8060' : square ? white : '#191922';
    if (square) {
      this.el.append(box(2, 14, 460, 208, '#090a09', 9), box(5, 17, 454, 202, g.dark, 7), box(12, 24, 440, 188, '#070807', 4),
        box(17, 29, 196, 178, face, 4), box(219, 29, 228, 178, '#1b1c1c', 4), box(227, 39, 212, 3, '#e7661f'));
      this.tach = clock(g, { x: 115, y: 121, r: 91, sweep: 111, face, ink, red: hot, hand: '#ff7e23', print: 'square', scale, unit: this.what });
      this.counter(115, 164, ink);
      this.slot(402, 112, 66, 98, '#080907', '#ff9f36', 0);
      this.speed = this.number('speed', 293, 112, 105, ink);
      this.el.append(label(292, 178, 21, this.unit, ink, 500, 2));
      this.tell(401, 182, 9);
    } else {
      this.el.append(path('M104 35 H441 Q469 35 460 67 L426 194 Q424 202 409 202 H104Z', g.dark),
        path('M143 44 H446 L407 191 H143Z', '#0b0c10'), path('M159 166 H415 L411 181 H159Z', '#bd2229'),
        circle(118, 118, 117, g.dark), circle(118, 118, 110, '#020306'));
      this.tach = clock(g, { x: 118, y: 118, r: 105, sweep: 120, face, ink, red: '#e32822', hand: hot, scale, unit: this.what, sport: true });
      this.counter(118, 169, ink);
      this.speed = this.number('speed', 295, 106, 99, night ? '#ff8060' : white);
      this.slot(397, 106, 65, 90, '#bc232a', '#fff8e6', 11);
      this.el.append(box(253, 161, 78, 25, '#0b0c10'), label(292, 173, 20, this.unit, white, 600, 2));
      this.tell(388, 174, 9);
    }
  }

  /** Each bar is a stack of printed strokes. Only those crossed on the way from the last reading change. */
  private band(left: number, bottom: number, w: number, h: number, ink: string, slope = 0) {
    const z = this.spec.scale, n = 54, pitch = w / n;
    const rise = (q: number) => slope * Math.min(1, q * 1.6), stop = fraction(z, 0), hot = z.red === Infinity ? Infinity : fraction(z, z.red);
    const charge = this.spec.face === 'works' ? '#125047' : green;
    const background = s('g', { opacity: .21 }); this.el.append(background);
    this.zero = this.lastRev = Math.round(n * stop);
    for (let i = 0; i < n; i++) {
      const x = left + i * pitch, q = (i + .5) / n, height = h + rise(q);
      const colour = q >= hot ? '#ff4634' : q < stop ? charge : slope && q > hot - .17 && !stop ? orange : ink;
      const stroke = box(x, bottom - height, pitch * .73, height, colour, 1);
      background.append(box(x, bottom - height, pitch * .73, height, colour, 1));
      stroke.setAttribute('opacity', '0'); this.el.append(stroke); this.bar.push(stroke);
    }
    const many = (z.high - z.low) / z.step;
    for (let i = 0; i <= many; i++) {
      const q = i / many, x = left + q * w, y = bottom - h - rise(q), value = z.low + i * z.step;
      if ((many > 11 || stop && many > 9) && (i % 2 || many % 2 && i === many - 1) && i !== many && value !== 0) continue;
      const colour = q >= hot ? '#ff6048' : value < 0 ? charge : ink;
      this.el.append(label(x, y - 15, 18, mark(z, value), colour));
    }
    if (stop) this.el.append(box(left + stop * w - 2, bottom - h - rise(stop) - 3, 3, h + rise(stop) + 6, white));
  }

  private fluorescent() {
    const { el, glass: g } = this;
    el.append(box(1, 8, 462, 224, '#080908', 10), box(5, 12, 454, 215, g.dark, 7), box(13, 20, 438, 198, '#03110e', 4),
      box(25, 97, 414, 2, '#265341'), box(139, 108, 2, 96, '#265341'), box(198, 97, 2, 17, '#265341'));
    this.band(34, 88, 394, 13, green, 22);
    el.append(label(68, 36, 15, this.what, orange, 600, 1), label(81, 118, 17, 'GEAR', orange, 500, 4));
    this.slot(81, 167, 76, 78, '#071810', orange, 1);
    this.digital = new Segments(el, 262, 113, 3, 93, green);
    el.append(label(197, 137, 19, this.unit, green, 600, 1));
    this.mileage = new Segments(el, 154, 180, 7, 20, orange, true);
    el.append(label(197, 163, 14, this.spec.counter, orange, 500, 2));
  }
  private wide() {
    const g = this.glass;
    this.el.append(box(1, 21, 462, 212, '#03060a', 26), box(4, 23, 456, 206, g.paint(['#1e3045', '#0c1727', '#06101b']), 24),
      box(25, 181, 414, 1.6, '#465769'), box(26, 75, 412, 1, '#456477'));
    this.band(33, 68, 397, 10, sky);
    this.speed = this.number('speed', 130, 125, 135, white, 600);
    this.el.append(label(256, 157, 23, this.unit, sky, 600, 1), box(312, 90, 2, 76, '#465769'));
    this.slot(377, 126, 86, 95, '#183a52', '#84f6ff', 21);
    this.lcd(114, 204, white);
    this.readout = this.number('load', 346, 204, 27, sky);
    this.el.append(label(409, 204, 19, this.electric ? 'kW' : 'RPM', sky, 500, 1));
  }
  private race() {
    const g = this.glass, paper = this.spec.night ? '#ffb75f' : '#d7e496', ink = '#10180e';
    this.el.append(path('M1 64L29 6H435L463 64V212L441 234H23L1 212Z', '#080909'),
      path('M5 64L33 10H431L459 64V209L438 230H26L5 209Z', g.dark),
      box(21, 48, 422, 170, paper, 6), box(148, 102, 3, 110, ink), screw(15, 44), screw(449, 44), screw(15, 217), screw(449, 217));
    for (let i = 0; i < 15; i++) {
      const x = 50 + i * 26, bulb = circle(x, 28, 9, shift[Math.floor(i / 5)]);
      this.el.append(circle(x, 28, 11, '#08090a'), bulb); bulb.setAttribute('opacity', lit[0]); this.leds.push(bulb);
    }
    this.band(42, 94, 380, 18, ink);
    this.slot(85, 158, 106, 107, ink, paper);
    this.speed = this.number('speed', 232, 148, 107, ink);
    this.el.append(label(365, 125, 22, this.unit, ink, 700, 2), label(392, 199, 17, this.electric ? 'kW' : 'RPM', ink));
    this.readout = this.number('load', 367, 164, 37, ink);
    this.lcd(242, 200, ink);
  }
  private plain() {
    this.el.append(box(36, 31, 428, 205, '#080a0bdd'));
    this.band(60, 85, 380, 22, white);
    this.slot(107, 156, 97, 104, white, black, 1);
    this.speed = this.number('speed', 267, 148, 131, white);
    this.el.append(label(395, 178, 22, this.unit, white, 600, 2), label(395, 123, 18, this.what, '#ced2d5'));
    this.lcd(348, 212, '#ced2d5');
  }

  /** Speed in m/s, rpm or signed kW, elapsed seconds and the reading of the little counter. */
  show(speed: number, gear: number, load: number, change: boolean, time: number, reading: number, hours = 0, stride = 0, breath = 1) {
    const v = Math.abs(speed) * (this.spec.mph ? 2.236936 : 3.6), sp = Math.min(999, Math.round(v)), dt = time - this.time;
    this.time = time;
    if (sp !== this.lastSpeed) {
      if ((this.lastSpeed >= 100) !== (sp >= 100)) toggle(this.el, 'three', sp >= 100);
      this.lastSpeed = sp;
      if (this.speed) this.speed.data = numbers[sp];
      this.digital?.show(sp);
    }
    if (gear !== this.lastGear) { this.lastGear = gear; this.gear.data = this.feet && gear >= 0 ? '' : this.electric && gear >= 0 ? 'D' : gears[gear + 1] ?? String(gear); }
    this.feet?.show(speed, stride, breath);
    if (change !== this.lastShift) { this.lastShift = change; toggle(this.el, 'shift', change); }
    const z = this.spec.scale, q = fraction(z, load);
    this.speedometer?.move(fraction(this.speedScale, v), dt);
    this.tach?.move(q, dt);
    if (this.bar.length) {
      const a = this.lastRev, b = Math.round(this.bar.length * q);
      if (b !== a) {
        for (let i = Math.min(a, b); i < Math.max(a, b); i++) this.bar[i].setAttribute('opacity', (i < b) !== (i < this.zero) ? '1' : '0');
        this.lastRev = b;
      }
      if (this.leds.length) {
        const count = this.leds.length * (this.electric ? Math.max(0, load / z.high) : (load / z.red - .65) / .35);
        const n = change ? this.leds.length : Math.max(0, Math.min(this.leds.length, Math.round(count)));
        for (let i = Math.min(n, this.lastLeds); i < Math.max(n, this.lastLeds); i++) this.leds[i].setAttribute('opacity', lit[+(i < n)]);
        this.lastLeds = n;
      }
    }
    if (this.readout) {
      const n = this.electric ? Math.round(load) : Math.round(load / 100) * 100;
      if (n !== this.lastLoad) {
        if ((this.lastLoad < 0) !== (n < 0) || this.lastLoad === -Infinity) toggle(this.el, 'wins', n < 0);
        this.lastLoad = n; this.readout.data = String(n);
      }
    }
    this.hours?.show(hours);
    if (this.drums) this.drums.show(reading);
    else {
      const value = Math.floor(reading * 10 + 1e-7);
      if (value !== this.lastMileage) {
        this.lastMileage = value; this.mileage?.show(value);
        if (this.screen) this.screen.data = (value / 10).toFixed(1);
      }
    }
  }
}
