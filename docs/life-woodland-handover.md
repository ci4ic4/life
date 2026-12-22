# life-woodland: handover

State on 22 December 2026: built in a Claude chat, committed to `master` (`a7fa46c`), live at
https://ci4o2.zapto.org/life/life-woodland.html, card on `index.html`. Since then the seeding code has moved
into the core and the side-by-side check is a repo test. 160 JS tests pass.

## What it is

A flat, endless 3D storybook woodland that acts out a `life-ecology` run. It is a **view**, not a new
simulation. `life-ecology.html` stays as it is, with its torus and 2D views.

| File | Role |
|---|---|
| `life-ecology-core.js` | The rules. Used unchanged. |
| `life-woodland-core.js` | `observe()`: compares the board before and after a step and says what happened in each cell. Also the board recipes of `life-ecology.html`: `mulberry32`, terrain, new board, marten and red releases, pox. |
| `life-woodland-core.test.js` | Three tests for the observer, two that replay a seed against `life-ecology.html`. |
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
- The side-by-side check against `life-ecology.html` is in `life-woodland-core.test.js`: 400 generations on
  two setups (60 x 30 and 80 x 40), with martens, pox and reds released at generations 100, 200 and 300.
  It compares the whole board, energy and infection arrays at every generation. It runs the simulation
  section of `life-ecology.html` straight from the page's text, so renaming a function or section comment
  there fails the test with a message saying what is missing.
- That test covers the core, not the few lines in `life-woodland.html` that call it. After changing those,
  replay a setup in both pages.

## Ideas, in the order I would try them

1. Check speed and sound on the phone. Only tested there in simulation.
2. Follow one animal with the camera.
3. A pen for placing animals, as in `life-ecology.html`.

## Text to add to `CLAUDE.md`

In the core/shell table:

```
| `life-woodland-core.js` | `life-woodland.html` | `life-woodland-core.test.js` |
```

Under Files:

```
- `life-woodland.html` + `-core.js` — a 3D woodland view of `life-ecology`, on the unchanged `life-ecology-core.js`. The core never changes the rules: it infers births, hunts and deaths by comparing boards, using a copy of the engine's `prio()`, and holds copies of the seeding and release code in `life-ecology.html`. Seeds must replay exactly as there; the test runs that page's own code to check, so renaming its functions fails it. Three.js as an ES module from jsDelivr. Read `docs/life-woodland-handover.md` before changing it.
```
