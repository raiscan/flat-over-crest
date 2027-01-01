/** Small things in the shed that make a noise. A handful of rings, puffs of air and moving notes, made only the first time somebody needs one. */
import { SPIN, SPIT, WHISTLE } from '../shared/bikes.ts';
import { FOOT, isStep, revolving, soles } from './footsteps.ts';
export const RATE = 24000;
const seconds = {
  fire: .94, slap: .42, slosh: .52, blub: .24, mop: .85, twang: .67, lean: .35, tip: .68, wheel: 1.52, right: .51,
  pull: .55, bounce: .99, cups: .48, feathers: .77, recline: .4, fall: 1.16, mount: .49, thump: .29, wheelie: .36, bravo: .55, pizza: .71,
  fly: .43, grunt: .49, squeak: 1.36, flap: 1, tread: 1, scrape: 1, push: 1.67, sprint: 1.04, page: .43, chatter: .29, bucket: .33,
  track: 1, crawl: 1, chain: 1, door: 1, squeal: 1, turret: 1,
  notch: .7, pump: .31, creak: .29, cowbells: 8,
  sizzle: SPIT + .1,
  spin: SPIN + .5,
  whistle: WHISTLE + .2, match: .7,
  burner: 1, jack: .79, rearup: .59, crab: .49, wallop: .57,
  chute: 1.35, ball: .95,
  hare: 1.4, fetch: 1.1, toss: 1.3, cap: .62, wave: .95, dinner: 1.62, steam: 1.75,
  ...FOOT,
};
export type Noise = keyof typeof seconds;

/** A little workshop for one sound, whether it comes from the machine or the people on it. */
export function parts(duration: number, take: number) {
  const out = new Float32Array(Math.ceil(RATE * duration));
  let seed = 0x1831cf7 ^ ((take + 1) * 0x97bb31);
  function rand() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; }
  const k = [1, .924, 1.079, .968][take], tau = 2 * Math.PI;
  // The body rings for a while. A string under tension or a bubble has nearly reached its final pitch long before it stops.
  function ring(at: number, hz: number, decay: number, loud: number, from = hz, settle = .024) {
    const fade = Math.exp(-1 / (RATE * decay)), bend = Math.exp(-1 / (RATE * settle)), end = Math.min(out.length, (at + 7 * decay) * RATE);
    if (from === hz) {
      // A struck bar needs only the two previous samples, even when many links are ringing together.
      const a = 2 * fade * Math.cos(hz * tau / RATE), b = fade * fade;
      let last = 0, previous = -loud * Math.sin(hz * tau / RATE) / fade;
      for (let i = Math.round(at * RATE); i < end; i++) {
        out[i] += last;
        const next = a * last - b * previous; previous = last; last = next;
      }
      return;
    }
    let phase = 0, df = (from - hz) * tau / RATE;
    for (let i = Math.round(at * RATE); i < end; i++) {
      out[i] += loud * Math.sin(phase);
      phase += hz * tau / RATE + df; df *= bend; loud *= fade;
    }
  }
  function air(at: number, low: number, high: number, decay: number, loud: number, rise = .001) {
    const slow = 1 - Math.exp(-tau * low / RATE), fast = 1 - Math.exp(-tau * high / RATE), fade = Math.exp(-1 / (RATE * decay));
    const start = Math.round(at * RATE), end = Math.min(out.length, start + RATE * 6 * decay);
    let a = 0, b = 0;
    for (let i = start; i < end; i++) {
      const x = rand() * 2 - 1;
      a += fast * (x - a); b += slow * (a - b);
      out[i] += loud * (a - b) * Math.min(1, (i - start) / (rise * RATE)); loud *= fade;
    }
  }
  function tin(at: number, pitch: number, loud: number) {
    air(at, 560, 8500, .014, loud * .85);
    ring(at, pitch, .055, loud * .7);
    ring(at, pitch * 2.68, .076, loud * .39);
    ring(at, pitch * 4.39, .033, loud * .49);
  }
  function bump(at: number, loud: number) {
    ring(at, 72 * k, .061, loud, 183 * k);
    air(at, 62, 770, .046, loud * 2); air(at + .003, 650, 6520, .013, loud * .6);
  }
  function spring(at: number, hz: number, loud: number) {
    // Hard winding at first, then slack. Two coils beat against one another.
    ring(at, hz, .17, loud, hz * 2.45, .128);
    ring(at, 1.031 * hz, .14, -.59 * loud, hz * 2.46, .127);
    ring(at, 2.81 * hz, .118, .58 * loud, hz * 5.5, .105);
    ring(at, 5.39 * hz, .081, .22 * loud, hz * 8.2, .078);
  }
  function drops(at: number, count: number, loud: number) {
    for (let i = 0; i < count; i++) {
      const hz = 340 + 1360 * rand();
      ring(at + rand() * .23, hz, .01 + rand() * .013, loud * (.3 + .7 * rand()), hz * .52, .017);
    }
  }
  return { out, rand, k, ring, air, tin, bump, spring, drops };
}

