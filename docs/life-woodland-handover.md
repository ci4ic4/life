# life-woodland: handover

State on 22 December 2026: built in a Claude chat, committed to `master` (`a7fa46c`), live at
https://ci4o2.zapto.org/life/life-woodland.html, card on `index.html`. 158 JS tests pass.

## What it is

A flat, endless 3D storybook woodland that acts out a `life-ecology` run. It is a **view**, not a new
simulation. `life-ecology.html` stays as it is, with its torus and 2D views.

| File | Role |
|---|---|
| `life-ecology-core.js` | The rules. Used unchanged. |
| `life-woodland-core.js` | `observe()`: compares the board before and after a step and says what happened in each cell. Also exact copies of `mulberry32` and the terrain generator. |
| `life-woodland-core.test.js` | Three tests for the observer. |
| `life-woodland.html` | Everything else: scene, sound, controls. |

## Rules to keep

1. **Never change the rules for the sake of the picture.** The view only reads the board.
2. **A seed must replay exactly as in `life-ecology.html`.** Every use of `rng()` (new board, martens,
   reds, pox) copies that page's order of calls. Anything purely visual uses `h()` or `Math.random()`,
   never `rng()`.
3. **"Copy setup" text works in both pages.** Keep the format (`v: 1`). A setup with another topology
   loads, but runs on a torus, and the page says so.
4. **Torus in the rules, flat in the picture.** The forest repeats as you pan. This was a deliberate
   choice: hard edges would change the results.
5. **`prio()` in the woodland core is a copy** of the one inside `stepEcology()`. Change one, change both.

## Known limits, not bugs

- The engine does not report who was eaten, so `observe()` infers it. About 1 kill in 75 is misread:
  the marten died in the same tick, or was already at full energy. The test proves that no misread has
  another cause. The counts never depend on it. This is explained in the page's help.
- Close animals get real fur, distant ones are simpler models. That is what keeps it fast.
- On a slow machine the page lowers its resolution by itself.
- Paused and settled, it draws no frames at all and suspends the sound.

## Finding your way in `life-woodland.html`

Sections are marked `/* ===== name ===== */`. The things most likely to be adjusted:

| To change | Look for |
|---|---|
| Animal size | `SIZE` |
| Animal shape and colour | `squirrel()`, `marten()` |
| How each event is acted | `draw()`, the `EV.` branches |
| How often each sound plays | `PAUSE` (seconds between sounds) |
| The sounds themselves | `noise`, `bird()`, `ambience()` |
| Story captions and timing | `TALE` (generation, speed, text, action) |
| Fur count near the camera | `near` in `beast()` |

In the browser console, `wood` gives a handle for trying things: `wood.step()`, `wood.look(x, z, distance)`,
`wood.mood(0..1)`, and with sound on, `wood.sfx(2)` pounce, `3` escape, `5` pox, `1` birth, `0` bird.

## Testing

- `node --test` before every commit. CI does not run the JS tests.
- **Not yet a test in the repo:** the side-by-side check against `life-ecology.html`. It was run in the
  chat with a headless browser: 400 generations on two setups (60 x 30 and 80 x 40), with martens, pox and
  reds released at generations 100, 200 and 300. Every board matched. Repeat it after touching anything
  that uses `rng()`.

## Ideas, in the order I would try them

1. Turn the side-by-side check into a repo test. The seeding and release functions would have to move
   from the page into `life-woodland-core.js` first.
2. Check speed and sound on the phone. Only tested there in simulation.
3. Follow one animal with the camera.
4. A pen for placing animals, as in `life-ecology.html`.

## Text to add to `CLAUDE.md`

In the core/shell table:

```
| `life-woodland-core.js` | `life-woodland.html` | `life-woodland-core.test.js` |
```

Under Files:

```
- `life-woodland.html` + `-core.js` — a 3D woodland view of `life-ecology`, on the unchanged `life-ecology-core.js`. The core only observes: it infers births, hunts and deaths by comparing boards, using a copy of the engine's `prio()`. Seeds must replay exactly as in `life-ecology.html`. Three.js as an ES module from jsDelivr. Read `docs/life-woodland-handover.md` before changing it.
```
