const test = require('node:test');
const assert = require('node:assert');
const Sun = require('./life-sun-core.js');
const Star = require('./life-star-core.js');

const near = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${msg}: ${a} vs ${b}`);

// Schroder & Smith 2008, table 1: age Gyr, L, Teff, R, M. L is never stored in
// the core (it follows from R and Teff), so it is an independent check.
const PUBLISHED = [
  ['ZAMS',       0.00,  0.70, 5596, 0.89, 1.000],
  ['present',    4.58,  1.00, 5774, 1.00, 1.000],
  ['MS hottest', 7.13,  1.26, 5820, 1.11, 1.000],
  ['MS final',  10.00,  1.84, 5751, 1.37, 1.000],
  ['RGB tip',   12.17,  2730, 2602, 256,  0.668],
  ['ZA-He',     12.17,  53.7, 4667, 11.2, 0.668],
  ['AGB tip',   12.30,  2090, 3200, 149,  0.546],
  ['AGB TP',    12.30,  4170, 3467, 179,  0.544],
];

test('timeline passes through every published model', () => {
  const anchors = Sun.KEYS.filter((k) => k.src);
  assert.strictEqual(anchors.length, PUBLISHED.length);
  PUBLISHED.forEach(([name, age, L, teff, R, M], i) => {
    const s = Sun.at(anchors[i].t);
    assert.ok(Math.abs(s.age - age) < 0.005, `${name} age ${s.age}`);
    near(s.R, R, 1e-6, name + ' R');
    near(s.teff, teff, 1e-6, name + ' Teff');
    near(s.mass, M, 1e-6, name + ' M');
    near(s.L, L, 0.02, name + ' L');
  });
});

test('no overshoot: age only rises, mass only falls, radius peaks at the RGB tip', () => {
  let prev = Sun.at(0), max = 0;
  for (let t = 0.02; t <= Sun.DURATION; t += 0.02) {
    const s = Sun.at(t);
    assert.ok(s.age >= prev.age - 1e-12, `age fell at t=${t}`);
    assert.ok(s.mass <= prev.mass + 1e-12, `mass rose at t=${t}`);
    for (const k of ['R', 'teff', 'L', 'view', 'nebA', 'flash'])
      assert.ok(Number.isFinite(s[k]) && s[k] >= 0, `${k} bad at t=${t}`);
    max = Math.max(max, s.R);
    prev = s;
  }
  near(max, 256, 1e-3, 'max radius');
});

test('star stays inside the picture, and drawn layers stay nested', () => {
  for (let t = 0; t <= Sun.DURATION; t += 0.05) {
    const s = Sun.at(t);
    assert.ok(s.R < s.view * 0.8, `t=${t}: R=${s.R} view=${s.view}`);
    assert.ok(s.co < s.core + 1e-9 && (s.core < s.conv || t < 5), `t=${t}: layers cross`);
  }
});

test('Mercury, Venus and Earth are swallowed in order before the giant peaks; Mars survives', () => {
  const [me, ve, ea, ma] = Sun.PLANETS.map((p) => p.lostAt);
  assert.ok(me < ve && ve < ea && ea < 39, `${me} ${ve} ${ea}`);
  assert.strictEqual(ma, Infinity);
  near(Sun.at(ea).age, 12.17, 0.001, 'Earth lost just before the tip');
});

test('chapters tile the timeline and the white dwarf is Earth-sized', () => {
  assert.strictEqual(Sun.CHAPTERS[0].t, 0);
  Sun.CHAPTERS.forEach((c, i) => assert.strictEqual(Sun.at((c.t + c.end) / 2).chapter, i));
  const end = Sun.at(Sun.DURATION);
  assert.ok(end.R / Sun.R_EARTH > 1.3 && end.R / Sun.R_EARTH < 1.6);
});

test('hydrogen map matches life-star-core at the start and partway in', () => {
  const star = Star.createStar(1, { shells: 200 });
  const compare = (f, tol) => {
    const live = Sun.hydrogenProfile(star), stored = Sun.hydrogenAt(f * 10);
    live.forEach((v, i) => assert.ok(Math.abs(v - stored[i]) < tol, `bin ${i}: ${v} vs ${stored[i]}`));
  };
  compare(0, 1e-3);
  for (let i = 0; i < 400; i++) Star.step(star);
  compare(star.age / Star.YEAR / 22.952e9, 0.03);
});

test('blackbody runs red, near-white, blue', () => {
  const [r, , b] = Sun.blackbody(2600), sun = Sun.blackbody(5774), hot = Sun.blackbody(30000);
  assert.ok(r === 1 && b < 0.65);
  assert.ok(Math.min(...sun) > 0.85);
  assert.ok(hot[2] === 1 && hot[0] < 0.75);
});
