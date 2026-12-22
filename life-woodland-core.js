// Observer for the woodland view (shared by life-woodland.html and its Node tests).
// It never touches the rules: given the board before and after one stepEcology()
// call, it works out what happened in each cell so the view can act it out.
// Hunts can be recovered because claims and arbitration are deterministic; only
// the outcome (caught / evaded) is random, and the marten's energy reveals it.
// Pure: no DOM, no Three.js.
(function (root, factory) {
  const mod = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  else root.LifeWood = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  const EMPTY = 0, RED = 1, GREY = 2, MARTEN = 3;
  const EV = { NONE: 0, BORN: 1, EATEN: 2, ESCAPED: 3, FADED: 4, POX: 5, HUNT_HIT: 6, HUNT_MISS: 7 };
  const MOORE = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];

  // Exact generator and board recipes of life-ecology.html, so a setup replays identically.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeTerrain(COLS, ROWS, seed) {
    const env = new Float32Array(COLS * ROWS), trng = mulberry32(seed >>> 0);
    const sigma = Math.min(COLS, ROWS) / 4, twoSig2 = 2 * sigma * sigma;
    const wrapDist2 = (c0, r0, c1, r1) => {
      let dc = Math.abs(c0 - c1); if (dc > COLS / 2) dc = COLS - dc;
      let dr = Math.abs(r0 - r1); if (dr > ROWS / 2) dr = ROWS - dr;
      return dc * dc + dr * dr;
    };
    for (let b = 0; b < 9; b++) {
      const bc = trng() * COLS, br = trng() * ROWS, amp = (trng() * 2 - 1);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
        env[r * COLS + c] += amp * Math.exp(-wrapDist2(c, r, bc, br) / twoSig2);
    }
    let max = 0; for (const v of env) { const a = Math.abs(v); if (a > max) max = a; }
    if (max > 0) for (let i = 0; i < env.length; i++) env[i] /= max;
    return env;
  }

  // Board recipes. The order of rng() calls is the contract: the replay test runs
  // these against the originals in life-ecology.html. `s` is { grid, energy, infected }.
  function newGrid(N, dens, rng) {
    const grid = new Uint8Array(N);
    for (let i = 0; i < N; i++) grid[i] = rng() < dens ? (rng() < 0.5 ? RED : GREY) : EMPTY;
    return grid;
  }
  // Drops a compact group at one random site and returns that site as [c, r].
  function release(s, COLS, ROWS, size, species, energy, rng) {
    const c0 = (rng() * COLS) | 0, r0 = (rng() * ROWS) | 0, md = (a, n) => ((a % n) + n) % n;
    for (let rad = 0, placed = 0; placed < size && rad < Math.max(COLS, ROWS); rad++)
      for (let dr = -rad; dr <= rad && placed < size; dr++)
        for (let dc = -rad; dc <= rad && placed < size; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;   // just this ring
          const i = md(r0 + dr, ROWS) * COLS + md(c0 + dc, COLS);
          if (s.grid[i] === species) continue;
          s.grid[i] = species; s.energy[i] = energy; placed++;
          if (species === RED) s.infected[i] = 0;
        }
    return [c0, r0];
  }
  const releaseMartens = (s, COLS, ROWS, size, e0, rng) => release(s, COLS, ROWS, size, MARTEN, e0 + 3, rng);
  const releaseReds = (s, COLS, ROWS, size, rng) => release(s, COLS, ROWS, size, RED, 0, rng);
  // Infects up to 20 healthy greys. Returns the first one's cell, or -1 if there are none.
  function seedPox(s, rng) {
    const greys = [];
    for (let i = 0; i < s.grid.length; i++) if (s.grid[i] === GREY && !s.infected[i]) greys.push(i);
    let first = -1;
    for (let n = 0; n < 20 && greys.length; n++) {
      const i = greys.splice((rng() * greys.length) | 0, 1)[0];
      s.infected[i] = 1; if (first < 0) first = i;
    }
    return first;
  }

  // Same mixing function as stepEcology's prio(); the parity test guards the copy.
  function prio(mIdx, pIdx, gen) {
    let h = (Math.imul(mIdx + 1, 1973) ^ Math.imul(pIdx + 1, 9277) ^ Math.imul(gen + 1, 26699)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b) >>> 0; h ^= h >>> 16;
    return h >>> 0;
  }

  // before/after: { grid, energy, infected }. Torus only.
  // Returns per-cell event codes plus dc/dr, the offset to the other party
  // (parent for BORN, hunter for EATEN/ESCAPED, prey for HUNT_*).
  function observe(before, after, COLS, ROWS, params, gen) {
    const N = COLS * ROWS, g0 = before.grid, e0 = before.energy, g1 = after.grid, e1 = after.energy;
    const { delta = 1, g = 3, eBreed = 10, breedCost = 5, eCap = 15, forage = 0, mate = false } = params;
    const ev = new Uint8Array(N), dc = new Int8Array(N), dr = new Int8Array(N);
    const claim = new Int8Array(N).fill(-1), canBreed = new Uint8Array(N), near = new Uint8Array(N);
    const at = (c, r, k) => ((r + MOORE[k][1] + ROWS) % ROWS) * COLS + (c + MOORE[k][0] + COLS) % COLS;

    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const m = r * COLS + c; if (g0[m] !== MARTEN) continue;
      let n = 0, best = -1, bestP = 0;
      for (let k = 0; k < 8; k++) {
        const i = at(c, r, k), v = g0[i];
        if (v === MARTEN) n++;
        else if ((v === RED || v === GREY) && e0[m] < eCap) {
          const p = prio(m, i, gen); if (best < 0 || p > bestP) { best = k; bestP = p; }
        }
      }
      claim[m] = best; near[m] = n;
      if (e0[m] >= eBreed && (!mate || n > 0)) canBreed[m] = 1;
    }
    const fed = (m, c, r) => {            // did marten m eat this tick?
      if (g1[m] !== MARTEN) return true;  // it died too: energy says nothing, trust the empty cell
      let e = e0[m] - delta + (forage > 0 ? forage / (1 + near[m]) : 0);
      if (canBreed[m]) for (let k = 0; k < 8; k++) if (g0[at(c, r, k)] === EMPTY) { e -= breedCost; break; }
      const no = Math.min(eCap, e), yes = Math.min(eCap, e + g);
      return Math.abs(e1[m] - yes) <= Math.abs(e1[m] - no);
    };
    const set = (i, code, k, flip) => { ev[i] = code; dc[i] = flip ? -MOORE[k][0] : MOORE[k][0]; dr[i] = flip ? -MOORE[k][1] : MOORE[k][1]; };

    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = r * COLS + c, v = g0[p];
      if (v === RED || v === GREY) {
        let win = -1, wk = -1, bestP = 0;
        for (let k = 0; k < 8; k++) {
          const m = at(c, r, k);
          if (g0[m] !== MARTEN || claim[m] !== 7 - k) continue;   // MOORE[7-k] points back at us
          const q = prio(m, p, gen); if (win < 0 || q > bestP) { win = m; wk = k; bestP = q; }
        }
        const gone = g1[p] === EMPTY;
        if (win >= 0) {
          const mr = (r + MOORE[wk][1] + ROWS) % ROWS, mc = (c + MOORE[wk][0] + COLS) % COLS;
          if (gone && fed(win, mc, mr)) { set(p, EV.EATEN, wk); set(win, EV.HUNT_HIT, wk, true); continue; }
          if (!gone) { set(p, EV.ESCAPED, wk); set(win, EV.HUNT_MISS, wk, true); continue; }
        }
        if (gone) ev[p] = v === RED && before.infected[p] ? EV.POX : EV.FADED;
      } else if (v === EMPTY && g1[p] !== EMPTY) {
        // any same-species neighbour could be the parent; pick one stably
        const s = prio(p, p, gen) & 7;
        for (let j = 0; j < 8; j++) { const k = (s + j) & 7, i = at(c, r, k);
          if (g0[i] === g1[p] && (g1[p] !== MARTEN || canBreed[i])) { set(p, EV.BORN, k); break; } }
      } else if (v === MARTEN && g1[p] === EMPTY) { if (!ev[p]) ev[p] = EV.FADED; }
    }
    return { ev, dc, dr };
  }
  return { EV, mulberry32, makeTerrain, newGrid, releaseMartens, releaseReds, seedPox, observe };
});
