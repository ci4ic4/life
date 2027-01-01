const test = require('node:test');
const assert = require('node:assert');
const Sun = require('./life-sun-core.js');
const M = require('./life-massive-core.js');

const near = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${msg}: ${a} vs ${b}`);
const both = { explode: M.story(25), collapse: M.story(25, 'collapse') };
const all = { 12: M.story(12), 25: both.explode, '25 collapse': both.collapse };

// Hirschi et al. 2004, tables 1 and 2: years per fuel. Starred in the core's
// header: neon and oxygen at 12 are from the rotating model, silicon from 15.
const YEARS = {
  12: { H: 1.56e7, He: 2.08e6, C: 6.47e3, Ne: 1.138, O: 4.346, Si: 2.14e-2 },
  25: { H: 6.55e6, He: 6.85e5, C: 3.17e2, Ne: 0.882, O: 0.318, Si: 3.34e-3 },
};
// Sukhbold et al. 2016: log final radius (cm), final mass, remnant matter, energy (1e51 erg).
const DEATH = { 12: [13.65, 10.9, 1.53, 0.66], 25: [13.99, 16.0, 1.80, 1.19] };

for (const size of [12, 25]) {
  const s = all[size], clock = (t) => s.at(t).clock;
  test(`${size} Msun: each fuel lasts as long as published`, () => {
    const fuels = Object.keys(M.LIT);
    fuels.forEach((f, i) => {
      const next = fuels[i + 1];
      near(clock(M.LIT[f]) - (next ? clock(M.LIT[next]) : 0), YEARS[size][f], 1e-6, f);
    });
  });
  test(`${size} Msun: dies with the published size and mass, leaves the published remnant`, () => {
    const s0 = s.at(M.T_FALL), [logR, mass, matter] = DEATH[size], ns = s.at(99).mass;
    assert.ok(Math.abs(Math.log10(s0.R * 6.957e10) - logR) < 0.005, 'log R');
    near(s0.mass, mass, 0.01, 'final mass');
    // binding energy of a neutron star, ~0.084 M^2 (Lattimer & Yahil 1989)
    near(ns + 0.084 * ns * ns, matter, 0.02, 'matter in the neutron star');
  });
  test(`${size} Msun: supernova as bright and as long as the Popov scalings in Sukhbold et al.`, () => {
    const [logR, mass, matter, E] = DEATH[size], M10 = (mass - matter) / 10, R500 = 10 ** logR / 6.957e10 / 500;
    const erg = (t) => s.at(t).L * 3.828e33;
    near(erg(60), 1.82e42 * E ** (5 / 6) * M10 ** -0.5 * R500 ** (2 / 3), 0.35, 'plateau');
    near(clock(62) * 365.25, 96 * E ** (-1 / 6) * M10 ** 0.5 * R500 ** (1 / 6), 0.1, 'plateau days');
    assert.ok(erg(M.T_BREAKOUT) > 2e43);
  });
}

test('no made-up sizes between the last of the fireball and what is left', () => {
  for (const [name, s] of Object.entries(all)) for (let t = 65.02; t <= s.DURATION; t += 0.02)
    near(s.at(t).R, name === '25 collapse' ? M.R_BH : M.R_NS, 1e-6, `${name} at ${t}`);
});

test('the black hole is as wide as its mass demands', () => near(2 * 1.477 * 8.25 / 6.957e5, M.R_BH, 0.01, 'horizon'));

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

for (const [name, s] of Object.entries(all)) {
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
