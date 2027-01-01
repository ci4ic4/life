// life-massive-core.js — a 25-solar-mass star's life as a story timeline, no DOM.
//
// Same shape as life-sun-core.js, whose interpolation it reuses, with one fork:
// story('explode') and story('collapse') are identical until the core falls in.
// Both are real candidates. In Sukhbold et al. 2016 the 25.0 model never
// explodes and the 25.2 model does.
//
// Sources:
//   [H04] Hirschi, Meynet & Maeder 2004 (A&A 425, 649), non-rotating 25 Msun:
//         burning lifetimes (table 1) and final mass.
//   [S16] Sukhbold et al. 2016 (ApJ 821, 38): final radius log R = 13.99 cm,
//         helium core 8.25 Msun (table 2, 25.0); remnant 1.80 Msun of matter
//         (table 8, 25.2).
// Surface values before the final radius, and everything after the collapse, are
// estimates of the right order, not output of a model.

(function (root, factory) {
  const api = factory(typeof require === 'function' ? require('./life-sun-core.js') : root.LifeSun);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LifeMassive = api;
})(typeof self !== 'undefined' ? self : this, function (Sun) {
  'use strict';

  // Years each fuel lasts in the core [H04].
  const BURN = { H: 6.55e6, He: 6.85e5, C: 317, Ne: 0.882, O: 0.318, Si: 3.34e-3 };
  // Years left when each fuel lights, ignoring the short pauses between fuels.
  const LEFT = {};
  Object.keys(BURN).reduceRight((sum, k) => (LEFT[k] = sum + BURN[k]), 0);

  const R_FINAL = 1405;          // 10^13.99 cm [S16]
  const R_NS = 1.72e-5;          // 12 km
  const R_BH = 3.50e-5;          // Schwarzschild radius of 8.25 Msun: 24 km
  const M_NS = 1.6;              // 1.80 Msun of matter, less ~0.2 radiated as binding energy
  const M_BH = 8.25;             // the helium core; the loose envelope drifts off [S16]
  const T_FALL = 46.5, T_BREAKOUT = 54;

  // clock   years LEFT until the collapse, then years SINCE it
  // conv..fe DRAWN layer radii, hugely enlarged: envelope convection base, then
  //         the outer edges of the helium, carbon-oxygen, oxygen-neon,
  //         silicon-sulphur and iron layers
  // ash     0..1 hydrogen turned to helium in the (fully mixed) core
  const NAMES = ['t', 'clock', 'R', 'teff', 'mass', 'view', 'conv', 'he', 'co', 'ne', 'si', 'fe', 'ash', 'burn', 'dim'];
  const LIFE = [
    [ 0,   7.3e6,     14,   20000, 25,   24,   .98, .34, 0,   0,   0,   0,   0, 0,  1],
    [ 4,   LEFT.H,    6.6,  38000, 25,   15,   .98, .40, 0,   0,   0,   0,   0, 1,  1],
    [14,   6.9e5,     18,   28000, 24.2, 32,   .98, .34, 0,   0,   0,   0,   1, 1,  1],
    [16.5, LEFT.He,   110,  12000, 24,   260,  .80, .36, .02, 0,   0,   0,   1, .5, 1],
    [20,   5.5e5,     1190, 3700,  23,   1850, .50, .42, .10, 0,   0,   0,   1, 1,  1],
    [26,   5e4,       1350, 3600,  17,   1850, .52, .44, .26, 0,   0,   0,   1, 1,  1],
    [28,   LEFT.C,    1380, 3550,  16,   1850, .56, .50, .34, .04, 0,   0,   1, 1,  1],
    [33,   LEFT.Ne,   1400, 3500,  16,   1800, .62, .55, .42, .26, .02, 0,   1, 1,  1],
    [37,   LEFT.O,    1405, 3500,  16,   1800, .66, .58, .46, .33, .07, 0,   1, 1,  1],
    [41,   LEFT.Si,   1405, 3500,  16,   1800, .68, .60, .49, .38, .25, .03, 1, 1,  1],
    [T_FALL, 1e-8, R_FINAL, 3500,  16,   1800, .68, .60, .49, .39, .28, .18, 1, 1,  1],
    [47.3, 3e-8,   R_FINAL, 3500,  16,   1800, .68, .60, .49, .39, .28, .03, 1, 1,  1],
    [50,   1e-4,   R_FINAL, 3500,  16,   1800, .68, .60, .49, .39, .28, .03, 1, 1,  1],
  ];
  const tail = (rows) => rows.map(([t, clock, R, teff, mass, view, dim]) =>
    [t, clock, R, teff, mass, view, .68, .60, .49, .39, .28, .03, 1, 1, dim]);
  const ENDINGS = {
    explode: tail([
      [53.7, .0048,  1410,  3500,   16,   1900,   1],
      [T_BREAKOUT, .005, 1500, 100000, 16, 2200,  1],   // the shock reaches the surface
      [55.2, .02,    4500,  14000,  16,   8000,   1],
      [58,   .10,    11000, 6500,   14,   18000,  1],
      [62,   .27,    15000, 5800,   9,    24000,  1],   // about 100 days of steady light
      [65,   3,      200,   9000,   2.5,  24000,  1],   // the gas turns transparent
      [67,   50,     R_NS,  1e6,    M_NS, 24000,  1],
      [70.5, 900,    R_NS,  1e6,    M_NS, 24000,  1],
      [74,   1000,   R_NS,  1e6,    M_NS, 5.5e-5, 1],
      [84,   1000.1, R_NS,  1e6,    M_NS, 5.5e-5, 1],
    ]),
    collapse: tail([
      [54,   .01,    1420,  3450,   16,   1900,   1],
      [58,   .30,    3000,  3000,   15,   4500,   1],   // the loosened envelope drifts off
      [62,   1,      3700,  2200,   M_BH, 4800,   .55],
      [65,   2,      3700,  1500,   M_BH, 4800,   0],
      [67,   10,     R_BH,  1500,   M_BH, 4800,   0],
      [71,   1000,   R_BH,  1500,   M_BH, 1.9e-4, 0],
      [82,   1000.1, R_BH,  1500,   M_BH, 1.9e-4, 0],
    ]),
  };

  const SHARED = [
    { t: 0, name: 'Birth', cut: 0,
      text: 'The same beginning as the Sun, with 25 times the gas. The extra weight makes everything hotter and faster.' },
    { t: 4, name: 'Blue star', short: 'Blue', cut: 1,
      text: 'It shines 80,000 times brighter than the Sun and burns fuel to match. The Sun gets ten billion years from its hydrogen. This star gets six and a half million.' },
    { t: 15, name: 'Red supergiant', short: 'Supergiant', cut: 0,
      text: 'The hydrogen in the core is gone and helium takes over. The star swells until it would reach past Jupiter, and blows a third of itself away.' },
    { t: 27, name: 'The countdown', short: 'Countdown', cut: 1,
      text: 'Helium is used up. The core squeezes and lights carbon, which lasts about 300 years. Each new fuel burns hotter and runs out faster.' },
    { t: 33, name: 'About a year left', short: 'Neon, oxygen', cut: 1,
      text: 'Neon lasts ten months, oxygen four. Each leaves its ash behind, so the star builds up in layers like an onion. From outside, nothing seems to change.' },
    { t: 41, name: 'The last day', short: 'Silicon', cut: 1,
      text: 'Silicon burns to iron in about 29 hours. Iron is the end: fusing it costs energy instead of giving any.' },
    { t: 46.2, name: 'Collapse', cut: 1,
      text: 'In under a second an iron core wider than the Moon falls in to the size of a city. It rebounds, and a shock wave starts outwards.' },
  ];
  const FORK = {
    explode: [
      { t: 53.4, name: 'Supernova', cut: 0,
        text: 'After more than a day inside the star, the shock bursts out of the surface. The star blows apart at thousands of kilometres a second, and outshines a hundred million Suns for three months.' },
      { t: 63, name: 'Remnant', cut: 0,
        text: 'The wreck spreads for thousands of years, carrying oxygen, silicon and iron into space. The oxygen you breathe was made in stars like this.' },
      { t: 71.5, name: 'Neutron star', cut: 0,
        text: 'What is left weighs more than the Sun and is 24 kilometres across. A teaspoon of it would weigh billions of tonnes. Beams from its poles sweep the sky as it spins.' },
    ],
    collapse: [
      { t: 50, name: 'The shock stalls', short: 'Stall', cut: 1,
        text: 'This time the shock is too weak. The layers above keep raining down and smother it, and the core keeps growing.' },
      { t: 55, name: 'Fading out', short: 'Fading', cut: 0,
        text: 'There is no explosion. The loosened outer layers drift off with a dull red glow, and over about a year the star simply goes out.' },
      { t: 66, name: 'Black hole', cut: 0,
        text: 'Eight Suns of matter lie behind a horizon 49 kilometres across. Nothing shines. You can only see it bend the starlight behind it.' },
    ],
  };

  const AU = Sun.AU;
  const RINGS = [{ name: "Earth's orbit", R: AU }, { name: "Jupiter's orbit", R: 5.203 * AU }];

  function story(ending) {
    const KEYS = [...LIFE, ...ENDINGS[ending]].map((row) => Object.fromEntries(NAMES.map((n, i) => [n, row[i]])));
    const { curve, channels, DURATION } = Sun.timeline(KEYS, ['clock', 'R', 'teff', 'view']);
    const CHAPTERS = Sun.chapters([...SHARED, ...FORK[ending]], DURATION);
    const boom = ending === 'explode';
    const reach = (R) => { let t = 0; while (curve.R(t) < R) t += 0.01; return t; };

    function at(t) {
      t = Math.min(DURATION, Math.max(0, t));
      const s = { t };
      for (const c of channels) s[c] = curve[c](t);
      s.L = Sun.luminosity(s.R, s.teff) * s.dim;
      s.fallen = t >= T_FALL;
      s.age = (LEFT.H - s.clock) / 1e6;                       // Myr, meaningful until the collapse
      s.flash = 0.8 * Math.exp(-Math.pow((t - 47.4) / 0.35, 2));
      // Shock radius as a fraction of the star: all the way out, or stalled.
      const out = Math.max(0, t - 47.4);
      s.shock = boom ? Math.min(1.1, 0.04 + Math.pow(out / (T_BREAKOUT - 47.4), 1.3)) : 0.19 * (1 - Math.exp(-out * 1.5));
      s.shockA = Math.min(1, out / 0.3) * (boom ? 1 : Math.max(0, 1 - Math.max(0, t - 50) / 3));
      s.blast = boom ? (t < T_BREAKOUT ? Math.exp(-Math.pow((t - T_BREAKOUT) / 0.18, 2)) : Math.exp(-(t - T_BREAKOUT) / 0.55)) : 0;
      // The fireball is torn, not round, and thins out to show the wreck inside.
      s.eject = boom ? Math.min(1, Math.max(0, (t - T_BREAKOUT) / 1.5)) * (t < 66 ? 1 : 0) : 0;
      s.gone = t >= (boom ? T_BREAKOUT - 0.6 : 58);          // no star left to cut open
      s.disc = boom && t > 62 && t < 66.5 ? Math.max(0, 1 - (t - 62) / 2.5) : 1;
      const n = boom ? Math.max(0, t - 61) : 0;
      s.nebR = 0.35 + 0.075 * n;
      s.nebA = Math.min(1, n / 3) * Math.max(0, 1 - Math.max(0, t - 70.5) / 2.5);
      s.pulsar = boom ? Math.min(1, Math.max(0, (t - 71.5) / 2)) : 0;
      s.hole = boom ? 0 : Math.min(1, Math.max(0, (t - 67) / 2));
      s.chapter = Sun.chapterAt(CHAPTERS, t);
      return s;
    }

    const EVENTS = [
      { t: 4, text: 'Hydrogen ignites' },
      { t: reach(RINGS[0].R), text: "Wider than Earth's orbit" },
      { t: reach(RINGS[1].R), text: "Wider than Jupiter's orbit" },
      { t: 28, text: 'Carbon ignites' }, { t: 33, text: 'Neon ignites' },
      { t: 37, text: 'Oxygen ignites' }, { t: 41, text: 'Silicon ignites' },
      { t: T_FALL, text: 'The core falls in' },
      ...(boom ? [{ t: T_BREAKOUT, text: 'The shock breaks out' }] : [{ t: 51, text: 'The shock dies' }]),
    ].sort((a, b) => a.t - b.t);

    return { at, KEYS, CHAPTERS, EVENTS, DURATION, RINGS, PLANETS: [], ending, massive: true };
  }

  return { story, BURN, LEFT, T_FALL, T_BREAKOUT, R_NS, R_BH, R_FINAL };
});
