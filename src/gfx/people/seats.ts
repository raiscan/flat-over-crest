/** Only the markers travel with a packed car. They are measured before simplifying the drawing.
 * Keep the radio, visor, helmet stripes and notes, including the things the reader has put on top of them. */
import type { CarId, Vec3 as V } from '../../contracts.ts';
import { mark, measureArms, pieces, take } from '../arms.ts';
import type { Node, Part } from '../glb.ts';

interface Piece { m: V; centre: V; extent: V; faces: number; fabric: string }
function cut(p: Part, keep: (g: Piece) => boolean) {
  const { list, tag } = pieces(p), faces = new Int32Array(list.length);
  for (let i = 0; i < p.index.length; i += 3) faces[tag[p.index[i]]]++;
  const show = list.map((part, i) => {
    const low: V = [9, 9, 9], high: V = [-9, -9, -9];
    for (const k of part) for (let j = 0; j < 3; j++) {
      const v = p.position[k * 3 + j]; low[j] = Math.min(low[j], v); high[j] = Math.max(high[j], v);
    }
    const m = low.map((x, j) => (x + high[j]) * .5) as V, extent = high.map((x, j) => x - low[j]) as V;
    // A tapered tube's bounds are off centre. Count one corner from each welded position for the rings.
    const centre: V = [0, 0, 0], seen = new Set<number>();
    for (const j of part) {
      const x = p.position[3 * j], y = p.position[3 * j + 1], z = p.position[3 * j + 2];
      const key = (Math.round(5000 * x) * 32768 + Math.round(5000 * y)) * 32768 + Math.round(5000 * z);
      if (!seen.has(key)) { seen.add(key); centre[0] += x; centre[1] += y; centre[2] += z; }
    }
    for (let j = 0; j < 3; j++) centre[j] /= seen.size;
    return keep({ m, centre, extent, faces: faces[i], fabric: p.material });
  });
  return show.every(Boolean) ? [p] : show.some(Boolean) ? [take(p, i => show[tag[i]])] : [];
}

interface Marks { foot?: V; knee?: V; hand?: V; elbow?: V }
/** Boxes mark the boots. Half way along each straight tube is the middle of the bone,
 * except that the forearm stops five centimetres short of the centre of the fist. */
function measure(shell: Piece[], id: string, passenger: boolean, s: number): Marks {
  // The low seats, a tandem and the reader riding backwards were built by hand.
  if (id === 'bull') return !passenger ?
    { foot: [s < 0 ? -.192 : .176, -.285, -.771], knee: [s * .185, .015, -.445] } :
    s < 0 ? { foot: [.064, -.372, -.461], knee: [-.025, -.015, -.37], elbow: [-.195, .155, .235], hand: [-.208, .027, .107] } :
      { foot: [.329, -.562, -.432], knee: [.2, -.08, -.375], elbow: [.248, .075, -.03], hand: [.218, .075, -.2] };
  if (id === 'tarn') {
    const drop = passenger ? 0 : -.01;
    return { knee: [s * .112, -.175 + drop, -.385], foot: [s * .119, -.314 + drop, -.59],
      ...passenger && { hand: [s * .124, -.067, -.311] as V, elbow: [s * .152, .026, -.178] as V } };
  }
  // A hand on the hoop, the notes in the other and both knees clear of the exhaust.
  if (passenger && id === 'cricket') return { knee: [.33 * s, .16, .31], foot: [.365 * s, -.383, .515],
    elbow: s < 0 ? [-.375, .56, -.18] : [.33, .175, .01], hand: s < 0 ? [-.215, .593, -.385] : [.15, .255, .215] };
  if (passenger && id === 'gale') return { knee: [.07 * s, .145, -.42], foot: [.07 * s, -.025, -.87],
    elbow: [s < 0 ? -.157 : .083, .14, .05], hand: [s * .08, .225, -.17] };

  const side = shell.filter(p => s * p.m[0] > .009), guide: Marks = {};
  const front = (a: Piece, b: Piece) => a.m[2] - b.m[2];
  const boot = side.filter(q => q.fabric === 'suit' && q.m[2] < -.356 && q.m[1] < .13).sort(front)[0];
  if (boot) guide.foot = boot.m;
  const thigh = side.find(q => q.fabric === 'suit' && Math.abs(q.m[0]) > .055 && q.extent[2] > .294 && q.m[2] < -.11 && q.m[2] > -.30 && q.m[1] < .128);
  if (thigh) {
    const t = thigh.faces >= 48 ? thigh.centre : thigh.m;
    guide.knee = [t[0] * 2 - s * .092, t[1] * 2, t[2] * 2];
  }
  if (passenger) {
    const glove = side.filter(q => (q.fabric === 'suit' || q.fabric === 'interior') && q.extent[2] < .135 && q.m[1] > .114 && q.m[1] < .325 && q.m[2] < -.194 && q.m[2] > -.39).sort(front)[0];
    const fore = side.find(q => q.fabric === 'suit' && q.extent[2] > .117 && q.m[1] > .143 && Math.abs(q.m[0]) > .061 && q.extent[1] < .24 && q.m[2] < -.055);
    if (glove) guide.hand = glove.m;
    if (glove && fore) {
      // Three complete rings on the detailed drawing. Only the last ring is short of the grip.
      const t = fore.faces === 56 ? fore.centre : fore.m, d = glove.m.map((x, j) => x - t[j]);
      const l = (fore.faces === 56 ? .10 / 3 : .05) / Math.hypot(...d);
      guide.elbow = t.map((x, j) => x - (1 - l) * d[j]) as V;
    }
  }
  return guide;
}

