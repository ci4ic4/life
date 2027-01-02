// life-race-core.js — the Sun, 12 and 25 solar masses side by side on ONE clock.
// No DOM. Every star is its own story (life-sun-core, life-massive-core) looked
// up at the age the shared clock shows, so nothing here can drift from them.
//
// The clock runs evenly until both big stars are dead, then speeds up, then
// follows the Sun's own story through its last stages. At an even pace a
// supernova would last far less than a frame, so once a big star dies its death
// plays in slow motion while the clock carries on.

(function (root, factory) {
  const node = typeof require === 'function';
  const api = factory(node ? require('./life-sun-core.js') : root.LifeSun, node ? require('./life-massive-core.js') : root.LifeMassive);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LifeRace = api;
})(typeof self !== 'undefined' ? self : this, function (Sun, Massive) {
  'use strict';

  const RATE = 6e5;                            // years per second while the clock is even
  const T_FAST = 36, T_SUN_STORY = 48;         // seconds: clock speeds up; the Sun's story takes over
  const SUN_FROM = 20, SUN_RATE = 1.75;        // ... from this point in it, at this pace
  const SUN_START = 5;                         // the Sun ignites here in its own story
  const SUN_LIFE = Sun.at(61.4).age * 1e9;     // to its last thermal pulse
  const DEATH_FROM = 53.2, DEATH_RATE = 2;     // slow motion starts just before the shock breaks out
  const DURATION = T_SUN_STORY + (Sun.DURATION - SUN_FROM) / SUN_RATE;

  const Y_FAST = RATE * T_FAST, Y_SUN = Sun.at(SUN_FROM).age * 1e9;
  function years(t) {
    if (t <= T_FAST) return RATE * t;
    if (t <= T_SUN_STORY) return Y_FAST * Math.pow(Y_SUN / Y_FAST, (t - T_FAST) / (T_SUN_STORY - T_FAST));
    return Sun.at(SUN_FROM + (t - T_SUN_STORY) * SUN_RATE).age * 1e9;
  }

  /** Story time at which a rising quantity reaches `target`. */
  function find(f, target, lo, hi) {
    for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (f(mid) < target) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  const runner = (size) => {
    const story = Massive.story(size), life = Massive.STARS[size].left.H, died = life / RATE;
    return { name: size + ' Suns', story, life, died, storyTime: (t) => t < died
      ? find((x) => life - story.at(x).clock, years(t), Massive.LIT.H, Massive.T_FALL)
      : Math.min(story.DURATION, DEATH_FROM + (t - died) * DEATH_RATE) };
  };
  const RUNNERS = [
    { name: 'The Sun', story: Sun, life: SUN_LIFE, died: T_SUN_STORY + (61.4 - SUN_FROM) / SUN_RATE,
      storyTime: (t) => t >= T_SUN_STORY ? SUN_FROM + (t - T_SUN_STORY) * SUN_RATE
        : find((x) => Sun.at(x).age * 1e9, years(t), SUN_START, SUN_FROM) },
    runner(12), runner(25),
  ];
  const [, MID, BIG] = RUNNERS;
  const sunAt = (storyT) => T_SUN_STORY + (storyT - SUN_FROM) / SUN_RATE;

  const CHAPTERS = Sun.chapters([
    { t: 0, name: 'One clock', cut: 0,
      text: 'Three stars light up together, and every second is 600,000 years. The biggest has the most fuel and burns it fastest.' },
    { t: BIG.died, name: 'First to go', cut: 0,
      text: 'After seven million years the biggest star blows up, shown here in slow motion. If the Sun lived to 80, it would be 17 days old now.' },
    { t: MID.died, name: 'Second to go', cut: 0,
      text: 'At 18 million years the middle star follows. The Sun has used about a seven-hundredth of its life.' },
    { t: T_FAST, name: 'Fast forward', cut: 0,
      text: 'Now the clock speeds up, or you would be here for five hours. The biggest star could live and die 1,700 times over while the Sun lives once.' },
    { t: sunAt(27), name: 'The Sun\'s turn', cut: 0,
      text: 'After nearly twelve billion years the Sun swells into a red giant at last, smaller than the two big stars were.' },
    { t: sunAt(61.8), name: 'A quiet end', cut: 0,
      text: 'The Sun is too light to explode. It lets go of its outer layers and leaves a white dwarf. Small stars finish last, and softly.' },
  ], DURATION);

  const EVENTS = [
    { t: BIG.died, text: '25 Suns explodes' }, { t: MID.died, text: '12 Suns explodes' },
    { t: sunAt(41), text: 'Helium ignites in the Sun' },
  ];

  /** The race at `t` seconds. Pure. `used` is the fraction of its life a star has spent. */
  function at(t) {
    t = Math.min(DURATION, Math.max(0, t));
    const y = years(t);
    return { t, years: y, chapter: Sun.chapterAt(CHAPTERS, t), lives: y / BIG.life,
      stars: RUNNERS.map((r) => ({ name: r.name, story: r.story, used: Math.min(1, y / r.life), s: r.story.at(r.storyTime(t)) })) };
  }

  return { at, years, RUNNERS, CHAPTERS, EVENTS, DURATION, race: true };
});
