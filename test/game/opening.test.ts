import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, put } from '../ui/page.ts';
import { firstVisit } from '../../src/game/opening.ts';

beforeAll(open); afterAll(close);
test('a first visit belongs to one career and respects reduced motion and a locked store', () => {
  const kept = new Map<string,string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, value:string) => kept.set(k,value) };
  put({ matchMedia: (query: string) => ({matches:query.includes('prefers-reduced-motion')}) });
  expect(firstVisit(store,7)).toBe(false);
  expect(kept.size).toBe(0);
  put({ matchMedia: () => ({matches:false}) });
  expect(firstVisit(store,7)).toBe(true);
  expect(firstVisit(store,7)).toBe(false);
  expect(firstVisit(store,9)).toBe(true);
  expect(firstVisit({...store,setItem:()=>{throw Error('full');}},11)).toBe(false);
});
