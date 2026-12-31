/** What the players are called when they drive together: two words out of these lists. Only the number goes over the line, so nobody can send words of their own. */
const FIRST = ['Bouncy', 'Brave', 'Bumpy', 'Cheeky', 'Clever', 'Curly', 'Dizzy', 'Dusty', 'Fluffy', 'Foggy', 'Frosty', 'Fuzzy', 'Giggly', 'Grumpy', 'Happy', 'Hungry', 'Jolly', 'Jumpy', 'Lucky', 'Merry',
  'Misty', 'Mossy', 'Muddy', 'Nimble', 'Noisy', 'Quick', 'Quiet', 'Rusty', 'Shiny', 'Silly', 'Sleepy', 'Sneaky', 'Snowy', 'Speedy', 'Spotty', 'Stormy', 'Sunny', 'Windy', 'Wobbly', 'Zippy'];
const SECOND = ['Badger', 'Banjo', 'Bucket', 'Button', 'Carrot', 'Cushion', 'Donkey', 'Doughnut', 'Goose', 'Hamster', 'Hedgehog', 'Kipper', 'Koala', 'Lantern', 'Lobster', 'Magpie', 'Marmot', 'Moose', 'Muffin',
  'Noodle', 'Otter', 'Pancake', 'Panda', 'Penguin', 'Pickle', 'Puffin', 'Pumpkin', 'Rabbit', 'Spoon', 'Squirrel', 'Teapot', 'Tortoise', 'Tractor', 'Trumpet', 'Umbrella', 'Waffle', 'Walrus', 'Wellie', 'Wizard', 'Wombat'];
export const NAMES = FIRST.length * SECOND.length;
export const nameOf = (n: number): string => `${FIRST[Math.floor(n / SECOND.length)]} ${SECOND[n % SECOND.length]}`;
export const isName = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < NAMES;
/** another one than `not` */
export const rollName = (not = -1): number => { const n = Math.floor(Math.random() * (not < 0 ? NAMES : NAMES - 1)); return not >= 0 && n >= not ? n + 1 : n; };

const KEY = 'foc.v1.name';
export function keepName(n: number): void { try { localStorage.setItem(KEY, String(n)); } catch { /* then it lasts until the page is closed */ } }
export function myName(): number {
  try { const kept = localStorage.getItem(KEY); if (kept && isName(Number(kept))) return Number(kept); } catch { /* no storage: a new one every time */ }
  const n = rollName(); keepName(n); return n;
}