/** One of four takes. A row of impacts rings across the join, so allow a little extra and fold the tail back in. */
export function strike(what: Noise, take: number): Float32Array {
  const loop = what === 'flap' || what === 'tread' || what === 'scrape' || what === 'track' || what === 'crawl' || what === 'chain' || what === 'door' || what === 'burner' || revolving(what);
  const p = parts(seconds[what] + (loop ? .4 : 0), take);
  const { out, rand, k, ring, air, tin, bump, spring, drops } = p;
  const tau = 2 * Math.PI;
  if (isStep(what)) soles(what, p, RATE);
  else switch (what) {
    case 'pump':
      air(.01, 570, 4880, .077, .48, .036); ring(.085, 844 * k, .032, .24, 401 * k, .055);
      tin(.21, 1570 * k, .17);
      break;
    case 'creak':
      for (let n = 0; n < 9; n++) ring(.014 * n, 320 * k + 9 * n, .021, .38, 193 * k, .009);
      break;
    case 'burner':
      // A bed of short overlapping puffs. Most of the energy is below the engine's bark.
      for (let i = 0; i < 39; i++) {
        const at = (i + rand()) / 39;
        air(at, 36, 486, .062, .95 + .43 * rand(), .013);
        air(at, 510, 3270, .029, .21 * rand(), .009);
        ring(at, 53 + 36 * rand(), .049, .16, 133, .03);
      }
      break;
    case 'jack':
      air(0, 220, 3700, .11, .72); tin(.03, 815 * k, .28); tin(.076, 470 * k, .18);
      ring(.075, 166 * k, .14, .43, 49, .075); bump(.094, .45);
      break;
    case 'rearup':
      for (let i = 0; i < 12; i++) ring(i * (.023 - i * .00071), 64 * k + i * 4, .043, .57, 92 + i * 8);
      air(.012, 83, 1700, .132, .78, .036);
      break;
    case 'crab':
      for (const t of [0, .19]) { tin(t, 730 * k, .51); ring(t, 392 * k, .061, .26, 146, .048); air(t, 300, 3600, .041, .56); }
      break;
    case 'wallop':
      for (const t of [0, .062]) { ring(t, 38 * k, .091, .8, 112); air(t, 36, 490, .066, .92); }
      tin(.095, 330 * k, .13); air(.085, 550, 4300, .088, .28);
      break;
    case 'fire':
      // The gas front, the hollow of the barrel and the long rumble. The block then slides and shuts.
      air(0, 250, 9200, .018, 1.16, .0004); air(.004, 48, 1740, .091, 1.38);
      ring(.002, 49 * k, .146, .59, 172 * k, .025); ring(.003, 83 * k, .095, .32, 116 * k);
      air(.018, 33, 277, .197, 1.71); air(.31, 560, 2900, .053, .36, .019);
      tin(.32, 366 * k, .19); tin(.395, 474 * k, .4); bump(.4, .23);
      break;
    case 'slap':
      bump(0, .29); ring(.008, 132 * k, .042, .41, 516);
      air(0, 270, 5800, .041, .89); air(.016, 136, 1100, .074, .57);
      drops(.021, 19, .12); ring(.15, 413 * k, .032, .17, 192);
      break;
    case 'slosh':
      air(0, 161, 2600, .103, .52, .044); air(.202, 248, 2340, .06, .37, .021);
      drops(.032, 21, .089); ring(.216, 1150 * k, .051, .048);
      break;
    case 'blub':
      ring(0, 532 * k, .042, .27, 146 * k, .043); ring(.004, 1066 * k, .021, .083, 298 * k);
      break;
    case 'mop':
    case 'fall': {
      const belt = what === 'mop', length = belt ? .61 * k : .88 * k;
      if (belt) { bump(0, .18); tin(.037, 719 * k, .12); }
      else { air(0, 640, 3800, .15, .22, .032); bump(length + .07, .34); }
      let phase = 0, wobble = 0;
      for (let i = 0; i < RATE * length; i++) {
        const t = i / (RATE * length);
        wobble += ((2 * rand() - 1) - wobble) * .044;
        const hz = belt ? 1090 + 799 * Math.sin(t * 2.6) + 310 * wobble + 42 * Math.sin(73 * t)
          : 521 + 987 * Math.sin(3.63 * t) + 20 * Math.sin(37 * t);
        phase += tau * hz * k / RATE;
        const loud = Math.min(1, t * 23, (1 - t) * 7) * (belt ? .067 + .035 * Math.sin(45 * t) : .126);
        out[i + .04 * RATE] += loud * (Math.sin(phase) + (belt ? .48 : .13) * Math.sin(2 * phase) + .38 * wobble);
      }
      break;
    }
    case 'twang':
      for (let n = 1; n < 8; n++) ring(.004, k * 135 * n * (1 + n * n * .0008), .129 / Math.sqrt(n), .31 / n, k * 326 * n, .075);
      tin(.049, 897 * k, .116); tin(.19, 860 * k, .063);
      break;
    case 'lean':
      air(0, 110, 2400, .072, .46, .022);
      for (let i = 0; i < 8; i++) ring(.013 * i, 278 + 28 * i, .011, .17, 182 + 29 * i);
      tin(.16, 336 * k, .23);
      break;
    case 'tip':
      bump(0, .39); air(.025, 218, 4940, .112, .72);
      for (let i = 0; i < 9; i++) tin(i * .042 + .023 * rand(), 282 + 290 * rand(), .26 / (1 + .31 * i));
      break;
    case 'wheel':
      for (let t = 0, step = .061 * k; t < 1.38; t += step, step *= 1.086)
        tin(t, 1250 * k, (.167 + .062 * rand()) * (1 - t * .42));
      break;
    case 'right':
      bump(0, .19); spring(.016, 209 * k, .167); bump(.205, .29); tin(.268, 412 * k, .18);
      break;
    case 'pull':
      // The pawl catches, the cord flies out and the wooden handle knocks against the case.
      tin(0, 613 * k, .15); air(.021, 258, 3850, .14, .42, .083);
      for (let i = 0; i < 12; i++) {
        const t = .015 + .038 * i - .0016 * i * i;
        ring(t, (195 + 35 * i) * k, .012, .136); air(t, 490, 4310, .007, .202);
      }
      bump(.105, .18); bump(.244, .235); tin(.395, 403 * k, .151);
      break;
    case 'bounce':
      bump(0, .22); ring(.011, 633 * k, .044, .23, 117, .033);
      spring(.082, 184 * k, .26); spring(.141, 267 * k, .133);
      for (let n = 0; n < 14; n++) {
        const t = .18 + rand() * .69, hz = 561 + 968 * rand();
        ring(t, hz, .012, .153, hz * .47, .005); air(t, 780, 5500, .009, .12);
      }
      break;
    case 'cups':
      for (let i = 0; i < 3; i++) {
        const t = .095 * i * k;
        ring(t, 1413 * k, .077, .129 / (i + 1)); ring(t, 2726 * k, .039, .142 / (i + 1));
        ring(t + .009, 2222 * k, .05, .105 / (i + 1));
      }
      break;
    case 'feathers':
      air(0, 170, 4500, .144, .56, .023); spring(.03, 347 * k, .14);
      for (let n = 0; n < 14; n++) air(.12 + .41 * rand(), 1820, 5100, .016, .21, .013);
      break;
    case 'recline':
      for (let i = 0; i < 6; i++) tin((.022 + .003 * i) * i, 705 * k, .096);
      bump(.218, .19);
      break;
    case 'mount':
      air(0, 320, 3200, .075, .39, .017); ring(.026, 598 * k, .051, .119, 187, .048);
      bump(.148, .24); tin(.156, 578 * k, .166);
      break;
    case 'thump': bump(0, .29); tin(.042, 672 * k, .13); break;
    case 'wheelie':
      tin(0, 496 * k, .137); ring(.013, 904 * k, .053, .12, 266, .084);
      air(.018, 504, 4350, .071, .24, .014);
      break;
    case 'bravo':
      tin(0, 1037 * k, .136); tin(.114, 1582 * k, .176); ring(.117, 1587 * k, .105, .104);
      break;
    case 'fly':
    case 'grunt': {
      // A train of uneven pulses through the throat and snout. The mouth opens wide then snaps shut.
      const up = what === 'fly', length = up ? .239 : .366;
      bump(0, up ? .21 : .31);
      for (let t = 0; t < length; ) {
        const u = t / length, open = Math.sin(Math.PI * u), breath = (.36 + .64 * open) * (.83 + .17 * rand());
        const hz = (up ? 131 + 89 * open - 31 * u : 63 + 59 * (1 - u) ** 3) * k;
        ring(.022 + t, hz, .006, .21 * breath);
        ring(.022 + t, (up ? 412 + 289 * open : 323 + 71 * open) * k, .0035, .19 * breath);
        ring(.022 + t, (up ? 980 + 786 * u : 833 + 105 * open) * k, .0021, .142 * breath);
        air(.022 + t, 261, up ? 2860 : 1330, .0027, .36 * breath);
        t += (.91 + .18 * rand()) / hz;
      }
      if (up) air(.252, 1120, 5840, .021, .32);
      break;
    }
    case 'squeak': {
      // Past the driver, away over the road and back. The last little catch is the leap onto the shoulders.
      let phase = 0, rasp = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / out.length, away = Math.sin(Math.PI * t), breath = Math.min(1, t * 18, (1 - t) * 12);
        rasp += (rand() - .5 - rasp) * .19;
        phase += tau * k / RATE * (861 + 205 * Math.sin(6.7 * t) - 386 * away + 26 * Math.sin(61 * t) + 258 * rasp);
        out[i] = breath * (1 - .76 * away) * (.172 * Math.sin(phase) + .108 * Math.sin(phase * 2) + .048 * Math.sin(phase * 3) + .22 * rasp);
      }
      air(.021, 410, 5800, .121, .33, .018); bump(.619, .148);
      break;
    }
    case 'flap':
      for (let i = 0; i < 5; i++) {
        const t = i * .2;
        air(t, 85, 1210, .047, .89, .018); air(t + .079, 440, 3820, .035, .39, .011);
        ring(t + .018, 84 * k, .041, .123, 164 * k);
      }
      break;
    case 'tread':
      // Twenty-four blocks in one turn. A low thrum and the occasional harder slap at the seam.
      for (let i = 0; i < 288; i++) {
        const t = i / 288, a = .6 + .4 * rand();
        ring(t, 146, .004, .067 * a); air(t, 63, 395, .009, .41 * a);
        if (i % 6 === 0) ring(t, 51, .013, .099 * a, 92, .006);
      }
      break;
    case 'scrape':
      for (let i = 0; i < 84; i++) {
        const t = (i + rand()) / 84;
        air(t, 590, 7500, .014, .26 * rand()); ring(t, 396 * k, .019, .111 * rand(), 1280 * k);
      }
      break;
    case 'pizza':
      tin(0, 480 * k, .24); spring(.023, 377 * k, .13);
      air(.092, 250, 4700, .132, .37, .06); ring(.135, 475 * k, .119, .139, 1450, .24);
      for (let i = 0; i < 7; i++) air(.091 + i * .067, 220, 3120, .021, .27, .009);
      break;
    case 'push':
    case 'sprint': {
      const fast = what === 'sprint';
      air(.018, 114, 4100, .061, .39, .028); spring(.012, 227 * k, .13);
      for (let i = 0; i < (fast ? 2 : 8); i++) {
        const t = (fast ? .26 + .193 * i : .35 + .133 * i - .0037 * i * i) + .018 * rand();
        bump(t, i % 2 ? .179 : .228);
        air(t + .028, 370, 4900, .027, .32, .005);
      }
      const hop = fast ? .603 : 1.21;
      ring(hop, 750 * k, .061, .143, 253, .059); bump(hop + .169, .27); tin(hop + .186, 479 * k, .142);
      break;
    }
    case 'page':
      for (let n = 0; n < 6; n++) air(n * .051, 570 + rand() * 1020, 5100, .029, .38 - n * .051, .012);
      break;
    case 'notch':
      // The strut jumps out, the canvas takes the weight with a creak, and it falls into the next notch.
      ring(0, 820 * k, .012, .3, 1240 * k, .006); air(0, 700, 5200, .006, .5); for (let n = 0; n < 9; n++) ring(.05 + n * .024 + .01 * rand(), (210 + 34 * n) * k, .02, .06 + .008 * n, (320 + 40 * n) * k, .012);
      air(.06, 260, 1700, .11, .3, .05); ring(.31, 540 * k, .026, .42, 900 * k, .007); ring(.31, 1310 * k, .013, .2); air(.31, 500, 6200, .008, .8); bump(.315, .2); ring(.39, 560 * k, .018, .14, 880 * k, .007);
      break;
    case 'sizzle':
      // Into the pan: a rush of fat that settles, and it spits.
      air(0, 2400, 9800, .55, .3, .05); air(.12, 900, 4200, .4, .12, .1); tin(0, 640 * k, .1);
      for (let n = 0; n < 44; n++) { const t = .06 + (SPIT - .3) * rand() ** 1.25, loud = .05 + .16 * rand() ** 3; air(t, 1800, 9000, .004 + .006 * rand(), loud * 2.2); if (n % 4 === 0) ring(t, (900 + 1500 * rand()) * k, .006, loud * .8, 2600, .004); }
      break;
    case 'spin': {
      // The drum: a hum that climbs for a second and a half with something knocking about in it, then it runs down.
      for (const [f, loud] of [[1, .11], [2.02, .05], [3.98, .028]] as const) { let phase = 0; for (let i = 0; i < out.length; i++) { const t = i / RATE, up = Math.min(1, t / SPIN), hz = (62 + 330 * up * up - 420 * Math.max(0, t - SPIN)) * f * k; phase += hz * 2 * Math.PI / RATE; out[i] += loud * Math.min(1, t / .1) * Math.max(0, 1 - Math.max(0, t - SPIN) / .5) * Math.sin(phase); } }
      air(.1, 500, 4600, .5, .16, .7); for (let n = 0, t = .1; t < SPIN; n++, t += .24 * .86 ** n + .035) { bump(t, .07); ring(t, 190 * k, .03, .09, 260 * k); }
      break;
    }
    case 'match':
      // Scratched along the box, and it flares up.
      for (let n = 0; n < 26; n++) air(.03 + n * .0062, 1500, 9000, .003, .16 + .012 * n); air(.19, 500, 7800, .11, .6, .012); air(.22, 200, 1300, .2, .3, .05);
      break;
    case 'whistle':
      // The lid dances on the steam below the whistle of the horn: tin on copper, faster and faster, and a long breath.
      air(.02, 700, 7600, .7, .26, .5); air(.3, 1800, 9400, .6, .16, .4);
      for (let t = .16, gap = .15; t < WHISTLE - .1; t += gap, gap = Math.max(.045, gap * .93)) { tin(t, (690 + 60 * rand()) * k, .05 + .05 * rand()); }
      break;
    case 'chute':
      // The ring, a rustle that gets faster and faster while the cloth runs out, and then all of the air at once.
      tin(0, 655 * k, .22); air(.03, 420, 5200, .04, .4, .004);
      for (let t = .07, gap = .052; t < .41; t += gap, gap *= .86) { air(t, 500, 6800, .016, .2 + .9 * t, .004); ring(t, 240 * k, .008, .1); }
      ring(.42, 41 * k, .13, .9, 148 * k, .03); air(.42, 40, 620, .12, 1.7, .004); air(.42, 500, 5200, .05, .7, .002);
      for (const hz of [96, 143]) ring(.45, hz * k, .16, .22, hz * 1.7 * k, .09);
      for (let n = 0; n < 7; n++) air(.6 + n * .093 + .02 * rand(), 110, 1900, .03, .5 - .05 * n, .01);
      break;
    case 'ball':
      // Rubber on concrete, each hop shorter than the one before.
      for (const [t, loud] of [[0, .5], [.34, .36], [.58, .24], [.74, .15]] as const) {
        ring(t, 172 * k, .07, loud, 340 * k, .02); ring(t, 612 * k, .028, loud * .4); air(t, 280, 2600, .014, loud);
      }
      break;
    case 'hare':
      for (const t of [0, .16]) { ring(t, 1210, .15, .21); ring(t, 2984, .077, .114); }
      air(.09, 352, 3400, .51, .34, .13); break;
    case 'fetch':
      // A short rising whistle, then two barks from the rack.
      ring(0, 1970 * k, .067, .26, 1180, .063);
      for (const t of [.32, .61]) {
        air(t, 510, 1940, .057, .34, .019);
        for (let i = 1; i <= 7; i++) ring(t, 241 * k * i, .044, .39 / (1 + Math.abs(i - 3)), 513 * k * i, .047);
      }
      break;
    case 'toss':
      // Leaves through the air, one bunch after the other. The first of them are down before the last sets off.
      for (let n = 0; n < 6; n++) { const t = n * .072; air(t, 640, 5200, .046, .4, .022); ring(t, 214 * k, .02, .1, 96); air(t + .62 + .05 * rand(), 180, 2100, .03, .34); ring(t + .63, 128 * k, .021, .13, 260); }
      break;
    case 'cap':
      // Cloth, the click of the peak, and somebody clears his throat.
      air(0, 260, 2600, .07, .34, .03); ring(.10, 520 * k, .02, .16, 240); air(.36, 240, 2300, .05, .22, .02); ring(.44, 470 * k, .018, .13, 230); bump(.45, .1);
      break;
    case 'wave':
      // Six bumps from front to back, each a little lower, and the bellows breathe between them
      for (let n = 0; n < 6; n++) { const t = n * .11, hz = 236 - 19 * n; air(t, 150, 1500, .05, .36, .03); ring(t + .03, hz * k, .05, .19, hz * .55, .05); bump(t + .3, .13); }
      break;
    case 'cowbells':
      // A clapper hits each side of a squat iron bell as it swings. Several of them, all out of step.
      for (const hz of [483, 582, 672, 831]) {
        const width = .13 + rand() * .064;
        for (let t = rand() * .92; t < 7.69; t += .21 + rand() * 1.17) {
          const strike = (at: number, power: number) => {
            tin(at, hz, power);
            ring(at, hz * 1.54, .16, power * .78);
            ring(at, hz * 2.87, .098, power * .55);
            ring(at, hz * 4.18, .064, power * .32);
          };
          const loud = .19 + .18 * rand();
          strike(t, loud); strike(t + width, loud * (.49 + .25 * rand()));
        }
      }
      break;
    case 'dinner':
      // Five pans on their hooks. They ring for longer than anybody wants, and meet each other again on the way back.
      [0, .07, .13, .22, .31, .52, .61, .78, .97, 1.12].forEach((t, n) => { const hz = [612, 838, 1104, 726, 951][n % 5]! * k, loud = .24 / (1 + .3 * n); tin(t, hz, loud); ring(t, hz * 1.51, .21, loud * .5); ring(t + .002, hz * 2.74, .13, loud * .36); });
      break;
    case 'steam':
      // Two irons, one after the other: a click, and all of it at once
      for (const t of [0, .84]) { tin(t, 905 * k, .1); air(t + .02, 1700, 9500, .16, .8, .05); air(t + .05, 520, 3000, .1, .24, .04); }
      break;
    case 'chatter':
    case 'bucket':
      for (let n = 0; n < 5; n++) {
        const t = n * .039 + .016 * rand();
        if (what === 'bucket') tin(t, 712 * k, .143 / (1 + n * .27));
        else { ring(t, 1164 + 188 * rand(), .009, .15); air(t, 536, 4570, .012, .21); }
      }
      break;
    case 'track':
    case 'crawl':
    case 'chain':
    case 'door': {
      const tracks = what === 'track' || what === 'crawl', door = what === 'door', count = what === 'crawl' ? 14 : tracks ? 70 : door ? 11 : 96;
      // A long row of unequal links. The last impulse also rings across the join.
      for (let n = 0; n < count; n++) {
        const t = (n + .12 * rand()) / count, a = (.38 + .56 * rand()) * (n % 5 ? .73 : 1);
        if (door) {
          bump(t, a * .43); tin(t + .018, 418, a * .61);
        } else {
          air(t, tracks ? 390 : 1680, 8790, .0034, a);
          ring(t, tracks ? 493 : 2136, .009, a * .39);
          ring(t + .002, tracks ? 1540 : 3480, .0058, a * .28);
          if (tracks) ring(t, 124, .014, a * .49, 286, .008);
        }
      }
      break;
    }
    case 'turret':
    case 'squeal': {
      const motor = what === 'turret';
      let phase = 0;
      for (let i = 0; i < RATE; i++) {
        const t = tau * i / RATE, chatter = Math.sin((motor ? 29 : 13) * t);
        phase += tau / RATE * (motor ? 396 + 7 * chatter : 1381 + 71 * Math.sin(4 * t) + 24 * chatter + 298 * (rand() - .5));
        out[i] = (.29 * Math.sin(phase) + .126 * Math.sin(phase * 2) + .09 * Math.sin(phase * 3) + .11 * (2 * rand() - 1)) *
          (motor ? .82 + .18 * chatter : .61 + .23 * chatter + .16 * Math.sin(7 * t));
      }
    }
  }
  // A soft ceiling for the pile-up of impacts.
  if (loop) for (let i = RATE; i < out.length; i++) out[i - RATE] += out[i];
  const end = loop ? RATE : out.length;
  for (let i = 0; i < end; i++) {
    const x = out[i];
    out[i] = x / (1 + .59 * Math.abs(x)) * (loop ? 1 : Math.min(1, i / 32, (end - 1 - i) / 149));
  }
  return loop ? out.subarray(0, end) : out;
}

const banks = new WeakMap<BaseAudioContext, Map<Noise, AudioBuffer[]>>();
/** Shared by the field. No allocation on a second visit to the same take. */
export function sound(ctx: BaseAudioContext, name: Noise, take: number): AudioBuffer {
  let bank = banks.get(ctx);
  if (!bank) banks.set(ctx, bank = new Map());
  let row = bank.get(name);
  if (!row) bank.set(name, row = []);
  if (row[take]) return row[take];
  const pcm = strike(name, take);
  const buffer = ctx.createBuffer(1, pcm.length, RATE);
  buffer.getChannelData(0).set(pcm);
  return row[take] = buffer;
}
