import { packets, select } from './packets';

/** Keep only the chosen co-driver's compressed recording between stages. */
let track: ReturnType<typeof packets>;
self.onmessage = ({ data }: MessageEvent<{ bytes?: ArrayBuffer; cuts: number[] }>) => {
  if (data.bytes) track = packets(new Uint8Array(data.bytes));
  const bank = select(track, data.cuts);
  (self as unknown as Worker).postMessage(bank, [bank.bytes]);
};
