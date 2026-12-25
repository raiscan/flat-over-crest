/**
 * A bad line to a server on this computer, for tests: everything takes a while, never quite the same, and it can be cut.
 *   bun tools/slow.ts --to 5200 --port 5210 --delay 15 --jitter 8     (ms, each way)
 */
import { connect, createServer, type AddressInfo, type Socket } from 'node:net';

export async function slowLine({ to, port = 0, delay = 0, jitter = 0 }: { to: number; port?: number; delay?: number; jitter?: number }) {
  const open = new Set<Socket>(), line = { delay, jitter }; let dead = false;
  const pass = (a: Socket, b: Socket) => {
    // one queue and one timer for each direction, so that nothing overtakes: timers of their own are rounded to milliseconds and swap places
    let last = 0, awake = false; const queue: { at: number; work: () => void }[] = [];
    const wake = () => { if (awake || !queue.length) return; awake = true; setTimeout(() => { awake = false; while (queue.length && queue[0].at <= performance.now() + 0.5) queue.shift()!.work(); wake(); }, Math.max(0, queue[0].at - performance.now())); };
    const later = (work: () => void) => { last = Math.max(last, performance.now() + line.delay + Math.random() * line.jitter); queue.push({ at: last, work }); wake(); };
    a.on('data', bytes => later(() => { if (!b.destroyed) b.write(bytes); })); a.on('end', () => later(() => b.end()));
    a.on('close', () => { open.delete(a); later(() => b.destroy()); }); a.on('error', () => {});
  };
  const server = createServer({ allowHalfOpen: true }, near => {
    if (dead) { near.destroy(); return; }
    const far = connect({ port: to, host: '127.0.0.1', allowHalfOpen: true }); for (const s of [near, far]) { s.setNoDelay(true); open.add(s); }
    pass(near, far); pass(far, near);
  });
  await new Promise<void>(done => server.listen(port, '127.0.0.1', done));
  return {
    port: (server.address() as AddressInfo).port, line,
    /** pulls the plug, and puts it in again */
    cut() { dead = true; for (const s of open) s.destroy(); }, mend() { dead = false; },
    stop() { dead = true; for (const s of open) s.destroy(); server.close(); },
  };
}

if (import.meta.main) {
  const word = (name: string, or: number) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : or; };
  const { port } = await slowLine({ to: word('to', 5200), port: word('port', 5210), delay: word('delay', 15), jitter: word('jitter', 8) });
  console.log(`http://127.0.0.1:${port}`);
}
