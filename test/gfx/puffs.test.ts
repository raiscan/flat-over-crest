import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

// a puff is one square picture drawn as two triangles; a shade picked by point instead of by corner drew a straight edge between them
test('the two halves of a puff agree about the corners they share', () => {
  const text = readFileSync(new URL('../../src/gfx/fx/puffs.ts', import.meta.url), 'utf8');
  expect(text).toContain('CORNER[gl_VertexID]'); expect(text.replaceAll('CORNER[gl_VertexID]', '')).not.toContain('gl_VertexID');
});
