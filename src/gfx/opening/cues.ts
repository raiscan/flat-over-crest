import { Flight } from './flight.ts';
import { cue, score } from './score.ts';
import { programme } from './works/index.ts';
import { buildWorks } from './works.ts';
import type { Land, Sound } from './work.ts';
import type { Vec3 } from '../../contracts.ts';

interface Mark { at: number; kind: Sound; weight: number; long?: number; land: Land; pos: Vec3; x: number; distance: number }
/** Film coordinates for the mixer, even when the recorder is on a fixed view of one place. */
export function cues(only?: Land) {
  const camera = new Flight(), list: Mark[] = [];
  for (const [land, group] of programme(only)) {
    const { k, motion } = buildWorks(group, false);
    for (const work of group) for (const sound of work.sounds) {
      const { kind, long, weight, piece } = sound, at = cue(land) + sound.at;
      let pos = sound.pos ?? score[land].centre;
      if (piece) {
        const i = k.names.indexOf(piece);
        if (i < 0 || !sound.pos) throw new Error(land + ' needs a piece and a point for ' + kind);
        motion.sample(sound.at); pos = motion.put(i).point(...pos, [0,0,0]);
      }
      list.push({ at, kind, long, weight, land, pos, ...camera.at(at).sound(pos) });
    }
  }
  return list.sort((a,b) => a.at - b.at);
}
