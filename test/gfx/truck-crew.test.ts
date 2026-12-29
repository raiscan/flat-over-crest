import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Car } from '../../src/gfx/car.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { plugIn, unplug } from './fakecard.ts';

const trucks = ['sixpence','pogo','stilts','moonster'] as const;
test('the cab stays dry when the same steel and rubber outside pick up mud', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), car = new Car(r);
    car.look(id => ({ ...CAR_SPEC[id].works, number: 1, wrap: 'none' }), 0);
    for (const id of trucks) {
      const mesh = spyOn(r.g, 'mesh');
      await car.choose(id); await car.ready(true);
      const m = car.model!, dry = new Set<string>(), wet = new Set<string>();
      for (const [o] of mesh.mock.calls) {
        if (o.data[0].stride !== 36) continue;
        const b = o.data[0].bytes as Uint8Array;
        for (let i = 32; i < b.length; i += 36) {
          const part = m.parts[b[i]].name, material = m.names[b[i+1] & 127];
          (b[i+1] & 128 ? dry : wet).add(part + '/' + material);
        }
      }
      mesh.mockRestore();
      expect(dry.has('cab/trim')).toBeTrue();
      expect(dry.has('steering_wheel/rim')).toBeTrue();
      expect([...dry].some(k => k.startsWith('needle_speed/'))).toBeTrue();
      expect(wet.has('body/trim')).toBeTrue();
      expect([...wet].some(k => k.startsWith('wheel_FL/'))).toBeTrue();
      expect([...wet].some(k => /^(cab|needle_speed|steering_wheel)\//.test(k))).toBeFalse();
    }
    car.adopt(null);
  } finally { unplug(); }
}, 20000);
