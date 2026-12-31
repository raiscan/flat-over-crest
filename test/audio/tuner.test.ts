/** Exercise the same worklet function the game uses. No sound card or recordings. */
import { expect, test } from 'bun:test';
import { engineVoices, makeEngineModel } from '../../src/audio/engine-model.ts';
import { readMotor } from '../../src/game/privateer.ts';
import type { Drive } from '../../src/sim/induction.ts';
import type { Kit } from '../../src/shared/privateer/specials.ts';
import { sound } from '../../src/sim/workshop.ts';

const rate = 24000;
function engine(kit: Kit, rpm: number, id: 'pip' | 'sbuffo' | 'tabby' | 'billycan' | 'settee' = 'pip') {
  const d: Drive = sound(readMotor({ id, kit })!).drive, model = makeEngineModel(rate,engineVoices[id]);
  const pipe = new Float32Array(rate/2), inside = new Float32Array(rate/2);
  const play = (gas:number) => model.render(pipe,inside,rpm,gas,id === 'sbuffo' && !kit.charger ? 0 : gas,0,false,1,0,d.note);
  play(1); play(1);
  const tone = (hz:number) => {
    let x = 0, y = 0;
    for (let n=0; n<inside.length; n++) { const phase = n*hz*2*Math.PI/rate; x += inside[n]*Math.cos(phase); y += inside[n]*Math.sin(phase); }
    return Math.hypot(x,y)/inside.length;
  };
  return { tone, pipe, lift() { model.bangs.strength = 0; play(0); const air = inside.slice(); model.bangs.strength = 0; play(0); return { air, bang:model.bangs.strength }; } };
}

test('the whine moves with the crank and the centrifugal wheel spins faster than the lobes', () => {
  const slow = engine({ charger:'roots' },2400), quick = engine({ charger:'roots' },4800), impeller = engine({ charger:'centrifugal' },4800);
  expect(slow.tone(280)).toBeGreaterThan(quick.tone(280)*2);
  expect(quick.tone(560)).toBeGreaterThan(engine({},4800).tone(560)*2);
  expect(impeller.tone(2160)).toBeGreaterThan(quick.tone(2160)*2);
});

test('the four comes with its own belt and a different compressor takes its place', () => {
  const low = engine({}, 2400, 'sbuffo'), high = engine({}, 4800, 'sbuffo'), changed = engine({ charger: 'centrifugal' }, 4800, 'sbuffo');
  expect(low.tone(280)).toBeGreaterThan(high.tone(280) * 2);
  expect(high.tone(560)).toBeGreaterThan(changed.tone(560) * 2);
  expect(changed.tone(2160)).toBeGreaterThan(high.tone(2160) * 2);
});

test('on a bike each compressor has its own whine, and none of them drowns the engine', () => {
  for (const id of ['tabby', 'billycan', 'settee'] as const) {
    const rpm = 5400, plain = engine({}, rpm, id), belt = engine({ charger: 'centrifugal' }, rpm, id), wire = engine({ charger: 'electric' }, rpm, id), most = (e: typeof plain) => e.pipe.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    expect(belt.tone(2430), id).toBeGreaterThan(plain.tone(2430) * 2); expect(wire.tone(2430), id).toBeLessThan(belt.tone(2430));
    for (const e of [belt, wire, engine({ charger: 'small' }, rpm, id)]) expect(most(e) / most(plain), id).toBeWithin(.7, 1.4);
  }
});

test('on a car born without a turbo, trapped air, a valve and burning fuel make three different lifts', () => {
  const a = engine({ charger:'big' },4500).lift(), b = engine({ charger:'big', valve:'valve' },4500).lift(), c = engine({ charger:'big', anti:'anti' },4500).lift();
  let gap = 0; for (let i=0; i<a.air.length; i++) gap += Math.abs(a.air[i]-b.air[i]);
  expect(gap/a.air.length).toBeGreaterThan(.01); expect(a.bang).toBe(0); expect(b.bang).toBe(0); expect(c.bang).toBeGreaterThan(.2);
  const edge = (a: Float32Array) => { let x = 0; for (let i=1; i<a.length; i++) x += Math.abs(a[i]-a[i-1]); return x; };
  expect(edge(engine({ tail:'open' },4200).pipe)).toBeGreaterThan(edge(engine({},4200).pipe)*1.12);
});
