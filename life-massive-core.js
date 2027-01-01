// life-massive-core.js — stars of 12 and 25 solar masses as story timelines, no DOM.
//
// Same shape as life-sun-core.js, whose interpolation it reuses. story(25) has a
// fork: story(25, 'collapse') is identical until the core falls in. Both endings
// are real candidates: in Sukhbold et al. 2016 the 25.0 model never explodes and
// the 25.2 model does. The 12.0 model explodes, so that star has one ending.
//
// Sources:
//   [H04] Hirschi, Meynet & Maeder 2004 (A&A 425, 649): burning lifetimes, from
//         the non-rotating models in tables 1 and 2. That 12 Msun model stops
//         after carbon, so its neon and oxygen times are from the rotating 12
//         Msun model and its silicon time from the 15 Msun one.
//   [S16] Sukhbold et al. 2016 (ApJ 821, 38): final mass and radius (table 2),
//         matter in the remnant and explosion energy (tables 7 and 8), and the
//         supernova's brightness and duration (Popov scalings, section 7.1).
// Surface values before the final radius, and the course of the explosion and
// the fading, are estimates of the right order, not output of a model.

(function (root, factory) {
  const api = factory(typeof require === 'function' ? require('./life-sun-core.js') : root.LifeSun);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LifeMassive = api;
})(typeof self !== 'undefined' ? self : this, function (Sun) {
  'use strict';

  const R_NS = 1.72e-5;          // 12 km
  const R_BH = 3.50e-5;          // Schwarzschild radius of 8.25 Msun: 24 km
  const T_FALL = 46.5, T_BREAKOUT = 54;
  const AU = Sun.AU;
  const EARTH = { name: "Earth's orbit", R: AU };

  // burn     years each fuel lasts in the core [H04]
  // surface  R, teff, mass, view at each time in LAYERS up to silicon; the last
  //          row is the published final state [S16] and holds until breakout
  // ns       neutron star mass: matter in the remnant [S16] less binding energy
  // boom     clock of breakout and end of plateau (years), plateau R and teff
  const STARS = {
    12: {
      burn: { H: 1.56e7, He: 2.08e6, C: 6470, Ne: 1.138, O: 4.346, Si: 0.0214 },
      surface: [
        [9,   16000, 12,    16], [4.25, 28000, 12,   9.5], [9.2, 24000, 11.94, 16], [60, 10000, 11.93, 140],
        [380, 3900,  11.8, 640], [540, 3650, 11.36, 800], [590, 3600, 11.1, 820], [630, 3560, 10.95, 830],
        [642, 3550, 10.9, 830],
      ],
      ns: 1.37, boom: { out: 0.0027, end: 0.28, R: 18500, teff: 6000 },
      ring: { name: "Mars's orbit", R: 1.524 * AU, text: "Wider than Mars's orbit" },
      text: {
        birth: 'The same beginning as the Sun, with 12 times the gas. The extra weight makes everything hotter and faster.',
        blue: 'It shines 10,000 times brighter than the Sun and burns fuel to match. Its hydrogen lasts 16 million years. The Sun\'s lasts ten billion.',
        giant: 'The hydrogen in the core is gone and helium takes over. The star swells until it would reach well past Mars.',
        carbon: 'Helium is used up. The core squeezes and lights carbon, which lasts about 6,500 years. Each new fuel burns hotter and most run out faster.',
        neon: ['A few years left', 'Neon lasts about a year, oxygen about four. Each leaves its ash behind, so the star builds up in layers like an onion. From outside, nothing seems to change.'],
        silicon: ['The last week', 'Silicon burns to iron in about a week. Iron is the end: fusing it costs energy instead of giving any.'],
        nova: 'About a day later the shock bursts out of the surface. The star blows apart at thousands of kilometres a second, and outshines hundreds of millions of Suns for three months.',
      },
    },
    25: {
      burn: { H: 6.55e6, He: 6.85e5, C: 317, Ne: 0.882, O: 0.318, Si: 3.34e-3 },
      surface: [
        [14,   20000, 25,  24],   [6.6, 38000, 25, 15],    [18, 28000, 24.2, 32],  [110, 12000, 24, 260],
        [1190, 3700,  23,  1850], [1350, 3600, 17, 1850],  [1380, 3550, 16, 1850], [1400, 3500, 16, 1800],
        [1405, 3500,  16,  1800],
      ],
      ns: 1.6, boom: { out: 0.005, end: 0.35, R: 27000, teff: 6000 },
      hole: 8.25,                // the helium core; the loose envelope drifts off [S16]
      ring: { name: "Jupiter's orbit", R: 5.203 * AU, text: "Wider than Jupiter's orbit" },
      text: {
        birth: 'The same beginning as the Sun, with 25 times the gas. The extra weight makes everything hotter and faster.',
        blue: 'It shines 80,000 times brighter than the Sun and burns fuel to match. The Sun gets ten billion years from its hydrogen. This star gets six and a half million.',
        giant: 'The hydrogen in the core is gone and helium takes over. The star swells until it would reach past Jupiter, and blows a third of itself away.',
        carbon: 'Helium is used up. The core squeezes and lights carbon, which lasts about 300 years. Each new fuel burns hotter and runs out faster.',
        neon: ['About a year left', 'Neon lasts ten months, oxygen four. Each leaves its ash behind, so the star builds up in layers like an onion. From outside, nothing seems to change.'],
        silicon: ['The last day', 'Silicon burns to iron in about 29 hours. Iron is the end: fusing it costs energy instead of giving any.'],
        nova: 'After more than a day inside the star, the shock bursts out of the surface. The star blows apart at thousands of kilometres a second, and outshines hundreds of millions of Suns for four months.',
      },
    },
  };
  // Years left when each fuel lights, ignoring the short pauses between fuels.
  for (const star of Object.values(STARS)) {
    star.left = {};
    Object.keys(star.burn).reduceRight((sum, k) => (star.left[k] = sum + star.burn[k]), 0);
  }

  // clock   years LEFT until the collapse, then years SINCE it
  // conv..fe DRAWN layer radii, hugely enlarged: envelope convection base, then
  //         the outer edges of the helium, carbon-oxygen, oxygen-neon,
  //         silicon-sulphur and iron layers
  // ash     0..1 hydrogen turned to helium in the (fully mixed) core
  const NAMES = ['t', 'clock', 'R', 'teff', 'mass', 'view', 'conv', 'he', 'co', 'ne', 'si', 'fe', 'ash', 'burn', 'dim'];
  const LIT = { H: 4, He: 16.5, C: 28, Ne: 33, O: 37, Si: 41 };
  const LAYERS = [
    [ 0,      .98, .34, 0,   0,   0,   0,   0, 0],
    [LIT.H,   .98, .40, 0,   0,   0,   0,   0, 1],
    [14,      .98, .34, 0,   0,   0,   0,   1, 1],
    [LIT.He,  .80, .36, .02, 0,   0,   0,   1, .5],
    [20,      .50, .42, .10, 0,   0,   0,   1, 1],
    [26,      .52, .44, .26, 0,   0,   0,   1, 1],
    [LIT.C,   .56, .50, .34, .04, 0,   0,   1, 1],
    [LIT.Ne,  .62, .55, .42, .26, .02, 0,   1, 1],
    [LIT.O,   .66, .58, .46, .33, .07, 0,   1, 1],
    [LIT.Si,  .68, .60, .49, .38, .25, .03, 1, 1],
    [T_FALL,  .68, .60, .49, .39, .28, .18, 1, 1],
    [47.3,    .68, .60, .49, .39, .28, .03, 1, 1],
    [50,      .68, .60, .49, .39, .28, .03, 1, 1],
  ];

  function keyframes({ left, surface, boom, ns, hole }, ending) {
    const clock = [left.H * 1.01, left.H, left.He * 1.005, left.He, left.He * 0.8, left.He * 0.07, left.C, left.Ne, left.O, left.Si, 1e-8, 3e-8, 1e-4];
    const last = surface[surface.length - 1], [R, teff, m, view] = last;
    const life = LAYERS.map(([t, ...layers], i) => [t, clock[i], ...(surface[i] || last), ...layers, 1]);
    const P = boom.R;
    const tail = ending === 'explode' ? [
      [53.7, boom.out * .96, R * 1.004, teff,  m,             view * 1.05, 1],
      [T_BREAKOUT, boom.out, R * 1.07, 100000, m,             view * 1.2,  1],   // the shock reaches the surface
      [55.2, .02,            P * .3,   14000,  m,             P * .53,     1],
      [58,   .10,            P * .65,  7200,   m - .15 * (m - ns), P * 1.15, 1],
      [62,   boom.end,       P,        boom.teff, m - .5 * (m - ns), P * 1.6, 1],  // months of steady light
      [65,   3,              200,      9000,   ns + .9,       P * 1.6,     1],   // the gas turns transparent
      // From here the star is the neutron star. A step, not a glide: nothing was ever in between.
      [65.01, 3.01,          R_NS,     1e6,    ns,            P * 1.6,     1],
      [67,   50,             R_NS,     1e6,    ns,            P * 1.6,     1],
      [70.5, 900,            R_NS,     1e6,    ns,            P * 1.6,     1],
      [74,   1000,           R_NS,     1e6,    ns,            5.5e-5,      1],
      [84,   1000.1,         R_NS,     1e6,    ns,            5.5e-5,      1],
    ] : [
      [54,   .01,    1420, 3450, 16,   1900,   1],
      [58,   .30,    3000, 3000, 15,   4500,   1],   // the loosened envelope drifts off
      [62,   1,      3700, 2200, hole, 4800,   .55],
      [65,   2,      3700, 1500, hole, 4800,   0],
      [65.01, 2.01,  R_BH, 1500, hole, 4800,   0],
      [67,   10,     R_BH, 1500, hole, 4800,   0],
      [71,   1000,   R_BH, 1500, hole, 1.9e-4, 0],
      [82,   1000.1, R_BH, 1500, hole, 1.9e-4, 0],
    ];
    const fallen = LAYERS[LAYERS.length - 1].slice(1);
    return [...life, ...tail.map((row) => [...row.slice(0, 6), ...fallen, row[6]])]
      .map((row) => Object.fromEntries(NAMES.map((n, i) => [n, row[i]])));
  }

  const shared = (x) => [
    { t: 0, name: 'Birth', cut: 0, text: x.birth },
    { t: LIT.H, name: 'Blue star', short: 'Blue', cut: 1, text: x.blue },
    { t: 15, name: 'Red supergiant', short: 'Supergiant', cut: 0, text: x.giant },
    { t: 27, name: 'The countdown', short: 'Countdown', cut: 1, text: x.carbon },
    { t: LIT.Ne, name: x.neon[0], short: 'Neon, oxygen', cut: 1, text: x.neon[1] },
    { t: LIT.Si, name: x.silicon[0], short: 'Silicon', cut: 1, text: x.silicon[1] },
    { t: 46.2, name: 'Collapse', cut: 1,
      text: 'In under a second an iron core wider than the Moon falls in to the size of a city. It rebounds, and a shock wave starts outwards.' },
  ];
  const FORK = {
    explode: (x) => [
      { t: 53.4, name: 'Supernova', cut: 0, text: x.nova },
      { t: 63, name: 'Remnant', cut: 0,
        text: 'The wreck spreads for thousands of years, carrying oxygen, silicon and iron into space. The oxygen you breathe was made in stars like this.' },
      { t: 71.5, name: 'Neutron star', cut: 0,
        text: 'What is left weighs more than the Sun and is 24 kilometres across. A teaspoon of it would weigh billions of tonnes. Beams from its poles sweep the sky as it spins.' },
    ],
    collapse: () => [
      { t: 50, name: 'The shock stalls', short: 'Stall', cut: 1,
        text: 'This time the shock is too weak. The layers above keep raining down and smother it, and the core keeps growing.' },
      { t: 55, name: 'Fading out', short: 'Fading', cut: 0,
        text: 'There is no explosion. The loosened outer layers drift off with a dull red glow, and over about a year the star simply goes out.' },
      { t: 66, name: 'Black hole', cut: 0,
        text: 'Eight Suns of matter lie behind a horizon 49 kilometres across. Nothing shines. You can only see it bend the starlight behind it.' },
    ],
  };

  function story(size, ending = 'explode') {
    const star = STARS[size], KEYS = keyframes(star, ending);
    const { curve, channels, DURATION } = Sun.timeline(KEYS, ['clock', 'R', 'teff', 'view']);
    const CHAPTERS = Sun.chapters([...shared(star.text), ...FORK[ending](star.text)], DURATION);
    const boom = ending === 'explode', RINGS = [EARTH, star.ring];
    const reach = (R) => { let t = 0; while (curve.R(t) < R) t += 0.01; return t; };

    function at(t) {
      t = Math.min(DURATION, Math.max(0, t));
      const s = { t };
      for (const c of channels) s[c] = curve[c](t);
      s.L = Sun.luminosity(s.R, s.teff) * s.dim;
      s.fallen = t >= T_FALL;
      s.age = (star.left.H - s.clock) / 1e6;                       // Myr, meaningful until the collapse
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
      { t: reach(EARTH.R), text: "Wider than Earth's orbit" },
      { t: reach(star.ring.R), text: star.ring.text },
      { t: LIT.C, text: 'Carbon ignites' }, { t: LIT.Ne, text: 'Neon ignites' },
      { t: LIT.O, text: 'Oxygen ignites' }, { t: LIT.Si, text: 'Silicon ignites' },
      { t: T_FALL, text: 'The core falls in' },
      ...(boom ? [{ t: T_BREAKOUT, text: 'The shock breaks out' }] : [{ t: 51, text: 'The shock dies' }]),
    ].sort((a, b) => a.t - b.t);

    return { at, KEYS, CHAPTERS, EVENTS, DURATION, RINGS, PLANETS: [], size, ending, forks: !!star.hole, massive: true };
  }

  return { story, STARS, LIT, T_FALL, T_BREAKOUT, R_NS, R_BH };
});
