/** Who wears what on the Piggyback. Nobody sits on anybody's shoulders in a driving suit. */
import type { CoDriverId, Settings } from '../contracts.ts';

export interface Onesie { /** as the garage says it, after the name */ animal: string; /** the line below */ line: string }
export const ONESIE: Record<CoDriverId, Onesie> = {
  rory: { animal: 'pig', line: 'Pigs might fly.' },
  declan: { animal: 'frog', line: 'Dressed for the ditch at last.' },
  veikko: { animal: 'reindeer', line: 'The only one who has done this before.' },
  gran: { animal: 'hen', line: 'She knitted it herself. The handbag comes too, dear.' },
  arthur: { animal: 'whippet', line: 'Hasn’t spilt a drop yet.' },
  dai: { animal: 'dragon', line: 'Those were the biggest wings they had.' },
  fabian: { animal: 'flamingo', line: 'Nine thousand sequins. He counted them.' },
  ravi: { animal: 'giraffe', line: 'Giraffes do talk. Nobody ever listens.' },
  gravel: { animal: 'pigeon', line: 'Grew up on a ledge in the East End. Big up the crumbs!' },
  monty: { animal: 'snake', line: 'One doesn’t hiss. One clears one’s throat.' },
  hamish: { animal: 'Highland cow', line: 'Can’t see a thing under that fringe. Never could.' },
  isla: { animal: 'red squirrel', line: 'The flying kind. Already two corners ahead.' },
  penny: { animal: 'penguin', line: 'Nobody has dared to tell her.' },
  nigel: { animal: 'walrus', line: 'Flies at attention.' },
};
/** With nobody beside you it is a silent pig, and so it is when the other computer says nothing. */
export const mateOf = (who?: Settings['coDriver']): CoDriverId => !who || who === 'off' ? 'rory' : who;
