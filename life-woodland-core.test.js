const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { stepEcology, STATES } = require('./life-ecology-core.js');
const { EV, mulberry32, makeTerrain, newGrid, releaseMartens, releaseReds, seedPox, observe } = require('./life-woodland-core.js');

const PARAMS = { betaRed: 0.10, betaGrey: 0.14, sigma: 0.92, delta: 1, g: 3, eBreed: 10, e0: 5, breedCost: 5,
  eCap: 15, mu: 0.5, evadeRed: 0.9, evadeGrey: 0.05, forage: 2, mate: true, mortality: 0.005,
  poxBeta: 0.25, poxLethal: 0.5, terrain: 0.9 };

// The engine does not report who was eaten, so the test runs a copy of its source
// that does (one extra field in the return value) and uses that as ground truth.
function instrumented() {
  const src = fs.readFileSync(path.join(__dirname, 'life-ecology-core.js'), 'utf8');
  const out = src.replace('infected: nextInfected };', 'infected: nextInfected, eaten, ate };');
  assert.notStrictEqual(out, src, 'engine return statement moved: update this patch');
  const m = { exports: {} };
  vm.runInNewContext(out, { module: m, self: {}, Uint8Array, Int32Array, Float32Array, Math });
  return m.exports.stepEcology;
}

function play(step, seed, gens, visit) {
  const C = 60, R = 30, N = C * R, rng = mulberry32(seed), env = makeTerrain(C, R, seed + 1);
  let s = { grid: new Uint8Array(N), energy: new Float32Array(N), infected: new Uint8Array(N) };
  for (let i = 0; i < N; i++) s.grid[i] = rng() < 0.3 ? (rng() < 0.5 ? 1 : 2) : 0;
  for (let gen = 0; gen < gens; gen++) {
    if (gen === 20) for (let r = 5; r < 11; r++) for (let c = 5; c < 12; c++) { s.grid[r*C+c] = 3; s.energy[r*C+c] = 8; }
    if (gen === 60) for (let i = 0, n = 0; i < N && n < 20; i++) if (s.grid[i] === 2) { s.infected[i] = 1; n++; }
    const p = { ...PARAMS, env, gen }, out = step(s.grid, s.energy, s.infected, C, R, 'straight', 'straight', p, rng);
    visit(s, out, p, gen, C, R); s = out;
  }
}

test('hunts recovered by observe() match the engine', () => {
  let kills = 0, wrong = 0, misses = 0, unexplained = 0;
  play(instrumented(), 7, 400, (a, b, p, gen, C, R) => {
    const { ev, dc, dr } = observe(a, b, C, R, p, gen);
    for (let i = 0; i < ev.length; i++) {
      if (b.eaten[i]) kills++;
      if (ev[i] === EV.HUNT_MISS) misses++;
      if (!!b.eaten[i] === (ev[i] === EV.EATEN)) continue;
      wrong++;
      // The evidence is only lost when the hunter died this tick or ended it full.
      const h = ((((i / C) | 0) + dr[i] + R) % R) * C + (i % C + dc[i] + C) % C;
      if (!(a.grid[h] === 3 && (b.grid[h] === 0 || b.energy[h] === p.eCap))) unexplained++;
    }
  });
  assert.ok(kills > 500, `expected plenty of kills, got ${kills}`);
  assert.ok(misses > 100, `expected plenty of escapes, got ${misses}`);
  assert.strictEqual(unexplained, 0, 'a misread with the evidence still on the board is a bug');
  assert.ok(wrong / kills < 0.02, `${wrong} of ${kills} kills misread`);
});

