/** The face in the Fly button has about twenty pixels to say who it is. Keep the eyes and bills big. */
import type { CoDriverId } from '../contracts.ts';
import { s, svg } from './dom.ts';

const white = 'currentColor', dark = '#151718', yellow = '#ffbb1b', red = '#fa5545', cream = '#ffe8ba', ginger = '#f38a3a';
const pen = (d: string, fill = 'none', stroke = fill, width = 2.5) => s('path', { d, fill, stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const dot = (cx: number, cy: number, r: number, fill = white, stroke = 'none') => s('circle', { cx, cy, r, fill, stroke, 'stroke-width': 3 });
const eyes = (x = 8, y = 30) => [dot(32 - x, y, 2.7, dark), dot(32 + x, y, 2.7, dark)];
const bill = (y: number) => pen('M23 ' + y + 'l9-4 9 4-9 8Z', yellow);

export function readerFace(who: CoDriverId) {
  const pic = svg('0 0 64 64', 'foc-trick-pic');
  switch (who) {
    case 'rory':
      pic.append(pen('M20 28 6 20q-2 12 15 19M44 28l14-8q2 12-15 19', white, white, 3),
        pen('M17 28 16 13 27 20q5-2 10 0l11-7-1 15a16 16 0 1 1-30 0', '#ff92ad', '#ff92ad', 3),
        dot(25, 29, 2.5, dark), dot(39, 29, 2.5, dark), pen('M27 35h10a5 5 0 0 1 0 10H27a5 5 0 0 1 0-10', white, white, 2), dot(28, 40, 2, dark), dot(36, 40, 2, dark)); break;
    case 'gran':
      pic.append(dot(18, 24, 9), dot(46, 24, 9), dot(17, 36, 9), dot(47, 36, 9), dot(32, 33, 19),
        pen('M25 21C9 14 25 4 28 15 26 0 40 3 36 14 45 1 55 19 37 20Z', red),
        dot(23, 31, 8, '#263e50', ginger), dot(41, 31, 8, '#263e50', ginger),
        pen('M20 30l2-2M38 30l2-2', 'none', white), dot(29, 52, 5, red), dot(35, 52, 5, red), bill(42)); break;
    case 'declan':
      pic.append(pen('M11 32Q4 49 25 52h14q21-3 14-20L44 19H20Z', '#7be049'),
        dot(20, 22, 10, white, '#7be049'), dot(44, 22, 10, white, '#7be049'),
        dot(22, 23, 4, dark), dot(42, 23, 4, dark), pen('M15 37Q32 48 49 37', 'none', dark, 3.5)); break;
    case 'veikko':
      pic.append(pen('M25 27 21 19 15 7M20 19 8 16 6 10M39 27l4-8 6-12M44 19l12-3 2-6', 'none', cream, 4),
        dot(7, 12, 3, red), dot(19, 15, 3, '#79ebc9'), dot(45, 15, 3, yellow), dot(57, 11, 3, '#53d8ff'),
        pen('M19 34 7 26Q18 22 24 28Q32 23 40 28Q46 22 57 26L45 34 40 51H24Z', '#c18758'),
        ...eyes(7, 35), pen('M24 42H40a7 7 0 0 1 0 14H24a7 7 0 0 1 0-14Z', cream), dot(32, 45, 5, dark)); break;
    case 'arthur':
      pic.append(pen('M20 20Q15 32 29 47L45 55Q59 54 53 43L40 21Z', '#bac3c6'),
        pen('M15 21Q8 22 9 39L19 34 17 23', '#948377'), pen('M13 22Q13 5 31 9Q41 9 50 18L53 22H13Z', '#d1a36d'),
        pen('M18 23H51M25 34l3-2', 'none', dark, 3.5), dot(37, 30, 3, dark),
        pen('M35 37 51 44 46 53 31 45Z', white), dot(51, 45, 5, dark)); break;
    case 'dai':
      pic.append(pen('M23 24 14 6 29 17 32 4 37 17 50 6 41 24Z', yellow),
        pen('M18 24 6 21 14 34Q14 52 32 52Q50 52 50 34L58 21 46 24Q32 15 18 24Z', '#f84648'),
        pen('M17 25 27 30 21 33ZM47 25 37 30 43 33Z', white), ...eyes(10, 30),
        pen('M16 43Q32 50 48 43', 'none', dark, 4), pen('M18 43l3 10 3-8ZM46 43l-3 10-3-8Z', white), ...eyes(5, 38)); break;
    case 'fabian':
      pic.append(pen('M29 55C3 36 40 41 31 25', 'none', '#ff658b', 11), dot(31, 20, 13, '#ff658b'),
        pen('M39 17Q60 20 52 39L45 29 37 27Z', cream), pen('M45 29 55 28Q57 36 50 41Z', '#21232e', white, 1.7),
        dot(32, 18, 3.3, dark), pen('M15 45Q12 53 24 51L32 58 46 49', 'none', '#ff9fb9', 5)); break;
    case 'ravi':
      pic.append(pen('M25 24 21 8M39 24 43 8', 'none', yellow, 4), dot(21, 9, 4, '#b37c4e'), dot(43, 9, 4, '#b37c4e'),
        pen('M20 28Q9 29 6 17L21 21Q32 16 43 21L58 17Q55 29 44 28L42 47H22Z', '#ffd052'),
        dot(32, 23, 4, '#a25a31'), ...eyes(8, 32), pen('M23 41h18a7 7 0 0 1 0 14H23a7 7 0 0 1 0-14Z', cream), ...eyes(6, 46)); break;
    case 'gravel':
      pic.append(pen('M15 43 22 28 40 26 48 44 37 55H20Z', '#9faff3'), pen('M17 42 28 47 45 42 43 36 19 36Z', '#48c5aa'),
        dot(31, 24, 15, '#8099b6'), pen('M43 23 58 30 42 32Z', ginger), dot(37, 20, 5, '#ffad4e'), dot(37, 20, 2.7, dark),
        pen('M16 43 32 51 46 43', 'none', yellow, 3), dot(32, 53, 6, yellow)); break;
    case 'monty':
      pic.append(pen('M32 42V54l-5 5m5-5 5 5', 'none', red, 3), pen('M13 29Q5 48 32 48T51 29L42 17H22Z', '#90c45b'),
        pen('M21 34 25 28M43 34 39 28', 'none', dark, 4), pen('M21 42Q32 46 43 42', 'none', cream),
        pen('M10 22H54L45 20C46 1 18 1 19 20Z', '#292433', white, 2.5), pen('M21 16H43', 'none', red, 3)); break;
    case 'hamish':
      pic.append(pen('M22 29Q6 27 5 12Q9 20 23 18M42 29Q58 27 59 12Q55 20 41 18', cream),
        dot(32, 33, 20, '#b95429'), pen('M13 35Q10 8 32 10Q54 8 51 35L43 27 40 39 33 26 26 40 22 26Z', ginger),
        pen('M22 37H42a9 9 0 0 1 0 18H22a9 9 0 0 1 0-18Z', '#ffbd89'), ...eyes(8, 45)); break;
    case 'isla':
      pic.append(pen('M16 29 11 6 26 20Q32 18 38 20L53 6 48 29Q65 53 32 54T16 29Z', ginger),
        pen('M15 38Q32 41 49 38Q49 53 32 53T15 38Z', cream), ...eyes(9, 31),
        pen('M26 38H38L32 44Z', dark), pen('M28 47V53M36 47V53', 'none', white, 4), pen('M14 14 19 7M50 14 45 7', 'none', ginger, 3)); break;
    case 'penny':
      pic.append(dot(32, 34, 22, '#202632', '#8092a6'), pen('M32 32Q16 18 16 38Q18 54 32 54T48 38Q48 18 32 32Z', white),
        pen('M25 22 9 8 16 21 4 19 25 26M39 22 55 8 48 21 60 19 39 26', '#ffe044'), ...eyes(9, 33), bill(41)); break;
    case 'nigel':
      pic.append(dot(32, 33, 18, '#9e9082'), pen('M18 24 8 15Q32-1 56 15L46 24Z', '#354966', '#92a2b5'),
        pen('M17 22H47', 'none', dark, 4), dot(32, 16, 3.5, yellow), ...eyes(8, 30),
        pen('M20 40 27 42 22 56ZM44 40 37 42 42 56Z', white), pen('M32 38Q22 30 5 33L19 45 32 40 45 45 59 33Q42 30 32 38Z', cream), dot(32, 36, 4, dark)); break;
  }
  return pic;
}
