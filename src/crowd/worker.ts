import { tailor } from '../gfx/props/tailor.ts';

self.onmessage = ({ data }) => {
  const clothes = tailor(data.levels, data.weather);
  const transfer = clothes.flat(2).flatMap(p => [p.index.buffer, p.position.buffer, p.normal.buffer, p.uv!.buffer, p.color!.buffer]);
  self.postMessage(clothes, { transfer });
};
