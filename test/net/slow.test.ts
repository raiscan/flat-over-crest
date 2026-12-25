import { expect, test } from 'bun:test';
import { connect, createServer, type AddressInfo } from 'node:net';
import { slowLine } from '../../tools/slow.ts';

test('the bad line for tests delays, but never lets one packet overtake another', async () => {
  const all = new Uint8Array(3_000_000); for (let i = 0; i < all.length; i++) all[i] = (i * 31 + (i >> 8) * 7) & 255;
  // sends in small pieces, now and then with a breath in between, like a file and a race would
  const server = createServer(s => { s.on('error', () => {}); void (async () => { for (let i = 0; i < all.length; i += 1500) { s.write(all.subarray(i, i + 1500)); if (i % 15000 === 0) await new Promise(r => setTimeout(r, 1)); } s.end(); })(); });
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  const line = await slowLine({ to: (server.address() as AddressInfo).port, delay: 3, jitter: 5 }), begun = performance.now(); let first = 0;
  const got = await new Promise<Buffer>((done, fail) => { const parts: Buffer[] = [], s = connect({ port: line.port, host: '127.0.0.1' }); s.on('data', b => { first ||= performance.now() - begun; parts.push(b as Buffer); }); s.on('end', () => done(Buffer.concat(parts))); s.on('error', fail); });
  line.stop(); server.close();
  expect(got.length).toBe(all.length); expect(first).toBeGreaterThan(2.5);
  let wrong = 0; for (let i = 0; i < all.length; i++) if (got[i] !== all[i]) wrong++;
  expect(wrong).toBe(0);
}, 20000);
