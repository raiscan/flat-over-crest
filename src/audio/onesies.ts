/** The passenger on the Piggyback, doing a very serious impression of the animal on the hood. */
import type { CoDriverId } from '../contracts';
import { parts, RATE } from './foley';

// Rory still uses the original oscillator in horn.ts and the pig in foley.ts.
type Mate = Exclude<CoDriverId, 'rory'>;
type Action = 'call' | 'fly' | 'grunt' | 'squeak' | 'flap';
const duration: Record<Mate, number> = {
  gran: .83, arthur: .37, hamish: 1.16, veikko: .66, ravi: .86, dai: 1.19, nigel: .73,
  gravel: .88, fabian: .73, penny: .8, declan: .64, monty: .94, isla: .69,
};

/** The takes belong to the passenger. Changing seats lets the old ones go. */
export class Passenger {
  private readonly bank: Partial<Record<Action, AudioBuffer[]>> = {};
  constructor(private readonly ctx: BaseAudioContext, private readonly who: Mate) {}

  get(action: Action, take: number) {
    if (action === 'flap') take = 0; // In the garage we hear one turn of the same loop used on the road.
    const row = this.bank[action] ??= [];
    if (row[take]) return row[take];
    const a = costume(this.who, action, take), buffer = this.ctx.createBuffer(1, a.length, RATE);
    buffer.getChannelData(0).set(a);
    return row[take] = buffer;
  }
}

// The two strongest resonances of the mouth and how much of the top gets through.
const mouth = {
  mm: [260, 1010, .13], oo: [345, 760, .26], oh: [502, 944, .41], ah: [803, 1320, .73],
  aw: [668, 1016, .58], eh: [616, 1890, .77], ih: [408, 2093, .61], ee: [329, 2436, .5],
};
type Vowel = keyof typeof mouth;

