const test = require('node:test');
const assert = require('node:assert');
const Race = require('./life-race-core.js');
const near = (a, b, rel, msg) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${msg}: ${a} vs ${b}`);

test('the clock never runs backwards or jumps', () => {
  let prev = Race.years(0);
  for (let t = 0.05; t <= Race.DURATION; t += 0.05) {
    const y = Race.years(t);
    assert.ok(y >= prev, `back at ${t}`);
    if (t > 1) assert.ok(y < prev * 1.1, `jump at ${t}: ${prev} -> ${y}`);
    prev = y;
  }
});

test('every living star is exactly as old as the clock says', () => {
  for (let t = 0.5; t < Race.DURATION; t += 0.5) {
    const q = Race.at(t), [sun, mid, big] = q.stars;
    near(sun.s.age * 1e9, q.years, 1e-5, `Sun at ${t}`);
    for (const r of [mid, big]) if (!r.s.fallen) near(r.s.age * 1e6, q.years, 1e-5, `${r.name} at ${t}`);
  }
});

test('the biggest dies first and the Sun outlives 1,700 of it', () => {
  const [sun, mid, big] = Race.RUNNERS;
  assert.ok(big.died < mid.died && mid.died < sun.died);
  near(sun.life / big.life, 1700, 0.01, 'lives');
  near(mid.life / sun.life, 1 / 700, 0.02, 'a seven-hundredth');
  near(big.life / sun.life * 80 * 365.25, 17, 0.03, 'days old out of 80 years');
  near(sun.life / 6e5 / 3600, 5, 0.2, 'hours at the even pace');
  for (const r of [mid, big]) {
    assert.ok(!Race.at(r.died - 0.01).stars.find((q) => q.name === r.name).s.fallen);
    assert.ok(Race.at(r.died + 0.01).stars.find((q) => q.name === r.name).s.fallen);
  }
});

test('chapters tile the race', () => Race.CHAPTERS.forEach((c, i) => assert.strictEqual(Race.at((c.t + c.end) / 2).chapter, i)));
