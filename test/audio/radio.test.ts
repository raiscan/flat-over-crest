import { expect, test } from 'bun:test';
import { CARS, CAR_SPEC, type CarId } from '../../src/contracts';
import { RallyAudio } from '../../src/audio/mixer';

/** a sound card made of paper that remembers what is plugged into what, and when it starts and stops */
class Param { value = 1; set: [number, number][] = []; setTargetAtTime(v: number, t: number) { this.set.push([v, t]); } setValueAtTime(v: number, t: number) { this.set.push([v, t]); } cancelScheduledValues() {} }
interface Paper { kind: string; type: string; gain: Param; frequency: Param; to: Paper[]; from?: number; until?: number }
function says(id: CarId) {
  const nodes: Paper[] = [], make = (kind: string) => () => { const n: any = { kind, type: '', gain: new Param(), frequency: new Param(), Q: new Param(), to: [], connect(t: any) { this.to.push(t); return t; }, disconnect() {}, start(t: number) { this.from = t; }, stop(t: number) { this.until = t; } }; nodes.push(n); return n; };
  const ctx = { currentTime: 0, sampleRate: 8000, createBuffer: (_: number, n: number) => ({ data: new Float32Array(n), getChannelData() { return this.data; } }), ...Object.fromEntries(['Gain', 'BiquadFilter', 'WaveShaper', 'BufferSource'].map(k => ['create' + k, make(k)])) }, bus = make('bus')(), seconds: Record<string, number> = { switchon: 0.115, switchoff: 0.16, line: 2, left: 0.4, four: 0.3 };
  const voice = { plan: (clips: string[]) => clips.map(key => ({ bank: 'x', key, at: 0, seconds: seconds[key] })), get: () => ({ buffer: {}, from: 0 }) };
  const audio = Object.assign(Object.create(RallyAudio.prototype), { ctx, now: () => 0, library: { voice }, buses: { voice: bus }, voiceGroups: new Set(), duck: { gain: new Param() }, carId: id, voiceUntil: 0, greeting: 0, voiceLevel: 1 });
  audio.speak(['left', 'four'], true); const voices = nodes.filter(n => n.kind === 'BufferSource');
  /** the filters between a sound and the loudspeakers */ const way = (n: Paper): string[] => n === bus ? [] : [...n.kind === 'BiquadFilter' ? [`${n.type} ${n.frequency.value}`] : [], ...n.to.flatMap(way)];
  return { ways: voices.map(way), starts: voices.map(v => v.from!), until: audio.voiceUntil as number, voices, bus };
}

test('the co-driver talks by radio to the two cars nobody else fits into, and sits in all the others', () => {
  expect(CARS.filter(id => CAR_SPEC[id].radio)).toEqual(['midge', 'peregrine']);
  for (const id of ['vesper', 'gale', 'cricket', 'turnip'] as const) for (const way of says(id).ways) expect(way).toEqual([]);
  for (const id of ['midge', 'peregrine'] as const) for (const way of says(id).ways) { const hz = (t: string) => way.filter(w => w.startsWith(t)).map(w => Number(w.split(' ')[1])); expect(Math.min(...hz('highpass'))).toBeWithin(400, 800); expect(Math.max(...hz('lowpass'))).toBeWithin(1900, 2800); }
});

test('by radio a call is said at the same moment and is over at the same moment; only the line under it is another', () => {
  const near = says('vesper'), far = says('peregrine'), open = far.voices.at(-2)!, click = open.to[0]!.gain.set;
  expect(far.starts.slice(0, 3)).toEqual(near.starts.slice(0, 3)); expect(far.until).toBe(near.until); expect(far.voices.length).toBe(near.voices.length);
  expect(open.from).toBe(far.starts[0]!); expect(open.until!).toBeGreaterThan(far.starts.at(-1)!); // from the click of the button to the click when it is let go
  const loud = click.filter(([v]) => v > 1).map(([, t]) => t); expect(loud.length).toBe(2); expect(loud[0]).toBe(open.from!); expect(loud[1]!).toBeWithin(far.starts.at(-1)!, far.until); expect(click.at(-1)![0]).toBe(0);
});
