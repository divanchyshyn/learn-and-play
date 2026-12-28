# Learn and Play: agent guide

## The person's request outranks this file

This file is the default, never a veto. When a request and this file disagree,
say so in one line, then do what was asked. Update this file and the affected
tests in the same change.

## The project

A small set of browser games for children. It is being rebuilt as a
maths-first game set in one engineering world; `docs/PRODUCT.md` describes the
target. Until a game is replaced, leave it working.

## Hard rule: nothing about any child

The repository is public. Nothing about any child may be in it: no name, age,
abilities, interests or photos. This covers code, tests, docs, commit messages
and pull requests.

## How we work

- Use a short-lived branch. One pull request has one outcome.
- The user merges and releases. Never merge a pull request or start a deploy.
- Merging is not releasing. A release is started by hand (see `README.md`).
- Say what was checked and what was not.

## Language

- English for all names in code: folders, routes, files, identifiers, CSS
  classes, storage keys, comments, tests and docs.
- Norwegian Bokmål for everything a player sees or hears.
- Keep a published game address working, or redirect it.

## Stay static and free

- No server and no database. No accounts.
- No analytics, trackers or third-party requests at runtime.
- Cloudflare Workers Free serves `dist/` as static assets (`wrangler.jsonc`).
  The Worker name `learn-and-play` must not change: the custom domain is
  attached to it.
- A new dependency needs a decision from the user.

## Rules for every game

The current games are older than these rules. New and rebuilt games follow them.

1. The maths is the move, never a quiz that blocks the game.
2. Guessing does not pay. Answers are placed, built or typed, never picked from
   four.
3. A mistake shows its own result: the shot lands 8 m short, the bridge lacks
   4 m. Then try again, free.
4. Rewards come from solved tasks, never speed. Nothing earned is ever lost.
5. A new maths decision at least every 20 seconds or so.
6. Almost no text. Every line can be read aloud.
7. Realistic materials, light and proportions. No emoji, mascots or toy shapes.

## Code

- React and Vite, one HTML page per game in `games/<slug>/`. The build finds
  them automatically.
- Game code and its tests live in `src/games/<slug>/`. Shared helpers live in
  `src/shared/`; reuse them.
- Test game rules as pure logic, plus one rendered happy path. Keep tests
  deterministic.
- CI must keep the job names `Run game tests` (`ci.yml`) and `Analyze
  JavaScript` (`codeql.yml`): the rules on `main` require them.
- Releases use the GitHub environment `cloudflare-production`, which has a
  required reviewer.

## Commands

```sh
npm ci
npm run dev
npm run lint
npm run test
npm run build
npm run preview
```

In PowerShell, use `npm.cmd` if the execution policy blocks `npm`.

A change is finished when lint, tests and build pass.