test('every change on the board gets an event, and nothing else does', () => {
  play(stepEcology, 11, 200, (a, b, p, gen, C, R) => {
    const { ev, dc, dr } = observe(a, b, C, R, p, gen);
    for (let i = 0; i < ev.length; i++) {
      const was = a.grid[i], is = b.grid[i], gone = [EV.EATEN, EV.FADED, EV.POX].includes(ev[i]);
      if (!was && is) {
        assert.strictEqual(ev[i], EV.BORN);
        const j = ((((i / C) | 0) + dr[i] + R) % R) * C + (i % C + dc[i] + C) % C;
        assert.strictEqual(a.grid[j], is, 'a newcomer arrives from a neighbour of its own species');
      }
      if (gone) assert.ok(was && !is);
      if (was && !is && was !== STATES.MARTEN) assert.ok(gone);
    }
  });
});

test('observing does not disturb a run', () => {
  const sum = look => { let h = 0; play(stepEcology, 3, 150, (a, b, p, gen, C, R) => {
    if (look) observe(a, b, C, R, p, gen);
    for (const v of b.grid) h = (Math.imul(h, 31) + v) | 0; }); return h; };
  assert.strictEqual(sum(true), sum(false));
});

// life-ecology.html keeps its seeding code inline, so the test runs that section of
// the page itself. A renamed section comment or function fails the test, never skips it.
function ecologyPage(cols, rows, boardSeed, terrainSeed) {
  const html = fs.readFileSync(path.join(__dirname, 'life-ecology.html'), 'utf8');
  const from = html.indexOf('// ---- grid / simulation'), to = html.indexOf('// ---- status');
  assert.ok(from > 0 && to > from, 'section comments moved in life-ecology.html: update this slice');
  const code = html.slice(from, to);
  for (const name of ['mulberry32', 'step', 'randomize', 'generateTerrain', 'releaseGroup', 'seedMartens', 'seedReds', 'seedPox'])
    assert.ok(code.includes(`function ${name}(`), `function ${name}() not found in life-ecology.html: update this test to match the page`);
  const el = { value: '30' };
  return vm.runInNewContext(`${code}
    const popHist = [];
    COLS = ${cols}; ROWS = ${rows}; boardSeed = ${boardSeed}; terrainSeed = ${terrainSeed};
    grid = new Uint8Array(COLS * ROWS); env = params.env = new Float32Array(COLS * ROWS);
    generateTerrain(); randomize();
    ({ step, seedMartens, seedReds, seedPox, params, releaseSize, get s() { return { grid, energy, infected }; } })`,
    { LifeEco: { STATES, stepEcology }, document: { getElementById: () => el }, paint() {}, updateStatus() {} });
}

for (const [C, R, seed, wood] of [[60, 30, 14, 114], [80, 40, 7, 8]])
  test(`a ${C} x ${R} seed replays exactly as in life-ecology.html`, () => {
    const page = ecologyPage(C, R, seed, wood), rng = mulberry32(seed), env = makeTerrain(C, R, wood), N = C * R;
    const params = { ...page.params, env }, size = page.releaseSize;
    let s = { grid: newGrid(N, 0.3, rng), energy: new Float32Array(N), infected: new Uint8Array(N) };
    const same = when => { for (const k of ['grid', 'energy', 'infected']) {
      assert.strictEqual(s[k].length, page.s[k].length);
      const i = s[k].findIndex((v, j) => v !== page.s[k][j]);
      assert.strictEqual(i, -1, `${k} differs ${when}, first at cell ${i}`);
    } };
    assert.strictEqual(env.findIndex((v, i) => v !== page.params.env[i]), -1, 'terrain differs');
    same('on the new board');
    for (let gen = 0; gen < 400; gen++) {
      if (gen === 100) { page.seedMartens(); releaseMartens(s, C, R, size, params.e0, rng); same('after martens'); }
      if (gen === 200) { page.seedPox(); assert.ok(seedPox(s, rng) >= 0, 'no greys left to infect'); same('after pox'); }
      if (gen === 300) { page.seedReds(); releaseReds(s, C, R, size, rng); same('after reds'); }
      page.step();
      s = stepEcology(s.grid, s.energy, s.infected, C, R, 'straight', 'straight', { ...params, gen }, rng);
      same(`after generation ${gen}`);
    }
  });
