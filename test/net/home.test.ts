/** Games find each other in the house: several houses on this one computer, each with an ear of its own. */
import { afterEach, expect, test } from 'bun:test';
import { createSocket } from 'node:dgram';
import { nameOf } from '../../src/shared/names.ts';
import { properSign, remote, type Game, type Sign } from '../../src/net/home.ts';
import { attend, House, reachable } from '../../tools/home.ts';
import { serve } from '../../tools/lan.ts';

const BUILD = 'd0866477cb721e9444ce5967af4bba2966ce1475 2026-12-31', sign: Sign = { name: 7, build: BUILD, road: { stage: 3, back: true }, players: 1, seats: 2, driving: false };
const NOTE = 'v=0\r\ns=-\r\nt=0 0\r\na=mid:0\r\n', open: { close(): void }[] = []; afterEach(() => { for (const h of open.splice(0)) h.close(); });
const freePort = () => new Promise<number>(done => { const s = createSocket('udp4'); s.bind(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
const until = async (what: () => unknown, ms: number) => { const from = performance.now(); while (!what() && performance.now() - from < ms) await Bun.sleep(5); expect(!!what()).toBe(true); return performance.now() - from; };
/** so many houses; everybody's voice reaches every ear but one's own */
async function village(n: number, deaf: number[] = []) {
  const ears: number[] = []; for (let i = 0; i < n; i++) ears.push(await freePort());
  const houses = ears.map((ear, i) => { const h = new House({ ear, shout: () => ears.flatMap((port, k) => k === i || deaf.includes(k) ? [] : [['127.0.0.1', port] as [string, number]]) }); open.push(h); return h; });
  return { ears, houses, games: (h: House) => { const seen: { now: Game[]; told: number } = { now: [], told: 0 }; h.look(g => { seen.now = g; seen.told++; }); return seen; } };
}

test('a game is seen, changes and goes', async () => {
  const { houses: [host, guest], games } = await village(2), seen = games(guest!); host!.host(sign, async () => NOTE);
  await until(() => seen.now.length === 1, 1500); const { id, ...rest } = seen.now[0]!; expect(rest).toEqual(sign); expect(nameOf(rest.name)).toMatch(/ /);
  host!.host({ ...sign, road: { stage: 5, back: false }, players: 2 }); await until(() => seen.now[0]?.players === 2, 1500); expect(seen.now[0]!.id).toBe(id); const told = seen.told; await Bun.sleep(1200); expect(seen.told).toBe(told); // nothing new, nothing said
  host!.close(); await until(() => seen.now.length === 0, 300); // it says goodbye
}, 10_000);
test('one that has fallen silent goes after a while', async () => {
  const { houses: [guest], games } = await village(1), seen = games(guest!); guest!.hear(JSON.stringify({ foc: 1, t: 'sign', key: 'abc', sign }), '192.168.1.20', 4000); expect(seen.now.length).toBe(1);
  const ms = await until(() => !seen.now.length, 5500); expect(ms).toBeGreaterThan(2000);
}, 10_000);
test('one open ear in the house is enough', async () => {
  for (const deaf of [0, 1]) { const { houses: [host, guest], games } = await village(2, [deaf]), seen = games(guest!); let knocks = 0; host!.host(sign, async note => { expect(note).toBe(NOTE); knocks++; return NOTE + 'a=setup:active\r\n'; });
    await until(() => seen.now.length === 1, 2500); expect(await guest!.knock(seen.now[0]!.id, NOTE)).toContain('a=setup:active'); expect(knocks).toBe(1); }
}, 10_000);
test('several networks, one game; and nobody finds their own', async () => {
  const { houses: [host, guest], games } = await village(2), seen = games(guest!), own = games(host!); host!.host(sign, async () => NOTE); await until(() => seen.now.length === 1, 1500);
  const says = JSON.stringify({ foc: 1, t: 'sign', key: seen.now[0]!.id, sign }); guest!.hear(says, '192.168.1.20', 4000); guest!.hear(says, '10.0.0.5', 4000); expect(seen.now.length).toBe(1); host!.hear(says, '192.168.1.20', 4000); expect(own.now.length).toBe(0);
}, 10_000);
test('a lost note is sent again, and answered once', async () => {
  const { houses: [host, guest], games } = await village(2), seen = games(guest!); let knocks = 0, heard = 0; host!.host(sign, async () => { knocks++; await Bun.sleep(500); return NOTE; }); await until(() => seen.now.length, 1500);
  const real = host!.hear.bind(host); host!.hear = (what, a, p) => { if (String(what).includes('"knock"') && ++heard < 3) return; real(what, a, p); };
  expect(await guest!.knock(seen.now[0]!.id, NOTE)).toBe(NOTE); expect(heard).toBeGreaterThan(3); expect(knocks).toBe(1);
}, 10_000);
test('nobody there, or nobody who wants us: it does not take for ever', async () => {
  const { houses: [host, guest], games } = await village(2), seen = games(guest!); expect(guest!.knock('nobody', NOTE)).rejects.toThrow(); host!.host(sign, async () => { throw new Error('full of rubbish'); }); await until(() => seen.now.length, 1500);
  const from = performance.now(); await expect(guest!.knock(seen.now[0]!.id, NOTE)).rejects.toThrow(); expect(performance.now() - from).toBeLessThan(1000);
}, 10_000);
test('only from home, only what is proper', async () => {
  const { houses: [guest], games } = await village(1), seen = games(guest!), says = (x: object) => JSON.stringify({ foc: 1, t: 'sign', key: 'abc', sign: { ...sign, ...x } });
  for (const from of ['8.8.8.8', '100.64.0.1', '172.32.0.1', '']) guest!.hear(says({}), from, 4000);
  for (const what of ['', 'words', '[]', 'null', '{"foc":1}', '{"foc":2,"t":"sign"}', says({ name: 'Rude Words' }), says({ build: 'words' }), says({ road: { stage: 0, back: false, name: 'words' } }), says({ players: 11 }), says({ players: 0 }), says({ driving: 'yes' }), JSON.stringify({ foc: 1, t: 'sign', key: 5, sign }), JSON.stringify({ foc: 1, t: 'sign', key: 'k'.repeat(65), sign }), says({ more: 'x'.repeat(9000) })]) guest!.hear(what, '192.168.1.20', 4000);
  expect(seen.now).toEqual([]); guest!.hear(says({}), '192.168.1.20', 4000); expect(seen.now.length).toBe(1); for (let i = 0; i < 60; i++) guest!.hear(says({}).replace('abc', 'k' + i), '192.168.1.20', 4000); expect(seen.now.length).toBeLessThanOrEqual(20);
  expect(properSign({ ...sign, road: null })).toBe(true); expect(properSign(null)).toBe(false);
});
test('at most twenty knocks in ten seconds are answered', async () => {
  const { houses: [host] } = await village(1); let knocks = 0; host!.host(sign, async () => { knocks++; return NOTE; }); const key = host!.key!;
  for (let i = 0; i < 50; i++) host!.hear(JSON.stringify({ foc: 1, t: 'knock', key, no: 'n' + i, note: NOTE }), '192.168.1.9', 4000); await Bun.sleep(20); expect(knocks).toBe(20);
  host!.hear(JSON.stringify({ foc: 1, t: 'knock', key, no: 'z', note: 'hello' }), '192.168.1.9', 4000); expect(knocks).toBe(20);
});
test('a hidden address gets a twin that can be found', () => {
  const hidden = 'a=candidate:1 1 udp 2122129151 3c5e2f10-aa01.local 62338 typ host generation 0', shown = 'a=candidate:2 1 udp 2122129151 192.168.1.7 50000 typ host';
  const out = reachable(['v=0', hidden, shown, ''].join('\r\n'), '192.168.1.20').split('\r\n'); expect(out).toEqual(['v=0', hidden, hidden.replace('3c5e2f10-aa01.local', '192.168.1.20'), shown, '']);
  expect(reachable(['v=0', shown, ''].join('\r\n'), '192.168.1.20')).toBe(['v=0', shown, ''].join('\r\n')); expect(reachable(out.join('\r\n'), '10.0.0.1')).toBe(out.join('\r\n')); // once is enough
});
test('the page and the program talk about it in between', async () => {
  const { houses: [one, two] } = await village(2), page = (h: House) => { const r = remote(m => queueMicrotask(() => hear(m))), hear = attend(h, m => queueMicrotask(() => r.hear(m))); return { home: r.home, hear }; };
  const host = page(one!), guest = page(two!); let games: Game[] = []; guest.home.look(g => { games = g; }); host.home.host(sign, async note => { if (note !== NOTE) throw new Error('no'); return NOTE; }); await until(() => games.length, 1500);
  expect(await guest.home.knock(games[0]!.id, NOTE)).toBe(NOTE); await expect(guest.home.knock(games[0]!.id, NOTE + 'a=mid:1\r\n')).rejects.toThrow(); await expect(guest.home.knock('nobody', NOTE)).rejects.toThrow();
  host.home.host(null); await until(() => !games.length, 500); for (const rubbish of [null, 5, {}, { t: 'host', sign: 5 }, { t: 'knock' }, { t: 'answer', no: 'x' }]) host.hear(rubbish); // stops nothing
}, 10_000);
test('a page on another computer: its note says where that one is, and not where we are', async () => {
  const hidden = 'a=candidate:1 1 udp 2122129151 3c5e2f10-aa01.local 62338 typ host', note = NOTE + hidden + '\r\n', twins = (n: string) => n.split('\r\n').filter(l => l.startsWith('a=candidate')).map(l => l.split(' ')[4]);
  for (const [from, there] of [['::ffff:192.168.1.30', '192.168.1.30'], ['192.168.1.30', '192.168.1.30'], ['127.0.0.1', '127.0.0.1'], ['::1', '127.0.0.1']] as const) { // a page of our own computer is where the call comes from
    const { houses: [one, two] } = await village(2), page = (h: House) => { const r = remote(m => queueMicrotask(() => hear(m))), hear = attend(h, m => queueMicrotask(() => r.hear(m)), from); return r.home; };
    const host = page(one!), guest = page(two!); let games: Game[] = [], got = ''; guest.look(g => { games = g; }); host.host(sign, async n => { got = n; return note; }); await until(() => games.length, 1500);
    const back = await guest.knock(games[0]!.id, note); for (const n of [got, back]) expect([from, twins(n)]).toEqual([from, ['3c5e2f10-aa01.local', there]]); one!.close(); two!.close();
  }
}, 10_000);
test('pages that this computer serves find each other over it, others are not let in', async () => {
  const { houses } = await village(2), left = [...houses], { server, stop } = serve({ port: 0, dir: '.', hostname: '127.0.0.1', house: () => left.shift()! }), at = `127.0.0.1:${server.port}/home`;
  try {
    expect((await fetch(`http://${at}`, { headers: { origin: 'http://elsewhere.example' } })).status).toBe(403); expect((await fetch(`http://${at}`)).status).toBe(426); expect(left.length).toBe(2);
    const page = async () => { const socket = new WebSocket(`ws://${at}`), wire = remote(m => socket.send(JSON.stringify(m))); socket.onmessage = e => wire.hear(JSON.parse(String(e.data))); await new Promise(r => { socket.onopen = r; }); return { socket, home: wire.home }; };
    const host = await page(), guest = await page(); let games: Game[] = []; guest.home.look(g => { games = g; }); host.home.host(sign, async () => NOTE); await until(() => games.length, 1500);
    guest.socket.send('{'); guest.socket.send('null'); expect(await guest.home.knock(games[0]!.id, NOTE)).toBe(NOTE); host.socket.close(); await until(() => !games.length, 1000); // whoever closes the page hosts no longer
  } finally { stop(); }
  const own = serve({ port: 0, dir: '.', hostname: '127.0.0.1', own: true }); expect((await fetch(`http://127.0.0.1:${own.server.port}/home`)).status).toBe(404); own.stop();
}, 10_000);
