// life-sun-core.js — the Sun's whole life as a story timeline, no DOM.
//
// life-star-core.js stops when core hydrogen runs out, because its structure
// solver has no giant branch. This file does not extend that solver. It replays
// published values for the surface, and uses life-star-core's own output only
// for the hydrogen map inside the star (H_PROFILE).
//
// Two clocks: `t` is story time in seconds (what the viewer watches), `age` is
// the Sun's age in Gyr. The giant stages get far more story time than their
// share of the real years, otherwise they would be over in a single frame.
//
// Units: Gyr, solar radii, solar masses, solar luminosities, kelvin.

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LifeSun = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const T_SUN = 5774;            // K, the value the source table uses
  const AU = 215;                // solar radii
  const R_EARTH = 0.00917;       // solar radii

  // Columns: t, age, R, Teff, mass, view, conv, core, co, hBurn, heBurn, src
  //   view          half-height of the picture, solar radii
  //   conv,core,co  DRAWN radii (fraction of the star) of the convection-zone
  //                 base, helium core and carbon-oxygen core. Not to scale in a
  //                 giant, whose real core is a ten-thousandth of its radius.
  //   hBurn,heBurn  0..1 glow of each burning region
  //   src           1 = Schroder & Smith 2008 (MNRAS 386, 155), table 1
  //                 0 = estimate placed between those anchors. Birth, the climb
  //                     up each giant branch, and everything after the last
  //                     thermal pulse are shaped by textbook behaviour only.
  const KEYS = [
    [ 0,    -0.045,   3.2,    4200,   1.000, 5.5,   0.05, 0.02, 0.01, 0,    0,   0],
    [ 5,     0,       0.89,   5596,   1.000, 2.3,   0.71, 0.02, 0.01, 1,    0,   1],
    [11,     4.58,    1.00,   5774,   1.000, 2.3,   0.71, 0.02, 0.01, 1,    0,   1],
    [15,     7.13,    1.11,   5820,   1.000, 2.5,   0.71, 0.03, 0.01, 1,    0,   1],
    [20,    10.00,    1.37,   5751,   1.000, 2.9,   0.70, 0.10, 0.01, 1,    0,   1],
    [26,    11.60,    2.30,   5000,   1.000, 5,     0.55, 0.16, 0.01, 0.9,  0,   0],
    [31,    12.00,    10,     4600,   0.995, 24,    0.32, 0.17, 0.01, 0.95, 0,   0],
    [35,    12.15,    60,     3650,   0.95,  170,   0.28, 0.18, 0.01, 1,    0,   0],
    [39,    12.17,    256,    2602,   0.668, 340,   0.26, 0.20, 0.01, 1,    0,   1],
    [41,    12.1701,  240,    2680,   0.668, 340,   0.26, 0.20, 0.02, 1,    0.3, 0],
    [45,    12.171,   11.2,   4667,   0.668, 30,    0.45, 0.24, 0.05, 0.6,  1,   1],
    [51,    12.27,    16,     4550,   0.665, 42,    0.45, 0.25, 0.14, 0.6,  1,   0],
    [55,    12.29,    70,     3750,   0.63,  260,   0.32, 0.23, 0.17, 0.8,  0.8, 0],
    [57,    12.297,   118,    3350,   0.58,  300,   0.30, 0.22, 0.17, 0.9,  0.3, 0],
    [57.8,  12.298,   90,     3600,   0.57,  300,   0.30, 0.22, 0.17, 0.6,  1,   0],
    [59.6,  12.2999,  149,    3200,   0.546, 300,   0.30, 0.22, 0.17, 1,    0.3, 1],
    [60.4,  12.29995, 110,    3450,   0.545, 300,   0.30, 0.22, 0.17, 0.6,  1,   0],
    [61.4,  12.30,    179,    3467,   0.544, 320,   0.30, 0.22, 0.18, 1,    1,   1],
    [63,    12.300002, 30,    7500,   0.541, 320,   0.60, 0.50, 0.42, 1,    0.5, 0],
    [66,    12.30001, 0.16,  100000,  0.540, 320,   0.97, 0.93, 0.88, 0.6,  0,   0],
    [70,    12.3001,  0.022, 105000,  0.540, 60,    0.99, 0.985, 0.95, 0,   0,   0],
    [74,    12.33,    0.0150, 25000,  0.540, 0.05,  0.99, 0.985, 0.95, 0,   0,   0],
    [79,    13.0,     0.0136, 10000,  0.540, 0.05,  0.99, 0.985, 0.95, 0,   0,   0],
    [85,    17.5,     0.0133,  5000,  0.540, 0.05,  0.99, 0.985, 0.95, 0,   0,   0],
  ].map(([t, age, R, teff, mass, view, conv, core, co, hBurn, heBurn, src]) =>
    ({ t, age, R, teff, mass, view, conv, core, co, hBurn, heBurn, src }));

  // Monotone cubic (Fritsch-Carlson): passes through every anchor, smooth in
  // between, and never overshoots -- a plain spline would swell the star past
  // its published maximum radius, or run its age backwards.
  function monotone(xs, ys) {
    const n = xs.length, d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
      const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i];
      const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0;
      while (x >= xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], s = (x - xs[i]) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * m[i] +
             (3 * s2 - 2 * s3) * ys[i + 1] + (s3 - s2) * h * m[i + 1];
    };
  }
  /** One smooth curve per keyframe column. `log` names those that span decades. */
  function timeline(keys, log) {
    const channels = Object.keys(keys[0]).filter((k) => k !== 't' && k !== 'src'), curve = {};
    for (const c of channels) {
      const lg = log.includes(c);
      const f = monotone(keys.map((k) => k.t), keys.map((k) => lg ? Math.log(k[c]) : k[c]));
      curve[c] = lg ? (t) => Math.exp(f(t)) : f;
    }
    return { curve, channels, DURATION: keys[keys.length - 1].t };
  }
  const { curve, channels: CHANNELS, DURATION } = timeline(KEYS, ['R', 'teff', 'view']);

  // ---- hydrogen map, from life-star-core ------------------------------------
  // Hydrogen mass fraction in 12 equal bins covering the inner half of the
  // radius, from a full createStar(1, {shells: 200}) run (11,476 steps, ~27 s:
  // too slow to do at page load). That model lives 23 Gyr rather than 10, so
  // rows are indexed by FRACTION of the hydrogen-burning stage, not by age.
  // hydrogenProfile() regenerates a row; the test replays the start of the run.
  const H_FRAC = [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1];
  const H_PROFILE = [
    [.7,.7,.7,.7,.7,.7,.7,.7,.7,.7,.7,.7],
    [.412,.412,.429,.459,.492,.527,.561,.594,.623,.648,.667,.681],
    [.226,.226,.25,.292,.339,.39,.441,.492,.542,.588,.627,.656],
    [.114,.114,.139,.184,.238,.296,.354,.414,.475,.534,.588,.631],
    [.041,.041,.059,.1,.155,.218,.281,.345,.411,.48,.546,.602],
    [.021,.021,.034,.069,.122,.186,.25,.315,.383,.455,.525,.587],
    [.011,.011,.02,.048,.098,.162,.228,.293,.362,.435,.509,.575],
  ];
  const H_BINS = 12, H_SPAN = 0.5;

  /** Hydrogen fraction per bin for a live life-star-core state. */
  function hydrogenProfile(star) {
    const n = star.shells, dm = star.M / n, r = [];
    let r3 = 0;
    for (let i = 0; i < n; i++) {
      const d = 3 * dm / (4 * Math.PI * star.struct.rho[i]);
      r.push(Math.cbrt(r3 + d / 2) / star.struct.R);
      r3 += d;
    }
    return Array.from({ length: H_BINS }, (_, b) => {
      const x = (b + 0.5) / H_BINS * H_SPAN;
      const i = Math.max(0, r.findIndex((v) => v >= x)), j = Math.max(0, i - 1);
      const f = i === j ? 0 : (x - r[j]) / (r[i] - r[j]);
      return star.comp[j].H1 + (star.comp[i].H1 - star.comp[j].H1) * Math.min(1, Math.max(0, f));
    });
  }

  const MS_END = 10.0;           // Gyr
  function hydrogenAt(age) {
    const f = Math.min(1, Math.max(0, age / MS_END));
    let i = 0;
    while (i < H_FRAC.length - 2 && f > H_FRAC[i + 1]) i++;
    const s = (f - H_FRAC[i]) / (H_FRAC[i + 1] - H_FRAC[i]);
    return H_PROFILE[i].map((v, b) => v + (H_PROFILE[i + 1][b] - v) * s);
  }

  const luminosity = (R, teff) => R * R * Math.pow(teff / T_SUN, 4);

  // ---- planets ----------------------------------------------------------------
  const PLANETS = [
    { name: 'Mercury', au: 0.387, colour: '#b9aea4' },
    { name: 'Venus',   au: 0.723, colour: '#e8cf9a' },
    { name: 'Earth',   au: 1.000, colour: '#6fb3ff' },
    { name: 'Mars',    au: 1.524, colour: '#e0754f' },
  ];
  // Orbits widen as the Sun sheds mass (a ~ 1/M). On that alone Earth escapes:
  // 322 solar radii against a maximum of 256. The source paper finds that tides
  // drag it in anyway, shortly before the giant peaks.
  // ponytail: TIDE_REACH stands in for that tidal calculation -- a planet is
  // lost once the surface reaches this fraction of its orbit. 0.75 is calibrated,
  // not derived: it reproduces the paper's outcome (Earth lost just before the
  // peak, Mars safe); above 0.79 Earth escapes. Integrate the paper's torque
  // equation if the exact moment ever matters.
  const TIDE_REACH = 0.75;
  const orbit = (planet, mass) => planet.au * AU / mass;
  PLANETS.forEach((p) => {
    p.lostAt = Infinity;
    for (let t = 0; t <= DURATION; t += 0.01) {
      if (curve.R(t) >= TIDE_REACH * orbit(p, curve.mass(t))) { p.lostAt = t; break; }
    }
  });

  /** Everything the page needs to draw story time t (seconds). Pure. */
  function at(t) {
    t = Math.min(DURATION, Math.max(0, t));
    const s = { t };
    for (const c of CHANNELS) s[c] = curve[c](t);
    s.L = luminosity(s.R, s.teff);
    s.hydrogen = hydrogenAt(s.age);
    s.flash = Math.exp(-Math.pow((t - FLASH_T) / 0.35, 2));
    // Ejected envelope. nebR is in picture units: a real nebula is ~1e7 solar
    // radii across, which cannot share a scale with the star inside it.
    const n = Math.max(0, t - 62);
    s.nebR = 0.12 * n;
    s.nebA = Math.min(1, n / 1.2) * Math.max(0, 1 - Math.max(0, t - 69) / 5);
    s.chapter = chapterAt(CHAPTERS, t);
    return s;
  }

  const FLASH_T = 41;
  const CHAPTERS = chapters([
    { t: 0,  name: 'Birth', cut: 0,
      text: 'A ball of gas shrinks under its own weight and heats up. It already glows, but only from being squeezed.' },
    { t: 5,  name: 'Steady Sun', cut: 1,
      text: 'The centre reaches 15 million degrees and hydrogen starts fusing into helium. For ten billion years almost nothing changes outside, while helium builds up in the middle.' },
    { t: 20, name: 'Running low', cut: 1,
      text: 'The centre has run out of hydrogen. Burning moves to a shell around a dead helium core, and the outside begins to swell.' },
    { t: 27, name: 'Red giant', cut: 0,
      text: 'The core shrinks, the shell burns harder and the Sun balloons to 256 times its size. The surface cools to red, and it blows a third of itself into space.' },
    { t: 39.6, name: 'Helium flash', short: 'Flash', cut: 1,
      text: 'The helium core hits 100 million degrees and ignites all at once. For a moment it outshines a galaxy, yet from outside you would see nothing: the star swallows the blast.' },
    { t: 43, name: 'Second wind', cut: 1,
      text: 'Helium now burns steadily into carbon and oxygen. The Sun shrinks and settles, but this fuel lasts only about 100 million years.' },
    { t: 52, name: 'Last giant', cut: 0,
      text: 'With helium gone from the centre, two thin shells burn in fits and starts. The Sun swells again and shudders, shedding gas with every pulse.' },
    { t: 61.8, name: 'Nebula', cut: 0,
      text: 'The outer layers drift away and the bare core is exposed at 100,000 degrees. Its ultraviolet light sets the departing gas glowing. The real one may be faint.' },
    { t: 70.5, name: 'White dwarf', cut: 0,
      text: 'What is left has half the Sun\'s mass packed into a ball about one and a half times as wide as Earth. Nothing burns. It simply cools, for longer than the universe has existed.' },
  ], DURATION);
  function chapters(list, end) { return list.map((c, i) => ({ ...c, end: i + 1 < list.length ? list[i + 1].t : end })); }
  function chapterAt(list, t) {
    let i = 0;
    while (i + 1 < list.length && t >= list[i + 1].t) i++;
    return i;
  }

  const EVENTS = [
    { t: 11, text: 'You are here: the Sun today, 4.58 billion years old' },
    ...PLANETS.filter((p) => p.lostAt < Infinity)
      .map((p) => ({ t: p.lostAt, text: p.name + ' is swallowed' })),
    { t: FLASH_T, text: 'Helium ignites' },
    { t: 61.4, text: 'Last thermal pulse' },
  ].sort((a, b) => a.t - b.t);

  // Blackbody colour, each channel 0..1 with the largest at 1 (Tanner Helland's
  // fit to the CIE data). The page deepens it a little: to the eye 5800 K is
  // all but white.
  function blackbody(teff) {
    const k = Math.min(400, Math.max(10, teff / 100));
    const c = (x) => Math.min(1, Math.max(0, x / 255));
    return [
      k <= 66 ? 1 : c(329.7 * Math.pow(k - 60, -0.1332)),
      k <= 66 ? c(99.47 * Math.log(k) - 161.1) : c(288.1 * Math.pow(k - 60, -0.0755)),
      k >= 66 ? 1 : k <= 19 ? 0 : c(138.5 * Math.log(k - 10) - 305),
    ];
  }

  return { timeline, chapters, chapterAt, at, KEYS, CHAPTERS, EVENTS, PLANETS, DURATION, orbit, luminosity, blackbody,
           hydrogenAt, hydrogenProfile, H_BINS, H_SPAN, T_SUN, AU, R_EARTH, FLASH_T };
});
