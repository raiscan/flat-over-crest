/** A pull through one gear on the options page. The needle and figures are the same ones as on the road. */
import { CAR_SPEC, type Settings } from '../../contracts.ts';
import { tuningFor } from '../../sim/tuning.ts';
import { kilowatts } from '../../sim/workshop.ts';
import { h } from '../dom.ts';
import type { RaceInfo } from '../types.ts';
import { Instruments } from './face.ts';
import { chosen, FACES, powerScale, redOf, revScale, topOf } from './scales.ts';

export class Sample {
  readonly el = h('div', 'sample');
  private frame = 0;
  hide() {
    this.el.hidden = true;
    if (this.frame) { globalThis.cancelAnimationFrame?.(this.frame); this.frame = 0; }
  }
  show(settings: Settings, installed?: RaceInfo['dials']) {
    this.hide();
    const id = installed?.car ?? settings.car, spec = CAR_SPEC[id], face = chosen(id, settings.instruments);
    const t = tuningFor(id, settings.cars[id]?.fit, settings.real), d = t.drive;
    const scale = t.electric ? powerScale(installed?.out ?? kilowatts(t), installed?.back ?? t.electric.chargePower / 1000) :
      revScale(installed?.high ?? topOf(d.limit, id), installed?.red ?? redOf(d.limit));
    const instruments = new Instruments({ feet: id === 'soletrader', face, scale, mph: settings.units === 'mph', night: !!installed?.night,
      top: installed?.top ?? d.speeds[d.speeds.length - 1], counter: id === 'bull' ? 'HOURS' : 'TRIP' });
    this.el.replaceChildren(instruments.el, h('div', 'foc-label', spec.name + '  ·  ' + FACES[face]));
    this.el.hidden = false;
    const gear = t.electric ? 1 : Math.min(3, d.speeds.length - 1);
    const end = installed?.odometer !== undefined ? scale.red : scale.red + 540;
    const start = performance.now(), moving = !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const run = (now: number) => {
      const time = (now - start) / 1000, phase = (time + 1.5) % 6;
      const v = .5 - .5 * Math.cos(Math.PI * phase / 3);
      const power = phase > 3 ? -v * .72 : v * .88;
      const value = t.electric ? power * (power < 0 ? -scale.low : scale.high) : d.idle + v * (end - d.idle);
      instruments.show((t.electric ? 45 : d.speeds[gear] / 3.6) * v, gear, value, value >= scale.red, time, 12.3 + time * .02, 0, time * 2, 1 - v);
      if (moving && this.el.isConnected && !this.el.hidden) this.frame = requestAnimationFrame(run);
    };
    run(start);
  }
}
