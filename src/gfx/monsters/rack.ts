/** The plain pickup comes with the frame. Everything else on its rack comes with it too. */
import type { Paint } from '../../contracts.ts';
import { MONSTERS, MONSTER_SPEC, type Monster } from '../../shared/monsters.ts';
import type { Body } from './body.ts';
import pickup from './bodies/pickup.ts';
import triple from './bodies/triple.ts';
import wobbly from './bodies/wobbly.ts';
import fullfat from './bodies/fullfat.ts';
import unhitched from './bodies/unhitched.ts';
import graham from './bodies/graham.ts';
import hometime from './bodies/hometime.ts';
import nobumping from './bodies/nobumping.ts';
import matador from './bodies/matador.ts';
import overbite from './bodies/overbite.ts';
import snooze from './bodies/snooze.ts';
import numbernine from './bodies/numbernine.ts';
import lamb from './bodies/lamb.ts';
import paws from './bodies/paws.ts';
import helpinghand from './bodies/helpinghand.ts';
import hedge from './bodies/hedge.ts';
import movinghouse from './bodies/movinghouse.ts';
import slipper from './bodies/slipper.ts';
import ducks from './bodies/ducks.ts';
import crocula from './bodies/crocula.ts';

export const bodies: readonly Body[] = [
  pickup,
  triple, wobbly, fullfat, unhitched, graham, hometime, nobumping, matador,
  overbite, snooze, numbernine, lamb, paws, helpinghand,
  hedge, movinghouse, slipper, ducks, crocula,
];
const racks = new Map<string, readonly Body[]>(MONSTERS.map(id => [id, bodies.filter(b => b.frames.includes(id))]));

export const rack = (id: Monster) => racks.get(id)!;
/** A missing name, or one that only fits a different frame, leaves the pickup in place. */
export function bodyFor(id: string, key?: string): Body | undefined {
  if (id === 'moonster') return key === 'pickup' ? pickup : matador;
  const list = racks.get(id);
  if (list) {
    if (key) for (const body of list) if (body.id === key) return body;
    return pickup;
  }
}
export function team(id: Monster, key?: string): Paint {
  const colours = bodyFor(id, key)?.paint;
  if (!colours) return MONSTER_SPEC[id].works;
  const [primary, secondary, accent] = colours;
  return { primary, secondary, accent };
}
