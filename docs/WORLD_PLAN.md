# A living fjord

## Context

The world began as a backdrop for the mini games. Trips now let the player explore it, and it feels empty and sad: bare mountains, 260 random light dots for a "town", a quay with containers, and a handful of things in the water. Sharpness and triangle count are not the problem.

**Decided by the user:** alive, with new places to find, but no tasks on trips. Same evening light, but cosier. The slowest phone that must run it smoothly is a Snapdragon 7s Gen 2: about 350,000 triangles and 90 draw calls on trips, to be confirmed on a real phone.

**Result:** wherever the player looks there is something lit, inhabited or moving, both from the base and on a trip.

## Built to be interrupted

The work may stop at any moment. So:

- **Step 0 saves this plan** as `docs/WORLD_PLAN.md`, with a tick box per step, commits it and pushes it to `claude/trusting-lovelace-tg4jih`. The last step deletes it.
- **Every step below is one small commit, pushed at once.** Each leaves the app working (lint, types and unit tests pass) and ticks its own box in the same commit. At worst one unfinished step is lost.
- Under the boxes is a short "Next" note: what comes next, and anything learned (measured numbers, positions that had to move).
- **To continue tomorrow**, in this or a new session: *"Continue docs/WORLD_PLAN.md on branch claude/trusting-lovelace-tg4jih"*. That session reads the file and `git log`, and takes the first open box.
- The stages are ordered by effect. Stopping after any stage still leaves a finished improvement.
- No subagents. The slow browser tests run once per stage, not per step.

## The world

Positions come from the real terrain (`mountainAt` in `src/three/harbour/land.ts`). Angles are as in `shore(angle)`: 0° is right, 90° straight out.

| Place | Where | What is there |
| --- | --- | --- |
| **The town** | 30–42°, a shelf about 100 m deep, in the middle of the base's view | About 90 wooden houses climbing the slope, a white church, a hotel, a waterfront street with lamps, a ferry quay |
| **Ski resort** | The mountain right above the town (12 m up to 90 m) | Floodlit runs, a chairlift with moving chairs, skiers with head torches, a lodge, cabins, a snow groomer |
| **Fishing village** | 90–102°, low land | Red and ochre boathouses on stilts, jetties, drying racks, moored boats |
| **Road and bridge** | Along the shore, and over the mouth of the fjord at 105–120° (about 130 m) | Cars with headlights, a tall lit bridge |
| **Farms and cabins** | 186–200°, the nearest shore, plus scattered ones | Red barns, fields, sheep, lonely lit windows |
| **The harbour island** | The quay, and a new wooded knoll at its far side (x 90–125) | Harbour office, canteen, café, parked cars, trees, cabins, a small marina, people at work, a driving forklift |
| **In the fjord** | Clear of berths, skerries and existing finds | A ferry between town and village, fishing boats with gulls, sailing boats, a fish farm at about (165, 30), a cabin islet at about (−95, 110), buoys with lights, porpoises |

Everything follows rule 7: realistic materials and proportions. People are small and only seen at a distance.

## Steps

### Stage 1: the mountainsides (seen from the base, the games and trips)

- [x] **0.** Save the plan in the repository. Write down today's triangles and draw calls for the base and a trip.
- [x] **1. Sites and houses.** New `src/three/shore/sites.ts` (pure data: seeded positions, sizes, heights) and `houses.ts` (few-triangle houses, boathouse, barn, church, hotel). Foundations reach into the slope. Test: every house stands on land and none overlap.
- [x] **2. Town and fishing village**, drawn by a new `Shoreline` inside `Hills`, so every scene gets them. Real lit windows and lamps replace the random `townLights`.
- [x] **3. Forest, farms, road and bridge.** Instanced spruces thin out up the slope, and cars move along the road.
- [x] **4. Ski resort.** Snow lies lower there, in the `GROUND` shader. Runs drape over the terrain and glow as if floodlit. Chairs and skiers move.
- [x] **5. Chimney smoke**, then tune the look from the base, each game and a trip. Browser tests, pull request 1.

**Pause here:** the user looks at a demo build on a phone before the rest is built, since this stage sets the style.

### Stage 2: the harbour island

- [x] **6. Buildings and greenery** on the empty parts of the quay, and the wooded knoll. Keep the spots in `OFFICES` (`src/base/places.tsx`), the slip, the berths and the press areas free.
- [x] **7. Life on the quay:** forklift, workers, gulls, marina and moored boats, string lights. Browser tests, pull request 2.

### Stage 3: the fjord

- [x] **8. Things that stand still:** islet, fish farm, buoys and anchored boats, all with collisions.
- [x] **9. The ferry and fishing boats.** Their route is a pure function in a new `src/driving/traffic.ts`. The ferry slows and waits when the player is in its way, and never pins anyone. The submarine can pass below it.
- [x] **10. Wildlife:** gulls behind the fishing boat, porpoises, jumping salmon. Browser tests, pull request 3.

### Stage 4: things to find, and reactions

