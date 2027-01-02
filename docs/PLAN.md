# Plan: from games with sums to a place that teaches maths

Started 2027-01-01. The user approved it. Why and how it teaches is in [`LEARNING.md`](./LEARNING.md). This file says what is
built, in which order, and how far it has come, so that any session can go on. Delete it when everything is done.

## What was wrong

Found by reading the rules and by simulating players with them:

- A wrong press was free, could be repeated without end, paid the same, and the game said how far off it was. In Slanger og
  stiger two presses always solved it.
- The memory took a press without thought for not knowing. With half the first tries right, numbers to 100 opened after 117
  problems instead of 15.
- 10 was among the choices in 24 % of the first tasks in Tallfiske and Brua. A blind pick was right 15 % of the time.
- Catapulten, Brua and Tallfiske are the same exercise, and in Tallfiske everything that hung there could be put back.
- 34 skills, all of them arithmetic, running straight on to division. Nothing showed how a sum is done.

## Pieces

One branch `claude/learning-<piece>` and one pull request for each. The coordinating session reads and merges them when the
checks are green. Nobody starts a release but the user.

| # | Piece | Builder | After | Status |
| --- | --- | --- | --- | --- |
| 0 | This plan and `LEARNING.md` | coordinator | | done |
| 1 | `foundation`: memory, pay, strands and stages, log, games that bring everything themselves | Opus, high | 0 | done |
| 2 | `tries`: two tries and the help pictures | Opus, medium | 1 | done |
| 3 | `snakes` | Opus, medium | 2 | done |
| 4 | `sums`: Tallfiske, Brua, Catapulten, and no 10 | Opus, medium | 2 | done |
| 5 | `rover-vault` | Sonnet, medium | 2 | done |
| 6 | `shift`: jobs, closed places, weather | Opus, medium | 2 | done |
| 7 | `sonar`: Ekkoloddet | Opus, medium | 2 | done |
| 8 | `plates`: Platene | Opus, medium | 2 | done |
| 9 | `stack`: Stabelen | Opus, medium | 2 | done |
| 10 | `signals`: Signalmasten | Sonnet, medium | 2 | done |
| 11 | `clock`: Fergeklokka | Sonnet, medium | 2 | done |
| 12 | `overview`: what was done, for adults | Sonnet, medium | 6 | done |
| 13 | `balance`: pay, prices, fuel, how fast things open | Opus, medium | 3–12 | in work, `claude/learning-balance` |
| 14 | Review, play-through, documents | coordinator and Opus, high | 13 | in work, `claude/learning-review-looks` and `claude/learning-review-code` |

### To go on from here (2 January)

All eleven games and the overview are on `main`. Left, in this order:

1. The three branches in the table. Each has a `HANDOFF.md` at its root that says what is done and what is next, until its pull request is open. Somebody who goes on with one works on
   the same branch. The instructions they were given, the points for the review and the small scripts are on the branch `claude/learning-handoff`, which is never merged.
2. Read and merge them when all checks are green: the code first, then the looks, then the balance, each brought up to date with `main` before.
3. On the finished `main`: a save from before the rework opens with everything kept in the finished build, the simulated players go through 30 shifts, and lint, types, unit tests, build and browser tests are green.
4. `PRODUCT.md`, `ARCHITECTURE.md` and `AGENTS.md` true, this file away, and the trial page made new from `npm run build:demo`.

The user does not want a release before all of it is finished and balanced, and starts it alone.

## How a piece is done

1. Read `AGENTS.md`, `LEARNING.md`, `ARCHITECTURE.md` and the part of this file that is about your piece.
2. Work in your own worktree, on your own branch from the newest `main`. Touch only what your piece says. If something
   shared must change, make the smallest change and say so in the pull request.
3. Rules first, as pure functions with tests over 1,000 seeds for each level. Then the screen. Then the scene.
4. While working, run only what you touch: `npx vitest run src/games/<slug>` and `npx playwright test e2e/<slug>.spec.ts
   --trace off`. The machine has four cores and is shared, so never run the whole suite with others at work: CI does that on
   every push. `npm run lint` and `npm run typecheck` before every push.
5. Look at it yourself, in a real picture with 3D, at 375 × 812, 1024 × 768 and 1280 × 800, and play it through with a mistake and
   with two. Norwegian and English.
6. Push early. Open the pull request when it is done: what it does, what was checked, what was not. Never merge it.

Nothing about any child, in any form, in code, documents, commits or pull requests.

## Piece 1: foundation

**Memory and choice** (`src/maths`)

- `Practice` is `{ skill, fact }`. `Problem` extends it. A skill without equations has facts without a maker, and
  `choosePractice` gives a `Practice` for it. `chooseProblems` stays for equations.
