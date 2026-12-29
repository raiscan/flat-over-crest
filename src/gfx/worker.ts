import { buildWalls, type Plot } from './desert/clay.ts';

self.onmessage = (e: MessageEvent<Plot>) => {
  const shapes = buildWalls(e.data);
  (self as unknown as Worker).postMessage(shapes, shapes.flatMap(s => Object.values(s).map(a => a.buffer)));
};
