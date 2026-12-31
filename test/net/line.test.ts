/** The line between two games, both ends in this one process: what the direct one over the network does is tried by tools/line.ts in two browsers. */
import { afterEach, expect, test } from 'bun:test';
import { inside, properNote, trouble, type Heard, type Line } from '../../src/net/line.ts';

afterEach(() => { Object.assign(trouble, { delay: 0, jitter: 0, loss: 0 }); });
const ear = (line: Line) => { const got = { open: 0, gone: 0, words: [] as string[], poses: [] as number[] }, on: Heard = { open() { got.open++; }, word(t) { got.words.push(t); }, pose(b) { got.poses.push(new Uint32Array(b)[0]!); }, gone() { got.gone++; } }; line.hear(on); return got; };
const pose = (n: number) => { const b = new ArrayBuffer(340); new Uint32Array(b, 0, 1)[0] = n; return b; }, until = async (what: () => unknown, ms = 3000) => { const end = performance.now() + ms; while (!what() && performance.now() < end) await Bun.sleep(3); expect(!!what()).toBe(true); };

test('words keep their order, poses need not', async () => {
  Object.assign(trouble, { delay: 50, jitter: 10, loss: 0.02 }); const [a, b] = inside(true), got = ear(b); ear(a); await until(() => got.open); const from = performance.now();
  for (let i = 0; i < 500; i++) { a.say(String(i)); a.pose(pose(i)); if (i % 5 === 0) await Bun.sleep(1); }
  await until(() => got.words.length === 500 && got.poses.length > 460); await Bun.sleep(80); expect(performance.now() - from).toBeGreaterThan(50); expect(got.words).toEqual(Array.from({ length: 500 }, (_, i) => String(i)));
  expect(got.poses.length).toBeLessThan(500); expect(got.poses.length).toBeGreaterThanOrEqual(470); expect(got.poses).not.toEqual([...got.poses].sort((x, y) => x - y)); expect(new Set(got.poses).size).toBe(got.poses.length);
});
test('a line inside one computer knows no trouble', async () => {
  Object.assign(trouble, { delay: 500, jitter: 0, loss: 1 }); const [a, b] = inside(), got = ear(b); ear(a); a.say('now'); a.pose(pose(7)); await Bun.sleep(5); expect(got).toEqual({ open: 1, gone: 0, words: ['now'], poses: [7] });
});
test('what is said before anybody listens waits', async () => { const [a, b] = inside(); a.say('first'); await Bun.sleep(5); a.say('second'); await Bun.sleep(5); const got = ear(b); await Bun.sleep(5); expect(got.open).toBe(1); expect(got.words).toEqual(['first', 'second']); });
test('nobody is answered in the middle of a sentence', async () => { const [a, b] = inside(); let deep = 0, most = 0; for (const l of [a, b]) l.hear({ open() {}, word(t) { most = Math.max(most, ++deep); if (Number(t) < 20) l.say(String(Number(t) + 1)); deep--; }, pose() {}, gone() {} }); a.say('0'); await Bun.sleep(5); expect(most).toBe(1); });
test('gone is said once, on both sides, and nothing is heard after it', async () => {
  for (const rough of [false, true]) { if (rough) Object.assign(trouble, { delay: 20, jitter: 5 }); const [a, b] = inside(rough), one = ear(a), two = ear(b); await until(() => two.open && one.open); a.say('last'); a.close(); a.close(); await until(() => one.gone && two.gone); expect(two.words).toEqual(['last']); a.say('more'); b.say('more'); b.pose(pose(1)); b.close(); await Bun.sleep(40); expect([one.gone, two.gone, two.words.length, one.words.length, one.poses.length]).toEqual([1, 1, 1, 0, 0]); }
});
test('a note', () => {
  const sdp = ['v=0', 'o=- 8124 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS', 'm=application 62338 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 192.168.1.20', 'a=candidate:842163049 1 udp 2122129151 192.168.1.20 62338 typ host generation 0 network-id 1', 'a=candidate:11 1 udp 2122129151 3c5e2f10-aa01-4f5b-9c0f-0123456789ab.local 5 typ host', 'a=ice-ufrag:4ZcD', 'a=ice-pwd:2/1muCWoOi3uLifh0NuRHlwa', 'a=ice-options:trickle', 'a=fingerprint:sha-256 AA:BB:0C', 'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');
  expect(properNote(sdp)).toBe(true);
  for (const bad of ['', null, 5, 'hello', sdp + 'a=foo:bar\r\n', sdp + '<b>words</b>\r\n', sdp.replace('v=0', 'v=1'), sdp + 'a=candidate:' + '1'.repeat(8001), sdp + 'm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n']) expect(properNote(bad)).toBe(false);
});