- `Solved` is `{ problem: Practice, how: 'alone' | 'helped' | 'shown' | 'clicked' }` and replaces `firstTry`.
  `alone` strengthens as today. `helped` never lifts a fact above 1 and never lowers it by more than 1. `shown` lowers by 2.
  `clicked` changes no strength, and does not count as solved. While there are many more clicks than other tasks (`rushed`), no
  answer changes anything. Without that, luck opened new skills in the end.
- What was not `alone` comes back 3 to 6 tasks later, in whichever game can ask it.
- Every skill gets a `strand` (`number`, `space`, `pattern`) and a `stage` from 1 to 4. The strand is at the first stage where
  fewer than half of its skills stick. A skill rests when its stage is more than one above where another strand is. A strand an
  adult has turned off does not hold the others back. What an adult turned on never rests.
- A skill also rests, for 30 tasks, when fewer than 6 of the last 10 answers that were not clicks were `alone`. What is
  in its `after` is then practised more.
- The ten times table, division by 10 and 10 + n are left out of the choice when they stick.

**New skills.** A builder of a game may change the facts of its own skills, and nothing else in that file.

| Topic | Skills (stage) | Game |
| --- | --- | --- |
| Number line | `line20` (1), `line100` (2) | `catapult` |
| Balance | `balance20` (2) | `fishing` |
| Map and direction | `grid` (1), `steps` (2), `distance` (3), `axes` (3) | `sonar` |
| Shapes | `shapes` (1), `compose` (1), `mirror` (2), `parts` (2), `area` (3) | `plates` |
| Building | `build` (1), `cubes` (2), `views` (3), `volume` (4) | `stack` |
| Patterns | `repeat` (1), `fault` (2), `skip2`, `skip5`, `skip10` (2), `grow` (3) | `signals` |
| Time | `hours` (1), `halfHours` (1), `quarterHours` (2), `minutes` (3), `duration` (4) | `clock` |

The tables of 2, 5 and 10 open after `doubles` and the skill that counts in them. Until their games exist, skills without a
game must not hold anything back.

**Pay:** the new topics pay by stage (5, 10, 10, 15), because they go from the first stage to the last. `alone` full, `helped` half (rounded up to whole kroner), `shown` and `clicked` nothing.

**Progress:** new fields with defaults, no new `VERSION`. A log for each day, 60 days at most: seconds, and how many tasks
of each topic ended in each way. A save from today's version must open whole, and a test holds a copy of one.

**`GameProps`:** `choosePractice`, and `nextTask()`, which a game calls when the player presses on. It gives `false` when the
host takes over, and the game then does nothing more.

**Games bring everything themselves,** so that pieces built at the same time do not collide. In the folder of a game:

- `place.ts`: what stands in the harbour. Positions for the five new games are set aside in `src/base/places.tsx`.
- `simulate.ts`: tasks for the simulated players, each with the seconds it takes, the numbers that were offered as
  choices, and the chance that a blind first and second try is right. It replaces `src/test/tasks.ts`.
- `Play.test.tsx` has the English play-through too. `e2e/language.spec.ts` finds the games by itself.

**Simulated players** that stay as tests: one who thinks (85 % alone), one who struggles (55 %), and one who only clicks. The
clicker earns at most a third a minute of what the thinker does, opens nothing, and weakens nothing. Games that are not on two
tries yet say `endless: true` in their own `simulate.ts`, and each piece removes its own.

## Piece 2: tries

- `useTries` in `src/games/tries.ts`: how many tries are left, whether an answer was `clicked` (wrong, and quicker than the time the
  game says it takes to read), and how the task ended.
- `src/teach/`: a picture for each kind of problem, in two forms. `help` leaves the last step to the player. `show` does it all, step
  by step, in about 5 seconds, and says the steps aloud when asked. Plus and minus to 20 in ten-frames, to 100 as jumps on a number
  line, tables as rows split where it is easy (7 × 8 = 5 × 8 + 2 × 8), doubling as two equal halves, missing numbers as a bar.
- The example game uses both, and `/dev/` shows every picture.
- `ARCHITECTURE.md` and the rules in `AGENTS.md` are updated.

## Pieces 3 to 6

**3, Slanger og stiger.** Built with one die at a time. After a trial it has two numbers in a turn again, paid as one task. Choose + or − for each, then place the flag on the square. A ladder works only when the flag was
right at the first or second try. The first miss draws the first number, and leaves the second. After the second the crawler counts on,
square by square, with the numbers, and it is the other one's turn. A snake always works. The computer adjusts, so that one
who thinks wins about two of three. Two players follow the same rules.

**4, the three with sums.** Tallfiske: "fill up" has a sealed crate on the scale that cannot be opened, and "too much" only lets
fish be taken off, with the sea closed. New: both sides of a balance, 8 + ? = 5 + 6 (`balance20`). Brua: sometimes one beam is fixed.
Catapulten: new shots at a range that shows only its two ends (`line20`, `line100`), where close is right. None of them offers 10.

