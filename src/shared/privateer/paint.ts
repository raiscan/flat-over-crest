/** Colours, trims and stickers. A car from the paper has one colour and nothing on it; once it has had its paint job (parts.ts) the rest is a matter of taste. */
import { CAR_SPEC, METAL_PAINT, type Paint, type WrapId } from '../../contracts.ts';
import { PINK, lineOf, type PrivateCar } from './cars.ts';

/** what a small ad calls the colour */
export const COLOURS: readonly (readonly [string, string])[] = [['#8a6a45', 'brown'], ['#c9b48a', 'beige'], ['#a3342b', 'red'], ['#2f5d8c', 'blue'], ['#e6e3da', 'white'], ['#5b6b4a', 'green'], ['#d98e2b', 'orange'], ['#8d9296', 'grey'], ['#e0c34a', 'yellow'], ['#26282b', 'black'], ['#7b2e4a', 'maroon'], ['#7fb0b5', 'pale blue']];
const wordOf = (hex: string): string => COLOURS.find(c => c[0] === hex)?.[1] ?? (hex === METAL_PAINT[0] ? 'golden' : 'cream');
export const colourOf = ({ primary, secondary }: Paint): string => (secondary === PINK ? 'pink and ' : '') + wordOf(primary);
/** two colours to go with it; the first one that is far enough from the body is what the paint shop suggests */
export const TRIMS: readonly (readonly [secondary: string, accent: string, name: string])[] = [['#1f2f4f', '#d8502b', 'Navy and red'], ['#ece6d6', '#c1281e', 'Cream and red'], ['#23563c', '#e0c34a', 'Green and yellow'], ['#26282b', '#d98e2b', 'Black and orange'], ['#f1efe8', '#2f7fb0', 'White and blue'], ['#7b2e4a', '#ece6d6', 'Maroon and cream'], ['#e2b93b', '#1f2f4f', 'Yellow and navy'], [PINK, '#78cbbb', 'Pink and mint']];
/** the stickers one can order without blushing, and what they are called in the shop */
export const DECALS: readonly (readonly [WrapId, string])[] = [['none', 'None'], ['stripes', 'Stripes'], ['bands', 'Works bands'], ['flag', 'Chequers'], ['tartan', 'Tartan'], ['flames', 'Flames'], ['shark', 'Shark'], ['zebra', 'Zebra']];

const light = (hex: string): number => [1, 3, 5].reduce((sum, i, k) => sum + parseInt(hex.slice(i, i + 2), 16) / 255 * [0.3, 0.59, 0.11][k]!, 0);
/** the maker's own trim where he had one, otherwise the body colour all over */
export function asSold(id: PrivateCar, hex: string): Paint {
  const { trim } = lineOf(id), primary = CAR_SPEC[id].paint === 'colours' ? hex : METAL_PAINT[0]; return { primary, secondary: trim?.[0] ?? primary, accent: trim?.[1] ?? primary };
}
/** what comes back from the paint shop */
export const suggest = (hex: string): readonly [string, string, string] => TRIMS[light(hex) > 0.42 ? 0 : 1]!;
