const test = require('node:test');
const assert = require('node:assert');
const Sun = require('./life-sun-core.js');
const M = require('./life-massive-core.js');

const near = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${msg}: ${a} vs ${b}`);
const both = { explode: M.story('explode'), collapse: M.story('collapse') };

test('each fuel lasts as long as Hirschi et al. 2004, table 1 says', () => {
  const lit = { He: 16.5, C: 28, Ne: 33, O: 37, Si: 41 }, s = both.explode, clock = (t) => s.at(t).clock;
  near(clock(4) - clock(lit.He), 6.55e6, 1e-6, 'H');
  near(clock(lit.He) - clock(lit.C), 6.85e5, 1e-6, 'He');
  near(clock(lit.C) - clock(lit.Ne), 317, 1e-6, 'C');
  near(clock(lit.Ne) - clock(lit.O), 0.882, 1e-6, 'Ne');
  near(clock(lit.O) - clock(lit.Si), 0.318, 1e-6, 'O');
  near(clock(lit.Si) * 365.25 * 24, 29.3, 0.01, 'Si, hours');
});

test('the star dies with the published size and mass', () => {
  const s = both.explode.at(M.T_FALL);
  near(Math.log10(s.R * 6.957e10), 13.99, 1e-3, 'log R/cm');
  near(s.mass, 16.0, 0.01, 'final mass');
  near(2 * 1.477 * 8.25 / 6.957e5, M.R_BH, 0.01, 'Schwarzschild radius');
});

test('endings agree until the collapse, then part', () => {
  for (let t = 0; t <= 47; t += 0.25) {
    const { chapter: a, shock: b, shockA: c, nebR: d, ...x } = both.explode.at(t);
    const { chapter: e, shock: f, shockA: g, nebR: h, ...y } = both.collapse.at(t);
    assert.deepStrictEqual(x, y, `t=${t}`);
  }
  assert.ok(both.explode.at(60).L > 100 * both.collapse.at(60).L);
  near(both.explode.at(99).mass, 1.6, 1e-9, 'neutron star');
  near(both.collapse.at(99).mass, 8.25, 1e-9, 'black hole');
});

test('supernova light: a bright breakout, then a plateau near 1e42 erg/s', () => {
  const erg = (t) => both.explode.at(t).L * 3.828e33;
  assert.ok(erg(M.T_BREAKOUT) > 1e44);
  for (const t of [58, 60, 62]) assert.ok(erg(t) > 4e41 && erg(t) < 3e42, `t=${t}: ${erg(t)}`);
});

for (const [name, s] of Object.entries(both)) {
  test(`${name}: finite, in frame, layers nested, clock counts down then up`, () => {
    let prev = s.at(0);
    for (let t = 0.02; t <= s.DURATION; t += 0.02) {
      const q = s.at(t);
      for (const [k, v] of Object.entries(q)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k} at ${t}`);
      assert.ok(q.R < q.view * 0.85, `t=${t}: R=${q.R} view=${q.view}`);
      const l = [q.conv, q.he, q.co, q.ne, q.si, q.fe];
      l.slice(1).forEach((v, i) => assert.ok(v <= l[i] + 1e-9, `t=${t}: layers cross`));
      assert.ok(t <= M.T_FALL ? q.clock <= prev.clock : prev.t < M.T_FALL || q.clock >= prev.clock, `clock at ${t}`);
      assert.ok(q.mass <= prev.mass + 1e-12, `mass rose at ${t}`);
      prev = q;
    }
  });
  test(`${name}: chapters tile the timeline`, () => {
    s.CHAPTERS.forEach((c, i) => assert.strictEqual(s.at((c.t + c.end) / 2).chapter, i));
    assert.strictEqual(s.CHAPTERS.at(-1).end, s.DURATION);
  });
}