export function costume(who: Mate, what: Action, take: number): Float32Array {
  const call = what === 'call', up = what === 'fly', down = what === 'grunt', away = what === 'squeak', loop = what === 'flap';
  const length = call ? duration[who] : away ? 1.36 : loop ? 1 : down ? .54 : .42;
  const { out, k, rand, ring, air, bump, tin, drops } = parts(length + (loop ? .44 : 0), take);
  const tau = Math.PI * 2;

  // The folds come together once a cycle. Each puff sets the throat, then the mouth, ringing.
  // For a growl, let one fold lag behind the other so alternate puffs die away.
  function say(at: number, seconds: number, pitch: number[], from: Vowel, to: Vowel, level = 1, growl = 0, trill = 0) {
    const a = mouth[from], b = mouth[to], vibrato = 5.3 + rand() * 1.7;
    for (let t = 0, n = 0; t < seconds; n++) {
      const u = t / seconds, p = u * (pitch.length - 1), i = Math.floor(p);
      const open = Math.sin(Math.PI * u), s = Math.min(1, u * 1.44), blend = s * s * (3 - 2 * s);
      const rise = 1 + .019 * Math.sin(tau * vibrato * t) + (rand() - .5) * (.016 + growl * .23);
      const hz = k * rise * (pitch[i] + (p - i) * (pitch[i + 1] - pitch[i]));
      const start = at + t, shape = Math.min(1, t / .009, (seconds - t) / .024) * (.69 + .31 * open);
      const breath = level * shape * (trill ? .68 + .32 * Math.cos(trill * tau * t) : 1) * (1 - (n % 2) * growl * .7);
      const f1 = a[0] + blend * (b[0] - a[0]), f2 = a[1] + blend * (b[1] - a[1]);
      const top = (a[2] + blend * (b[2] - a[2])) * breath * Math.sqrt(205 / hz);
      ring(start, hz, .42 / hz, .48 * breath);
      ring(start, f1 * (.93 + .12 * open) * k, .0037, .29 * top);
      ring(start, f2 * (1.04 - .07 * open), .002, .22 * top);
      ring(start, 2870 + f1 * .34, .0012, .073 * top);
      air(start, 210, 2890, .0031, .13 * top + .64 * growl * breath);
      t += 1 / hz;
    }
  }

  function hiss(at: number, seconds: number, loud: number) {
    for (let t = 0; t < seconds; t += .013) {
      const u = t / seconds;
      air(at + t, 1800 + 1660 * u, 8200 - 2270 * u, .009, loud * Math.sin(Math.PI * u) ** .56, .004);
    }
  }
  function bells(at: number, amount: number) {
    for (let n = 0; n < 3; n++) {
      const hz = [1208, 1761, 2174][n] * (1 + .07 * rand()), t = at + n * .021 * k;
      ring(t, hz, .07, amount * .56); ring(t, hz * 1.037, .046, amount * .32); ring(t, hz * 2.67, .034, amount * .23);
    }
  }
  function cup(at: number, amount: number) {
    for (let n = 0; n < 3; n++) {
      const t = at + .037 * n * k, a = amount / (1 + .64 * n);
      ring(t, 1640 * k, .073, a); ring(t, 2675 * k, .046, a * .55); ring(t + .006, 1010 * k, .04, a * .7);
    }
  }
  function click(at: number, amount: number) {
    ring(at, 840 * k, .017, amount, 1760 * k, .005); air(at, 812, 4740, .006, amount * 1.5);
  }
  function chatter(at: number, count: number, hz: number) {
    for (let i = 0; i < count; i++) {
      const f = hz * (.83 + .25 * rand());
      say(at, .052, [f, 1.38 * f, .66 * f], 'ee', 'ih', .82);
      click(at + .042, .11);
      at += (.061 + .027 * rand()) * k;
    }
  }

  if (call) switch (who) {
    case 'gran':
      for (const t of [0, .155]) {
        say(t, .096, [210, 383 + 540 * t, 169], 'aw', 'oh', .91, .18);
        click(t + .087, .24);
      }
      say(.303, .465, [257, 525, 575, 682, 771, 620, 208], 'ah', 'eh', .88, .36, 24);
      break;
    case 'arthur':
      // One wuff, and immaculate diction.
      air(0, 130, 810, .036, .44, .016);
      say(.021, .174, [129, 236, 469, 405, 169, 121], 'oo', 'aw', 1.28, .52);
      air(.127, 188, 2850, .045, .66, .018); hiss(.152, .142, .38);
      break;
    case 'hamish':
      say(0, .324, [77, 85, 97, 114], 'mm', 'oh', .93, .28);
      say(.303, .812, [113, 132, 129, 124, 108, 76, 62], 'aw', 'oo', 1.05, .68);
      air(.88, 110, 690, .068, .36, .04);
      break;
    case 'veikko':
      bells(.008, .15);
      say(.045, .189, [128, 166, 104, 79], 'eh', 'oo', 1, .81, 38);
      say(.228, .112, [91, 78, 66], 'oh', 'mm', .83, .76);
      air(.286, 634, 2470, .047, .62); bells(.346, .22);
      break;
    case 'ravi':
      say(.027, .76, [107, 115, 115, 126, 148, 134, 108], 'mm', 'mm', .88);
      break;
    case 'dai':
      air(.006, 89, 1250, .22, .9, .083);
      say(.043, .739, [69, 111, 203, 172, 148, 94, 61], 'ah', 'aw', 1.26, .95, 31);
      air(.326, 184, 3890, .154, .71, .09);
      // Runs out of fire.
      air(.933, 265, 3910, .032, .75);
      say(.939, .117, [311, 222, 131], 'eh', 'oh', .68, .55);
      break;
    case 'nigel':
      say(.012, .272, [118, 243, 250, 243, 168], 'ah', 'aw', 1.06, .54);
      say(.369, .247, [223, 211, 94, 72], 'oh', 'mm', 1.25, .55);
      air(.581, 180, 1350, .038, .63);
      break;
    case 'gravel':
      say(0, .141, [196, 241, 310], 'mm', 'oo', .77, .07, 33);
      say(.141, .371, [337, 441, 420, 384, 319], 'oo', 'mm', 1);
      say(.581, .243, [274, 302, 225], 'oo', 'mm', .84, .04, 28);
      break;
    case 'fabian':
      say(.017, .618, [238, 311, 369, 379, 404, 401, 378, 269, 214], 'eh', 'aw', 1.06, .083);
      say(.605, .07, [197, 143], 'aw', 'mm', .57);
      break;
    case 'penny':
      air(0, 251, 1680, .056, .45);
      say(.023, .207, [273, 576, 537], 'ah', 'ih', .84, .41, 31);
      say(.274, .47, [388, 717, 634, 713, 572, 362, 248], 'eh', 'ah', .96, .59, 37);
      break;
    case 'declan':
      say(.011, .287, [156, 190, 138, 103], 'ih', 'aw', 1.08, .61, 42);
      ring(.281, 220 * k, .038, .32, 97, .022);
      say(.373, .166, [265, 452, 378, 306], 'ee', 'ih', .96, .27, 46);
      click(.531, .21);
      break;
    case 'monty':
      hiss(.008, .532, 1.18);
      say(.581, .101, [104, 154, 137], 'eh', 'mm', .95, .86);
      say(.708, .178, [181, 143, 102], 'eh', 'mm', .8, .7);
      break;
    case 'isla':
      chatter(.011, 4, 899); chatter(.394, 3, 1115);
      break;
  }
  if (up || down) {
    const t = up ? .032 : .055;
    bump(0, who === 'hamish' && down ? .55 : up ? .17 : .27);
    switch (who) {
      case 'gran':
        if (up) { air(.02, 123, 2290, .08, .41); click(.167, .19); }
        else { say(.029, .128, [292, 175, 113], 'eh', 'oh', .54); tin(.192, 668 * k, .18); click(.241, .29); }
        break;
      case 'arthur':
        cup(t, up ? .128 : .21); if (down) cup(.196, .116);
        break;
      case 'hamish':
        air(.031, 86, 820, .109, .92, .042);
        if (down) { bump(.092, .31); say(.081, .316, [91, 62, 74], 'oh', 'mm', .74, .47); }
        break;
      case 'veikko':
        for (let i = 0; i < 3; i++) { bump(.065 * i, .12); bells(.076 * i, .139); }
        if (down) bells(.239, .13);
        break;
      case 'ravi':
        air(.021, 108, 725, .08, .44);
        // A second, smaller head catches up.
        ring(up ? .241 : .379, 257 * k, .047, .137, up ? 109 : 387, .061);
        break;
      case 'dai':
        air(.022, 119, 2990, .073, .65, .024);
        if (down) { say(.039, .156, [138, 89], 'ah', 'oo', .58, .49); air(.261, 442, 4840, .057, .49); }
        break;
      case 'nigel':
        bump(.059, .18); air(.083, 242, 2850, .041, .56);
        if (down) say(.052, .122, [136, 89], 'aw', 'mm', .68, .61);
        click(up ? .17 : .266, .22);
        break;
      case 'gravel':
        if (up) { air(.055, 163, 5570, .022, 1.13); bump(.058, .31); }
        else say(.061, .235, [287, 222, 187], 'oo', 'mm', .41, .1, 32);
        // The chain arrives last.
        for (let i = 0; i < 7; i++) tin((up ? .13 : .272) + rand() * .092, 730 + 720 * rand(), .064);
        break;
      case 'fabian':
        air(.03, 492, 4800, .083, .34, .029);
        for (let i = 0; i < 11; i++) ring(.04 + .21 * rand(), 1460 + 1690 * rand(), .034, .046);
        if (down) click(.083, .181);
        break;
      case 'penny':
        air(.012, 373, 2560, .068, .56, .021); bump(.051, .16);
        if (down) { air(.092, 198, 5150, .106, .47); bump(.176, .21); }
        break;
      case 'declan':
        ring(t, (up ? 425 : 132) * k, .077, .33, up ? 111 : 385, .037);
        drops(.039, 8, .094); if (down) { click(.232, .17); click(.267, .141); }
        break;
      case 'monty':
        hiss(t, up ? .262 : .16, .48);
        if (down) { ring(.218, 177 * k, .053, .191, 356); click(.286, .132); }
        break;
      case 'isla':
        air(t, 409, 3220, .093, .46, .019); chatter(up ? .116 : .186, up ? 2 : 3, 869);
        break;
    }
  }

  if (loop) {
    // Round the wingbeats to whole cycles per second. The dragon's little wings hum both ways.
    const beats = who === 'gran' ? 8 : who === 'gravel' ? 5 : who === 'dai' ? 13 : 0;
    const sweeps = who === 'dai' ? 2 * beats : beats;
    if (sweeps) {
      for (let i = 0; i < sweeps; i++) {
        const t = i / sweeps;
        air(t, 155, 2220, .21 / sweeps, .58, .042 / sweeps); ring(t, 124 * k, .2 / sweeps, .112, 219);
      }
    } else {
      // A whole rug in the wind, down to a strip of felt.
      const hz = who === 'hamish' || who === 'nigel' ? 710 : who === 'isla' || who === 'monty' ? 2620 : 1380;
      for (let i = 0; i < 9; i++) air(i / 9, 143, hz, .061, .29, .02);
    }
    if (who === 'dai') {
      for (let i = 0; i < RATE; i++) {
        const t = tau * i / RATE, p = 182 * t + .31 * Math.sin(t * sweeps);
        out[i] += (.095 * Math.sin(p) + .048 * Math.sin(2 * p)) * (.78 + .22 * Math.sin(t * beats));
      }
    }
    if (who === 'veikko') for (let i = 0; i < 5; i++) bells(.2 * i + .023 * rand(), .129);
    if (who === 'arthur') cup(.41, .045);
    if (who === 'gran') { click(.173, .068); click(.641, .083); }
  }

  if (away) {
    // The same somersault lasts 1.4 seconds for everybody. Keep the accent through the turn.
    switch (who) {
      case 'gran': say(.012, 1.29, [473, 711, 429, 241, 550, 786, 338], 'aw', 'eh', .95, .33, 18); click(1.24, .31); break;
      case 'arthur': say(.014, 1.27, [369, 657, 321, 172, 449, 597, 242], 'oo', 'aw'); cup(.176, .144); cup(1.09, .23); break;
      case 'hamish': say(.01, 1.32, [151, 208, 123, 78, 92, 162, 81], 'ah', 'oo', 1.1, .68); break;
      case 'veikko':
        for (let n = 0; n < 8; n++) bells(.161 * n, .18);
        say(.014, 1.274, [216, 150, 86, 217, 107], 'eh', 'oh', .93, .66, 27);
        break;
      case 'ravi': say(.019, 1.28, [132, 177, 102, 118, 155, 119], 'mm', 'oo', .85); break;
      case 'dai':
        say(.011, .906, [258, 348, 118, 157], 'ah', 'oh', 1, .94, 34);
        say(.99, .236, [398, 244, 137], 'eh', 'oo', .94, .72); air(1.035, 366, 4220, .072, .56);
        break;
      case 'nigel':
        for (let i = 0; i < 4; i++) say(.015 + .333 * i, .259, [247 - i * 18, 188, 121], 'ah', 'aw', 1.08, .44);
        break;
      case 'gravel': say(.011, 1.302, [486, 326, 186, 320, 513, 229], 'oo', 'mm', 1, .1, 23); tin(1.132, 916, .168); break;
      case 'fabian': say(.011, 1.298, [454, 563, 378, 207, 319, 620, 258], 'eh', 'aw', 1, .1); break;
      case 'penny': say(.013, 1.296, [557, 836, 363, 281, 649, 833, 431], 'ih', 'ah', .93, .56, 34); break;
      case 'declan':
        say(.016, .783, [248, 385, 211, 99], 'ih', 'aw', 1, .49, 37);
        say(.875, .422, [174, 476, 303], 'ee', 'ih', 1.07, .38, 44); drops(1.055, 14, .068);
        break;
      case 'monty': hiss(.012, 1.274, 1.16); say(1.031, .226, [233, 161, 98], 'eh', 'mm', .88, .61); break;
      case 'isla': chatter(.012, 6, 1040); chatter(.526, 4, 622); chatter(.914, 5, 1133); break;
    }
    air(.022, 198, 2740, .14, .29, .019); bump(.612, .171);
  }

  // Take out the pressure offset and soften the edge. At the far end of the tumble the high notes go first.
  const end = Math.round(length * RATE);
  if (loop) for (let i = end; i < out.length; i++) out[i - end] += out[i];
  let dc = 0, low = 0, power = 0;
  for (let i = 0; i < end; i++) {
    const far = away ? Math.sin(Math.PI * i / end) : 0;
    dc += .014 * (out[i] - dc);
    low += (.68 - .55 * far) * (out[i] - dc - low);
    const x = low * (1 - .84 * far) * Math.min(1, i / 48, (end - 1 - i) / 167);
    out[i] = x; power += x * x;
  }
  const target = call ? .105 : away ? .07 : loop ? .056 : .063;
  const level = who === 'ravi' ? .37 : who === 'isla' || who === 'monty' || who === 'penny' ? .79 : 1;
  const volume = Math.min(3, target * Math.sqrt(end / power));
  for (let i = 0; i < end; i++) {
    const x = out[i] * volume;
    out[i] = level * x / (1 + 1.35 * Math.abs(x));
  }
  return out.subarray(0, end);
}
