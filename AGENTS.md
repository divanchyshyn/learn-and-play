# Learn and Play: agent guide

## The person's request outranks this file

This file is the default, never a veto. When a request and this file disagree,
say so in one line, then do what was asked. Update this file and the affected
tests in the same change.

## The project

Browser games for children that practise maths, in one engineering world.
`docs/PRODUCT.md` describes them, and `docs/ARCHITECTURE.md` how the code
is built. Read the second one before you build or change a game.

## Hard rule: nothing about any child

The repository is public. Nothing about any child may be in it: no name, age,
abilities, interests or photos. This covers code, tests, docs, commit messages
and pull requests.

## How we work

- Use a short-lived branch. One pull request has one outcome.
- A session that writes code opens a pull request. It never merges its own work
  on its own initiative.
- A session that starts other sessions coordinates them. It reads each of their
  pull requests and merges it.
- A session that no other session started asks the user before it merges its own
  work, as soon as the checks are green. The user's yes is enough.
- Merge only when all required checks are green, and never by bypassing a rule.
- The user starts and approves every release. Never start a deploy.
- Merging is not releasing. A release is started by hand (see `README.md`).
- Say what was checked and what was not.

## Performance before readability

Only AI writes and maintains this code. Nobody has to find it pleasant to read, so
when speed and readability pull apart, choose speed.

- In code that runs in every picture or every step of movement, or for every corner
  while a scene is built: plain loops, objects that are used again, typed arrays and
  numbers as keys. No spreads, closures or arrays made on the way.
- Be pragmatic everywhere else. Nobody notices a millisecond after a press, so write
  normal code there. Do not shorten names or squeeze code: the build does that.
- Measure before and after, and say what it gave. Drop what gives nothing.
- Speed never costs correctness, saved progress, accessibility or the look.
- Types, lint, tests and short comments that say why stay. They are how the next
  session knows that it broke nothing, and none of them reaches the player.

## Language

- English for all names in code: folders, routes, files, identifiers, CSS
  classes, storage keys, comments, tests and docs.
- Everything a player sees or hears is in both Norwegian Bokmål and English, and
  says the same in both. See "Two languages" in `docs/ARCHITECTURE.md`.
- Keep a published game address working, or redirect it.

## Stay static and free

- No server and no database. No accounts.
- No analytics, trackers or third-party requests at runtime.
- Cloudflare Workers Free serves `dist/` as static assets (`wrangler.jsonc`).
  The Worker name `learn-and-play` must not change: the custom domain is
  attached to it.
- A new dependency needs a decision from the user.
- Models, textures, light and sounds are made in code. Nothing is downloaded for them.

## Rules for every game

1. The maths is the move, never a quiz that blocks the game.
2. Guessing does not pay. Answers are placed, built or typed, never picked from
   four.
3. A mistake shows its own result in the scene: the shot lands short, the bridge has
   a gap. Never how far off it was, and never the answer. A picture helps, and
   there is one more try. After that the game shows how it is done and goes on. See
   "Two tries" in `docs/ARCHITECTURE.md`.
4. Rewards come from solved tasks, never speed: full for alone, half with help,
   nothing when the game did it. Nothing earned is ever lost: fuel
   is used only by driving.
5. A new maths decision at least every 20 seconds or so.
6. Almost no text. Every line can be read aloud.
7. Realistic materials, light and proportions. No emoji, mascots or toy shapes.

A trip with a finished vehicle (`src/driving/`) is a reward, not a game: rules 1 and
5 do not apply out there. The maths is in buying fuel.

## Code

- One React app in strict TypeScript, built with Vite.
- A game is a folder `src/games/<slug>/` with a `game.ts`. It is found
  automatically. A game changes only its own folder and its own
  `e2e/<slug>.spec.ts`.
- `src/language/` has the two languages, `src/maths/` makes problems, `src/teach/` draws the pictures that help, `src/progress/` keeps and pays, `src/driving/` takes finished vehicles out, `src/ui/` has the
  controls and `src/three/` the 3D scene. Reuse them. Change them only when the
  task says so, because every game depends on them.
- Rules are pure functions in `rules.ts`, without React and without
  `Math.random`: use `createRng` with a seed.
- Test the rules, over 1,000 seeds where numbers are made, plus one rendered
  happy path.
- CI must keep the job names `Run game tests` (`ci.yml`) and `Analyze
  JavaScript` (`codeql.yml`): the rules on `main` require them.
- Releases use the GitHub environment `cloudflare-production`, which has a
  required reviewer.

## Commands

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e     # builds, then tests in a browser
npm run build:demo   # the whole app in one file, dist-demo/index.html
```

Once per computer: `npx playwright install chromium`. In development, `/dev/`
shows every shared part, and `/games/example/` is a small complete game.

In PowerShell, use `npm.cmd` if the execution policy blocks `npm`.

A change is finished when lint, types, tests, build and browser tests pass, and
you have looked at it at 375 × 812, 1024 × 768 and 1280 × 800.
