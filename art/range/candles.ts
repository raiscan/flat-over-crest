import { quad } from './quad.ts';
import { blue, body, dark, rubber, paint, sides, plate, board, label } from './motorcycle.ts';

await quad('candles', [.159, .733, -.866], [.14, .735, .846], p => {
  p.box(body, dark, [0, .45, 0], [.35, .38, 1.45], .05);
  p.box(body, paint, [0, .681, -.21], [.402, .253, 1.46], .052, blue);
  p.box(body, rubber, [0, .796, .332], [.304, .107, .811], .04);
  for (const s of sides) p.box(body, paint, [0, .7, .644 * s], [1.16, .12, .41], .044, blue);
  plate(p, body, [0, .716, -.944], [-.22, 0, 0], [0, .17, 0], board);
  plate(p, body, [0, .7, .852], [.33, 0, 0], [0, .105, 0], label);
});
