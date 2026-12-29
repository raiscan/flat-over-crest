/** A very ordinary single cab. */
import type { Body } from '../body.ts';
import { jet } from '../jet.ts';
import { pickup } from '../tin.ts';

export default {
  id: 'blower', name: 'Barbecue', frames: ['stilts'],
  paint: ['#47785a', '#e4dfc5', '#f47319'],
  draw(k) {
    pickup(k, { brow: .719, back: .467, flanks: false, lights: false, bumpers: false });
    k.lights(k.front, k.tail, k.floor + .212, .763);
    k.grille([0, k.floor + .213, k.front], [1.072, .244], 6, 'metal_dark');
    k.box('metal_dark', [0, 2.279, -2.731], [1.965, .134, .132], .021);
    jet(k);
    // A red rag on the load that sticks out.
    k.drape([
      [[.271, 2.721, 3.39], [.314, 2.746, 3.381], [.372, 2.769, 3.382]],
      [[.251, 2.582, 3.409], [.361, 2.611, 3.383], [.453, 2.586, 3.31]],
      [[.219, 2.356, 3.379], [.363, 2.328, 3.414], [.55, 2.309, 3.228]],
      [[.214, 2.159, 3.429], [.389, 2.069, 3.406], [.586, 2.003, 3.127]],
    ], [.413, .731], '#f02325', () => {}, .012);
  },
} satisfies Body;
