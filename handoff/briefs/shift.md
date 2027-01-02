# Piece 6: the shift (`claude/learning-shift`): `src/shift/` (new), `src/base/`, `src/app/GameHost.tsx` and the router if it must, `src/progress/` for what is kept, and a switch in `src/grown-ups/`

Read "The shift" in `docs/LEARNING.md` and piece 6 in `docs/PLAN.md`. This is the frame for every session, so it must be calm, clear and quick to understand.

**Rules** (`src/shift/rules.ts`, pure, from a seed that is kept):
- A shift is 3 jobs of 4 tasks. Job 1: number. Job 2: space or pattern. Job 3: free among the rest. Two open places for each job, never the same game twice in a shift, and not a game from the last shift's
  job of the same kind if there is another. Catapulten, Brua and Tallfiske: at most one of them is offered in a shift.
  Choose so that, over time, all strands and all games get their share: the two that were played least lately are offered first. It must work with the games that are installed **now** (six, all
  with numbers) and by itself with five more later, without a list of games by name: use the topics, strands and places that the games bring, and a mark on the three that are alike.
- Only games where the player has something open to practise.
- Each closed place has a reason that suits it: storm or ice for those at sea, fog for those that need a view, a power cut for the workshop and the vault, maintenance, or the one who works there is at the dentist or has a cold.
  One weather for the whole harbour in a shift, and the other reasons sparingly. Short, friendly, real, in both languages, can be read aloud. Nobody is hurt and nothing is frightening.
- A reload, closing the app, or the day after: the shift goes on where it was. A shift from an earlier day that was not begun is made anew. Never any guilt about what was not done: no streaks, no
  counting of missed days.
- When the third job is done: the weather clears, everything opens, and there is free fuel for a trip, or kroner when no vehicle is finished yet. Balance it with the amounts in `src/progress/pay.ts`: about what 3 or 4 tasks give.
  The player can play freely for as long as they like, or start a new shift at once with new weather.
- In a shift a task that was clicked through counts as one of the four for the job's length only if the job would otherwise never end: decide, so that somebody who only clicks is not done fastest, and is never stuck either.
  For example: clicked tasks do not count, but after eight the job ends with "We take the rest later", without the reward at the end being lost for good.

**The screens.**
- The base shows what the job is: the two open places are lit and alive, the closed ones are dark with a small sign, and pressing a closed one says why. Pressing an open one starts it. A small, quiet strip shows the three jobs.
  The player sees within two seconds where to press.
- In the game: how far the job has come (4 small marks), and when it is done a short, good moment and back to the base. `nextTask()` gives `false` then. The games must not need to change for this.
- Workshop, trips and the page for adults are open all the time: a trip costs fuel, as today.
- Addresses of games keep working. A link straight to a closed game goes to the base, which says why. Say in the pull request what you chose for links with free play.
- For adults: the length of a shift (2, 3 or 4 jobs; 3, 4 or 6 tasks), or no shift at all: then everything is as today.

**The weather** is the values in `src/three/look.ts`, which are already given to the shaders: dark sky, haze, higher waves, rain as one instanced or point mesh, wet ground if it is cheap, windows that are dark in a
power cut. No new heavy shader, and no new draw calls beyond a few. Storm must look like a real storm on the coast and not frightening: no lightning flashes.
Use it in the base and, if it is simple, in the games that are outdoors. The clearing at the end is a moment worth seeing: the light comes back in two or three seconds.

Tests: 1,000 shifts in a row for players with little and much open, with the games that exist and with pretend ones: always two open places or a clear reason why there is one; no game more than a quarter of the
tasks when eleven are installed, the three that are alike at most a third together; numbers in every shift; all strands within any two shifts.

**What the foundation found out** (it is merged; see "How to add a game" in `docs/ARCHITECTURE.md` and piece 6 in `docs/PLAN.md`):
- Count tasks where the host gets `solveTask`, and take over at the first `nextTask()` after enough, because Slanger og stiger only calls it after a whole match. A match is being made
  shorter at the same time by another builder (about 6 to 8 turns), and a job there is one match.
- Open the next level of a game when a job in it went well, or levels never grow: a job is shorter than a level. Decide what "well" is (for example three of four done alone or with help).
- With all places in the harbour, the links at the base fill most of a phone. During a shift only the two open places (and workshop, trips) need to be links that stand out; find a calm form for the rest.
- `src/games/installed.ts`, `SPOTS` in `src/base/places.tsx`, `src/test/players.ts` and `src/test/simulation.ts` are what you build on.

Two other builders work in `src/games/` at the same time. You need nothing from them. Touch `src/games/contract.ts` only if you must (for example a mark in `GameDefinition` that three games are alike: then add it to those three `game.ts` files, one line each).