**5, Roveren and Hvelvet.** Two tries. Hvelvet has three, because its lamps are part of the puzzle. Smaller yards and fewer clues at
the first levels.

**6, the shift.** `src/shift/`, with pure rules from a seed. Three jobs, two open places for each, the reasons and the weather, the
reward. The base shows the job, what is open and what is closed and why. `GameHost` counts tasks with `nextTask`, shows how far the
job has come, and goes back to the base when it is done. The weather is the values in `three/look.ts`: dark sky, higher waves, rain,
haze. An adult can change the length of a shift, or turn it off.

Two things to know from piece 1. Games call `nextTask` when the player presses on, and Slanger og stiger only after a whole match, so
count tasks in `solveTask` and take over at the first `nextTask` after there are enough. And a job may end in the middle of a
level, which begins again at the next visit: open the next level when a job is done, or the levels never grow.

## Pieces 7 to 11: new games

Each follows the rules in `AGENTS.md`: realistic, almost no text, the answer is built or placed. A blind first try is right at most
1 time in 10.

**7, Ekkoloddet** `sonar`. A sea chart. Lower the sonar on the right square. `grid`: a letter and a number. `steps`: from the boat, 3 east and 2
north. `distance`: each ping says how many squares away the wreck is, and two or three of them leave one place. `axes`: (x, y), with the
mistake of swapping them shown as what it is.

**8, Platene** `plates`. A hole in a hull, and steel plates that are turned and flipped. `shapes`: the plate that fits the description, also when it is
turned. `compose`: fill a shape with some of the plates. `mirror`: the other half of a hull. `parts`: a half, a quarter, three quarters.
`area`: so many squares, in rows.

**9, Stabelen** `stack`. The crane builds with containers. `build`: copy a drawing. `cubes`: how many there are, also those that are hidden. `views`: from the
front, the side and above. `volume`: rows, columns and layers.

**10, Signalmasten** `signals`. Flags and lamps on a mast. `repeat`: go on with AB, AAB, ABB, ABC. `fault`: find the one that is wrong and change it.
`skip2`, `skip5`, `skip10`: numbers that grow by the same. `grow`: patterns where the step itself is to be found.

**11, Fergeklokka** `clock`. Set the clock of the ferry quay. `hours`, `halfHours`, `quarterHours`, `minutes`, and `duration`: how long until. *Halv fire* is
half past three: both languages are tested.

## Pieces 12 to 14

**12, the overview.** For each shift and the last weeks: what was done alone, with help, shown and clicked, by strand, and two or three things to
talk about. Nothing of it is shown to the player.

**13, the balance.** All the simulated players through 30 shifts: numbers in every shift, all three strands within any two, no game
above a quarter of the tasks, the three with sums together at most a third. Prices and fuel still take as much work as `PRODUCT.md` says.

- Until then the limits for pay, prices and how fast things open have room: `ROOM` in `src/test/room.ts`, used in `economy.test.ts`, `driving/rules.test.ts`,
  `growth.test.ts`, `pay.test.ts` and `players.test.ts`. This piece makes the promises true again and removes `ROOM`. Nobody else changes these five tests.
- Slanger og stiger pays far less a minute than the others (9 kr against 23 to 34 for one who learns), because a turn has two sums and is paid as one
  task. That is decided: two sums never pay double. Even it out in another way, so that nobody loses by choosing this game. `pay.test.ts` has twice the room until then.
- One who only clicks weakens 1.4 facts on average in 300 tasks. The promise is one at most.
- About one in four of those who struggle stays at the first stage in two strands after 1,000 tasks. Asked of the middle one for now.
- **Everything opens far too late with all eleven games in**, because each strand has more topics to share its time. One who knows the numbers meets the first tables after 420 to 570 tasks instead of 150, dividing after 680 instead of 250, and numbers to 1,000 after 680 instead of 450. One who practises meets the table of 2 after 620 instead of 300. `growth.test.ts` has these limits for now, and they must go back. A topic should open by how sure it is that it is known, not by how many sorts it has.
- The seconds in `simulate.ts` must be what a thoughtful player needs, not what fits the limits: Roveren, where several ways are worked out, has too few.
- One who is right half of the time hardly gets past the first stage with numbers in 1,000 tasks. It should take about 400.
- `turns` in `src/test/players.ts` picks games in its own way. It should play real shifts.
- The base has 135 draw calls on a phone with all vehicles afloat. The guide is about 90.

**14, the end.** Code review of everything, every page looked at, `PRODUCT.md`, `ARCHITECTURE.md` and `AGENTS.md` true again.
