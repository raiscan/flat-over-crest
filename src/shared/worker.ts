import { memory, unpack, type Task } from './unpack.ts';

/** One helper that unpacks files and models, so that the page need not stop for it. */
self.onmessage = (e: MessageEvent<Task>) => {
  const { id } = e.data, page = self as unknown as Worker; unpack(e.data).then(result => page.postMessage({ id, result }, memory(result))).catch(problem => page.postMessage({ id, error: String((problem as Error)?.stack ?? problem) }));
};
