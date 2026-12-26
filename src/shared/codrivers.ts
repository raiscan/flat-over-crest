import { CO_DRIVERS, type CoDriverId } from '../contracts.ts';

export interface CoDriver {
  name: string;
  /** what the options say about them */ line: string;
  /** seconds by which their calls begin earlier than usual, because they take longer to say them (test/audio measures it) */ early: number;
  /** still being recorded: not offered yet */ soon?: true;
}
/** Who can sit beside you. The recordings of each lie in assets/audio/voices/<id>. */
export const CO_DRIVER: Record<CoDriverId, CoDriver> = {
  rory: { name: 'Rory', line: 'Shouts every corner from the bottom of his heart. From Ulster.', early: 0.34 },
  declan: { name: 'Declan', line: 'A cheeky Irishman. He finds everything great fun, even the ditch.', early: 0.55 },
  veikko: { name: 'Veikko', line: 'An old champion from Finland. Speaks only Finnish, so keep an eye on the signs!', early: 0.58 },
  gran: { name: 'Gran', line: 'Ooh, isn’t this lovely? Do go a little faster, dear.', early: 0.8, soon: true },
  arthur: { name: 'Arthur', line: 'A gentleman from Yorkshire with a nice cup of tea. Try not to spill it.', early: 0.41 },
  dai: { name: 'Dai', line: 'A mountain of a man from Wales, with a voice like a rugby crowd.', early: 0.46 },
  fabian: { name: 'Fabian', line: 'All sequins and gossip. Ooh, he does love a big jump, darling!', early: 0.47 },
  ravi: { name: 'Ravi', line: 'The most precise co-driver in the world. If only somebody would listen to him.', early: 0.21 },
  gravel: { name: 'MC Gravel', line: 'Makes music in London’s East End. Big up the gravel!', early: 0.26 },
  monty: { name: 'Monty', line: 'Terribly posh. Lives in London and has never once been in a hurry.', early: 0.36 },
  hamish: { name: 'Hamish', line: 'Roars louder than the engine. From Scotland, and proud of it.', early: 0.36 },
  isla: { name: 'Isla', line: 'Quick as the wind and always out of breath. From Scotland.', early: 0.37 },
  penny: { name: 'Penny', line: 'Fire in her voice. She wants to win even more than you do.', early: 0.57 },
  nigel: { name: 'Nigel', line: 'Bellows like a sergeant. Nobody has ever missed a corner because of him.', early: 0.56 },
};
export const coDrivers = (): CoDriverId[] => CO_DRIVERS.filter(id => !CO_DRIVER[id].soon);
