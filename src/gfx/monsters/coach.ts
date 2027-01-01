import { onPrize } from '../../shared/monsters.ts';
import { prizeDrawing } from './rig.ts';
import matador from './bodies/matador.ts';
import { grain } from './surface.ts';
import { BodyKit, type Body, type Monster } from './body.ts';
import type { Signs } from './sign.ts';
import { Kit, scaleForPrize } from './kit.ts';
import { frame } from './frame.ts';
import { rose } from './rose.ts';
import { colours } from './coat.ts';
import pickup from './bodies/pickup.ts';

export function assemble(frameId: Monster | 'moonster', lod: number, body: Body = frameId === 'moonster' ? matador : pickup, signs?: Signs) {
  const prize = frameId === 'moonster', id = prize ? 'stilts' : frameId;
  if (prize && body.id !== 'matador' && body !== pickup) throw Error('Only Matador and the plain pickup fit the prize car.');
  if (!body.frames.includes(id)) throw Error(body.name + ' does not fit ' + id);
  const k = new Kit(id, lod, prize ? prizeDrawing : undefined), shell = new BodyKit(id, lod, signs, k.spec);
  frame(k, body.engine === 'hum', body.rim); rose(k); body.draw(shell);
  const panels = shell.finish(), nodes = [...k.finish(), ...panels];
  grain(nodes, body.id === 'helpinghand');
  const table = colours(nodes);
  if (prize) {
    scaleForPrize(nodes);
    for (const h of shell.hinges) {
      h.pin = onPrize(h.pin);
      if (h.spec.hop) h.spec = { ...h.spec, hop: onPrize(h.spec.hop) };
    }
  }
  return { nodes, table, body, panels, hinges: shell.hinges, signs: shell.signs };
}
