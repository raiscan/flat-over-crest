import { grain } from './surface.ts';
import { BodyKit, type Body, type Monster } from './body.ts';
import type { Signs } from './sign.ts';
import { Kit } from './kit.ts';
import { frame } from './frame.ts';
import { rose } from './rose.ts';
import { colours } from './coat.ts';
import pickup from './bodies/pickup.ts';

export function assemble(id: Monster, lod: number, body: Body = pickup, signs?: Signs) {
  if (!body.frames.includes(id)) throw Error(body.name + ' does not fit ' + id);
  const k = new Kit(id, lod), shell = new BodyKit(id, lod, signs);
  frame(k, body.engine === 'hum', body.rim); rose(k); body.draw(shell);
  const panels = shell.finish(), nodes = [...k.finish(), ...panels], table = colours(nodes);
  grain(nodes);
  return { nodes, table, body, panels, hinges: shell.hinges, signs: shell.signs };
}