- [x] **11. Six new finds:** town, fishing village, ferry, fish farm, cabin islet, ski resort. Names and lines in both languages, and a chart mark for each. The ski resort is for the rocket. The others go to the vehicles that can reach them.
- [x] **12. Reactions:** the ferry sounds its horn, church bells ring, the cabin lights up and stays lit once found (as the lighthouse does), sheep look up.
- [ ] **13. Finish:** measure, tune for slower phones, update `docs/PRODUCT.md` and the limits in `docs/ARCHITECTURE.md`, delete `docs/WORLD_PLAN.md`. Pull request 4.

## Next

Stage 1 is merged (#118). Stage 2 is built, in `src/three/island`: `places.ts` (numbers), `quarter.ts` (the square, the marina, the hill: trips only), `yard.ts` (what the base sees), `Movers.tsx`. Stage 3 is built too: `src/driving/traffic.ts` (courses and rules of the boats), `afloat.ts` (models), `AfloatScene.tsx`. Steps 11 and 12 are built, all but the sheep. Next: step 13: docs, a browser test run, and pull request 2 for all of it. The user said to go on without stopping between the stages.

- Small things are in layer 1, which the mirror in the sea leaves out.
- Measured at 1280 × 800: base 108 calls, 483,000 triangles; drone trip 149 calls, 544,000. Step 13 must bring the trips down.
- A boat moored where the barge drifts can pin the tugboat: the 1,000 trips in `driving.test.ts` find it.

- In a cloud container the browser tests need `executablePath: '/opt/pw-browsers/chromium'`, from a config outside the repository.
- `offline.spec.ts`, "a new version waits for the next page", fails now and then on `main` too (5 of 20). When it fails, the 3D tests are skipped: run them with `--project=3d --no-deps`.

- Everything drawn in one picture, with shadows and the mirror of the sea, counted at the WebGL calls (this is more than the numbers in `ARCHITECTURE.md`, which leave the mirror out). Before: base 1280 × 800 74 calls and 322,000 triangles; base at 375 × 812 with all vehicles 85 and 401,000; tugboat trip 41 and 326,000. After step 2: base 78 and 342,000.
- After step 3: base 88 calls and 417,000 triangles, tugboat trip 53 and 408,000.
- After step 4: base 94 calls and 428,000 triangles, tugboat trip 61 and 432,000.
- `drawnAt(angle, metres)` in `land.ts` is the ground exactly as drawn. Use it for what lies on the ground.
- The town goes from 29° to 66°, climbing the slope, because an upright phone sees 47° to 69° from the base.
- `src/three/shore/`: `sites.ts` has positions, `houses.ts` shapes, `street.ts` quays and lamps, `Shoreline.tsx` draws. `builtAt` is how the rocket knows the roofs. The ground may be stood on by a new building only through `sites()`.

## How it is built

- **Reuse:** `Solid`, `finish`, `Model`, `placed`, `Glow` and the shapes in `src/three/shapes.ts`; `landAt`/`mountainAt`; `simplify`; `skerry()` and `topOf()` in `src/driving/models.ts`; `sealShape` and `eagle` as patterns for animals; `clock`/`tick` in `src/three/sea.ts`; `tone`/`noise` in `src/ui/sound.ts`.
- **Few draw calls:** everything still is merged per area, and everything that repeats and moves is one instanced mesh. Windows are one unlit mesh, lamps one `Glow`. No new real lights, and distant things cast no shadows.
- **Slower phones:** when `Quality` drops, draw fewer trees, smoke and skiers. Also fix `COMFORTABLE` in `src/three/frameRate.ts`: it lowers sharpness below 45 fps although the target is 30, so a fuller world could turn blurry for no reason.
- **Collisions:** boats already turn 45 m from the shore, so the villages need none for them. The rocket flies inland, so buildings, the bridge and the lift need a `top` in `src/driving/world.ts`. New islands also go into `ground.ts` and `bed.ts`.
- **Finds:** `PLACES`, `NEAR`, `words.ts`, `MARKS` in `Found.tsx`, and `places` in each `vehicle.ts`. The tugboat gets 9 marks, so the row in `Driving.module.css` must wrap at 375 px. Saved progress needs no change.
- **Reduced motion:** everything stands still, as today. Nothing is downloaded, and no new dependency.

## Verification

- **Every step:** `npm run lint`, `npm run typecheck`, `npm run test`, and a screenshot of what changed.
- **Every stage:** `npm run build`, `npm run test:e2e`, and screenshots at 375 × 812, 1024 × 768 and 1280 × 800 of the base, each game and a trip. Compare triangles and draw calls with step 0.
- **When `world.ts` changes:** `driving.test.ts` and every vehicle's `fly.test.ts` (1,000 seeds: never inside anything, never stuck, always gets home). New tests: the ferry never hits land or traps a boat, and every find can be reached by its vehicles.
- **On a real phone (user):** the demo build, for 10 minutes. This container has no graphics chip, so it cannot tell how smooth it is.

## Pull requests

Approving this plan includes opening the four pull requests, one per stage. Each is merged only on the user's yes, with green checks. If a stage is not merged yet, the next one continues on the same branch and joins its pull request. Releases stay with the user.