function person(nodes: Node[], crew: Node, id: CarId, passenger: boolean) {
  const shell: Piece[] = [], bull = id === 'bull', tarn = id === 'tarn', cricket = passenger && id === 'cricket';
  const role = passenger ? 'reader' : 'pilot';
  crew.parts = crew.parts.flatMap(p => {
    const f = p.material;
    if (f === 'harness' || f === 'suede' || f === 'fabric') return [];
    if (f === 'helmet') {
      cut(p, piece => { shell.push(piece); return true; });
      return [p];
    }
    if (f === 'metal_dark' && tarn) return cut(p, ({ m }) => m[1] > .1);
    if (f === 'metal_bright') return cut(p, ({ m }) => m[1] > .23 || bull && m[2] < -.24);
    if (f !== 'suit' && f !== 'interior') return [p];
    return cut(p, piece => {
      const { m: [x, y, z], extent: w } = piece;
      shell.push(piece);
      if (f === 'suit') return y > (bull ? .535 : .572) && Math.abs(x) < .09;
      if (bull) return y > .272 && z > -.247 || passenger && z < -.17 && y > .066 && w[1] < .053;
      if (cricket && y < -.04) return true;
      // A high wheel can put the little black gloves level with the visor.
      if (Math.abs(x) > .09 && z < -.18 && w[0] < .12) return false;
      if (y > .48) return true;
      return passenger && Math.abs(x) < .09 && w[0] > .12;
    });
  });
  const save = (key: string, v: V) => nodes.push(mark(role + '_' + key, v.map(x => Math.round(x * 1000) * .001) as V));
  const head = shell.filter(q => q.fabric === 'helmet').sort((a, b) => b.faces - a.faces)[0];
  if (cricket) save('brow', [0, .547, -.115]);
  else if (head) save('brow', head.m);
  for (const s of [-1, 1]) {
    const g = measure(shell, id, passenger, s);
    for (const [k, v] of Object.entries(g)) save(k + (s < 0 ? '_L' : '_R'), v);
  }
}

/** A car with no driver or no hands is left alone. This also recognises an already stripped pack. */
export function measureCabin(nodes: Node[], id: CarId) {
  const find = (name: string) => nodes.find(n => n.name.replace(/\.\d{3}$/, '') === name && n.parts.length);
  const pilot = find('crew_driver'), hands = find('hands'), wheel = find('steering_wheel');
  if (!pilot || !hands || !wheel) return nodes;
  measureArms(nodes, id, hands, pilot, wheel);
  person(nodes, pilot, id, false);
  const reader = find('crew_codriver');
  if (reader) person(nodes, reader, id, true);
  return nodes;
}
