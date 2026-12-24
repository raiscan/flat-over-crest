// For tools/shot.ts --perf --js "$(cat art/cover/profile.js)" with &with=cover.
// Warm up the renderer, then time just the cover draws. WebGL timer queries
// cannot nest, so bypass the enclosing timers for this workbench run.
(async () => {
  bench.stand(420, 0, 1.2, 0, -0.1, 60);
  await bench.frames(26);
  const c = bench.parts.cover, g = bench.r.g;
  const draw = c.draw.bind(c), time = g.time.bind(g);
  g.time = (name, work) => name === 'things' || name === 'shadows' ? work() : time(name, work);
  c.draw = (pass, index, ids) => {
    if (pass === 'probe' || index > 1) return draw(pass, index, ids);
    const before = g.stats.triangles;
    time('cover' + pass + index, () => draw(pass, index, ids));
    if (bench.r.frame % 48 === 0) console.log('#' + pass + index + ' tris ' + (g.stats.triangles - before));
  };
})()
