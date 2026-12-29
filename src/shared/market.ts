/** The same capsule in the drive and the picture. Half the length between its round ends (along local x), radius and height. */
export const STOCK = {
  skeins: [1.72, .52, 2.36], stall_spice: [.87, .88, 2.6], cart: [1.14, .85, 1.4], vat: [0, 1, .92],
  sacks: [.39, .56, .84], baskets: [.32, .54, .49], crate: [.16, .29, .83], jar: [0, .4, 1.15], plant: [0, .29, .93],
} as const;
export type Stock = keyof typeof STOCK;
/** These cost as little speed as a fence and the Fish Tank can blow them over. */
export const lightStock = (what: string) => what in STOCK && what !== 'cart' && what !== 'stall_spice';
